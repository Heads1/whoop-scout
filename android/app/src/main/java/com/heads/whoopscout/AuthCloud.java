package com.heads.whoopscout;

import android.app.Activity;
import android.content.Intent;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;

import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import com.google.firebase.FirebaseApp;
import com.google.firebase.Timestamp;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseUser;
import com.google.firebase.auth.GoogleAuthProvider;
import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FieldValue;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.FirebaseFirestoreException;
import com.google.firebase.firestore.FirebaseFirestoreSettings;
import com.google.firebase.firestore.ListenerRegistration;
import com.google.firebase.firestore.PersistentCacheSettings;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executor;

/**
 * Native Google sign-in (Credential Manager "Sign in with Google", with play-services-auth as a fallback)
 * -> Firebase Auth, plus Firestore cloud save of players/{uid}. Results are pushed to the WebView via JS callbacks:
 *   window.onNativeAuth(userJsonString) / window.onNativeAuthError(code, message)
 *   window.onNativeCloudLoad(status, stateJsonOrNull, updatedAtMs, message)   status: ok | none | denied | offline | error
 *   window.onNativeCloudStatus(status, message)                                status: synced | denied | error
 */
public class AuthCloud {
    public interface Js { void run(String code); }

    static final int RC_LEGACY_SIGN_IN = 9101;
    private static final String TAG = "WhoopScoutCloud";

    private final Activity act;
    private final Js js;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Executor mainExec = new Executor() { @Override public void execute(Runnable r) { main.post(r); } };
    private FirebaseAuth auth;
    private FirebaseFirestore db;
    private ListenerRegistration xmasReg;
    private String xmasFlag = "";
    private String powerHourFlagJson = "";   // Hump Day PowerHour override from the same doc: {"species":N,"skip":true}, "" = none
    private CredentialManager credentialManager;
    private long saveSeq = 0;

    AuthCloud(Activity a, Js js) {
        this.act = a;
        this.js = js;
        try {
            if (FirebaseApp.getApps(a).isEmpty()) FirebaseApp.initializeApp(a);
            auth = FirebaseAuth.getInstance();
            db = FirebaseFirestore.getInstance();
            // Offline-first: writes land in the on-device cache and sync when the network returns.
            db.setFirestoreSettings(new FirebaseFirestoreSettings.Builder()
                .setLocalCacheSettings(PersistentCacheSettings.newBuilder().build()).build());
        } catch (Exception e) {
            Log.e(TAG, "Firebase init failed", e);
        }
        credentialManager = CredentialManager.create(a);
        startXmasFlagListener();
    }

    // Public Firestore doc config/xmasEvent.enabled: "1" / "0" / "" (unset or unread). Console-only writes.
    private void startXmasFlagListener() {
        if (db == null) return;
        try {
            if (xmasReg != null) xmasReg.remove();
            xmasReg = db.collection("config").document("xmasEvent").addSnapshotListener(mainExec, (snap, err) -> {
                if (err != null) { Log.w(TAG, "xmasEvent flag: " + err.getMessage()); return; }
                powerHourFlagJson = readPowerHourFlag(snap);
                if (snap == null || !snap.exists() || !snap.contains("enabled")) { xmasFlag = ""; return; }
                Boolean v = snap.getBoolean("enabled");
                xmasFlag = (v == null) ? "" : (v ? "1" : "0");
            });
        } catch (Exception e) { Log.w(TAG, "xmasEvent listener failed", e); }
    }
    // Audit battery fix: this was the one Firestore listener left running in the background, which kept Firestore's
    // network stream open after FriendsCloud.pause() had dropped its own. Drop it while paused; the last flag value
    // stays in memory, and on resume the listener re-attaches and refreshes it.
    private boolean xmasPaused = false;
    void pause() {
        if (xmasReg == null) return;
        try { xmasReg.remove(); } catch (Exception ignored) { }
        xmasReg = null;
        xmasPaused = true;
    }
    void resume() {
        if (!xmasPaused) return;
        xmasPaused = false;
        startXmasFlagListener();
    }
    String xmasEventFlag() { return xmasFlag == null ? "" : xmasFlag; }
    String powerHourFlag() { return powerHourFlagJson == null ? "" : powerHourFlagJson; }
    // Optional config/xmasEvent fields for the weekly Hump Day PowerHour: powerHourSpecies (number, a Dex number) and powerHourSkip (boolean).
    private static String readPowerHourFlag(com.google.firebase.firestore.DocumentSnapshot snap) {
        try {
            if (snap == null || !snap.exists()) return "";
            long species = 0;
            boolean skip = false;
            try { if (snap.contains("powerHourSpecies")) { Long l = snap.getLong("powerHourSpecies"); if (l != null) species = l; } } catch (RuntimeException ignored) { }
            try { if (snap.contains("powerHourSkip")) { Boolean b = snap.getBoolean("powerHourSkip"); skip = b != null && b; } } catch (RuntimeException ignored) { }
            if (species <= 0 && !skip) return "";
            return "{\"species\":" + species + ",\"skip\":" + (skip ? "true" : "false") + "}";
        } catch (RuntimeException e) { return ""; }
    }

