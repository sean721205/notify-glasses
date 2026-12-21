package com.evenrealities.notifybridge;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

public final class NotificationStore {

    public static final class Item {
        public final String id;
        public final String key;
        public final String packageName;
        public final String appName;
        public final String sender;
        public final String title;
        public final String text;
        public final String category;
        public final long timestamp;

        Item(
                String id,
                String key,
                String packageName,
                String appName,
                String sender,
                String title,
                String text,
                String category,
                long timestamp
        ) {
            this.id = id;
            this.key = key;
            this.packageName = packageName;
            this.appName = appName;
            this.sender = sender;
            this.title = title;
            this.text = text;
            this.category = category;
            this.timestamp = timestamp;
        }
    }

    public interface Listener {
        void onStoreChanged();
    }

    private static final int MAX_ITEMS = 40;
    private static final String PREFS = "notify_bridge";
    private static final String KEY_RELAY = "relayUrl";
    private static final NotificationStore INSTANCE = new NotificationStore();

    private final List<Item> items = new ArrayList<>();
    private final CopyOnWriteArrayList<Listener> listeners = new CopyOnWriteArrayList<>();
    private volatile boolean listenerConnected = false;
    private volatile boolean serverRunning = false;
    private volatile String lastRelayStatus = "아직 전송하지 않음";
    private Context appContext;

    private NotificationStore() {}

    public static NotificationStore get() {
        return INSTANCE;
    }

    public synchronized void attach(Context context) {
        if (context != null) {
            appContext = context.getApplicationContext();
        }
    }

    public void addChangeListener(Listener listener) {
        listeners.add(listener);
    }

    public void removeChangeListener(Listener listener) {
        listeners.remove(listener);
    }

    public synchronized void add(
            String key,
            String packageName,
            String appName,
            String sender,
            String title,
            String text,
            String category,
            long timestamp
    ) {
        String cleanText = text == null ? "" : text.trim();
        if (cleanText.isEmpty()) return;
        String cleanSender = sender == null || sender.trim().isEmpty() ? appName : sender.trim();
        String cleanKey = key == null || key.trim().isEmpty()
                ? packageName + "-" + timestamp
                : key.trim();
        String id = cleanKey;

        for (int i = 0; i < items.size(); i += 1) {
            Item existing = items.get(i);
            if (cleanKey.equals(existing.key)) {
                items.remove(i);
                break;
            }
        }

        items.add(0, new Item(
                id,
                cleanKey,
                packageName,
                appName,
                cleanSender,
                title == null ? cleanSender : title.trim(),
                cleanText,
                category == null ? "" : category,
                timestamp > 0 ? timestamp : System.currentTimeMillis()
        ));
        while (items.size() > MAX_ITEMS) {
            items.remove(items.size() - 1);
        }
        notifyChanged();
        RelayClient.pushAsync(appContext);
    }

    public synchronized void removeByKey(String key) {
        if (key == null || key.isEmpty()) return;
        boolean removed = false;
        for (int i = items.size() - 1; i >= 0; i -= 1) {
            if (key.equals(items.get(i).key)) {
                items.remove(i);
                removed = true;
            }
        }
        if (removed) {
            notifyChanged();
            RelayClient.pushAsync(appContext);
        }
    }

    public synchronized void replaceAll(List<Item> next) {
        items.clear();
        if (next != null) {
            items.addAll(next);
        }
        while (items.size() > MAX_ITEMS) {
            items.remove(items.size() - 1);
        }
        notifyChanged();
        RelayClient.pushAsync(appContext);
    }

    public synchronized List<Item> snapshot() {
        List<Item> visible = new ArrayList<>();
        for (Item item : items) {
            if (!CalendarTaskFilter.matches(item)) visible.add(item);
        }
        return visible;
    }

    public synchronized String toJsonString() {
        try {
            JSONArray arr = new JSONArray();
            for (Item item : items) {
                if (CalendarTaskFilter.matches(item)) continue;
                JSONObject obj = new JSONObject();
                obj.put("id", item.id);
                obj.put("packageName", item.packageName);
                obj.put("appName", item.appName);
                obj.put("sender", item.sender);
                obj.put("title", item.title);
                obj.put("text", item.text);
                obj.put("category", item.category);
                obj.put("timestamp", item.timestamp);
                arr.put(obj);
            }
            JSONObject root = new JSONObject();
            root.put("items", arr);
            return root.toString();
        } catch (Exception e) {
            return "{\"items\":[]}";
        }
    }

    public void setListenerConnected(boolean connected) {
        listenerConnected = connected;
        notifyChanged();
    }

    public boolean isListenerConnected() {
        return listenerConnected;
    }

    public void setServerRunning(boolean running) {
        serverRunning = running;
        notifyChanged();
    }

    public boolean isServerRunning() {
        return serverRunning;
    }

    public void setLastRelayStatus(String status) {
        lastRelayStatus = status == null ? "" : status;
        notifyChanged();
    }

    public String getLastRelayStatus() {
        return lastRelayStatus;
    }

    public String getRelayUrl() {
        if (RelayConfig.INGEST_URL != null && !RelayConfig.INGEST_URL.trim().isEmpty()) {
            return RelayConfig.INGEST_URL.trim();
        }
        if (appContext == null) return "";
        return appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_RELAY, "");
    }

    public String getRelayToken() {
        return RelayConfig.TOKEN == null ? "" : RelayConfig.TOKEN.trim();
    }

    public void setRelayUrl(String url) {
        if (appContext == null) return;
        SharedPreferences.Editor editor = appContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        editor.putString(KEY_RELAY, url == null ? "" : url.trim());
        editor.apply();
        notifyChanged();
        RelayClient.pushAsync(appContext);
    }

    private void notifyChanged() {
        for (Listener listener : listeners) {
            try {
                listener.onStoreChanged();
            } catch (Throwable ignored) {}
        }
    }
}
