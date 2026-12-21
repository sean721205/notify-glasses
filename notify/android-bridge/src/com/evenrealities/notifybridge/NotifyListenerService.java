package com.evenrealities.notifybridge;

import android.app.Notification;
import android.app.Person;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Parcelable;
import android.provider.Telephony;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

public class NotifyListenerService extends NotificationListenerService {

    private static final Set<String> IGNORED_PACKAGES = new HashSet<>(Arrays.asList(
            "com.evenrealities.notifybridge",
            "com.evenrealities.kakaobridge",
            "android",
            "com.android.systemui",
            "com.android.vending",
            "com.android.providers.downloads",
            "com.google.android.gms",
            "com.sec.android.app.launcher",
            "com.samsung.android.app.smartcapture",
            "com.samsung.android.honeyboard",
            "com.google.android.calendar",
            "com.android.calendar",
            "com.samsung.android.calendar",
            "com.google.android.apps.tasks",
            "com.samsung.android.app.reminder",
            "com.microsoft.todos",
            "com.todoist",
            "com.todoist.android.Todoist",
            "com.ticktick.task",
            "com.any.do",
            "com.anydo"
    ));

    private final ConcurrentHashMap<String, String> appLabelCache = new ConcurrentHashMap<>();

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        NotificationStore.get().attach(this);
        NotificationStore.get().setListenerConnected(true);
        BridgeHttpService.ensureStarted(this);
        restoreActive();
    }

    @Override
    public void onListenerDisconnected() {
        super.onListenerDisconnected();
        NotificationStore.get().setListenerConnected(false);
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn, RankingMap rankingMap) {
        handleNotification(sbn);
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        handleNotification(sbn);
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) {
        if (sbn == null) return;
        NotificationStore.get().removeByKey(sbn.getKey());
    }

    private void restoreActive() {
        try {
            StatusBarNotification[] active = getActiveNotifications();
            NotificationStore.get().replaceAll(new java.util.ArrayList<NotificationStore.Item>());
            if (active == null) return;
            for (StatusBarNotification sbn : active) {
                handleNotification(sbn);
            }
        } catch (Throwable ignored) {}
    }

    private void handleNotification(StatusBarNotification sbn) {
        if (sbn == null) return;
        String pkg = sbn.getPackageName();
        if (pkg == null || pkg.isEmpty() || shouldIgnore(pkg)) return;

        Notification notification = sbn.getNotification();
        if (notification == null) return;
        if ((notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
        if ((notification.flags & Notification.FLAG_FOREGROUND_SERVICE) != 0) return;

        String category = notification.category == null ? "" : notification.category;
        if (CalendarTaskFilter.matches(pkg, category)) return;
        boolean isCall = Notification.CATEGORY_CALL.equals(category)
                || Notification.CATEGORY_MISSED_CALL.equals(category);
        if (!isCall && (notification.flags & Notification.FLAG_ONGOING_EVENT) != 0) return;
        if (Notification.CATEGORY_PROGRESS.equals(category)
                || Notification.CATEGORY_SERVICE.equals(category)
                || Notification.CATEGORY_TRANSPORT.equals(category)
                || Notification.CATEGORY_SYSTEM.equals(category)
                || Notification.CATEGORY_EVENT.equals(category)
                || Notification.CATEGORY_REMINDER.equals(category)) {
            return;
        }

        Bundle extras = notification.extras != null ? notification.extras : Bundle.EMPTY;
        String sender = "";
        String text = "";

        Parcelable[] msgParcels = extras.getParcelableArray(Notification.EXTRA_MESSAGES);
        if (msgParcels != null && msgParcels.length > 0) {
            Parcelable last = msgParcels[msgParcels.length - 1];
            if (last instanceof Bundle) {
                Bundle b = (Bundle) last;
                text = asTrimmed(b.getCharSequence("text"));
                try {
                    Person person = b.getParcelable("sender_person");
                    if (person != null && person.getName() != null) {
                        sender = asTrimmed(person.getName());
                    }
                } catch (Throwable ignored) {}
                if (sender.isEmpty()) sender = asTrimmed(b.getCharSequence("sender"));
            }
        }

        String title = asTrimmed(extras.getCharSequence(Notification.EXTRA_TITLE));
        String extraText = asTrimmed(extras.getCharSequence(Notification.EXTRA_TEXT));
        String bigText = asTrimmed(extras.getCharSequence(Notification.EXTRA_BIG_TEXT));
        if (text.isEmpty()) text = longest(bigText, extraText);
        if (text.isEmpty() && !title.isEmpty()) text = title;
        if (text.isEmpty()) return;

        String appName = resolveAppLabel(pkg);
        if (sender.isEmpty()) sender = title.isEmpty() ? appName : title;
        if (Notification.CATEGORY_MISSED_CALL.equals(category) && !title.contains("부재중")) {
            title = "부재중 전화";
        }

        if (CalendarTaskFilter.matches(pkg, category, appName, title, sender, text)) return;

        long posted = sbn.getPostTime() > 0 ? sbn.getPostTime() : System.currentTimeMillis();
        NotificationStore.get().add(sbn.getKey(), pkg, appName, sender, title, text, category, posted);
        BridgeHttpService.ensureStarted(this);
    }

    private boolean shouldIgnore(String pkg) {
        if (IGNORED_PACKAGES.contains(pkg)) return true;
        if (pkg.startsWith("com.evenrealities.") || pkg.startsWith("com.even.")) return true;
        String lower = pkg.toLowerCase();
        return lower.contains("calendar")
                || lower.contains(".tasks")
                || lower.contains("todo")
                || lower.contains("reminder")
                || lower.contains("ticktick");
    }

    private String resolveAppLabel(String pkg) {
        if ("com.kakao.talk".equals(pkg)) return "카톡";
        if (pkg.startsWith("org.telegram.") || pkg.contains("telegram")) return "텔레그램";
        if ("com.moonshot.kimichat".equals(pkg)) return "키미";
        if ("ai.x.grok".equals(pkg)) return "그록봇";
        if ("com.google.android.gm".equals(pkg)) return "이메일";
        try {
            String defaultSms = Telephony.Sms.getDefaultSmsPackage(this);
            if (defaultSms != null && defaultSms.equals(pkg)) return "문자";
        } catch (Throwable ignored) {}

        String cached = appLabelCache.get(pkg);
        if (cached != null) return cached;
        String label = pkg;
        try {
            PackageManager pm = getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            CharSequence cs = pm.getApplicationLabel(ai);
            if (cs != null && cs.length() > 0) label = cs.toString().trim();
        } catch (Throwable ignored) {}
        appLabelCache.put(pkg, label);
        return label;
    }

    private static String longest(String a, String b) {
        if (a == null) a = "";
        if (b == null) b = "";
        return a.length() >= b.length() ? a : b;
    }

    private static String asTrimmed(CharSequence cs) {
        return cs == null ? "" : cs.toString().trim();
    }
}
