package com.heads.whoopscout;

import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import com.google.firebase.Timestamp;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FieldValue;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.ListenerRegistration;
import com.google.firebase.firestore.Query;
import com.google.firebase.firestore.QueryDocumentSnapshot;
import com.google.firebase.firestore.SetOptions;
import com.google.firebase.firestore.Source;
import com.google.firebase.firestore.QuerySnapshot;
import com.google.firebase.firestore.WriteBatch;
import com.google.firebase.functions.FirebaseFunctions;
import com.google.firebase.functions.HttpsCallableResult;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.Executor;

/**
 * Friends list + requests on Firestore (profiles, handles, friendCodes, requests, friends, blocks).
 * Results are pushed to the WebView:
 *   window.onNativeFriendsUpdate(json)
 *   window.onNativeFriendsResult(opId, ok, json)
 *   window.onNativeFriendsError(code, message)
 */
public class FriendsCloud {
    private static final String TAG = "WhoopScoutFriends";
    private static final String ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final AuthCloud.Js js;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Executor mainExec = new Executor() { @Override public void execute(Runnable r) { main.post(r); } };
    private FirebaseFirestore db;
    private ListenerRegistration reqReg, friendReg, outReg, resultsReg, declinedReg, presentsReg, presentSentReg;
    private ListenerRegistration battleSentReg, battleResultsReg;            // friend battles
    private final JSONObject battleSentAt = new JSONObject();             // friendUid -> my last REWARDED battle claim (server time, ms)
    private final List<JSONObject> battleResults = new ArrayList<>();     // results of rewarded battles friends fought against my team
    private final Map<String, Timestamp> battleClaims = new HashMap<>();  // friendUid -> exact server time of my current claim
    private boolean battleLoaded;
    private JSONObject lastProfile = new JSONObject();
    private final List<JSONObject> friends = new ArrayList<>();
    // Friends-list perf: public profile fields (name, level, look, photo, handle, lastSeen) are remembered per friend,
    // so a list refresh never blanks a friend's outfit and unchanged friends are not re-read. Profile reads are batched
    // into one update to the page instead of one update per friend.
    private final Map<String, JSONObject> profileCache = new HashMap<>();
    private final Map<String, Long> profileFetchedAt = new HashMap<>();
    private String profileCacheOwner = null;
    private int hydrateOutstanding = 0;
    private boolean hydrateChanged = false;
    private boolean emitScheduled = false;
    private static final long EMIT_COALESCE_MS = 150;
    private static final long PROFILE_FRESH_MS = 30000;
    private final Runnable flushEmit = new Runnable() { @Override public void run() { emitScheduled = false; emitUpdate(); } };
    private final List<JSONObject> requests = new ArrayList<>();
    private final List<JSONObject> outgoingTrades = new ArrayList<>();
    private final List<JSONObject> completedTrades = new ArrayList<>();
    private final List<JSONObject> declinedTrades = new ArrayList<>();   // 1.0.3: trades I sent that the other side declined
    private final List<JSONObject> presents = new ArrayList<>();         // Xmas update A: daily friend presents waiting for me
    private final JSONObject presentSentAt = new JSONObject();           // friendUid -> when I last sent them a present (server time, ms)
    private boolean presentsLoaded;
    private boolean declinedLoaded;
    private boolean friendsLoaded;
    private boolean requestsLoaded;
    private boolean outgoingLoaded;
    private boolean resultsLoaded;
    private String status = "unavailable";
    private FirebaseFunctions functions;
    // Keep in sync with D.TRADING.expireDays.
    private static final long TRADE_EXPIRE_DAYS = 7;

    FriendsCloud(AuthCloud.Js js) {
        this.js = js;
        try { db = FirebaseFirestore.getInstance(); } catch (Exception e) {
            Log.e(TAG, "Firestore init failed", e);
        }
        try { functions = FirebaseFunctions.getInstance(); } catch (Exception e) {
            Log.e(TAG, "Functions init failed", e);
        }
    }

    private FirebaseUser user() {
        try { return FirebaseAuth.getInstance().getCurrentUser(); } catch (Exception e) { return null; }
    }

    private static String q(String s) { return s == null ? "null" : JSONObject.quote(s); }

    private void emitError(String code, String msg) {
        js.run("window.onNativeFriendsError && window.onNativeFriendsError(" + q(code) + "," + q(msg) + ")");
    }

    private void emitResult(String opId, boolean ok, JSONObject payload) {
        String body = payload == null ? "{}" : payload.toString();
        js.run("window.onNativeFriendsResult && window.onNativeFriendsResult(" + q(opId) + "," + (ok ? "true" : "false") + "," + q(body) + ")");
    }

    // At most one update per EMIT_COALESCE_MS for bursts (profile reads); other callers still use emitUpdate() directly.
    private void emitUpdateSoon() {
        if (emitScheduled) return;
        emitScheduled = true;
        main.postDelayed(flushEmit, EMIT_COALESCE_MS);
    }

    private void emitUpdate() {
        if (emitScheduled) { main.removeCallbacks(flushEmit); emitScheduled = false; }
        try {
            JSONObject o = new JSONObject();
            o.put("status", status);
            o.put("profile", lastProfile);
            JSONArray fr = new JSONArray();
            for (JSONObject f : friends) fr.put(f);
            JSONArray rq = new JSONArray();
            for (JSONObject r : requests) rq.put(r);
            o.put("friends", fr);
            o.put("requests", rq);
            o.put("friendsLoaded", friendsLoaded);
            o.put("listsLoaded", friendsLoaded && requestsLoaded);
            JSONArray out = new JSONArray();
            for (JSONObject r : outgoingTrades) out.put(r);
            o.put("outgoingTrades", out);
            JSONArray done = new JSONArray();
            for (JSONObject r : completedTrades) done.put(r);
            o.put("completedTrades", done);
            JSONArray dec = new JSONArray();
            for (JSONObject r : declinedTrades) dec.put(r);
            o.put("declinedTrades", dec);
            o.put("declinedLoaded", declinedLoaded);
            JSONArray pr = new JSONArray();
            for (JSONObject x : presents) pr.put(x);
            o.put("presents", pr);
            o.put("presentsLoaded", presentsLoaded);
            o.put("presentSentAt", presentSentAt);
            o.put("battleSentAt", battleSentAt);
            JSONArray br = new JSONArray();
            for (JSONObject x : battleResults) br.put(x);
            o.put("battleResults", br);
            o.put("battleLoaded", battleLoaded);
            js.run("window.onNativeFriendsUpdate && window.onNativeFriendsUpdate(" + q(o.toString()) + ")");
        } catch (Exception e) {
            Log.w(TAG, "emitUpdate", e);
        }
    }

    void start(String profileJson) {
        FirebaseUser u = user();
        if (u == null || db == null) {
            status = "unavailable";
            emitError("unavailable", "Friends is not available right now. Sign in and try again.");
            emitUpdate();
            return;
        }
        try { if (profileJson != null && profileJson.length() > 0) lastProfile = new JSONObject(profileJson); } catch (Exception ignored) { }
        try {
            lastProfile.put("uid", u.getUid());
            if (!lastProfile.has("name") || lastProfile.optString("name").isEmpty()) {
                lastProfile.put("name", u.getDisplayName() == null ? "Pilot" : u.getDisplayName());
            }
        } catch (Exception ignored) { }
        friendsLoaded = false;
        requestsLoaded = false;
        outgoingLoaded = false;
        resultsLoaded = false;
        declinedLoaded = false;
        status = "loading";
        if (profileCacheOwner == null || !profileCacheOwner.equals(u.getUid())) {   // different account: forget the other one's friends
            profileCache.clear();
            profileFetchedAt.clear();
            profileCacheOwner = u.getUid();
        }
        ensureProfileAndCode(u.getUid());
        pausedUid = null;
        removeListeners();
        listen(u.getUid());
        emitUpdate();
    }

    void stop() {
        pausedUid = null;
        removeListeners();
    }

    private void removeListeners() {
        if (reqReg != null) { reqReg.remove(); reqReg = null; }
        if (friendReg != null) { friendReg.remove(); friendReg = null; }
        if (outReg != null) { outReg.remove(); outReg = null; }
        if (resultsReg != null) { resultsReg.remove(); resultsReg = null; }
        if (declinedReg != null) { declinedReg.remove(); declinedReg = null; }
        if (presentsReg != null) { presentsReg.remove(); presentsReg = null; }
        if (presentSentReg != null) { presentSentReg.remove(); presentSentReg = null; }
        if (battleSentReg != null) { battleSentReg.remove(); battleSentReg = null; }
        if (battleResultsReg != null) { battleResultsReg.remove(); battleResultsReg = null; }
    }

    // t488 perf: while the app is in the background, drop the four live Firestore listeners (they kept a network
    // stream open). The last lists stay in memory, so the game shows the same friends/requests; on resume the
    // listeners re-attach and deliver anything that arrived meanwhile, which drives the usual banners.
    private String pausedUid = null;

    void pause() {
        if (reqReg == null && friendReg == null && outReg == null && resultsReg == null && declinedReg == null && presentsReg == null && presentSentReg == null
            && battleSentReg == null && battleResultsReg == null) return;
        FirebaseUser u = user();
        pausedUid = u == null ? null : u.getUid();
        removeListeners();
    }

    void resume() {
        String uid = pausedUid;
        pausedUid = null;
        if (uid == null || db == null) return;
        FirebaseUser u = user();
        if (u == null || !uid.equals(u.getUid())) return;   // signed out / switched while away: start() handles it
        if (reqReg != null || friendReg != null || outReg != null || resultsReg != null || declinedReg != null || presentsReg != null || presentSentReg != null
            || battleSentReg != null || battleResultsReg != null) return;
        listen(uid);
    }

    private String newCode() {
        StringBuilder sb = new StringBuilder("WS-");
        java.util.Random r = new java.util.Random();
        for (int i = 0; i < 6; i++) sb.append(ALPH.charAt(r.nextInt(ALPH.length())));
        return sb.toString();
    }

    private Map<String, Object> profileMap(String uid, String code) {
        Map<String, Object> m = new HashMap<>();
        m.put("uid", uid);
        m.put("displayName", lastProfile.optString("name", "Pilot"));
        m.put("handle", lastProfile.optString("handle", ""));
        m.put("handleKey", lastProfile.optString("handle", "").trim().toLowerCase(Locale.US));
        if (code != null) m.put("friendCode", code);
        m.put("level", lastProfile.optInt("level", 1));
        m.put("lastSeenAtMs", System.currentTimeMillis());
        m.put("photo", lastProfile.optString("photo", ""));
        m.put("updatedAtMs", System.currentTimeMillis());
        return m;
    }

