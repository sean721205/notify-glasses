package com.evenrealities.notifybridge;

import android.Manifest;
import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public class MainActivity extends Activity implements NotificationStore.Listener {

    private TextView statusNotif;
    private TextView statusServer;
    private TextView statusRelay;
    private TextView statusBattery;
    private LinearLayout messagesContainer;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        NotificationStore.get().attach(this);
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 100);
        }
        buildUi();
        BridgeHttpService.ensureStarted(this);
        NotificationStore.get().addChangeListener(this);
    }

    @Override
    protected void onResume() {
        super.onResume();
        BridgeHttpService.ensureStarted(this);
        refreshUi();
    }

    @Override
    protected void onDestroy() {
        NotificationStore.get().removeChangeListener(this);
        super.onDestroy();
    }

    @Override
    public void onStoreChanged() {
        runOnUiThread(this::refreshUi);
    }

    private void buildUi() {
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.parseColor("#181818"));
        scroll.setFillViewport(true);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        int pad = dp(20);
        root.setPadding(pad, dp(42), pad, dp(32));
        scroll.addView(root, new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        TextView title = new TextView(this);
        title.setText("알림 브리지");
        title.setTextColor(Color.parseColor("#F2F2F2"));
        title.setTextSize(24);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(title);

        TextView sub = new TextView(this);
        sub.setText("PC 없이, 알림창에 남아 있는 모든 앱 알림을 안경 위젯에서 확인합니다.");
        sub.setTextColor(Color.parseColor("#A5A5A5"));
        sub.setTextSize(13);
        sub.setPadding(0, dp(4), 0, dp(16));
        root.addView(sub);

        LinearLayout statusCard = makeCard();
        statusNotif = makeStatusRow(statusCard, "알림 접근 권한: 확인 중...");
        statusServer = makeStatusRow(statusCard, "로컬 서버: 확인 중...");
        statusRelay = makeStatusRow(statusCard, "안경 서버 전송: 확인 중...");
        statusBattery = makeStatusRow(statusCard, "배터리 제한 해제: 확인 중...");
        root.addView(statusCard);

        Button btnNotif = makeButton("1. 알림 접근 권한 켜기", "#2E6B3E");
        btnNotif.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));
        root.addView(btnNotif);

        Button btnBattery = makeButton("2. 배터리 제한 해제", "#333333");
        btnBattery.setOnClickListener(v -> {
            try {
                Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                i.setData(Uri.parse("package:" + getPackageName()));
                startActivity(i);
            } catch (Throwable ignored) {
                startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
            }
        });
        root.addView(btnBattery);

        TextView hint = new TextView(this);
        hint.setText("안경 위젯은 이 폰의 알림 브리지를 직접 읽습니다. 알림을 지우면 위젯에서도 빠집니다. 안드로이드 13+에서 알림 접근이 막히면 앱 정보 → 제한된 설정 허용을 먼저 켜 주세요.");
        hint.setTextColor(Color.parseColor("#D4B978"));
        hint.setTextSize(12);
        hint.setPadding(dp(4), dp(8), dp(4), dp(10));
        root.addView(hint);

        TextView listHeader = new TextView(this);
        listHeader.setText("놓친 알림");
        listHeader.setTextColor(Color.parseColor("#CCCCCC"));
        listHeader.setTextSize(14);
        listHeader.setTypeface(Typeface.DEFAULT_BOLD);
        listHeader.setPadding(0, dp(12), 0, dp(8));
        root.addView(listHeader);

        messagesContainer = new LinearLayout(this);
        messagesContainer.setOrientation(LinearLayout.VERTICAL);
        root.addView(messagesContainer);
        setContentView(scroll);
    }

    private void refreshUi() {
        boolean notifEnabled = isNotificationAccessEnabled();
        boolean serverUp = NotificationStore.get().isServerRunning();
        boolean batteryOk = isIgnoringBatteryOptimizations();

        statusNotif.setText(notifEnabled ? "✓ 알림 접근 권한: 켜짐" : "✗ 알림 접근 권한: 꺼짐");
        statusNotif.setTextColor(Color.parseColor(notifEnabled ? "#8CE89F" : "#F28B82"));
        statusServer.setText(serverUp ? "✓ 안경 연결용 로컬 서버: 실행 중" : "✗ 로컬 서버: 대기 중");
        statusServer.setTextColor(Color.parseColor(serverUp ? "#8CE89F" : "#F28B82"));
        String relay = NotificationStore.get().getLastRelayStatus();
        boolean relayOk = relay != null && relay.startsWith("서버로 전송됨");
        statusRelay.setText((relayOk ? "✓ " : "! ") + "안경 서버 전송: " + (relay == null || relay.isEmpty() ? "대기 중" : relay));
        statusRelay.setTextColor(Color.parseColor(relayOk ? "#8CE89F" : "#F0C36A"));
        statusBattery.setText(batteryOk ? "✓ 배터리 최적화: 해제됨" : "! 배터리 최적화: 해제 권장");
        statusBattery.setTextColor(Color.parseColor(batteryOk ? "#8CE89F" : "#F0C36A"));

        messagesContainer.removeAllViews();
        List<NotificationStore.Item> list = NotificationStore.get().snapshot();
        if (list.isEmpty()) {
            TextView empty = new TextView(this);
            empty.setText("놓친 알림이 없습니다.");
            empty.setTextColor(Color.parseColor("#888888"));
            empty.setPadding(dp(4), dp(8), dp(4), dp(8));
            messagesContainer.addView(empty);
            return;
        }

        SimpleDateFormat fmt = new SimpleDateFormat("HH:mm", Locale.KOREA);
        int shown = 0;
        for (NotificationStore.Item item : list) {
            if (shown >= 12) break;
            LinearLayout card = makeCard();
            TextView head = new TextView(this);
            head.setText(item.appName + " · " + item.sender + "  ·  " + fmt.format(new Date(item.timestamp)));
            head.setTextColor(Color.parseColor("#B8E6C2"));
            head.setTextSize(13);
            head.setTypeface(Typeface.DEFAULT_BOLD);
            card.addView(head);
            TextView body = new TextView(this);
            body.setText(item.text);
            body.setTextColor(Color.parseColor("#EDEDED"));
            body.setTextSize(15);
            body.setPadding(0, dp(4), 0, 0);
            card.addView(body);
            messagesContainer.addView(card);
            shown += 1;
        }
    }

    private boolean isNotificationAccessEnabled() {
        String flat = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
        if (flat == null || flat.isEmpty()) return false;
        ComponentName cn = new ComponentName(this, NotifyListenerService.class);
        return flat.contains(cn.flattenToString()) || flat.contains(getPackageName());
    }

    private boolean isIgnoringBatteryOptimizations() {
        PowerManager pm = getSystemService(PowerManager.class);
        return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
    }

    private LinearLayout makeCard() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#242424"));
        bg.setCornerRadius(dp(10));
        bg.setStroke(dp(1), Color.parseColor("#353535"));
        box.setBackground(bg);
        int p = dp(14);
        box.setPadding(p, p, p, p);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        lp.bottomMargin = dp(10);
        box.setLayoutParams(lp);
        return box;
    }

    private TextView makeStatusRow(LinearLayout parent, String text) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setTextSize(14);
        tv.setPadding(0, dp(3), 0, dp(3));
        parent.addView(tv);
        return tv;
    }

    private Button makeButton(String text, String hexColor) {
        Button btn = new Button(this);
        btn.setText(text);
        btn.setAllCaps(false);
        btn.setTextColor(Color.parseColor("#F5F5F5"));
        btn.setTextSize(14);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor(hexColor));
        bg.setCornerRadius(dp(8));
        btn.setBackground(bg);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(46)
        );
        lp.topMargin = dp(8);
        btn.setLayoutParams(lp);
        return btn;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
