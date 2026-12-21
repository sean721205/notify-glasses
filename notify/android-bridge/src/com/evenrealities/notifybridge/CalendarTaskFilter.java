package com.evenrealities.notifybridge;

public final class CalendarTaskFilter {
    private CalendarTaskFilter() {}

    public static boolean matches(String packageName, String category) {
        String pkg = packageName == null ? "" : packageName.toLowerCase();
        String cat = category == null ? "" : category.toLowerCase();
        if ("event".equals(cat) || "reminder".equals(cat)) return true;
        return pkg.contains("calendar")
                || pkg.contains(".tasks")
                || pkg.contains("todo")
                || pkg.contains("reminder")
                || pkg.contains("ticktick")
                || "com.google.android.apps.tasks".equals(pkg)
                || "com.samsung.android.app.reminder".equals(pkg)
                || "com.microsoft.todos".equals(pkg);
    }

    public static boolean matches(NotificationStore.Item item) {
        if (item == null) return false;
        return matches(item.packageName, item.category);
    }
}