    private void ensureProfileAndCode(final String uid) {
        final DocumentReference pref = db.collection("profiles").document(uid);
        pref.get().addOnSuccessListener(mainExec, snap -> {
            String code = snap.exists() ? snap.getString("friendCode") : null;
            if (code != null && !code.isEmpty()) {
                try { lastProfile.put("code", code); lastProfile.put("handle", snap.getString("handle")); } catch (Exception ignored) { }
                pref.set(profileMap(uid, code), SetOptions.merge());
                emitUpdate();
                return;
            }
            assignCode(uid, 0);
        }).addOnFailureListener(mainExec, e -> {
            Log.w(TAG, "profile load", e);
            status = "offline";
            emitError("offline", "Friends needs an internet connection. Your friends list will show up when you are back online.");
            emitUpdate();
        });
    }

    private void assignCode(final String uid, final int attempt) {
        if (attempt > 6) { emitUpdate(); return; }
        final String code = newCode();
        final DocumentReference cref = db.collection("friendCodes").document(code);
        final DocumentReference pref = db.collection("profiles").document(uid);
        db.runTransaction(tx -> {
            DocumentSnapshot c = tx.get(cref);
            if (c.exists()) throw new RuntimeException("collision");
            Map<String, Object> cm = new HashMap<>();
            cm.put("uid", uid);
            cm.put("createdAt", FieldValue.serverTimestamp());
            tx.set(cref, cm);
            tx.set(pref, profileMap(uid, code), SetOptions.merge());
            return code;
        }).addOnSuccessListener(mainExec, c -> {
            try { lastProfile.put("code", c); } catch (Exception ignored) { }
            emitUpdate();
        }).addOnFailureListener(mainExec, e -> {
            if (String.valueOf(e.getMessage()).contains("collision")) assignCode(uid, attempt + 1);
            else {
                Log.w(TAG, "assignCode", e);
                emitUpdate();
            }
        });
    }

    private void maybeMarkReady() {
        if (friendsLoaded && requestsLoaded && outgoingLoaded && resultsLoaded
                && !"offline".equals(status) && !"unavailable".equals(status)) {
            status = "ready";
        }
    }

    private void listen(String uid) {
        if (reqReg != null) reqReg.remove();
        if (friendReg != null) friendReg.remove();
        reqReg = db.collection("requests")
            .whereEqualTo("toUid", uid)
            .whereEqualTo("status", "pending")
            .addSnapshotListener(mainExec, (snap, err) -> {
                if (err != null) {
                    Log.w(TAG, "requests listen", err);
                    requestsLoaded = true;
                    maybeMarkReady();
                    emitUpdate();
                    return;
                }
                requests.clear();
                if (snap != null) {
                    for (QueryDocumentSnapshot d : snap) {
                        JSONObject r = requestJson(d);
                        if (maybeDeleteExpired(d, r)) continue;
                        requests.add(r);
                    }
                }
                requestsLoaded = true;
                maybeMarkReady();
                emitUpdate();
            });
        friendReg = db.collection("friends").document(uid).collection("list")
            .addSnapshotListener(mainExec, (snap, err) -> {
                if (err != null) {
                    Log.w(TAG, "friends listen", err);
                    friendsLoaded = true;
                    maybeMarkReady();
                    emitUpdate();
                    return;
                }
                friends.clear();
                if (snap != null) {
                    final List<String> uids = new ArrayList<>();
                    for (QueryDocumentSnapshot d : snap) {
                        uids.add(d.getId());
                        JSONObject f = friendJson(d);
                        applyCachedProfile(f);   // keep the outfit/name we already know, so nothing flashes blank
                        friends.add(f);
                    }
                    hydrateFriends(uids, false);   // only friends we have never read; known ones are kept
                }
                friendsLoaded = true;
                maybeMarkReady();
                emitUpdate();
            });
        outReg = db.collection("requests")
            .whereEqualTo("fromUid", uid)
            .whereEqualTo("status", "pending")
            .addSnapshotListener(mainExec, (snap, err) -> {
                if (err != null) {
                    Log.w(TAG, "outgoing listen", err);
                    outgoingLoaded = true;
                    maybeMarkReady();
                    emitUpdate();
                    return;
                }
                outgoingTrades.clear();
                if (snap != null) {
                    for (QueryDocumentSnapshot d : snap) {
                        JSONObject r = requestJson(d);
                        if (maybeDeleteExpired(d, r)) continue;
                        if ("trade".equals(r.optString("type"))) outgoingTrades.add(r);
                    }
                }
                outgoingLoaded = true;
                maybeMarkReady();
                emitUpdate();
            });
        resultsReg = db.collection("tradeResults").document(uid).collection("items")
            .addSnapshotListener(mainExec, (snap, err) -> {
                if (err != null) {
                    Log.w(TAG, "tradeResults listen", err);
                    resultsLoaded = true;
                    maybeMarkReady();
                    emitUpdate();
                    return;
                }
                completedTrades.clear();
                if (snap != null) {
                    for (QueryDocumentSnapshot d : snap) completedTrades.add(resultJson(d));
                }
                resultsLoaded = true;
                maybeMarkReady();
                emitUpdate();
            });
        // 1.0.3: trades I sent (an offer, or my reply) that the other side declined. Same query shape as the pending one.
        if (declinedReg != null) declinedReg.remove();
        declinedReg = db.collection("requests")
            .whereEqualTo("fromUid", uid)
            .whereEqualTo("status", "declined")
            .addSnapshotListener(mainExec, (snap, err) -> {
                if (err != null) {
                    Log.w(TAG, "declined listen", err);
                    declinedLoaded = true;
                    emitUpdate();
                    return;
                }
                declinedTrades.clear();
                if (snap != null) {
                    for (QueryDocumentSnapshot d : snap) {
                        JSONObject r = requestJson(d);
                        if ("trade".equals(r.optString("type"))) declinedTrades.add(r);
                    }
                }
                declinedLoaded = true;
                emitUpdate();
            });
        // Xmas update A: presents sent to me, and when I last sent each friend one (the server-checked 24 h cooldown).
        if (presentsReg != null) presentsReg.remove();
        presentsReg = db.collection("presents").whereEqualTo("toUid", uid)
            .addSnapshotListener(mainExec, (snap, err) -> {
                if (err != null) { Log.w(TAG, "presents listen", err); presentsLoaded = true; emitUpdate(); return; }
                presents.clear();
                if (snap != null) {
                    for (QueryDocumentSnapshot d : snap) {
                        try {
                            JSONObject x = new JSONObject();
                            x.put("id", d.getId());
                            x.put("fromUid", d.getString("fromUid"));
                            x.put("fromName", d.getString("fromName") == null ? "A friend" : d.getString("fromName"));
                            Timestamp ts = d.getTimestamp("createdAt");
                            x.put("createdAtMs", ts != null ? ts.toDate().getTime() : (d.getLong("createdAtMs") == null ? 0L : d.getLong("createdAtMs")));
                            presents.add(x);
                        } catch (Exception ignored) { }
                    }
                }
                presentsLoaded = true;
                emitUpdate();
            });
        if (presentSentReg != null) presentSentReg.remove();
        presentSentReg = db.collection("presentSent").document(uid).collection("to")
            .addSnapshotListener(mainExec, (snap, err) -> {
                if (err != null) { Log.w(TAG, "presentSent listen", err); return; }
                if (snap != null) {
                    for (QueryDocumentSnapshot d : snap) {
                        Timestamp ts = d.getTimestamp("lastAt");
                        if (ts != null) { try { presentSentAt.put(d.getId(), ts.toDate().getTime()); } catch (Exception ignored) { } }
                    }
                }
                emitUpdate();
            });
        // Friend battles: when I last claimed a rewarded battle with each friend (battleSent, server-checked 24 h), and the
        // results of rewarded battles friends fought against my team. Before the rules are deployed both just fail quietly.
        if (battleSentReg != null) battleSentReg.remove();
        battleSentReg = db.collection("battleSent").document(uid).collection("to")
            .addSnapshotListener(mainExec, (snap, err) -> {
                if (err != null) { Log.w(TAG, "battleSent listen", err); return; }
                if (snap != null) {
                    for (QueryDocumentSnapshot d : snap) {
                        Timestamp ts = d.getTimestamp("lastAt");
                        if (ts != null) { try { battleSentAt.put(d.getId(), ts.toDate().getTime()); } catch (Exception ignored) { } }
                    }
                }
                emitUpdate();
            });
        if (battleResultsReg != null) battleResultsReg.remove();
        battleResultsReg = db.collection("battleResults").whereEqualTo("toUid", uid)
            .addSnapshotListener(mainExec, (snap, err) -> {
                if (err != null) { Log.w(TAG, "battleResults listen", err); battleLoaded = true; emitUpdate(); return; }
                battleResults.clear();
                if (snap != null) {
                    for (QueryDocumentSnapshot d : snap) {
                        try {
                            JSONObject x = new JSONObject();
                            x.put("id", d.getId());
                            x.put("fromUid", d.getString("fromUid"));
                            x.put("fromName", d.getString("fromName") == null ? "A friend" : d.getString("fromName"));
                            x.put("won", Boolean.TRUE.equals(d.getBoolean("won")));
                            Timestamp ts = d.getTimestamp("createdAt");
                            x.put("createdAtMs", ts != null ? ts.toDate().getTime() : 0L);
                            battleResults.add(x);
                        } catch (Exception ignored) { }
                    }
                }
                battleLoaded = true;
                emitUpdate();
            });
    }

    private static boolean denied(Exception e) {
        String m = String.valueOf(e == null ? "" : e.getMessage());
        return m.contains("PERMISSION_DENIED") || m.contains("permission");
    }

