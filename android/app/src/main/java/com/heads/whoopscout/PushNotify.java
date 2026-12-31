package com.heads.whoopscout;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.firestore.DocumentChange;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.ListenerRegistration;
import com.google.firebase.firestore.QueryDocumentSnapshot;
import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Local scheduled notifications, preference mirror, and a background Firestore watch
 * used while the game activity is paused. Closed-app social delivery is FCM
 * (see WhoopMessagingService and firebase-friends/functions).
 */
public final class PushNotify {
    private static final String TAG = "WhoopScoutPush";
    static final String PREFS = "ws_push";
    static final String ACTION_ALARM = "com.heads.whoopscout.PUSH_ALARM";

    private static Context app;
    // A fresh process started by an alarm, boot, background job or FCM has no visible activity.
    private static volatile boolean foreground = false;
    private static final List<ListenerRegistration> watchRegs = new ArrayList<>();
    private static int watchGeneration = 0;

    private PushNotify() {}

    public static void init(Context ctx) {
        app = ctx.getApplicationContext();
        ensureChannels(app);
    }

    public static void setForeground(boolean on) { foreground = on; }

    public static boolean isForeground() { return foreground; }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static JSONObject prefJson(Context c) {
        try {
            String raw = prefs(c).getString("prefs", "");
            return PushCats.normalize(raw == null || raw.isEmpty() ? null : new JSONObject(raw));
        } catch (Exception e) {
            return PushCats.normalize(null);
        }
    }

    public static boolean categoryOn(Context c, String cat) {
        return PushCats.enabled(prefJson(c), cat);
    }

    public static boolean anySocialOn(Context c) {
        JSONObject p = prefJson(c);
        return PushCats.enabled(p, "friends") || PushCats.enabled(p, "trades")
            || PushCats.enabled(p, "gifts") || PushCats.enabled(p, "battles");
    }

    public static String statusJson(Context c) {
        JSONObject o = new JSONObject();
        try {
            boolean granted = hasPermission(c);
            boolean enabled = notificationsEnabled(c);
            o.put("supported", true);
            o.put("permission", granted ? "granted" : (prefs(c).getBoolean("asked", false) ? "denied" : "prompt"));
            o.put("enabled", enabled);
            o.put("asked", prefs(c).getBoolean("asked", false));
        } catch (Exception ignored) { }
        return o.toString();
    }

    public static boolean hasPermission(Context c) {
        if (Build.VERSION.SDK_INT < 33) return notificationsEnabled(c);
        return c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    public static boolean notificationsEnabled(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return false;
        if (Build.VERSION.SDK_INT >= 24) return nm.areNotificationsEnabled();
        return true;
    }

    public static void markAsked(Context c) {
        prefs(c).edit().putBoolean("asked", true).apply();
    }

    /** Apply the JS schedule payload: prefs plus raid/daily/giftcard fire times (0 = cancel). */
    public static void sync(Context c, String json) {
        try {
            JSONObject o = new JSONObject(json == null ? "{}" : json);
            JSONObject prefs = PushCats.normalize(o.optJSONObject("prefs"));
            org.json.JSONArray gifts = o.optJSONArray("giftTimes");
            if (gifts == null) {
                gifts = new org.json.JSONArray();
                if (o.optLong("giftcardAt", 0L) > 0) gifts.put(o.optLong("giftcardAt", 0L));
            }
            prefs(c).edit()
                .putString("prefs", prefs.toString())
                .putLong("raidAt", o.optLong("raidAt", 0L))
                .putLong("dailyAt", o.optLong("dailyAt", 0L))
                .putLong("giftcardAt", o.optLong("giftcardAt", 0L))
                .putString("giftTimes", gifts.toString())
                .apply();
            reschedule(c);
            uploadTokenAndPrefs(c);
        } catch (Exception e) {
            Log.w(TAG, "sync", e);
        }
    }

    public static void reschedule(Context c) {
        ensureChannels(c);
        long now = System.currentTimeMillis();
        scheduleOne(c, "raid", prefs(c).getLong("raidAt", 0L), now);
        scheduleOne(c, "daily", prefs(c).getLong("dailyAt", 0L), now);
        scheduleOne(c, "giftcard", prefs(c).getLong("giftcardAt", 0L), now);
        PushSocial.schedule(c);
    }

    static long nextMidnight(long now) {
        java.util.Calendar cal = java.util.Calendar.getInstance();
        cal.setTimeInMillis(now);
        cal.add(java.util.Calendar.DAY_OF_MONTH, 1);
        cal.set(java.util.Calendar.HOUR_OF_DAY, 0);
        cal.set(java.util.Calendar.MINUTE, 0);
        cal.set(java.util.Calendar.SECOND, 0);
        cal.set(java.util.Calendar.MILLISECOND, 0);
        return cal.getTimeInMillis();
    }

    static void clockChanged(Context c) {
        long now = System.currentTimeMillis();
        SharedPreferences.Editor e = prefs(c).edit();
        if (prefs(c).getLong("dailyAt", 0L) > now) e.putLong("dailyAt", nextMidnight(now));
        if (prefs(c).getLong("raidAt", 0L) > now) e.putLong("raidAt", nextMidnight(now));
        e.apply();
    }

    private static void scheduleOne(Context c, String cat, long at, long now) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = alarmIntent(c, cat);
        am.cancel(pi);
        if (!categoryOn(c, cat) || at <= now + 1500L) return;
        try {
            if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
            else am.set(AlarmManager.RTC_WAKEUP, at, pi);
        } catch (Exception e) {
            Log.w(TAG, "schedule " + cat, e);
        }
    }

