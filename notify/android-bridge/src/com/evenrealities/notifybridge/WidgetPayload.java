package com.evenrealities.notifybridge;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

public final class WidgetPayload {

    private static final int CARD_ROW = 298;
    private static final int EXPANDED_ROW = 512;
    private static final int CARD_HEADER = 328;
    private static final int EXPANDED_HEADER = 544;
    private static final String[] WEEKDAYS = {"일", "월", "화", "수", "목", "금", "토"};

    private WidgetPayload() {}

    public static String build() {
        List<NotificationStore.Item> items = NotificationStore.get().snapshot();
        try {
            JSONObject root = new JSONObject();
            long now = System.currentTimeMillis();
            String headerCard = header(items.size(), CARD_HEADER);
            String headerExpanded = header(items.size(), EXPANDED_HEADER);
            root.put("cardHeader", headerCard);
            root.put("expandedHeader", headerExpanded);

            if (items.isEmpty()) {
                putEmpty(root, "놓친 알림 없음");
                return root.toString();
            }

            List<NotificationStore.Item> visible = items.subList(0, Math.min(4, items.size()));
            for (int i = 0; i < 4; i += 1) {
                NotificationStore.Item item = i < visible.size() ? visible.get(i) : null;
                String kind = item == null ? "blank" : classify(item);
                String icon = Icons.forKind(kind);
                root.put("cardRow" + (i + 1), item == null ? "" : row(item, kind, CARD_ROW, false, now));
                root.put("expandedRow" + (i + 1), item == null ? "" : row(item, kind, EXPANDED_ROW, true, now));
                root.put("cardIcon" + (i + 1), icon);
                root.put("expandedIcon" + (i + 1), icon);
            }
            return root.toString();
        } catch (Exception e) {
            return "{\"cardHeader\":\"알림\",\"cardRow1\":\"알림을 읽지 못했습니다\"}";
        }
    }

    private static void putEmpty(JSONObject root, String message) throws Exception {
        String blank = Icons.BLANK;
        root.put("cardRow1", clip(message, CARD_ROW));
        root.put("cardRow2", "");
        root.put("cardRow3", "");
        root.put("cardRow4", "");
        root.put("expandedRow1", clip(message, EXPANDED_ROW));
        root.put("expandedRow2", "");
        root.put("expandedRow3", "");
        root.put("expandedRow4", "");
        for (int i = 1; i <= 4; i += 1) {
            root.put("cardIcon" + i, blank);
            root.put("expandedIcon" + i, blank);
        }
    }

    private static String header(int count, int width) {
        String left = count > 0 ? "놓친 알림 " + count : "놓친 알림";
        return join(left, dateLabel(), width);
    }

    private static String row(NotificationStore.Item item, String kind, int width, boolean expanded, long now) {
        String label = senderLabel(item, kind);
        String app = item.appName == null ? "" : item.appName;
        if (expanded && !isMissed(item, kind) && !label.equals(kindLabel(kind)) && !app.equals(label)) {
            label = label + " · " + ("other".equals(kind) ? app : kindLabel(kind));
        } else if ("other".equals(kind) && !app.isEmpty() && !label.contains(app)) {
            label = label + " · " + app;
        }
        String preview = isMissed(item, kind)
                ? (item.sender == null || item.sender.isEmpty() ? item.text : item.sender)
                : (item.text == null || item.text.isEmpty() ? item.title : item.text);
        return join(label, age(item.timestamp, now), width) + "\n" + clip(preview, width);
    }

    private static String senderLabel(NotificationStore.Item item, String kind) {
        if (isMissed(item, kind)) return "! 부재중 전화";
        if (item.sender != null && !item.sender.isEmpty()) return item.sender;
        if (item.title != null && !item.title.isEmpty()) return item.title;
        return item.appName == null ? kindLabel(kind) : item.appName;
    }