    private String webClientId() {
        return act.getString(R.string.default_web_client_id);
    }

    private static String q(String s) { return s == null ? "null" : JSONObject.quote(s); }

    // ---------------------------------------------------------------- auth
    String currentUserJson() {
        FirebaseUser u = auth == null ? null : auth.getCurrentUser();
        if (u == null) return "";
        try {
            JSONObject o = new JSONObject();
            o.put("uid", u.getUid());
            o.put("name", u.getDisplayName() == null ? "" : u.getDisplayName());
            o.put("email", u.getEmail() == null ? "" : u.getEmail());
            o.put("photo", u.getPhotoUrl() == null ? "" : u.getPhotoUrl().toString());
            return o.toString();
        } catch (Exception e) { return ""; }
    }

    private void emitAuth() { js.run("window.onNativeAuth && window.onNativeAuth(" + q(currentUserJson()) + ")"); }
    private void emitAuthError(String code, String msg) {
        Log.w(TAG, "sign-in error " + code + ": " + msg);
        js.run("window.onNativeAuthError && window.onNativeAuthError(" + q(code) + "," + q(msg) + ")");
    }

    void signIn() {
        if (auth == null) { emitAuthError("init", "Firebase failed to start"); return; }
        if (auth.getCurrentUser() != null) { emitAuth(); return; }
        GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(webClientId()).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        credentialManager.getCredentialAsync(act, request, new CancellationSignal(), mainExec,
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override public void onResult(GetCredentialResponse r) { handleCredential(r.getCredential()); }
                @Override public void onError(@NonNull GetCredentialException e) {
                    if (e instanceof GetCredentialCancellationException) { emitAuthError("cancelled", "Sign-in cancelled"); return; }
                    Log.w(TAG, "Credential Manager failed, falling back to GoogleSignIn: " + e.getType() + " " + e.getMessage());
                    legacySignIn();
                }
            });
    }

    private void handleCredential(Credential c) {
        try {
            if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                GoogleIdTokenCredential g = GoogleIdTokenCredential.createFrom(c.getData());
                firebaseSignIn(g.getIdToken());
            } else {
                emitAuthError("credential", "Unexpected credential type " + c.getType());
            }
        } catch (Exception e) {
            emitAuthError("credential", String.valueOf(e.getMessage()));
        }
    }

    @SuppressWarnings("deprecation")
    private void legacySignIn() {
        try {
            GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                .requestIdToken(webClientId()).requestEmail().build();
            act.startActivityForResult(GoogleSignIn.getClient(act, gso).getSignInIntent(), RC_LEGACY_SIGN_IN);
        } catch (Exception e) {
            emitAuthError("unavailable", "Google sign-in is not available on this device: " + e.getMessage());
        }
    }

    @SuppressWarnings("deprecation")
    boolean onActivityResult(int requestCode, Intent data) {
        if (requestCode != RC_LEGACY_SIGN_IN) return false;
        try {
            GoogleSignInAccount acc = GoogleSignIn.getSignedInAccountFromIntent(data).getResult(ApiException.class);
            if (acc == null || acc.getIdToken() == null) { emitAuthError("token", "No ID token returned"); return true; }
            firebaseSignIn(acc.getIdToken());
        } catch (ApiException e) {
            int sc = e.getStatusCode();
            if (sc == 12501 || sc == 16) emitAuthError("cancelled", "Sign-in cancelled");
            else emitAuthError("google-" + sc, "Google sign-in failed (code " + sc + ")");
        }
        return true;
    }

    private void firebaseSignIn(String idToken) {
        auth.signInWithCredential(GoogleAuthProvider.getCredential(idToken, null))
            .addOnSuccessListener(mainExec, r -> emitAuth())
            .addOnFailureListener(mainExec, e -> emitAuthError("firebase", String.valueOf(e.getMessage())));
    }

    @SuppressWarnings("deprecation")
    void signOut() {
        try { if (auth != null) auth.signOut(); } catch (Exception ignored) { }
        try {
            credentialManager.clearCredentialStateAsync(new ClearCredentialStateRequest(), new CancellationSignal(), mainExec,
                new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override public void onResult(Void v) { }
                    @Override public void onError(@NonNull ClearCredentialException e) { }
                });
        } catch (Exception ignored) { }
        try {
            GoogleSignIn.getClient(act, new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN).build()).signOut();
        } catch (Exception ignored) { }
    }

    // ---------------------------------------------------------------- cloud save
    private DocumentReference doc() {
        FirebaseUser u = auth == null ? null : auth.getCurrentUser();
        if (u == null || db == null) return null;
        return db.collection("players").document(u.getUid());
    }

    private static String statusFor(Exception e) {
        if (e instanceof FirebaseFirestoreException) {
            FirebaseFirestoreException.Code c = ((FirebaseFirestoreException) e).getCode();
            if (c == FirebaseFirestoreException.Code.PERMISSION_DENIED || c == FirebaseFirestoreException.Code.UNAUTHENTICATED) return "denied";
            if (c == FirebaseFirestoreException.Code.UNAVAILABLE || c == FirebaseFirestoreException.Code.DEADLINE_EXCEEDED) return "offline";
        }
        return "error";
    }

    void load() {
        DocumentReference ref = doc();
        if (ref == null) { js.run("window.onNativeCloudLoad && window.onNativeCloudLoad('error',null,0,'not signed in')"); return; }
        ref.get()
            .addOnSuccessListener(mainExec, (DocumentSnapshot snap) -> {
                // A copy served from the phone's own cache is not proof of what the server holds (another phone may have
                // moved on). Report it as "can't reach the cloud" so the game keeps retrying instead of trusting it.
                if (snap != null && snap.getMetadata().isFromCache()) {
                    js.run("window.onNativeCloudLoad && window.onNativeCloudLoad('offline',null,0,'cached copy only')");
                    return;
                }
                if (snap == null || !snap.exists()) {
                    js.run("window.onNativeCloudLoad && window.onNativeCloudLoad('none',null,0,null)");
                    return;
                }
                try {
                    String state;
                    Object st = snap.get("state");
                    if (st instanceof Map) state = toJson(st).toString();
                    else state = snap.getString("stateJson");
                    Long ts = snap.getLong("updatedAtMs");
                    js.run("window.onNativeCloudLoad && window.onNativeCloudLoad('ok'," + q(state) + "," + (ts == null ? 0 : ts) + ",null)");
                } catch (Exception e) {
                    js.run("window.onNativeCloudLoad && window.onNativeCloudLoad('error',null,0," + q(String.valueOf(e.getMessage())) + ")");
                }
            })
            .addOnFailureListener(mainExec, e -> {
                Log.w(TAG, "load failed", e);
                js.run("window.onNativeCloudLoad && window.onNativeCloudLoad(" + q(statusFor(e)) + ",null,0," + q(String.valueOf(e.getMessage())) + ")");
            });
    }

    void save(String stateJson, long updatedAtMs, String appVersion) { save(stateJson, updatedAtMs, appVersion, false); }

    /** allowReset is true only for the explicit Settings reset; every other write is refused if the cloud copy has more progress. */
    void save(String stateJson, long updatedAtMs, String appVersion, final boolean allowReset) {
        DocumentReference ref = doc();
        if (ref == null) return;
        final long seq = ++saveSeq;
        try {
            final JSONObject localState = new JSONObject(stateJson);
            final String ver = appVersion == null ? "" : appVersion;
            final FirebaseUser u = auth.getCurrentUser();
            final String displayName = u != null && u.getDisplayName() != null ? u.getDisplayName() : "";
            ref.getFirestore().runTransaction(tx -> {
                DocumentSnapshot snap = tx.get(ref);
                JSONObject toWrite = localState;
                if (snap != null && snap.exists()) {
                    Object st = snap.get("state");
                    if (st instanceof Map) {
                        JSONObject serverState = null;
                        try { serverState = (JSONObject) toJson(st); } catch (Exception ignored) { }
                        if (serverState != null) {
                            try {
                                toWrite = guardedState(localState, serverState, allowReset);
                            } catch (Exception ex) {
                                toWrite = localState; // merge helper failed: keep the previous behaviour (write the phone copy)
                            }
                            if (toWrite == null) return false; // the cloud has more progress: refuse, tell the game to reload it
                        }
                    }
                }
                Map<String, Object> d = new HashMap<>();
                try { d.put("state", fromJson(toWrite)); } catch (Exception ex) { throw new RuntimeException(ex); }
                d.put("schemaVersion", toWrite.optInt("schemaVersion", 1));
                d.put("level", toWrite.optInt("level", 1));
                d.put("xp", toWrite.optLong("xp", 0));
                d.put("bux", toWrite.optLong("bux", 0));
                d.put("displayName", displayName);
                d.put("appVersion", ver);
                d.put("updatedAtMs", updatedAtMs);
                d.put("updatedAt", FieldValue.serverTimestamp());
                tx.set(ref, d);
                return true;
            }).addOnSuccessListener(mainExec, v -> {
                  if (Boolean.FALSE.equals(v)) { js.run("window.onNativeCloudStatus && window.onNativeCloudStatus('stale','cloud has more progress')"); return; }
                  if (seq == saveSeq) js.run("window.onNativeCloudStatus && window.onNativeCloudStatus('synced',null)");
              })
              .addOnFailureListener(mainExec, e -> {
                  Log.w(TAG, "save failed", e);
                  js.run("window.onNativeCloudStatus && window.onNativeCloudStatus(" + q(statusFor(e)) + "," + q(String.valueOf(e.getMessage())) + ")");
              });
        } catch (Exception e) {
            js.run("window.onNativeCloudStatus && window.onNativeCloudStatus('error'," + q(String.valueOf(e.getMessage())) + ")");
        }
    }

    // ---------------------------------------------------------------- save guard (hotfix 1.0.2b)
    // Progress score: lifetime XP plus fight/spin/catch/park-win/evolve counts, all numbers that never go down.
    // Must match progressScore() in game-web/js/game.js (both are compared against the same kind of copy).
    private static final int MAX_LEVEL = 90;
    // Pilot XP from `level` to the next. Option B: keep 1-30 as
    // round(100 + 55L + 12.5 L^2 + 0.10 L^3), then add 5*(L-30)^3 after 30
    // and 55*(L-40)^3 after 40. Must stay in lockstep with game-web/js/game.js.
    private static long xpNeed(int level) {
        long over30 = Math.max(0, level - 30);
        long over40 = Math.max(0, level - 40);
        return Math.round(100 + 55 * (double) level + 12.5 * level * level + 0.10 * level * level * level)
            + 5 * over30 * over30 * over30
            + 55 * over40 * over40 * over40;
    }
    private static long nonNeg(double v) { return (Double.isNaN(v) || v <= 0) ? 0L : (long) Math.floor(v); }
    static long progressScore(JSONObject st) {
        if (st == null) return 0L;
        double lv = st.optDouble("level", 1);
        int level = (int) Math.max(1, Math.min(MAX_LEVEL, Math.floor(Double.isNaN(lv) ? 1 : lv)));
        long total = 0;
        for (int l = 1; l < level; l++) total += xpNeed(l);
        if (level < MAX_LEVEL) total += nonNeg(st.optDouble("xp", 0));
        JSONObject j = st.optJSONObject("journal");
        if (j != null) {
            total += 25 * (nonNeg(j.optDouble("fights", 0)) + nonNeg(j.optDouble("spins", 0)) + nonNeg(j.optDouble("catches", 0))
                + nonNeg(j.optDouble("parkWins", 0)) + nonNeg(j.optDouble("evolves", 0)));
        }
        return total;
    }

    /** Decides what a save may write over the existing cloud state. Returns the state to write, or null to REFUSE the write.
     *  allowReset (explicit Settings reset only) skips every check. A newer reset epoch always wins over an older one. Within the same
     *  epoch a copy with LESS progress than the cloud is refused; trades that landed on the cloud are kept (see mergeNewerTradeState). */
    static JSONObject guardedState(JSONObject local, JSONObject server, boolean allowReset) throws Exception {
        if (allowReset) return local;
        long serverEpoch = resetEpochOf(server);
        long localEpoch = resetEpochOf(local);
        if (localEpoch > serverEpoch) return local;     // push the wiped character; do not merge old-epoch drones
        if (serverEpoch > localEpoch) return server;    // do not overwrite a newer-epoch cloud with a stale local
        if (progressScore(local) < progressScore(server)) return null;
        long serverRev = server.optLong("tradeRevision", 0);
        long localRev = local.optLong("tradeRevision", 0);
        if (serverRev > localRev) return mergeNewerTradeState(local, server);
        return local;
    }

    /** Missing resetEpoch is treated as 0 (pre-1.0 saves). */
    private static long resetEpochOf(JSONObject state) {
        if (state == null || !state.has("resetEpoch")) return 0L;
        try { return state.optLong("resetEpoch", 0L); } catch (Exception e) { return 0L; }
    }

    /** If the server bag is ahead (a trade landed), keep server drones / trade fields.
     *  Only used when local and server share the same resetEpoch. */
    private static JSONObject mergeNewerTradeState(JSONObject local, JSONObject server) throws Exception {
        JSONObject out = new JSONObject(local.toString());
        if (server.has("drones")) out.put("drones", server.get("drones"));
        if (server.has("tradeRevision")) out.put("tradeRevision", server.get("tradeRevision"));
        if (server.has("activeDroneId")) out.put("activeDroneId", server.get("activeDroneId"));
        if (server.has("battleTeam")) out.put("battleTeam", server.get("battleTeam"));
        JSONObject localFr = local.optJSONObject("friends");
        JSONObject serverFr = server.optJSONObject("friends");
        JSONObject friends = localFr != null ? new JSONObject(localFr.toString()) : new JSONObject();
        if (serverFr != null && serverFr.has("appliedTradeIds")) friends.put("appliedTradeIds", serverFr.get("appliedTradeIds"));
        out.put("friends", friends);
        return out;
    }

    // ---------------------------------------------------------------- JSON <-> Firestore values
    private static Object fromJson(Object v) throws Exception {
        if (v == null || v == JSONObject.NULL) return null;
        if (v instanceof JSONObject) {
            JSONObject o = (JSONObject) v;
            Map<String, Object> m = new HashMap<>();
            Iterator<String> it = o.keys();
            while (it.hasNext()) { String k = it.next(); m.put(k, fromJson(o.get(k))); }
            return m;
        }
        if (v instanceof JSONArray) {
            JSONArray a = (JSONArray) v;
            List<Object> l = new ArrayList<>();
            for (int i = 0; i < a.length(); i++) l.add(fromJson(a.get(i)));
            return l;
        }
        if (v instanceof Integer) return ((Integer) v).longValue();
        return v; // String, Long, Double, Boolean
    }

    private static Object toJson(Object v) throws Exception {
        if (v == null) return JSONObject.NULL;
        if (v instanceof Map) {
            JSONObject o = new JSONObject();
            for (Map.Entry<?, ?> e : ((Map<?, ?>) v).entrySet()) o.put(String.valueOf(e.getKey()), toJson(e.getValue()));
            return o;
        }
        if (v instanceof List) {
            JSONArray a = new JSONArray();
            for (Object x : (List<?>) v) a.put(toJson(x));
            return a;
        }
        if (v instanceof Timestamp) return ((Timestamp) v).toDate().getTime();
        return v;
    }
}