    private static PendingIntent alarmIntent(Context c, String cat) {
        Intent i = new Intent(c, PushReceiver.class).setAction(ACTION_ALARM).putExtra("cat", cat);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(c, PushCats.alarmReq(cat), i, flags);
    }

    public static synchronized void onAlarm(Context c, String cat) {
        if (!"raid".equals(cat) && !"daily".equals(cat) && !"giftcard".equals(cat)) return;
        String key = cat + "At";
        long scheduled = prefs(c).getLong(key, 0L);
        if (scheduled <= 0L) return;
        long now = System.currentTimeMillis();
        long next = 0L;
        if ("daily".equals(cat) && categoryOn(c, cat)) {
            next = nextMidnight(Math.max(now, scheduled));
        } else if ("giftcard".equals(cat) && categoryOn(c, cat)) {
            try {
                org.json.JSONArray gifts = new org.json.JSONArray(prefs(c).getString("giftTimes", "[]"));
                org.json.JSONArray remaining = new org.json.JSONArray();
                long threshold = Math.max(now, scheduled);
                for (int i = 0; i < gifts.length(); i++) {
                    long t = gifts.optLong(i, 0L);
                    if (t > threshold) {
                        remaining.put(t);
                        if (next == 0L || t < next) next = t;
                    }
                }
                prefs(c).edit().putString("giftTimes", remaining.toString()).apply();
            } catch (Exception e) { Log.w(TAG, "gift schedule", e); }
        }
        prefs(c).edit().putLong(key, next).apply();
        scheduleOne(c, cat, next, now);
        if (!categoryOn(c, cat)) return;
        if (foreground) return;
        if ("raid".equals(cat)) {
            show(c, cat, "Raid Boss ready", "Your daily raid runs have reset. You can attack the crew raid boss again.");
        } else if ("daily".equals(cat)) {
            show(c, cat, "Daily reset", "Daily challenges and Field Gauntlet runs are ready again.");
        } else if ("giftcard".equals(cat)) {
            show(c, cat, "GoodBang order ready", "Your GiftCard drone order has arrived. Open Whoop Scout to collect it.");
        }
    }

