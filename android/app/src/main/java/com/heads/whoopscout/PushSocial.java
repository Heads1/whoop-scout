package com.heads.whoopscout;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;

import com.google.android.gms.tasks.Tasks;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.Query;
import com.google.firebase.firestore.QuerySnapshot;
import com.google.firebase.firestore.Source;

import org.json.JSONArray;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * Native checks for social notifications while the app is closed.
 * Works on the current Firebase plan without Cloud Functions. FCM remains supported.
 */
public final class PushSocial {
    private static final String TAG = "WhoopScoutPush";
    static final int PERIODIC_JOB = 71990;
    static final int BASELINE_JOB = 71991;
    static final String[] KINDS = { "request", "present", "declined", "result", "battle" };

    private PushSocial() {}

    static SharedPreferences store(Context c) {
        return c.getSharedPreferences("ws_push_social", Context.MODE_PRIVATE);
    }

    static String signedIn() {
        try {
            FirebaseUser u = FirebaseAuth.getInstance().getCurrentUser();
            return u == null ? null : u.getUid();
        } catch (Exception e) { return null; }
    }

    static synchronized void schedule(Context c) {
        try {
            JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (js == null) return;
            if (!PushNotify.anySocialOn(c)) {
                js.cancel(PERIODIC_JOB);
                js.cancel(BASELINE_JOB);
                return;
            }
            boolean periodic = false, baseline = false;
            for (JobInfo j : js.getAllPendingJobs()) {
                if (j.getId() == PERIODIC_JOB) periodic = true;
                if (j.getId() == BASELINE_JOB) baseline = true;
            }
            // Do not replace an existing periodic job on every save: that would keep postponing it.
            if (!periodic) {
                js.schedule(new JobInfo.Builder(PERIODIC_JOB, new ComponentName(c, PushSocialJob.class))
                        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                        .setPersisted(true)
                        .setPeriodic(15L * 60L * 1000L)
                        .build());
            }
            String uid = signedIn();
            if (uid != null && !hasAllBaselines(c, uid) && !baseline) {
                js.schedule(new JobInfo.Builder(BASELINE_JOB, new ComponentName(c, PushSocialJob.class))
                        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                        .setPersisted(true)
                        .build());
            }
        } catch (Exception e) {
            Log.w(TAG, "social schedule", e);
        }
    }

    private static boolean hasAllBaselines(Context c, String uid) {
        SharedPreferences p = store(c);
        for (String k : KINDS) if (!p.contains(uid + "/" + k)) return false;
        return true;
    }

    private static Set<String> read(Context c, String uid, String kind) {
        String raw = store(c).getString(uid + "/" + kind, null);
        if (raw == null) return null;
        Set<String> out = new HashSet<>();
        try {
            JSONArray a = new JSONArray(raw);
            for (int i = 0; i < a.length(); i++) out.add(a.getString(i));
        } catch (Exception e) { return null; }
        return out;
    }

    private static void write(Context c, String uid, String kind, Set<String> ids) {
        JSONArray a = new JSONArray();
        for (String id : ids) a.put(id);
        store(c).edit().putString(uid + "/" + kind, a.toString()).commit();
    }

    /** Current documents become the baseline: everything already present was available in the game. */
    static synchronized void baseline(Context c, String uid, String kind, List<? extends DocumentSnapshot> docs) {
        if (uid == null) return;
        Set<String> ids = new HashSet<>();
        for (DocumentSnapshot d : docs) ids.add(d.getId());
        write(c, uid, kind, ids);
    }

    /** Returns true the first time this event is recorded. */
    static synchronized boolean mark(Context c, String uid, String kind, String id) {
        if (uid == null || id == null || id.isEmpty()) return true;
        Set<String> ids = read(c, uid, kind);
        if (ids == null) ids = new HashSet<>();
        if (!ids.add(id)) return false;
        write(c, uid, kind, ids);
        return true;
    }

    static Query query(FirebaseFirestore db, String uid, String kind) {
        switch (kind) {
            case "request": return db.collection("requests").whereEqualTo("toUid", uid).whereEqualTo("status", "pending");
            case "present": return db.collection("presents").whereEqualTo("toUid", uid);
            case "declined": return db.collection("requests").whereEqualTo("fromUid", uid).whereEqualTo("status", "declined");
            case "result": return db.collection("tradeResults").document(uid).collection("items");
            case "battle": return db.collection("battleResults").whereEqualTo("toUid", uid);
            default: throw new IllegalArgumentException(kind);
        }
    }