    static String classify(NotificationStore.Item item) {
        String pkg = item.packageName == null ? "" : item.packageName;
        String text = (pkg + " " + nullToEmpty(item.appName) + " " + nullToEmpty(item.title) + " " + nullToEmpty(item.sender)).toLowerCase(Locale.US);
        String category = nullToEmpty(item.category).toLowerCase(Locale.US);
        if ("com.kakao.talk".equals(pkg) || text.contains("카카오") || text.contains("kakaotalk")) return "kakao";
        if (pkg.startsWith("org.telegram.") || pkg.contains("telegram") || text.contains("텔레그램")) return "telegram";
        if (isSmsPackage(pkg) || text.contains("문자")) return "sms";
        if (isCallPackage(pkg) || "call".equals(category) || "missed_call".equals(category) || text.contains("부재중") || text.contains("missed call")) return "call";
        if (isEmailPackage(pkg) || "email".equals(category) || text.contains("gmail") || text.contains("메일")) return "email";
        if ("com.moonshot.kimichat".equals(pkg) || text.contains("kimi") || text.contains("키미")) return "kimi";
        if ("ai.x.grok".equals(pkg) || text.contains("grok") || text.contains("그록")) return "grok";
        return "other";
    }

    private static boolean isMissed(NotificationStore.Item item, String kind) {
        if (!"call".equals(kind)) return false;
        String category = nullToEmpty(item.category).toLowerCase(Locale.US);
        String text = (nullToEmpty(item.title) + " " + nullToEmpty(item.sender) + " " + nullToEmpty(item.text)).toLowerCase(Locale.US);
        return "missed_call".equals(category) || text.contains("부재중") || text.contains("missed");
    }

    private static String kindLabel(String kind) {
        if ("kakao".equals(kind)) return "카톡";
        if ("sms".equals(kind)) return "문자";
        if ("call".equals(kind)) return "전화";
        if ("email".equals(kind)) return "이메일";
        if ("telegram".equals(kind)) return "텔레그램";
        if ("kimi".equals(kind)) return "키미";
        if ("grok".equals(kind)) return "그록봇";
        return "기타";
    }

    private static boolean isSmsPackage(String pkg) {
        return "com.samsung.android.messaging".equals(pkg)
                || "com.google.android.apps.messaging".equals(pkg)
                || "com.android.mms".equals(pkg)
                || "com.android.messaging".equals(pkg);
    }

    private static boolean isEmailPackage(String pkg) {
        return "com.google.android.gm".equals(pkg)
                || "com.samsung.android.email.provider".equals(pkg)
                || "com.microsoft.office.outlook".equals(pkg)
                || "com.android.email".equals(pkg)
                || "com.fsck.k9".equals(pkg);
    }

    private static boolean isCallPackage(String pkg) {
        return "com.samsung.android.dialer".equals(pkg)
                || "com.samsung.android.incallui".equals(pkg)
                || "com.google.android.dialer".equals(pkg)
                || "com.android.phone".equals(pkg)
                || "com.android.server.telecom".equals(pkg);
    }

    private static String dateLabel() {
        Calendar cal = Calendar.getInstance(TimeZone.getTimeZone("Asia/Seoul"), Locale.KOREA);
        int month = cal.get(Calendar.MONTH) + 1;
        int day = cal.get(Calendar.DAY_OF_MONTH);
        int weekday = cal.get(Calendar.DAY_OF_WEEK) - 1;
        return month + "/" + day + " " + WEEKDAYS[Math.max(0, Math.min(6, weekday))];
    }

    private static String age(long timestamp, long now) {
        long diffSec = Math.max(0, (now - timestamp) / 1000);
        if (diffSec < 60) return "지금";
        long diffMin = diffSec / 60;
        if (diffMin < 60) return diffMin + "분";
        long diffHr = diffMin / 60;
        if (diffHr < 24) return diffHr + "시간";
        return (diffHr / 24) + "일";
    }

    private static String join(String left, String right, int width) {
        String suffix = " · " + right;
        return clip(left, Math.max(40, width - px(suffix))) + suffix;
    }

    private static String clip(String text, int maxPx) {
        String clean = text == null ? "" : text.replaceAll("\\s+", " ").trim();
        if (px(clean) <= maxPx) return clean;
        StringBuilder out = new StringBuilder();
        int used = 0;
        for (int i = 0; i < clean.length(); i += 1) {
            String ch = clean.substring(i, i + 1);
            int w = px(ch);
            if (used + w > maxPx - 12) break;
            out.append(ch);
            used += w;
        }
        return out + "…";
    }

    private static int px(String text) {
        int total = 0;
        for (int i = 0; i < text.length(); i += 1) {
            char ch = text.charAt(i);
            if (ch == ' ') total += 6;
            else if (ch > 127) total += 20;
            else total += 10;
        }
        return total;
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }
}