    public static void show(Context c, String cat, String title, String body) {
        if (!categoryOn(c, cat)) return;
        if (!notificationsEnabled(c) || !hasPermission(c)) return;
        ensureChannels(c);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(c, PushCats.notifyId(cat), open, flags);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(c, PushCats.channelId(cat));
        else b = new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_stat_notify)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setContentIntent(pi)
            .setPriority(Notification.PRIORITY_DEFAULT);
        try { nm.notify(PushCats.notifyId(cat), b.build()); }
        catch (Exception e) { Log.w(TAG, "show", e); }
    }

    public static void ensureChannels(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        for (String id : PushCats.IDS) {
            NotificationChannel ch = new NotificationChannel(PushCats.channelId(id), PushCats.channelName(id), NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription(PushCats.channelName(id));
            nm.createNotificationChannel(ch);
        }
    }

    public static void openSystemSettings(Context c) {
        try {
            Intent i = new Intent();
            if (Build.VERSION.SDK_INT >= 26) {
                i.setAction(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                i.putExtra(Settings.EXTRA_APP_PACKAGE, c.getPackageName());
            } else {
                i.setAction(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                i.setData(android.net.Uri.parse("package:" + c.getPackageName()));
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
        } catch (Exception e) {
            Log.w(TAG, "open settings", e);
        }
    }

    public static void refreshToken(final Context c) {
        try {
            FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
                if (!task.isSuccessful() || task.getResult() == null) return;
                prefs(c).edit().putString("fcm", task.getResult()).apply();
                uploadTokenAndPrefs(c);
            });
        } catch (Exception e) {
            Log.w(TAG, "token", e);
        }
    }

    public static void onNewToken(Context c, String token) {
        if (token == null || token.isEmpty()) return;
        prefs(c).edit().putString("fcm", token).apply();
        uploadTokenAndPrefs(c);
    }

    public static void uploadTokenAndPrefs(Context c) {
        try {
            FirebaseUser u = FirebaseAuth.getInstance().getCurrentUser();
            String token = prefs(c).getString("fcm", "");
            if (u == null || token == null || token.isEmpty()) return;
            java.util.Map<String, Object> m = new java.util.HashMap<>();
            m.put("token", token);
            m.put("platform", "android");
            m.put("updatedAtMs", System.currentTimeMillis());
            java.util.Map<String, Object> prefMap = new java.util.HashMap<>();
            JSONObject p = prefJson(c);
            for (String id : PushCats.IDS) prefMap.put(id, PushCats.enabled(p, id));
            m.put("prefs", prefMap);
            FirebaseFirestore.getInstance().collection("pushTokens").document(u.getUid()).set(m);
        } catch (Exception e) {
            Log.w(TAG, "upload token", e);
        }
    }

    /** While the activity is paused, keep realtime listeners for as long as the process stays alive.
     * PushSocialJob checks the same collections after the process is gone. */
    public static void startSocialWatch() {
        if (app == null) return;
        PushSocial.schedule(app);
        if (app == null || !anySocialOn(app)) return;
        FirebaseUser u = FirebaseAuth.getInstance().getCurrentUser();
        if (u == null) return;
        stopSocialWatch();
        final String uid = u.getUid();
        final Context c = app;
        final int generation = ++watchGeneration;
        FirebaseFirestore db = FirebaseFirestore.getInstance();
        for (final String kind : PushSocial.KINDS) {
            final boolean[] seeded = { false };
            watchRegs.add(PushSocial.query(db, uid, kind)
                .addSnapshotListener(com.google.firebase.firestore.MetadataChanges.INCLUDE, (snap, err) -> {
                    if (generation != watchGeneration || err != null || snap == null) return;
                    if (!seeded[0]) {
                        // Wait for the server snapshot: an empty or stale cache must not become the baseline.
                        if (snap.getMetadata().isFromCache()) return;
                        seeded[0] = true;
                        synchronized (PushSocial.class) {
                            PushSocial.baseline(c, uid, kind, snap.getDocuments());
                        }
                        return;
                    }
                    for (DocumentChange ch : snap.getDocumentChanges()) {
                        if (ch.getType() == DocumentChange.Type.ADDED) {
                            PushSocial.liveEvent(c, uid, kind, ch.getDocument());
                        }
                    }
                }));
        }
    }

    public static void stopSocialWatch() {
        watchGeneration++;
        for (ListenerRegistration r : watchRegs) {
            try { r.remove(); } catch (Exception ignored) { }
        }
        watchRegs.clear();
    }

    public static void handleRemote(Context c, java.util.Map<String, String> data, String title, String body) {
        if (data == null) return;
        String cat = data.get("cat");
        if (!PushCats.known(cat)) return;
        String kind = data.get("kind");
        String eventId = data.get("eventId");
        boolean dedup = kind != null && eventId != null && !eventId.isEmpty();
        String uid = PushSocial.signedIn();
        if (data.get("toUid") != null && (uid == null || !uid.equals(data.get("toUid")))) return;
        if (foreground) return;
        if (dedup && uid != null) {
            synchronized (PushSocial.class) {
                if (PushSocial.store(c).contains(uid + "/" + kind) && !PushSocial.mark(c, uid, kind, eventId)) return;
            }
        } else if (!watchRegs.isEmpty()) {
            // Older server messages have no event id; the paused-process Firestore watch covers those.
            return;
        }
        String t = title != null && !title.isEmpty() ? title : data.get("title");
        String b = body != null && !body.isEmpty() ? body : data.get("body");
        if ("present".equals(kind) && java.util.Calendar.getInstance().get(java.util.Calendar.MONTH) != java.util.Calendar.DECEMBER) {
            String name = data.get("fromName");
            t = "Care package received";
            b = (name == null || name.isEmpty() ? "A friend" : name) + " sent you a care package.";
        }
        if (t == null || t.isEmpty()) t = PushCats.channelName(cat);
        if (b == null) b = "";
        show(c, cat, t, b);
    }
}
