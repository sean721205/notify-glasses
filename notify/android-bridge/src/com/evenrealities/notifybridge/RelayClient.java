package com.evenrealities.notifybridge;

import android.content.Context;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

public final class RelayClient {

    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();
    private static final AtomicBoolean PENDING = new AtomicBoolean(false);

    private RelayClient() {}

    public static void pushAsync(Context context) {
        if (context == null) return;
        final Context app = context.getApplicationContext();
        if (!PENDING.compareAndSet(false, true)) return;
        EXECUTOR.execute(() -> {
            try {
                Thread.sleep(400);
                pushNow(app);
            } catch (Throwable ignored) {
            } finally {
                PENDING.set(false);
            }
        });
    }

    public static void pushNow(Context context) {
        String relayUrl = NotificationStore.get().getRelayUrl();
        if (relayUrl == null || relayUrl.trim().isEmpty()) {
            NotificationStore.get().setLastRelayStatus("HTTPS 서버 주소가 아직 없습니다");
            return;
        }
        HttpURLConnection conn = null;
        try {
            byte[] body = NotificationStore.get().toJsonString().getBytes(StandardCharsets.UTF_8);
            URL url = new URL(relayUrl.trim());
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(12000);
            conn.setRequestMethod("POST");
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            String token = NotificationStore.get().getRelayToken();
            if (token != null && !token.isEmpty()) {
                conn.setRequestProperty("Authorization", "Bearer " + token);
            }
            conn.setFixedLengthStreamingMode(body.length);
            OutputStream out = conn.getOutputStream();
            out.write(body);
            out.close();
            int code = conn.getResponseCode();
            if (code >= 200 && code < 300) {
                NotificationStore.get().setLastRelayStatus("서버로 전송됨 (" + NotificationStore.get().snapshot().size() + "개)");
            } else {
                NotificationStore.get().setLastRelayStatus("전송 실패 HTTP " + code);
            }
        } catch (Exception e) {
            String message = e.getMessage() == null ? "전송 실패" : e.getMessage();
            NotificationStore.get().setLastRelayStatus(message);
        } finally {
            if (conn != null) conn.disconnect();
        }
    }
}
