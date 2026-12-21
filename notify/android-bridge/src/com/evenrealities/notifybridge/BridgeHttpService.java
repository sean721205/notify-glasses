package com.evenrealities.notifybridge;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class BridgeHttpService extends Service {

    public static final int PORT = 8790;
    private static final String CHANNEL_ID = "notify_bridge_service";
    private static final int NOTIF_ID = 8790;

    private volatile boolean running = false;
    private ServerSocket serverSocket;
    private Thread acceptThread;
    private ExecutorService workers;

    public static void ensureStarted(Context context) {
        if (NotificationStore.get().isServerRunning()) return;
        Intent intent = new Intent(context.getApplicationContext(), BridgeHttpService.class);
        try {
            context.getApplicationContext().startForegroundService(intent);
        } catch (Throwable ignored) {
            try {
                context.getApplicationContext().startService(intent);
            } catch (Throwable ignored2) {}
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        NotificationStore.get().attach(this);
        startAsForeground();
        startServer();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startAsForeground();
        if (!running) startServer();
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        running = false;
        NotificationStore.get().setServerRunning(false);
        if (serverSocket != null) {
            try {
                serverSocket.close();
            } catch (IOException ignored) {}
        }
        if (workers != null) workers.shutdownNow();
        super.onDestroy();
    }

    private void startAsForeground() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm != null) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "알림 브리지",
                    NotificationManager.IMPORTANCE_LOW
            );
            nm.createNotificationChannel(channel);
        }
        Intent openApp = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(
                this,
                0,
                openApp,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        Notification notif = new Notification.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_launcher)
                .setContentTitle("알림 브리지 실행 중")
                .setContentText("Even G2 알림 위젯으로 전달 대기 중")
                .setOngoing(true)
                .setContentIntent(pi)
                .build();
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        } else {
            startForeground(NOTIF_ID, notif);
        }
    }

    private synchronized void startServer() {
        if (running) return;
        running = true;
        workers = Executors.newCachedThreadPool();
        acceptThread = new Thread(() -> {
            try {
                serverSocket = new ServerSocket(PORT, 16, InetAddress.getByName("127.0.0.1"));
                serverSocket.setReuseAddress(true);
                NotificationStore.get().setServerRunning(true);
                while (running) {
                    Socket client = serverSocket.accept();
                    workers.execute(() -> handleClient(client));
                }
            } catch (IOException ignored) {
                NotificationStore.get().setServerRunning(false);
                running = false;
            }
        }, "NotifyBridgeHttp");
        acceptThread.start();
        startRelayLoop();
    }

    private void startRelayLoop() {
        Thread loop = new Thread(() -> {
            while (running) {
                try {
                    Thread.sleep(60000);
                    if (!running) break;
                    RelayClient.pushNow(getApplicationContext());
                } catch (InterruptedException ignored) {
                    break;
                } catch (Throwable ignored) {}
            }
        }, "NotifyBridgeRelay");
        loop.start();
    }

    private void handleClient(Socket socket) {
        try (Socket s = socket) {
            s.setSoTimeout(8000);
            InputStream in = new BufferedInputStream(s.getInputStream());
            OutputStream out = s.getOutputStream();
            String requestLine = readLine(in);
            if (requestLine == null || requestLine.isEmpty()) return;
            String[] parts = requestLine.split(" ");
            if (parts.length < 2) {
                writeResponse(out, 400, "{\"ok\":false}");
                return;
            }
            String method = parts[0].toUpperCase(Locale.US);
            String path = parts[1];
            int q = path.indexOf('?');
            if (q >= 0) path = path.substring(0, q);
            String line;
            while ((line = readLine(in)) != null && !line.isEmpty()) {
                // drain headers
            }
            if ("GET".equals(method) && "/health".equals(path)) {
                writeResponse(out, 200, "{\"ok\":true,\"app\":\"notify-bridge\"}");
                return;
            }
            if ("GET".equals(method) && "/notifications".equals(path)) {
                writeResponse(out, 200, NotificationStore.get().toJsonString());
                return;
            }
            if ("GET".equals(method) && "/widget".equals(path)) {
                writeResponse(out, 200, WidgetPayload.build());
                return;
            }
            writeResponse(out, 404, "{\"ok\":false}");
        } catch (Throwable ignored) {}
    }

    private static String readLine(InputStream in) throws IOException {
        StringBuilder sb = new StringBuilder();
        int c;
        while ((c = in.read()) != -1) {
            if (c == '\n') break;
            if (c != '\r') sb.append((char) c);
        }
        if (c == -1 && sb.length() == 0) return null;
        return sb.toString();
    }

    private static void writeResponse(OutputStream out, int code, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        String header = "HTTP/1.1 " + code + " OK\r\n"
                + "Content-Type: application/json; charset=utf-8\r\n"
                + "Content-Length: " + bytes.length + "\r\n"
                + "Connection: close\r\n\r\n";
        out.write(header.getBytes(StandardCharsets.UTF_8));
        out.write(bytes);
        out.flush();
    }
}
