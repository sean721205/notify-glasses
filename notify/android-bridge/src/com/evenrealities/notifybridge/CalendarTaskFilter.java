package com.evenrealities.notifybridge;

public final class CalendarTaskFilter {
    private CalendarTaskFilter() {}

    public static boolean matches(String packageName, String category) {
        return matches(packageName, category, "", "", "", "");
    }

    public static boolean matches(
            String packageName,
            String category,
            String appName,
            String title,
            String sender,
            String text
    ) {
        String pkg = packageName == null ? "" : packageName.toLowerCase();
        String cat = category == null ? "" : category.toLowerCase();
        if ("event".equals(cat) || "reminder".equals(cat)) return true;
        if (pkg.contains("calendar")
                || pkg.contains(".tasks")
                || pkg.contains("todo")
                || pkg.contains("reminder")
                || pkg.contains("ticktick")
                || "com.google.android.apps.tasks".equals(pkg)
                || "com.samsung.android.app.reminder".equals(pkg)
                || "com.microsoft.todos".equals(pkg)) {
            return true;
        }

        String names = (nullToEmpty(appName) + " " + nullToEmpty(title) + " " + nullToEmpty(sender)).toLowerCase();
        String body = (names + " " + nullToEmpty(text)).toLowerCase();
        if (names.contains("google calendar")
                || names.contains("캘린더")
                || names.contains("google tasks")
                || names.contains("microsoft to do")
                || names.contains("todoist")) {
            return true;
        }
        return body.contains("google calendar에서")
                || body.contains("예정된 일정이 있습니다")
                || (body.contains("google calendar") && (body.contains("일정") || body.contains("초대") || body.contains("알림:")));
    }

    public static boolean matches(NotificationStore.Item item) {
        if (item == null) return false;
        return matches(item.packageName, item.category, item.appName, item.title, item.sender, item.text);
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }
}
