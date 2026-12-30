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
    private static volatile boolean foreground = true;
    private static final List<ListenerRegistration> watchRegs = new ArrayList<>();
    private static final Set<String> seenRequests = new HashSet<>();
    private static final Set<String> seenPresents = new HashSet<>();
    private static final Set<String> seenDeclined = new HashSet<>();
    private static final Set<String> seenResults = new HashSet<>();
    private static final Set<String> seenBattles = new HashSet<>();
    private static boolean watchSeededReq, watchSeededPresent, watchSeededDeclined, watchSeededResult, watchSeededBattle;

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
            prefs(c).edit()
                .putString("prefs", prefs.toString())
                .putLong("raidAt", o.optLong("raidAt", 0L))
                .putLong("dailyAt", o.optLong("dailyAt", 0L))
                .putLong("giftcardAt", o.optLong("giftcardAt", 0L))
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

    public static void onAlarm(Context c, String cat) {
        if (!PushCats.known(cat)) return;
        String key = cat + "At";
        prefs(c).edit().putLong(key, 0L).apply();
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

    /** While the activity is paused the normal friends listeners are dropped. Keep a slim watch so social alerts still fire if the process stays alive. */
    public static void startSocialWatch() {
        if (app == null || !anySocialOn(app)) return;
        FirebaseUser u = FirebaseAuth.getInstance().getCurrentUser();
        if (u == null) return;
        stopSocialWatch();
        final String uid = u.getUid();
        FirebaseFirestore db = FirebaseFirestore.getInstance();
        watchRegs.add(db.collection("requests").whereEqualTo("toUid", uid).whereEqualTo("status", "pending")
            .addSnapshotListener((snap, err) -> {
                if (err != null || snap == null) return;
                boolean seed = !watchSeededReq;
                watchSeededReq = true;
                for (DocumentChange ch : snap.getDocumentChanges()) {
                    if (ch.getType() != DocumentChange.Type.ADDED) continue;
                    QueryDocumentSnapshot d = ch.getDocument();
                    String id = d.getId();
                    if (!seenRequests.add(id) || seed) continue;
                    notifyRequest(d);
                }
            }));
        watchRegs.add(db.collection("presents").whereEqualTo("toUid", uid)
            .addSnapshotListener((snap, err) -> {
                if (err != null || snap == null) return;
                boolean seed = !watchSeededPresent;
                watchSeededPresent = true;
                for (DocumentChange ch : snap.getDocumentChanges()) {
                    if (ch.getType() != DocumentChange.Type.ADDED) continue;
                    String id = ch.getDocument().getId();
                    if (!seenPresents.add(id) || seed) continue;
                    String name = ch.getDocument().getString("fromName");
                    boolean xmasSeason = java.util.Calendar.getInstance().get(java.util.Calendar.MONTH) == java.util.Calendar.DECEMBER;
                    if (xmasSeason) show(app, "gifts", "Present received", (name == null ? "A friend" : name) + " sent you a present.");
                    else show(app, "gifts", "Care package received", (name == null ? "A friend" : name) + " sent you a care package.");
                }
            }));
        watchRegs.add(db.collection("requests").whereEqualTo("fromUid", uid).whereEqualTo("status", "declined")
            .addSnapshotListener((snap, err) -> {
                if (err != null || snap == null) return;
                boolean seed = !watchSeededDeclined;
                watchSeededDeclined = true;
                for (DocumentChange ch : snap.getDocumentChanges()) {
                    if (ch.getType() != DocumentChange.Type.ADDED && ch.getType() != DocumentChange.Type.MODIFIED) continue;
                    QueryDocumentSnapshot d = ch.getDocument();
                    if (!"trade".equals(d.getString("type"))) continue;
                    String id = d.getId();
                    if (!seenDeclined.add(id) || seed) continue;
                    String name = d.getString("toName");
                    show(app, "trades", "Trade declined", (name == null ? "Your friend" : name) + " declined your trade.");
                }
            }));
        watchRegs.add(db.collection("tradeResults").document(uid).collection("items")
            .addSnapshotListener((snap, err) -> {
                if (err != null || snap == null) return;
                boolean seed = !watchSeededResult;
                watchSeededResult = true;
                for (DocumentChange ch : snap.getDocumentChanges()) {
                    if (ch.getType() != DocumentChange.Type.ADDED) continue;
                    String id = ch.getDocument().getId();
                    if (!seenResults.add(id) || seed) continue;
                    boolean gift = Boolean.TRUE.equals(ch.getDocument().getBoolean("gift"));
                    String name = ch.getDocument().getString("friendName");
                    if (gift) show(app, "gifts", "Gift received", (name == null ? "A friend" : name) + " sent you a drone gift.");
                    else show(app, "trades", "Trade update", (name == null ? "A friend" : name) + " answered your trade.");
                }
            }));
        watchRegs.add(db.collection("battleResults").whereEqualTo("toUid", uid)
            .addSnapshotListener((snap, err) -> {
                if (err != null || snap == null) return;
                boolean seed = !watchSeededBattle;
                watchSeededBattle = true;
                for (DocumentChange ch : snap.getDocumentChanges()) {
                    if (ch.getType() != DocumentChange.Type.ADDED) continue;
                    String id = ch.getDocument().getId();
                    if (!seenBattles.add(id) || seed) continue;
                    String name = ch.getDocument().getString("fromName");
                    boolean won = Boolean.TRUE.equals(ch.getDocument().getBoolean("won"));
                    show(app, "battles", "Friend battle", won
                        ? ((name == null ? "A friend" : name) + " beat your team.")
                        : ("Your team held against " + (name == null ? "a friend" : name) + "."));
                }
            }));
    }

    private static void notifyRequest(QueryDocumentSnapshot d) {
        String type = d.getString("type");
        String name = d.getString("fromName");
        if (name == null || name.isEmpty()) name = "A pilot";
        if ("trade".equals(type)) {
            boolean gift = false;
            boolean counter = false;
            Object payload = d.get("payload");
            if (payload instanceof java.util.Map) {
                Object g = ((java.util.Map<?, ?>) payload).get("gift");
                Object c = ((java.util.Map<?, ?>) payload).get("counter");
                gift = Boolean.TRUE.equals(g);
                counter = Boolean.TRUE.equals(c) || (c instanceof java.util.Map);
            }
            if (gift) show(app, "gifts", "Drone gift", name + " is gifting you a drone.");
            else if (counter) show(app, "trades", "Trade reply", name + " replied to your trade.");
            else show(app, "trades", "Trade request", name + " sent you a trade request.");
        } else {
            show(app, "friends", "Friend request", name + " sent you a friend request.");
        }
    }

    public static void stopSocialWatch() {
        for (ListenerRegistration r : watchRegs) {
            try { r.remove(); } catch (Exception ignored) { }
        }
        watchRegs.clear();
        watchSeededReq = watchSeededPresent = watchSeededDeclined = watchSeededResult = watchSeededBattle = false;
    }

    public static void handleRemote(Context c, java.util.Map<String, String> data, String title, String body) {
        if (data == null) return;
        String cat = data.get("cat");
        if (!PushCats.known(cat)) return;
        if (foreground) return;
        // The paused-process Firestore watch already covers social events while the activity is alive.
        if (!watchRegs.isEmpty()) return;
        String t = title != null && !title.isEmpty() ? title : data.get("title");
        String b = body != null && !body.isEmpty() ? body : data.get("body");
        if (t == null || t.isEmpty()) t = PushCats.channelName(cat);
        if (b == null) b = "";
        show(c, cat, t, b);
    }
}