    // Friend battles: battleTeam/{me} is the snapshot friends fight (species, nickname, sex, rarity, IVs, look flags of my
    // 3 Battle Team whoops, plus my level). No stats: the other phone rebuilds them. Only I can write it; friends read it.
    void battleTeamSave(final String opId, String json) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Friend battles need an internet connection."); return; }
        try {
            JSONObject o = new JSONObject(json == null || json.isEmpty() ? "{}" : json);
            JSONArray team = o.optJSONArray("team");
            List<Object> list = new ArrayList<>();
            if (team != null) for (int i = 0; i < team.length() && i < 3; i++) { JSONObject d = team.optJSONObject(i); if (d != null) list.add(jsonToMap(d)); }
            Map<String, Object> m = new HashMap<>();
            m.put("uid", u.getUid());
            m.put("v", 1L);
            m.put("level", Math.max(1L, Math.min(90L, o.optLong("level", 1))));
            m.put("team", list);
            m.put("updatedAt", FieldValue.serverTimestamp());
            db.collection("battleTeam").document(u.getUid()).set(m)
                .addOnSuccessListener(mainExec, v -> {
                    JSONObject ok = new JSONObject();
                    try { ok.put("ok", true); } catch (Exception ignored) { }
                    emitResult(opId, true, ok);
                })
                .addOnFailureListener(mainExec, e -> fail(opId, denied(e) ? "rules" : "error", String.valueOf(e.getMessage())));
        } catch (Exception e) { fail(opId, "error", String.valueOf(e.getMessage())); }
    }

    // A friend's snapshot. PERMISSION_DENIED here means the battle rules are not deployed yet (reason "rules").
    void battleTeamGet(final String opId, final String friendUid) {
        if (user() == null || db == null || friendUid == null || friendUid.isEmpty()) { fail(opId, "unavailable", "Friend battles need an internet connection."); return; }
        db.collection("battleTeam").document(friendUid).get()
            .addOnSuccessListener(mainExec, snap -> {
                JSONObject o = new JSONObject();
                try {
                    o.put("ok", true);
                    o.put("exists", snap != null && snap.exists());
                    if (snap != null && snap.exists()) {
                        if (snap.get("level") != null) o.put("level", snap.getLong("level"));
                        Object team = snap.get("team");
                        o.put("team", team instanceof List ? valueToJson(team) : new JSONArray());
                        Timestamp ts = snap.getTimestamp("updatedAt");
                        if (ts != null) o.put("updatedAtMs", ts.toDate().getTime());
                    }
                } catch (Exception ignored) { }
                emitResult(opId, true, o);
            })
            .addOnFailureListener(mainExec, e -> {
                if (denied(e)) fail(opId, "rules", "Friend battles aren't switched on yet.");
                else fail(opId, "error", String.valueOf(e.getMessage()));
            });
    }

    // Claim today's REWARDED battle with a friend: battleSent/{me}/to/{friend}.lastAt = server time. The rules allow it once
    // per 24 h and only between friends (same pattern as presentSent). Denied = already used (reason "cooldown").
    void battleStart(final String opId, String json) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Friend battles need an internet connection."); return; }
        final String uid = u.getUid();
        String to;
        try { to = new JSONObject(json == null || json.isEmpty() ? "{}" : json).optString("toUid", ""); } catch (Exception e) { to = ""; }
        if (to.isEmpty() || to.equals(uid)) { fail(opId, "missing", "Pick a friend first."); return; }
        final String toUid = to;
        final DocumentReference ref = db.collection("battleSent").document(uid).collection("to").document(toUid);
        Map<String, Object> cd = new HashMap<>();
        cd.put("lastAt", FieldValue.serverTimestamp());
        cd.put("toUid", toUid);
        ref.set(cd).addOnSuccessListener(mainExec, v -> ref.get(Source.SERVER)
            .addOnSuccessListener(mainExec, snap -> {
                Timestamp ts = snap == null ? null : snap.getTimestamp("lastAt");
                long at = ts != null ? ts.toDate().getTime() : 0L;
                if (ts != null) battleClaims.put(toUid, ts); else battleClaims.remove(toUid);
                try { battleSentAt.put(toUid, at > 0 ? at : System.currentTimeMillis()); } catch (Exception ignored) { }
                JSONObject ok = new JSONObject();
                try { ok.put("ok", true); ok.put("claimAtMs", at); } catch (Exception ignored) { }
                emitResult(opId, true, ok);
                emitUpdate();
            })
            .addOnFailureListener(mainExec, e -> {   // claimed, but the exact time is unknown: still a rewarded battle, no notice
                battleClaims.remove(toUid);
                try { battleSentAt.put(toUid, System.currentTimeMillis()); } catch (Exception ignored) { }
                JSONObject ok = new JSONObject();
                try { ok.put("ok", true); ok.put("claimAtMs", 0L); } catch (Exception ignored) { }
                emitResult(opId, true, ok);
                emitUpdate();
            }))
        .addOnFailureListener(mainExec, e -> {
            if (denied(e)) fail(opId, "cooldown", "You already had today's rewarded battle with this friend.");
            else fail(opId, "error", String.valueOf(e.getMessage()));
        });
    }

    // The result of a rewarded battle, for the friend: battleResults/{me}_{friend}_{claimMs}. One per claim (the id and
    // claimAt must match my battleSent claim), only friends. The friend's game shows a notice and deletes it.
    void battleResult(final String opId, String json) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Friend battles need an internet connection."); return; }
        final String uid = u.getUid();
        try {
            JSONObject o = new JSONObject(json == null || json.isEmpty() ? "{}" : json);
            String toUid = o.optString("toUid", "");
            Timestamp claim = battleClaims.get(toUid);
            if (toUid.isEmpty() || claim == null) { fail(opId, "missing", "No rewarded battle to report."); return; }
            String fromName = lastProfile.optString("name", "Pilot");
            String toName = o.optString("toName", "");
            if (fromName.length() > 40) fromName = fromName.substring(0, 40);
            if (toName.length() > 40) toName = toName.substring(0, 40);
            Map<String, Object> m = new HashMap<>();
            m.put("fromUid", uid);
            m.put("toUid", toUid);
            m.put("fromName", fromName);
            m.put("toName", toName);
            m.put("won", o.optBoolean("won", false));
            m.put("claimAt", claim);
            m.put("createdAt", FieldValue.serverTimestamp());
            final String id = uid + "_" + toUid + "_" + claim.toDate().getTime();
            battleClaims.remove(toUid);
            db.collection("battleResults").document(id).set(m)
                .addOnSuccessListener(mainExec, v -> {
                    JSONObject ok = new JSONObject();
                    try { ok.put("ok", true); ok.put("id", id); } catch (Exception ignored) { }
                    emitResult(opId, true, ok);
                })
                .addOnFailureListener(mainExec, e -> fail(opId, denied(e) ? "rules" : "error", String.valueOf(e.getMessage())));
        } catch (Exception e) { fail(opId, "error", String.valueOf(e.getMessage())); }
    }

    void claimBattleResult(final String opId, final String id) {
        if (user() == null || db == null || id == null || id.isEmpty()) { fail(opId, "unavailable", "Friend battles are not available right now."); return; }
        db.collection("battleResults").document(id).delete()
            .addOnSuccessListener(mainExec, v -> {
                JSONObject ok = new JSONObject();
                try { ok.put("ok", true); } catch (Exception ignored) { }
                emitResult(opId, true, ok);
            })
            .addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
    }

    // Xmas update A: send one present to a friend. Two writes in one batch: presentSent/{me}/to/{friend}.lastAt and
    // presents/{id}. The rules only allow it when 24 h have passed since lastAt and we are friends, so it can't be spammed.
    // The reward is rolled on the receiver's phone from the present id; nothing valuable is in the document.
    void sendPresent(final String opId, String json) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Presents need an internet connection."); return; }
        final String uid = u.getUid();
        String to;
        try { to = new JSONObject(json == null || json.isEmpty() ? "{}" : json).optString("toUid", ""); } catch (Exception e) { to = ""; }
        if (to.isEmpty() || to.equals(uid)) { fail(opId, "missing", "Pick a friend first."); return; }
        final String toUid = to;
        WriteBatch b = db.batch();
        Map<String, Object> cd = new HashMap<>();
        cd.put("lastAt", FieldValue.serverTimestamp());
        cd.put("toUid", toUid);
        b.set(db.collection("presentSent").document(uid).collection("to").document(toUid), cd);
        DocumentReference pref = db.collection("presents").document();
        Map<String, Object> pm = new HashMap<>();
        pm.put("fromUid", uid);
        pm.put("toUid", toUid);
        pm.put("fromName", lastProfile.optString("name", "Pilot"));
        pm.put("createdAt", FieldValue.serverTimestamp());
        pm.put("createdAtMs", System.currentTimeMillis());
        b.set(pref, pm);
        b.commit().addOnSuccessListener(mainExec, v -> {
            try { presentSentAt.put(toUid, System.currentTimeMillis()); } catch (Exception ignored) { }
            JSONObject ok = new JSONObject();
            try { ok.put("ok", true); ok.put("presentId", pref.getId()); } catch (Exception ignored) { }
            emitResult(opId, true, ok);
            emitUpdate();
        }).addOnFailureListener(mainExec, e -> {
            String m = String.valueOf(e.getMessage());
            if (m.contains("PERMISSION_DENIED")) fail(opId, "cooldown", "You already sent this friend a present today. Try again later.");
            else fail(opId, "error", m);
        });
    }

    // Xmas update A: the receiver removes a present after adding its reward (the save remembers the id too).
    void claimPresent(final String opId, final String presentId) {
        FirebaseUser u = user();
        if (u == null || db == null || presentId == null || presentId.isEmpty()) { fail(opId, "unavailable", "Presents are not available right now."); return; }
        db.collection("presents").document(presentId).delete()
            .addOnSuccessListener(mainExec, v -> {
                JSONObject ok = new JSONObject();
                try { ok.put("ok", true); } catch (Exception ignored) { }
                emitResult(opId, true, ok);
            })
            .addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
    }

    // Fix #1: delete my own copy of a trade result once the game has applied it, so it can never replay.
    void ackResult(final String opId, final String tradeId) {
        FirebaseUser u = user();
        if (u == null || db == null || tradeId == null || tradeId.isEmpty()) { fail(opId, "unavailable", "Trading is not available right now."); return; }
        db.collection("tradeResults").document(u.getUid()).collection("items").document(tradeId).delete()
            .addOnSuccessListener(mainExec, v -> {
                JSONObject ok = new JSONObject();
                try { ok.put("ok", true); } catch (Exception ignored) { }
                emitResult(opId, true, ok);
            })
            .addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
    }

    // Copy the remembered public-profile fields onto a freshly built friend entry.
    private void applyCachedProfile(JSONObject f) {
        try {
            JSONObject c = profileCache.get(f.optString("uid"));
            if (c == null) return;
            java.util.Iterator<String> it = c.keys();
            while (it.hasNext()) { String k = it.next(); f.put(k, c.get(k)); }
        } catch (Exception ignored) { }
    }

    // Reads each friend's public profile once, all in parallel, and sends ONE update to the page when they have all
    // arrived (or one per 150 ms at most while they trickle in). force=false skips friends already read.
    private void hydrateFriends(List<String> uids, boolean force) {
        final long now = System.currentTimeMillis();
        final List<String> todo = new ArrayList<>();
        for (String id : uids) {
            if (id == null || id.isEmpty() || todo.contains(id)) continue;
            Long at = profileFetchedAt.get(id);
            if (at != null && (!force || now - at < PROFILE_FRESH_MS)) continue;
            todo.add(id);
        }
        if (todo.isEmpty()) return;
        hydrateOutstanding += todo.size();
        for (final String id : todo) {
            profileFetchedAt.put(id, now);   // also stops a second list refresh re-reading it while this read is in flight
            db.collection("profiles").document(id).get().addOnCompleteListener(mainExec, task -> {
                hydrateOutstanding = Math.max(0, hydrateOutstanding - 1);
                try {
                    if (task.isSuccessful() && task.getResult() != null && task.getResult().exists()) {
                        if (mergeProfile(id, task.getResult())) hydrateChanged = true;
                    } else if (!task.isSuccessful()) {
                        profileFetchedAt.remove(id);   // let the next refresh try again
                    }
                } catch (Exception ignored) { }
                if (hydrateOutstanding == 0) {
                    if (hydrateChanged) { hydrateChanged = false; emitUpdate(); }
                } else if (hydrateChanged) {
                    emitUpdateSoon();
                }
            });
        }
    }

    // Stores the profile's public fields and applies them to the current friend entry. Returns true if anything changed.
    private boolean mergeProfile(String id, DocumentSnapshot snap) {
        JSONObject c = profileCache.get(id);
        if (c == null) { c = new JSONObject(); profileCache.put(id, c); }
        boolean changed = false;
        try {
            JSONObject fresh = new JSONObject();
            if (snap.getString("displayName") != null) fresh.put("name", snap.getString("displayName"));
            if (snap.get("level") != null) { fresh.put("level", snap.getLong("level")); fresh.put("profileLevel", snap.getLong("level")); }
            if (snap.get("lastSeenAtMs") != null) fresh.put("lastSeenAtMs", snap.getLong("lastSeenAtMs"));
            if (snap.getString("photo") != null) fresh.put("photo", snap.getString("photo"));
            if (snap.getString("handle") != null) fresh.put("handle", snap.getString("handle"));
            // t477u: friend's published look (headshot + read-only Character screen)
            Object lk = snap.get("look");
            if (lk instanceof Map) fresh.put("look", mapToJson((Map<?, ?>) lk));
            java.util.Iterator<String> it = fresh.keys();
            while (it.hasNext()) {
                String k = it.next();
                Object nv = fresh.get(k);
                Object ov = c.opt(k);
                if (ov == null || !ov.toString().equals(nv.toString())) { c.put(k, nv); changed = true; }
            }
            if (changed) {
                for (JSONObject f : friends) {
                    if (id.equals(f.optString("uid"))) { applyCachedProfile(f); break; }
                }
            }
        } catch (Exception ignored) { }
        return changed;
    }

    private static JSONObject requestJson(QueryDocumentSnapshot d) {
        JSONObject o = new JSONObject();
        try {
            o.put("id", d.getId());
            o.put("type", d.getString("type") == null ? "friend" : d.getString("type"));
            o.put("fromUid", d.getString("fromUid"));
            o.put("toUid", d.getString("toUid"));
            o.put("fromName", d.getString("fromName") == null ? "Pilot" : d.getString("fromName"));
            o.put("fromLevel", d.get("fromLevel") == null ? 1 : d.getLong("fromLevel"));
            o.put("status", d.getString("status") == null ? "pending" : d.getString("status"));
            o.put("createdAtMs", createdAtMsOf(d));
            if (d.getString("toName") != null) o.put("toName", d.getString("toName"));
            Object payload = d.get("payload");
            if (payload instanceof Map) o.put("payload", mapToJson((Map<?, ?>) payload));
        } catch (Exception ignored) { }
        return o;
    }

    private static JSONObject friendJson(QueryDocumentSnapshot d) {
        JSONObject o = new JSONObject();
        try {
            o.put("uid", d.getId());
            o.put("name", d.getString("name") == null ? "Pilot" : d.getString("name"));
            o.put("level", d.get("level") == null ? 1 : d.getLong("level"));
            o.put("sinceMs", d.get("sinceMs") == null ? 0 : d.getLong("sinceMs"));
            o.put("lastSeenAtMs", d.get("lastSeenAtMs") == null ? 0 : d.getLong("lastSeenAtMs"));
        } catch (Exception ignored) { }
        return o;
    }

    void syncProfile(final String opId, String patchJson) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Friends is not available right now."); return; }
        try {
            JSONObject p = new JSONObject(patchJson == null || patchJson.isEmpty() ? "{}" : patchJson);
            if (p.has("name")) lastProfile.put("name", p.optString("name"));
            if (p.has("level")) lastProfile.put("level", p.optInt("level"));
            if (p.has("photo")) lastProfile.put("photo", p.optString("photo"));
            if (p.optJSONObject("look") != null) lastProfile.put("look", p.optJSONObject("look"));
            final String myUid = u.getUid();
            db.collection("profiles").document(myUid)
                .set(profileMap(myUid, lastProfile.optString("code", null)), SetOptions.merge())
                .addOnSuccessListener(mainExec, v -> {
                    emitResult(opId, true, lastProfile);
                    pushLook(myUid);
                    refreshFriendProfiles();
                })
                .addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
        } catch (Exception e) { fail(opId, "error", String.valueOf(e.getMessage())); }
    }

    // t477u: the look goes in its own best-effort write, so the main profile write never fails because of it.
    // Until firestore.rules allows 'look' on profiles/{uid}, this write is denied (logged only) and friends see
    // the first-letter fallback.
    private void pushLook(String uid) {
        JSONObject lk = lastProfile.optJSONObject("look");
        if (lk == null || db == null || uid == null) return;
        try {
            Map<String, Object> m = new HashMap<>();
            m.put("look", jsonToMap(lk));
            db.collection("profiles").document(uid).set(m, SetOptions.merge())
                .addOnFailureListener(mainExec, e -> Log.w(TAG, "profile look write (needs 'look' allowed in profiles rules)", e));
        } catch (Exception e) { Log.w(TAG, "profile look", e); }
    }

    // t481u: fresh read of one friend's public profile (server first, cache if offline) for the read-only
    // Character screen, so the level shown is the live profiles/{uid}.level, not the friend-list doc copy.
    void getProfile(final String opId, final String uid) {
        if (user() == null || db == null || uid == null || uid.isEmpty()) { fail(opId, "unavailable", "Friends is not available right now."); return; }
        final DocumentReference ref = db.collection("profiles").document(uid);
        ref.get(Source.SERVER)
            .addOnSuccessListener(mainExec, snap -> emitResult(opId, true, profileResult(uid, snap, "server")))
            .addOnFailureListener(mainExec, e -> ref.get()
                .addOnSuccessListener(mainExec, snap -> emitResult(opId, true, profileResult(uid, snap, "cache")))
                .addOnFailureListener(mainExec, e2 -> fail(opId, "error", String.valueOf(e2.getMessage()))));
    }

    private JSONObject profileResult(String uid, DocumentSnapshot snap, String source) {
        JSONObject o = new JSONObject();
        try {
            o.put("uid", uid);
            o.put("source", source);
            o.put("exists", snap != null && snap.exists());
            if (snap != null && snap.exists()) {
                if (snap.getString("displayName") != null) o.put("name", snap.getString("displayName"));
                if (snap.getString("handle") != null) o.put("handle", snap.getString("handle"));
                if (snap.get("level") != null) o.put("level", snap.getLong("level"));
                if (snap.get("lastSeenAtMs") != null) o.put("lastSeenAtMs", snap.getLong("lastSeenAtMs"));
                Object lk = snap.get("look");
                if (lk instanceof Map) o.put("look", mapToJson((Map<?, ?>) lk));
                // keep the cached friend entry in step with the fresh read
                for (JSONObject f : friends) {
                    if (!uid.equals(f.optString("uid"))) continue;
                    if (o.has("level")) { f.put("level", o.getLong("level")); f.put("profileLevel", o.getLong("level")); }
                    if (o.has("name")) f.put("name", o.getString("name"));
                    if (o.has("lastSeenAtMs")) f.put("lastSeenAtMs", o.getLong("lastSeenAtMs"));
                    if (o.has("look")) f.put("look", o.getJSONObject("look"));
                }
                JSONObject pc = profileCache.get(uid);
                if (pc == null) { pc = new JSONObject(); profileCache.put(uid, pc); }
                if (o.has("level")) { pc.put("level", o.getLong("level")); pc.put("profileLevel", o.getLong("level")); }
                if (o.has("name")) pc.put("name", o.getString("name"));
                if (o.has("lastSeenAtMs")) pc.put("lastSeenAtMs", o.getLong("lastSeenAtMs"));
                if (o.has("look")) pc.put("look", o.getJSONObject("look"));
                profileFetchedAt.put(uid, System.currentTimeMillis());
            }
        } catch (Exception ignored) { }
        return o;
    }

    // t477u: re-read friends' public profiles so names and looks are current.
    private void refreshFriendProfiles() {
        if (db == null || friends.isEmpty()) return;
        List<String> uids = new ArrayList<>();
        for (JSONObject f : friends) uids.add(f.optString("uid"));
        hydrateFriends(uids, true);   // skips anyone read in the last 30 s; one update when they have all arrived
    }

    void claimHandle(final String opId, final String raw) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Friends is not available right now."); return; }
        final String handle = raw == null ? "" : raw.trim();
        final String key = handle.toLowerCase(Locale.US).replaceAll("\\s+", " ");
        if (key.length() < 3) { fail(opId, "short", "Names need at least 3 letters."); return; }
        final String uid = u.getUid();
        final DocumentReference href = db.collection("handles").document(key);
        final DocumentReference pref = db.collection("profiles").document(uid);
        db.runTransaction(tx -> {
            DocumentSnapshot existing = tx.get(href);
            if (existing.exists() && !uid.equals(existing.getString("uid"))) {
                throw new RuntimeException("taken");
            }
            DocumentSnapshot profile = tx.get(pref);
            String prev = profile.exists() ? profile.getString("handleKey") : null;
            if (prev != null && !prev.isEmpty() && !prev.equals(key)) {
                tx.delete(db.collection("handles").document(prev));
            }
            Map<String, Object> h = new HashMap<>();
            h.put("uid", uid);
            h.put("handle", handle);
            h.put("createdAt", FieldValue.serverTimestamp());
            tx.set(href, h);
            Map<String, Object> p = new HashMap<>();
            p.put("uid", uid);
            p.put("handle", handle);
            p.put("handleKey", key);
            p.put("displayName", handle);
            p.put("updatedAtMs", System.currentTimeMillis());
            tx.set(pref, p, SetOptions.merge());
            return true;
        }).addOnSuccessListener(mainExec, v -> {
            try { lastProfile.put("handle", handle); lastProfile.put("name", handle); } catch (Exception ignored) { }
            JSONObject ok = new JSONObject();
            try { ok.put("ok", true); ok.put("handle", handle); } catch (Exception ignored) { }
            emitResult(opId, true, ok);
            emitUpdate();
        }).addOnFailureListener(mainExec, e -> {
            if (String.valueOf(e.getMessage()).contains("taken")) {
                JSONObject err = new JSONObject();
                try {
                    err.put("ok", false);
                    err.put("reason", "taken");
                    err.put("message", handle + " is taken. You can keep your current display name, but pick a unique name to be found in search, or share your friend code.");
                } catch (Exception ignored) { }
                emitResult(opId, false, err);
            } else fail(opId, "error", String.valueOf(e.getMessage()));
        });
    }

    void sendRequest(final String opId, String queryJson) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Friends is not available right now."); return; }
        final String uid = u.getUid();
        String query, type;
        try {
            JSONObject o = new JSONObject(queryJson == null || queryJson.isEmpty() ? "{}" : queryJson);
            query = o.optString("query", "").trim();
            type = "trade".equals(o.optString("type")) ? "trade" : "friend";
        } catch (Exception e) { query = queryJson == null ? "" : queryJson.trim(); type = "friend"; }
        if (query.isEmpty()) { fail(opId, "empty", "Enter a pilot name or friend code."); return; }
        final String qtext = query;
        final String typ = type;
        resolveTarget(qtext, targetUid -> {
            if (targetUid == null) { fail(opId, "notfound", "No pilot found with that name or code."); return; }
            if (targetUid.equals(uid)) { fail(opId, "self", "That's your own name or code."); return; }
            db.collection("friends").document(uid).collection("list").document(targetUid).get()
                .addOnSuccessListener(mainExec, already -> {
                    if (already.exists()) { fail(opId, "already", "You are already friends."); return; }
                    if (!"friend".equals(typ)) { addRequest(opId, uid, targetUid, typ); return; }
                    sendFriendRequest(opId, uid, targetUid, 0);
                })
                .addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
        });
    }

    private void addRequest(final String opId, String uid, String targetUid, String typ) {
        Map<String, Object> req = new HashMap<>();
        req.put("type", typ);
        req.put("fromUid", uid);
        req.put("toUid", targetUid);
        req.put("fromName", lastProfile.optString("name", "Pilot"));
        req.put("fromLevel", lastProfile.optInt("level", 1));
        req.put("status", "pending");
        req.put("createdAtMs", System.currentTimeMillis());
        req.put("createdAt", FieldValue.serverTimestamp());
        req.put("payload", new HashMap<String, Object>());
        db.collection("requests").add(req)
            .addOnSuccessListener(mainExec, ref -> {
                JSONObject ok = new JSONObject();
                try { ok.put("ok", true); ok.put("requestId", ref.getId()); } catch (Exception ignored) { }
                emitResult(opId, true, ok);
            })
            .addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
    }

    static String friendRequestId(String fromUid, String toUid) { return fromUid + "_" + toUid + "_friend"; }

    // Xmas update F: friend requests use one fixed id per direction (requests/{from}_{to}_friend), so the same pair can
    // never have two pending requests. If they already asked me, sending a request just accepts theirs.
    private void sendFriendRequest(final String opId, final String uid, final String targetUid, final int attempt) {
        final DocumentReference mine = db.collection("requests").document(friendRequestId(uid, targetUid));
        final DocumentReference theirs = db.collection("requests").document(friendRequestId(targetUid, uid));
        theirs.get().addOnCompleteListener(mainExec, tTask -> {
            DocumentSnapshot t = tTask.isSuccessful() ? tTask.getResult() : null;
            if (t != null && t.exists() && "pending".equals(t.getString("status"))) {
                acceptInternal(theirs.getId(), uid, ok -> {
                    if (ok) {
                        JSONObject res = new JSONObject();
                        try {
                            res.put("ok", true); res.put("accepted", true);
                            res.put("message", (t.getString("fromName") == null ? "They" : t.getString("fromName")) + " already asked you, so you are friends now!");
                        } catch (Exception ignored) { }
                        emitResult(opId, true, res);
                    } else fail(opId, "error", "Could not accept their request. Open Requests and accept it there.");
                });
                return;
            }
            mine.get().addOnCompleteListener(mainExec, mTask -> {
                DocumentSnapshot m = mTask.isSuccessful() ? mTask.getResult() : null;
                if (m != null && m.exists()) {
                    String st = m.getString("status");
                    if ("pending".equals(st)) { fail(opId, "pending", "You already sent them a request. Waiting for them."); return; }
                    if (attempt > 0) { fail(opId, "cooldown", "They passed on your last request. You can ask again 24 hours after you sent it."); return; }
                    // An old answered request: remove it first (the rules allow this 24 h after it was sent), then send fresh.
                    mine.delete().addOnSuccessListener(mainExec, v -> sendFriendRequest(opId, uid, targetUid, attempt + 1))
                        .addOnFailureListener(mainExec, e -> fail(opId, "cooldown", "They passed on your last request. You can ask again 24 hours after you sent it."));
                    return;
                }
                Map<String, Object> req = new HashMap<>();
                req.put("type", "friend");
                req.put("fromUid", uid);
                req.put("toUid", targetUid);
                req.put("fromName", lastProfile.optString("name", "Pilot"));
                req.put("fromLevel", lastProfile.optInt("level", 1));
                req.put("status", "pending");
                req.put("createdAtMs", System.currentTimeMillis());
                req.put("createdAt", FieldValue.serverTimestamp());
                req.put("payload", new HashMap<String, Object>());
                mine.set(req)
                    .addOnSuccessListener(mainExec, v -> {
                        JSONObject ok = new JSONObject();
                        try { ok.put("ok", true); ok.put("requestId", mine.getId()); } catch (Exception ignored) { }
                        emitResult(opId, true, ok);
                    })
                    .addOnFailureListener(mainExec, e -> {
                        String msg = String.valueOf(e.getMessage());
                        if (msg.contains("PERMISSION_DENIED")) fail(opId, "denied", "You can't send this pilot a request right now.");
                        else fail(opId, "error", msg);
                    });
            });
        });
    }

    private interface TargetCb { void on(String uid); }

    private void resolveTarget(String query, TargetCb cb) {
        String t = query.trim().toUpperCase(Locale.US).replace(" ", "");
        if (t.matches("[A-HJ-NP-Z2-9]{6}")) t = "WS-" + t;
        if (t.matches("WS-[A-HJ-NP-Z2-9]{6}")) {
            db.collection("friendCodes").document(t).get()
                .addOnSuccessListener(mainExec, snap -> cb.on(snap.exists() ? snap.getString("uid") : null))
                .addOnFailureListener(mainExec, e -> cb.on(null));
            return;
        }
        String key = query.trim().toLowerCase(Locale.US).replaceAll("\\s+", " ");
        db.collection("handles").document(key).get()
            .addOnSuccessListener(mainExec, snap -> cb.on(snap.exists() ? snap.getString("uid") : null))
            .addOnFailureListener(mainExec, e -> cb.on(null));
    }

    private interface OkCb { void on(boolean ok); }

    void accept(final String opId, final String requestId) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Friends is not available right now."); return; }
        acceptInternal(requestId, u.getUid(), null, opId);
    }

    private void acceptInternal(final String requestId, final String uid, final OkCb cb) { acceptInternal(requestId, uid, cb, null); }

    // Fix #2: both friend docs carry the requestId of the accepted request; the rules only allow creating them when
    // that request is a pending friend request TO the person accepting (no more one-sided "forced" friendships).
    private void acceptInternal(final String requestId, final String uid, final OkCb cb, final String opId) {
        final DocumentReference ref = db.collection("requests").document(requestId);
        db.runTransaction(tx -> {
            DocumentSnapshot snap = tx.get(ref);
            if (!snap.exists()) throw new RuntimeException("missing");
            String to = snap.getString("toUid");
            String status = snap.getString("status");
            String type = snap.getString("type");
            if (!uid.equals(to) || !"pending".equals(status)) throw new RuntimeException("missing");
            if ("trade".equals(type)) throw new RuntimeException("trade");
            String from = snap.getString("fromUid");
            tx.update(ref, "status", "accepted");
            long now = System.currentTimeMillis();
            Map<String, Object> a = new HashMap<>();
            a.put("uid", from);
            a.put("sinceMs", now);
            a.put("requestId", requestId);
            a.put("name", snap.getString("fromName") == null ? "Pilot" : snap.getString("fromName"));
            a.put("level", snap.get("fromLevel") == null ? 1L : snap.getLong("fromLevel"));
            tx.set(db.collection("friends").document(uid).collection("list").document(from), a);
            Map<String, Object> b = new HashMap<>();
            b.put("uid", uid);
            b.put("sinceMs", now);
            b.put("requestId", requestId);
            b.put("name", lastProfile.optString("name", "Pilot"));
            b.put("level", lastProfile.optInt("level", 1));
            tx.set(db.collection("friends").document(from).collection("list").document(uid), b);
            return true;
        }).addOnSuccessListener(mainExec, v -> {
            if (cb != null) cb.on(true);
            if (opId != null) {
                JSONObject ok = new JSONObject();
                try { ok.put("ok", true); } catch (Exception ignored) { }
                emitResult(opId, true, ok);
            }
        }).addOnFailureListener(mainExec, e -> {
            if (cb != null) cb.on(false);
            if (opId == null) return;
            String m = String.valueOf(e.getMessage());
            if (m.contains("trade")) fail(opId, "trade", "Trading is coming soon. You can decline this for now.");
            else if (m.contains("missing")) fail(opId, "missing", "That request is no longer available.");
            else fail(opId, "error", m);
        });
    }

    void decline(final String opId, final String requestId) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Friends is not available right now."); return; }
        final String uid = u.getUid();
        db.collection("requests").document(requestId).get()
            .addOnSuccessListener(mainExec, snap -> {
                if (!snap.exists()) {
                    JSONObject ok = new JSONObject();
                    try { ok.put("ok", true); } catch (Exception ignored) { }
                    emitResult(opId, true, ok);
                    return;
                }
                String from = snap.getString("fromUid");
                String status = uid.equals(from) ? "cancelled" : "declined";
                String tradeId = null;
                Object payload = snap.get("payload");
                if (payload instanceof Map && ((Map<?, ?>) payload).get("tradeId") != null) {
                    tradeId = String.valueOf(((Map<?, ?>) payload).get("tradeId"));
                }
                final String cancelTradeId = tradeId;
                final String tradeStatus = "cancelled".equals(status) ? "cancelled" : "declined";   // 1.0.3
                snap.getReference().update("status", status)
                    .addOnSuccessListener(mainExec, v -> {
                        if (cancelTradeId != null) {
                            db.collection("trades").document(cancelTradeId).update("status", tradeStatus);
                        }
                        JSONObject ok = new JSONObject();
                        try { ok.put("ok", true); } catch (Exception ignored) { }
                        emitResult(opId, true, ok);
                    })
                    .addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
            })
            .addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
    }

    void remove(final String opId, final String other) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Friends is not available right now."); return; }
        WriteBatch b = db.batch();
        b.delete(db.collection("friends").document(u.getUid()).collection("list").document(other));
        b.delete(db.collection("friends").document(other).collection("list").document(u.getUid()));
        b.commit().addOnSuccessListener(mainExec, v -> {
            JSONObject ok = new JSONObject();
            try { ok.put("ok", true); } catch (Exception ignored) { }
            emitResult(opId, true, ok);
        }).addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
    }

    void block(final String opId, final String other) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Friends is not available right now."); return; }
        WriteBatch b = db.batch();
        Map<String, Object> blk = new HashMap<>();
        blk.put("uid", other);
        blk.put("sinceMs", System.currentTimeMillis());
        b.set(db.collection("blocks").document(u.getUid()).collection("list").document(other), blk);
        b.delete(db.collection("friends").document(u.getUid()).collection("list").document(other));
        b.delete(db.collection("friends").document(other).collection("list").document(u.getUid()));
        b.commit().addOnSuccessListener(mainExec, v -> {
            JSONObject ok = new JSONObject();
            try { ok.put("ok", true); } catch (Exception ignored) { }
            emitResult(opId, true, ok);
        }).addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
    }


    void offerTrade(final String opId, String json) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Trading is not available right now."); return; }
        final String uid = u.getUid();
        try {
            JSONObject data = new JSONObject(json == null || json.isEmpty() ? "{}" : json);
            final String toUid = data.optString("toUid", "");
            final JSONObject drone = data.optJSONObject("drone");
            final boolean gift = data.optBoolean("gift", false);
            if (toUid.isEmpty() || drone == null) { fail(opId, "missing", "Pick a friend and a whoop to offer."); return; }
            db.collection("friends").document(uid).collection("list").document(toUid).get()
                .addOnSuccessListener(mainExec, snap -> {
                    if (!snap.exists()) { fail(opId, "notfriends", "You can only trade with friends."); return; }
                    String tradeId = "tr-" + Long.toString(System.currentTimeMillis(), 36);
                    DocumentReference tradeRef = db.collection("trades").document(tradeId);
                    DocumentReference reqRef = db.collection("requests").document();
                    Map<String, Object> payload = new HashMap<>();
                    payload.put("tradeId", tradeId);
                    payload.put("gift", gift);
                    try { payload.put("drone", jsonToMap(drone)); } catch (Exception e) {
                        fail(opId, "error", String.valueOf(e.getMessage()));
                        return;
                    }
                    Map<String, Object> req = new HashMap<>();
                    req.put("type", "trade");
                    req.put("fromUid", uid);
                    req.put("toUid", toUid);
                    req.put("fromName", lastProfile.optString("name", "Pilot"));
                    req.put("fromLevel", lastProfile.optInt("level", 1));
                    req.put("toName", snap.getString("name") == null ? "Friend" : snap.getString("name"));
                    long now = System.currentTimeMillis();
                    req.put("status", "pending");
                    req.put("createdAtMs", now);
                    req.put("createdAt", FieldValue.serverTimestamp());
                    req.put("payload", payload);
                    Map<String, Object> trade = new HashMap<>();
                    trade.put("id", tradeId);
                    trade.put("requestId", reqRef.getId());
                    trade.put("fromUid", uid);
                    trade.put("toUid", toUid);
                    trade.put("fromName", lastProfile.optString("name", "Pilot"));
                    trade.put("toName", snap.getString("name") == null ? "Friend" : snap.getString("name"));
                    try { trade.put("fromDrone", jsonToMap(drone)); } catch (Exception e) {
                        fail(opId, "error", String.valueOf(e.getMessage()));
                        return;
                    }
                    trade.put("toDrone", null);
                    trade.put("status", "open");
                    trade.put("gift", gift);
                    trade.put("createdAtMs", now);
                    trade.put("createdAt", FieldValue.serverTimestamp());   // fix #20: server time, so the 7-day expiry can't be faked
                    java.util.ArrayList<String> parts = new java.util.ArrayList<>();
                    parts.add(uid);
                    parts.add(toUid);
                    trade.put("participants", parts);
                    WriteBatch b = db.batch();
                    b.set(tradeRef, trade);
                    b.set(reqRef, req);
                    b.commit().addOnSuccessListener(mainExec, v -> {
                        JSONObject ok = new JSONObject();
                        try { ok.put("ok", true); ok.put("tradeId", tradeId); ok.put("requestId", reqRef.getId()); } catch (Exception ignored) { }
                        emitResult(opId, true, ok);
                    }).addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
                })
                .addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
        } catch (Exception e) { fail(opId, "error", String.valueOf(e.getMessage())); }
    }

    // 1.0.3: the receiver's REPLY to a trade offer. Nothing swaps here: the trade goes open -> countered, the
    // offer request is marked accepted, and the offerer gets a new "confirm" request (payload.counter) to accept or decline.
    @SuppressWarnings("unchecked")
    void replyTrade(final String opId, String json) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Trading is not available right now."); return; }
        final String uid = u.getUid();
        try {
            JSONObject data = new JSONObject(json == null || json.isEmpty() ? "{}" : json);
            final String requestId = data.optString("requestId", "");
            final JSONObject drone = data.optJSONObject("drone");
            if (requestId.isEmpty() || drone == null) { fail(opId, "missing", "Pick a whoop to send back."); return; }
            final DocumentReference reqRef = db.collection("requests").document(requestId);
            final DocumentReference counterRef = db.collection("requests").document();
            db.runTransaction(tx -> {
                DocumentSnapshot reqSnap = tx.get(reqRef);
                if (!reqSnap.exists()) throw new RuntimeException("missing");
                if (!uid.equals(reqSnap.getString("toUid")) || !"pending".equals(reqSnap.getString("status"))) throw new RuntimeException("missing");
                Object rawPayload = reqSnap.get("payload");
                Map<String, Object> payload = rawPayload instanceof Map ? (Map<String, Object>) rawPayload : new HashMap<>();
                String tradeId = payload.get("tradeId") != null ? String.valueOf(payload.get("tradeId")) : "";
                if (tradeId.isEmpty() || Boolean.TRUE.equals(payload.get("gift")) || Boolean.TRUE.equals(payload.get("counter"))) throw new RuntimeException("missing");
                DocumentReference tradeRef = db.collection("trades").document(tradeId);
                DocumentSnapshot tradeSnap = tx.get(tradeRef);
                if (!tradeSnap.exists() || Boolean.TRUE.equals(tradeSnap.getBoolean("gift"))) throw new RuntimeException("missing");
                if (!"open".equals(tradeSnap.getString("status"))) throw new RuntimeException("missing");
                if (!uid.equals(tradeSnap.getString("toUid"))) throw new RuntimeException("denied");
                if (isExpiredCreated(tradeSnap.getLong("createdAtMs"), tradeSnap.getTimestamp("createdAt"))) throw new RuntimeException("expired");
                Map<String, Object> toDrone;
                try { toDrone = jsonToMap(drone); } catch (Exception e) { throw new RuntimeException("bad drone"); }
                if (toDrone.get("id") == null) throw new RuntimeException("bad drone");
                String fromUid = tradeSnap.getString("fromUid");
                Object fromObj = tradeSnap.get("fromDrone");
                long now = System.currentTimeMillis();
                Map<String, Object> tradeUpdate = new HashMap<>();
                tradeUpdate.put("status", "countered");
                tradeUpdate.put("toDrone", toDrone);
                tradeUpdate.put("updatedAtMs", now);
                tradeUpdate.put("counteredAtMs", now);
                tx.update(tradeRef, tradeUpdate);
                tx.update(reqRef, "status", "accepted", "updatedAtMs", now);
                Map<String, Object> cp = new HashMap<>();
                cp.put("tradeId", tradeId);
                cp.put("counter", true);
                cp.put("gift", false);
                cp.put("drone", toDrone);                 // what I would send
                if (fromObj instanceof Map) cp.put("offered", fromObj);   // what the offerer would give
                Map<String, Object> creq = new HashMap<>();
                creq.put("type", "trade");
                creq.put("fromUid", uid);
                creq.put("toUid", fromUid);
                creq.put("fromName", lastProfile.optString("name", "Pilot"));
                creq.put("fromLevel", lastProfile.optInt("level", 1));
                creq.put("toName", tradeSnap.getString("fromName") == null ? "Friend" : tradeSnap.getString("fromName"));
                creq.put("status", "pending");
                long created = tradeSnap.getLong("createdAtMs") != null ? tradeSnap.getLong("createdAtMs") : now;
                creq.put("createdAtMs", created);   // keeps the original 7-day expiry
                creq.put("createdAt", FieldValue.serverTimestamp());
                creq.put("payload", cp);
                tx.set(counterRef, creq);
                JSONObject ok = new JSONObject();
                try { ok.put("ok", true); ok.put("tradeId", tradeId); ok.put("requestId", counterRef.getId()); ok.put("countered", true); } catch (Exception ignored) { }
                return ok;
            }).addOnSuccessListener(mainExec, ok -> emitResult(opId, true, ok))
              .addOnFailureListener(mainExec, e -> {
                  String m = String.valueOf(e.getMessage());
                  if (m.contains("expired")) fail(opId, "expired", "That offer is more than 7 days old, so it expired.");
                  else if (m.contains("denied")) fail(opId, "denied", "Only the friend who received this offer can reply to it.");
                  else if (m.contains("missing")) fail(opId, "missing", "That trade is no longer available.");
                  else fail(opId, "error", m);
              });
        } catch (Exception e) { fail(opId, "error", String.valueOf(e.getMessage())); }
    }

    void acceptTrade(final String opId, String json) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Trading is not available right now."); return; }
        try {
            JSONObject data = new JSONObject(json == null || json.isEmpty() ? "{}" : json);
            boolean serverless = data.optBoolean("serverless", true);
            if (!serverless) {
                acceptTradeCallable(opId, data);
                return;
            }
            completeTradeServerless(opId, u.getUid(), data);
        } catch (Exception e) { fail(opId, "error", String.valueOf(e.getMessage())); }
    }

    private void acceptTradeCallable(final String opId, JSONObject data) {
        if (functions == null) { fail(opId, "unavailable", "Trading needs a backend update. Try again after the next app update."); return; }
        try {
            Map<String, Object> payload = jsonToMap(data);
            functions.getHttpsCallable("completeTrade").call(payload)
                .addOnSuccessListener(mainExec, (HttpsCallableResult r) -> {
                    JSONObject ok = new JSONObject();
                    try {
                        Object raw = r.getData();
                        if (raw instanceof Map) ok = mapToJson((Map<?, ?>) raw);
                        else if (raw instanceof String) ok = new JSONObject((String) raw);
                        else ok.put("ok", true);
                        if (!ok.has("ok")) ok.put("ok", true);
                    } catch (Exception e) {
                        try { ok.put("ok", true); } catch (Exception ignored) { }
                    }
                    emitResult(opId, true, ok);
                })
                .addOnFailureListener(mainExec, e -> {
                    String m = e.getMessage() == null ? "Could not complete that trade" : e.getMessage();
                    fail(opId, "error", m);
                });
        } catch (Exception e) { fail(opId, "error", String.valueOf(e.getMessage())); }
    }

    @SuppressWarnings("unchecked")
    private void completeTradeServerless(final String opId, final String uid, final JSONObject data) {
        final String requestId = data.optString("requestId", "");
        final JSONObject drone = data.optJSONObject("drone");
        if (requestId.isEmpty()) { fail(opId, "missing", "That trade is no longer available."); return; }
        final DocumentReference reqRef = db.collection("requests").document(requestId);
        db.runTransaction(tx -> {
            DocumentSnapshot reqSnap = tx.get(reqRef);
            if (!reqSnap.exists()) throw new RuntimeException("missing");
            Object rawPayload = reqSnap.get("payload");
            Map<String, Object> payload = rawPayload instanceof Map ? (Map<String, Object>) rawPayload : new HashMap<>();
            String tradeId = payload.get("tradeId") != null ? String.valueOf(payload.get("tradeId")) : "";
            if (tradeId.isEmpty()) throw new RuntimeException("missing");
            boolean gift = Boolean.TRUE.equals(payload.get("gift")) || Boolean.TRUE.equals(reqSnap.getBoolean("gift"));
            final boolean counterConfirm = Boolean.TRUE.equals(payload.get("counter"));
            // 1.0.3: a real trade is never finished by the person who received the offer. They REPLY (replyTrade);
            // only the offerer finishes it here, by confirming that reply (request payload.counter).
            if (!gift && !counterConfirm) throw new RuntimeException("needreply");

            DocumentReference tradeRef = db.collection("trades").document(tradeId);
            DocumentSnapshot tradeSnap = tx.get(tradeRef);
            if (!tradeSnap.exists()) throw new RuntimeException("missing");
            if (Boolean.TRUE.equals(tradeSnap.getBoolean("gift"))) gift = true;
            String fromUid = tradeSnap.getString("fromUid");
            String toUid = tradeSnap.getString("toUid");
            DocumentReference myResultRef = db.collection("tradeResults").document(uid).collection("items").document(tradeId);
            DocumentSnapshot myResultSnap = tx.get(myResultRef);
            if (myResultSnap.exists()) return clientResultFromSnap(myResultSnap, true);

            if (counterConfirm) {
                if (!"countered".equals(tradeSnap.getString("status"))) throw new RuntimeException("missing");
                if (!uid.equals(fromUid) || !uid.equals(reqSnap.getString("toUid"))) throw new RuntimeException("denied");
            } else {
                if (!"open".equals(tradeSnap.getString("status"))) throw new RuntimeException("missing");
                if (!uid.equals(toUid)) throw new RuntimeException("denied");
            }
            if (isExpiredCreated(tradeSnap.getLong("createdAtMs"), tradeSnap.getTimestamp("createdAt"))) {
                throw new RuntimeException("expired");
            }

            Object fromObj = tradeSnap.get("fromDrone");
            Map<String, Object> fromDrone = fromObj instanceof Map ? (Map<String, Object>) fromObj : new HashMap<>();
            Map<String, Object> toDrone = null;
            if (!gift) {
                // The drone to receive is the one B put on the trade doc, never what the request payload (or the caller) says.
                Object toObj = tradeSnap.get("toDrone");
                if (!(toObj instanceof Map)) throw new RuntimeException("missing");
                toDrone = (Map<String, Object>) toObj;
                Object shown = payload.get("drone");
                if (shown instanceof Map && !((Map<?, ?>) shown).equals(toDrone)) throw new RuntimeException("mismatch");
            }
            long now = System.currentTimeMillis();
            Map<String, Object> tradeUpdate = new HashMap<>();
            tradeUpdate.put("status", "done");
            tradeUpdate.put("updatedAtMs", now);
            tx.update(tradeRef, tradeUpdate);
            tx.update(reqRef, "status", "accepted", "updatedAtMs", now);
            String fromName = tradeSnap.getString("fromName");
            String toName = tradeSnap.getString("toName");
            Map<String, Object> resultFrom = new HashMap<>();
            resultFrom.put("tradeId", tradeId);
            resultFrom.put("give", fromDrone.get("id"));
            if (toName != null && !toName.isEmpty()) resultFrom.put("friendName", toName);
            Map<String, Object> resultTo = new HashMap<>();
            resultTo.put("tradeId", tradeId);
            if (fromName != null && !fromName.isEmpty()) resultTo.put("friendName", fromName);
            if (gift) {
                resultFrom.put("gift", true);
                resultTo.put("gift", true);
                resultTo.put("receive", fromDrone);
            } else {
                resultFrom.put("receive", toDrone);
                resultTo.put("give", toDrone.get("id"));
                resultTo.put("receive", fromDrone);
            }
            tx.set(db.collection("tradeResults").document(fromUid).collection("items").document(tradeId), resultFrom);
            tx.set(db.collection("tradeResults").document(toUid).collection("items").document(tradeId), resultTo);
            return clientResultFromMap(counterConfirm ? resultFrom : resultTo, false);
        }).addOnSuccessListener(mainExec, ok -> emitResult(opId, true, ok))
          .addOnFailureListener(mainExec, e -> {
              String m = String.valueOf(e.getMessage());
              if (m.contains("expired")) fail(opId, "expired", "That offer is more than 7 days old, so it expired.");
              else if (m.contains("needreply")) fail(opId, "needreply", "Reply with a whoop first. The person who offered gets to confirm before anything swaps.");
              else if (m.contains("mismatch")) fail(opId, "mismatch", "That reply changed after it was sent. Decline it and ask them to try again.");
              else if (m.contains("denied")) fail(opId, "denied", "Only the person who offered can confirm this trade.");
              else if (m.contains("missing")) fail(opId, "missing", "That trade is no longer available.");
              else if (m.contains("PERMISSION_DENIED")) fail(opId, "denied", "That gift can't be accepted right now. Decline it and ask them to send it again.");
              else fail(opId, "error", m);
          });
    }

    void sweepExpired(final String opId) {
        FirebaseUser u = user();
        if (u == null || db == null) {
            if (opId != null && !opId.isEmpty()) fail(opId, "unavailable", "Friends is not available right now.");
            return;
        }
        final String uid = u.getUid();
        db.collection("requests").whereEqualTo("toUid", uid).whereEqualTo("status", "pending").get()
            .addOnSuccessListener(mainExec, snap -> { if (snap != null) for (QueryDocumentSnapshot d : snap) maybeDeleteExpired(d, requestJson(d)); });
        db.collection("requests").whereEqualTo("fromUid", uid).whereEqualTo("status", "pending").get()
            .addOnSuccessListener(mainExec, snap -> { if (snap != null) for (QueryDocumentSnapshot d : snap) maybeDeleteExpired(d, requestJson(d)); });
        if (opId != null && !opId.isEmpty()) {
            JSONObject ok = new JSONObject();
            try { ok.put("ok", true); } catch (Exception ignored) { }
            emitResult(opId, true, ok);
        }
    }

    private boolean maybeDeleteExpired(QueryDocumentSnapshot d, JSONObject r) {
        if (!"trade".equals(r.optString("type"))) return false;
        if (!isExpiredCreated(r.optLong("createdAtMs", 0), null)) return false;
        String tradeId = null;
        try {
            JSONObject payload = r.optJSONObject("payload");
            if (payload != null) tradeId = payload.optString("tradeId", null);
        } catch (Exception ignored) { }
        d.getReference().delete();
        if (tradeId != null && !tradeId.isEmpty()) db.collection("trades").document(tradeId).delete();
        return true;
    }

    private static long createdAtMsOf(DocumentSnapshot d) {
        if (d == null) return 0;
        try {
            Object raw = d.get("createdAtMs");
            if (raw instanceof Number) return ((Number) raw).longValue();
        } catch (Exception ignored) { }
        try {
            Timestamp t = d.getTimestamp("createdAt");
            if (t != null) return t.toDate().getTime();
        } catch (Exception ignored) { }
        return 0;
    }

    private static boolean isExpiredCreated(Long createdAtMs, Timestamp createdAt) {
        long created = createdAtMs != null && createdAtMs > 0
            ? createdAtMs
            : (createdAt != null ? createdAt.toDate().getTime() : 0);
        return created > 0 && System.currentTimeMillis() - created > TRADE_EXPIRE_DAYS * 24L * 60L * 60L * 1000L;
    }

    private static JSONObject clientResultFromSnap(DocumentSnapshot d, boolean already) {
        Map<String, Object> m = d.getData() == null ? new HashMap<>() : new HashMap<>(d.getData());
        if (!m.containsKey("tradeId")) m.put("tradeId", d.getId());
        if (!m.containsKey("createdAtMs")) {
            long ms = createdAtMsOf(d);
            if (ms > 0) m.put("createdAtMs", ms);
        }
        return clientResultFromMap(m, already);
    }

    @SuppressWarnings("unchecked")
    private static JSONObject clientResultFromMap(Map<String, Object> r, boolean already) {
        JSONObject o = new JSONObject();
        try {
            o.put("ok", true);
            o.put("already", already);
            if (r.get("tradeId") != null) o.put("tradeId", r.get("tradeId"));
            o.put("gift", Boolean.TRUE.equals(r.get("gift")));
            if (r.get("friendName") != null) o.put("friendName", String.valueOf(r.get("friendName")));
            if (r.get("give") != null) { o.put("give", r.get("give")); o.put("givenId", r.get("give")); }
            if (r.get("createdAtMs") != null) o.put("createdAtMs", r.get("createdAtMs"));
            if (r.get("receive") instanceof Map) {
                JSONObject rec = mapToJson((Map<?, ?>) r.get("receive"));
                o.put("receive", rec);
                o.put("received", rec);
            }
        } catch (Exception ignored) { }
        return o;
    }

    private static JSONObject resultJson(QueryDocumentSnapshot d) {
        return clientResultFromSnap(d, false);
    }

    private static JSONObject mapToJson(Map<?, ?> map) {
        JSONObject o = new JSONObject();
        if (map == null) return o;
        try {
            for (Map.Entry<?, ?> e : map.entrySet()) {
                o.put(String.valueOf(e.getKey()), valueToJson(e.getValue()));
            }
        } catch (Exception ignored) { }
        return o;
    }

    private static Object valueToJson(Object v) throws Exception {
        if (v == null) return JSONObject.NULL;
        if (v instanceof Timestamp) return ((Timestamp) v).toDate().getTime();
        if (v instanceof Map) return mapToJson((Map<?, ?>) v);
        if (v instanceof List) {
            JSONArray a = new JSONArray();
            for (Object x : (List<?>) v) a.put(valueToJson(x));
            return a;
        }
        return v;
    }

    private static Map<String, Object> jsonToMap(JSONObject o) throws Exception {
        Map<String, Object> m = new HashMap<>();
        if (o == null) return m;
        java.util.Iterator<String> it = o.keys();
        while (it.hasNext()) {
            String k = it.next();
            m.put(k, jsonToValue(o.get(k)));
        }
        return m;
    }

    private static Object jsonToValue(Object v) throws Exception {
        if (v == null || v == JSONObject.NULL) return null;
        if (v instanceof JSONObject) return jsonToMap((JSONObject) v);
        if (v instanceof JSONArray) {
            JSONArray a = (JSONArray) v;
            List<Object> list = new ArrayList<>();
            for (int i = 0; i < a.length(); i++) list.add(jsonToValue(a.get(i)));
            return list;
        }
        if (v instanceof Integer) return ((Integer) v).longValue();
        return v;
    }

    // ---- t766u Pilot Board: board/{uid} holds one card per pilot (name, level, friend code, look) with a server
    // pinnedAt. Cards older than 7 days simply stop being listed (the query reads only newer ones), so no cleanup job.
    void boardPin(final String opId, String json) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Friends is not available right now."); return; }
        final String uid = u.getUid();
        try {
            JSONObject o = new JSONObject(json == null || json.isEmpty() ? "{}" : json);
            String name = o.optString("name", lastProfile.optString("name", "Pilot")).trim();
            if (name.isEmpty()) name = "Pilot";
            if (name.length() > 24) name = name.substring(0, 24);
            long level = Math.max(1, o.optLong("level", lastProfile.optLong("level", 1)));
            Map<String, Object> card = new HashMap<>();
            card.put("uid", uid);
            card.put("name", name);
            card.put("level", level);
            String code = lastProfile.optString("code", "");
            if (code != null && !code.isEmpty()) card.put("code", code);
            JSONObject lk = o.optJSONObject("look");
            if (lk != null) card.put("look", jsonToMap(lk));
            card.put("pinnedAt", FieldValue.serverTimestamp());
            db.collection("board").document(uid).set(card)
                .addOnSuccessListener(mainExec, v -> {
                    JSONObject ok = new JSONObject();
                    try { ok.put("ok", true); } catch (Exception ignored) { }
                    emitResult(opId, true, ok);
                })
                .addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
        } catch (Exception e) { fail(opId, "error", String.valueOf(e.getMessage())); }
    }

    void boardMine(final String opId) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Friends is not available right now."); return; }
        db.collection("board").document(u.getUid()).get()
            .addOnSuccessListener(mainExec, snap -> {
                JSONObject o = new JSONObject();
                try {
                    o.put("ok", true);
                    o.put("exists", snap != null && snap.exists());
                    Timestamp t = snap != null && snap.exists() ? snap.getTimestamp("pinnedAt") : null;
                    o.put("pinnedAtMs", t == null ? 0 : t.toDate().getTime());
                } catch (Exception ignored) { }
                emitResult(opId, true, o);
            })
            .addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
    }

    void boardList(final String opId, String json) {
        if (user() == null || db == null) { fail(opId, "unavailable", "Friends is not available right now."); return; }
        long cutoff, lim;
        try {
            JSONObject o = new JSONObject(json == null || json.isEmpty() ? "{}" : json);
            cutoff = o.optLong("cutoffMs", System.currentTimeMillis() - 7L * 86400000L);
            lim = Math.max(1, Math.min(100, o.optLong("limit", 60)));
        } catch (Exception e) { cutoff = System.currentTimeMillis() - 7L * 86400000L; lim = 60; }
        db.collection("board")
            .whereGreaterThan("pinnedAt", new Timestamp(new Date(cutoff)))
            .orderBy("pinnedAt", Query.Direction.DESCENDING)
            .limit(lim)
            .get()
            .addOnSuccessListener(mainExec, qs -> {
                JSONObject res = new JSONObject();
                JSONArray arr = new JSONArray();
                for (QueryDocumentSnapshot d : qs) {
                    try {
                        JSONObject c = new JSONObject();
                        c.put("uid", d.getId());
                        c.put("name", d.getString("name") == null ? "Pilot" : d.getString("name"));
                        c.put("level", d.get("level") == null ? 1 : d.getLong("level"));
                        if (d.getString("code") != null) c.put("code", d.getString("code"));
                        Object lk = d.get("look");
                        if (lk instanceof Map) c.put("look", mapToJson((Map<?, ?>) lk));
                        Timestamp t = d.getTimestamp("pinnedAt");
                        c.put("pinnedAtMs", t == null ? 0 : t.toDate().getTime());
                        arr.put(c);
                    } catch (Exception ignored) { }
                }
                try { res.put("ok", true); res.put("cards", arr); } catch (Exception ignored) { }
                emitResult(opId, true, res);
            })
            .addOnFailureListener(mainExec, e -> fail(opId, "error", String.valueOf(e.getMessage())));
    }

    // ---- Permanent map spots (Dec 17): shared registry mapTiles/{tx_ty}. One doc per ~670 m map tile: the raw OSM places
    // the first pilot there saved (items + ids), the ids of every Bando shown there (bandos), and src 'osm' | 'gen'. The game
    // merges it with its own copy; the rules only let a write ADD places / Bandos. Denied (rules not deployed) -> "rules".
    private static final java.util.regex.Pattern MAP_TILE_ID = java.util.regex.Pattern.compile("^-?[0-9]{1,6}_-?[0-9]{1,6}$");

    void mapTileGet(final String opId, final String tile) {
        if (user() == null || db == null) { fail(opId, "unavailable", "Not signed in."); return; }
        if (tile == null || !MAP_TILE_ID.matcher(tile).matches()) { fail(opId, "missing", "Bad tile."); return; }
        db.collection("mapTiles").document(tile).get()
            .addOnSuccessListener(mainExec, snap -> {
                JSONObject o = new JSONObject();
                try {
                    o.put("ok", true);
                    boolean ex = snap != null && snap.exists();
                    o.put("exists", ex);
                    if (ex) {
                        JSONObject t = new JSONObject();
                        t.put("src", snap.getString("src") == null ? "osm" : snap.getString("src"));
                        Object items = snap.get("items"), bandos = snap.get("bandos");
                        t.put("items", items instanceof List ? valueToJson(items) : new JSONArray());
                        t.put("bandos", bandos instanceof List ? valueToJson(bandos) : new JSONArray());
                        Timestamp c = snap.getTimestamp("createdAt");
                        t.put("t", c == null ? System.currentTimeMillis() : c.toDate().getTime());
                        o.put("tile", t);
                    }
                } catch (Exception ignored) { }
                emitResult(opId, true, o);
            })
            .addOnFailureListener(mainExec, e -> fail(opId, denied(e) ? "rules" : "error", String.valueOf(e.getMessage())));
    }

    void mapTilePut(final String opId, String json) {
        FirebaseUser u = user();
        if (u == null || db == null) { fail(opId, "unavailable", "Not signed in."); return; }
        try {
            JSONObject o = new JSONObject(json == null || json.isEmpty() ? "{}" : json);
            String tile = o.optString("tile", "");
            String src = o.optString("src", "");
            JSONArray items = o.optJSONArray("items"), ids = o.optJSONArray("ids"), bandos = o.optJSONArray("bandos");
            if (!MAP_TILE_ID.matcher(tile).matches() || !("osm".equals(src) || "gen".equals(src)) || items == null || ids == null || bandos == null
                || items.length() > 400 || ids.length() != items.length() || bandos.length() > 200) { fail(opId, "missing", "Bad tile."); return; }
            Map<String, Object> m = new HashMap<>();
            m.put("v", 1L);
            m.put("src", src);
            m.put("items", jsonToValue(items));
            m.put("ids", jsonToValue(ids));
            m.put("bandos", jsonToValue(bandos));
            m.put("updatedAt", FieldValue.serverTimestamp());
            m.put("updatedBy", u.getUid());
            if (o.optBoolean("create", false)) m.put("createdAt", FieldValue.serverTimestamp());
            db.collection("mapTiles").document(tile).set(m, SetOptions.merge())
                .addOnSuccessListener(mainExec, v -> {
                    JSONObject r = new JSONObject();
                    try { r.put("ok", true); } catch (Exception ignored) { }
                    emitResult(opId, true, r);
                })
                .addOnFailureListener(mainExec, e -> fail(opId, denied(e) ? "rules" : "error", String.valueOf(e.getMessage())));
        } catch (Exception e) { fail(opId, "error", String.valueOf(e.getMessage())); }
    }

    private void fail(String opId, String reason, String message) {
        JSONObject err = new JSONObject();
        try { err.put("ok", false); err.put("reason", reason); err.put("message", message); } catch (Exception ignored) { }
        emitResult(opId, false, err);
    }
}