    private static final Object RUN = new Object();

    static void poll(Context c) {
        synchronized (RUN) {
            final String uid = signedIn();
            if (uid == null || !PushNotify.anySocialOn(c)) return;
            FirebaseFirestore db = FirebaseFirestore.getInstance();
            long deadline = System.currentTimeMillis() + 20000L;
            for (String kind : KINDS) {
                long left = deadline - System.currentTimeMillis();
                if (left <= 0) break;
                try {
                    QuerySnapshot s = Tasks.await(query(db, uid, kind).get(Source.SERVER), left, TimeUnit.MILLISECONDS);
                    if (!uid.equals(signedIn())) return;
                    synchronized (PushSocial.class) {
                        Set<String> old = read(c, uid, kind);
                        Set<String> current = new HashSet<>();
                        for (DocumentSnapshot d : s.getDocuments()) current.add(d.getId());
                        write(c, uid, kind, current);
                        if (old == null || PushNotify.isForeground()) continue;
                        for (DocumentSnapshot d : s.getDocuments()) {
                            if (!old.contains(d.getId())) notifyDoc(c, kind, d);
                        }
                    }
                } catch (Exception e) {
                    Log.w(TAG, "social poll " + kind, e);
                }
            }
        }
    }

    private static String str(DocumentSnapshot d, String key, String fallback) {
        Object v = d.get(key);
        return v instanceof String && !((String) v).isEmpty() ? (String) v : fallback;
    }

    static void notifyDoc(Context c, String kind, DocumentSnapshot d) {
        if ("request".equals(kind)) {
            String name = str(d, "fromName", "A pilot");
            if ("trade".equals(str(d, "type", ""))) {
                Object payload = d.get("payload");
                boolean gift = false, counter = false;
                if (payload instanceof java.util.Map) {
                    Object g = ((java.util.Map<?, ?>) payload).get("gift");
                    Object ct = ((java.util.Map<?, ?>) payload).get("counter");
                    gift = Boolean.TRUE.equals(g);
                    counter = Boolean.TRUE.equals(ct) || ct instanceof java.util.Map;
                }
                if (gift) PushNotify.show(c, "gifts", "Drone gift", name + " is gifting you a drone.");
                else if (counter) PushNotify.show(c, "trades", "Trade reply", name + " replied to your trade.");
                else PushNotify.show(c, "trades", "Trade request", name + " sent you a trade request.");
            } else {
                PushNotify.show(c, "friends", "Friend request", name + " sent you a friend request.");
            }
        } else if ("present".equals(kind)) {
            String name = str(d, "fromName", "A friend");
            boolean december = java.util.Calendar.getInstance().get(java.util.Calendar.MONTH) == java.util.Calendar.DECEMBER;
            if (december) PushNotify.show(c, "gifts", "Present received", name + " sent you a present.");
            else PushNotify.show(c, "gifts", "Care package received", name + " sent you a care package.");
        } else if ("declined".equals(kind)) {
            if (!"trade".equals(str(d, "type", ""))) return;
            PushNotify.show(c, "trades", "Trade declined", str(d, "toName", "Your friend") + " declined your trade.");
        } else if ("result".equals(kind)) {
            String name = str(d, "friendName", "A friend");
            if (Boolean.TRUE.equals(d.get("gift"))) PushNotify.show(c, "gifts", "Gift received", name + " sent you a drone gift.");
            else PushNotify.show(c, "trades", "Trade update", name + " answered your trade.");
        } else if ("battle".equals(kind)) {
            String name = str(d, "fromName", "A friend");
            boolean won = Boolean.TRUE.equals(d.get("won"));
            PushNotify.show(c, "battles", "Friend battle", won ? name + " beat your team." : "Your team held against " + name + ".");
        }
    }

    /** Called by the live listener while the process remains in the background. */
    static synchronized void liveEvent(Context c, String uid, String kind, DocumentSnapshot d) {
        if (PushNotify.isForeground()) return;
        // If there is no baseline yet, record this event but do not create a partial baseline that would
        // make every other existing document look new.
        if (uid != null && store(c).contains(uid + "/" + kind)) {
            if (!mark(c, uid, kind, d.getId())) return;
        }
        notifyDoc(c, kind, d);
    }
}
