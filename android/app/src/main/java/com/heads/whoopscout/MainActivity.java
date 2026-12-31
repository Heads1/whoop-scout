package com.heads.whoopscout;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.app.DownloadManager;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.hardware.GeomagneticField;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Log;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.Toast;
import android.view.Surface;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.InputStream;
import java.util.Calendar;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Whoop Scout demo shell: a full-screen WebView that serves the bundled game from
 * https://appassets.whoopscout.local/ (so the page has a real https origin for fetch/CORS
 * and localStorage), plus a small native bridge for GPS fixes and compass heading.
 */
public class MainActivity extends Activity implements SensorEventListener {

    private static final String ASSET_HOST = "appassets.whoopscout.local";
    private static final String START_URL = "https://" + ASSET_HOST + "/index.html";
    private static final int REQ_LOCATION = 41;
    private static final int REQ_NOTIFY = 42;

    private WebView web;
    private ImageView nativeSplash;
    private static final int HEAD_GAMES_BG = 0xFFFEF9F3;
    private static final int DARK_GAME_BG = 0xFF0B0614;
    private LocationManager locationManager;
    private SensorManager sensorManager;
    private final Handler main = new Handler(Looper.getMainLooper());
    private boolean locationRunning = false;
    private final LocationGuard locationGuard = new LocationGuard();
    private boolean pageReady = false;
    private AuthCloud cloud;
    private FriendsCloud friends;
    private UpdateChecker updater;
    private boolean screensaverOn = false;

    // Oldest Android System WebView (Chromium major) the bundled game is verified to run on (see tools/web/build_legacy.mjs).
    private static final int MIN_WEBVIEW_MAJOR = 69;
    private static int renderGoneCount = 0;

    private final float[] rotationMatrix = new float[9];
    private final float[] remapped = new float[9];
    private final float[] orientation = new float[3];
    private float smoothedHeading = Float.NaN;
    private long lastHeadingPush = 0;
    private float declination = 0f;

    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html");
        MIME.put("js", "application/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("png", "image/png");
        MIME.put("webp", "image/webp");   // v0.7 monster art
        MIME.put("vrm", "application/octet-stream");
        MIME.put("jpg", "image/jpeg");
        MIME.put("mp3", "audio/mpeg");
        MIME.put("mp4", "video/mp4");
        MIME.put("svg", "image/svg+xml");
        MIME.put("txt", "text/plain");
    }

    private final LocationListener locationListener = new LocationListener() {
        @Override public void onLocationChanged(Location loc) { pushLocation(loc); }
        @Override public void onStatusChanged(String p, int s, Bundle b) { }
        @Override public void onProviderEnabled(String p) { js("window.onNativeProvider && window.onNativeProvider(true)"); }
        @Override public void onProviderDisabled(String p) { js("window.onNativeProvider && window.onNativeProvider(false)"); }
    };

    // Matches XMAS_EVENT.windowStart/windowEnd in game-web/js/data.js (Dec 1–31, local time).
    // The system starting window still uses the date-neutral AppTheme color; this only
    // applies once the activity process is running.
    private static boolean inXmasWindow() {
        Calendar c = Calendar.getInstance();
        int month = c.get(Calendar.MONTH);
        int day = c.get(Calendar.DAY_OF_MONTH);
        return month == Calendar.DECEMBER && day >= 1 && day <= 31;
    }

    // ---- Golden Day (Jan 1): launch theme art + launcher icon. The game (JS) reports its trusted-time answer through
    // goldenDayReport(); that answer is stored against the phone's calendar day. Before JS has reported (cold start) or when the
    // stored answer is for another day, fall back to the phone's date (Jan 1) unless the New Year master switch was last seen off.
    private static final String GOLD_PREFS = "ws_golden_day";
    private static String phoneDayKey() {
        Calendar c = Calendar.getInstance();
        return c.get(Calendar.YEAR) + "-" + (c.get(Calendar.MONTH) + 1) + "-" + c.get(Calendar.DAY_OF_MONTH);
    }
    private boolean goldenDayNow() {
        try {
            SharedPreferences sp = getSharedPreferences(GOLD_PREFS, MODE_PRIVATE);
            String rec = sp.getString("rec", "");
            if (rec.startsWith(phoneDayKey() + ":")) return rec.endsWith(":1");
            if (!sp.getBoolean("newyearOn", true)) return false;
            Calendar c = Calendar.getInstance();
            return c.get(Calendar.MONTH) == Calendar.JANUARY && c.get(Calendar.DAY_OF_MONTH) == 1;
        } catch (Exception e) { return false; }
    }
    private boolean aliasEnabled(ComponentName cn, boolean manifestDefault) {
        int s = getPackageManager().getComponentEnabledSetting(cn);
        if (s == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT) return manifestDefault;
        return s == PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
    }
    // Enable the wanted launcher alias first, then disable the other, so there is never a moment with no launcher entry.
    // No-op when already in the wanted state (launchers can briefly refresh or drop pinned shortcuts when it flips).
    private void applyLauncherIcon() {
        try {
            ComponentName normal = new ComponentName(this, "com.heads.whoopscout.LauncherNormal");
            ComponentName golden = new ComponentName(this, "com.heads.whoopscout.LauncherGolden");
            ComponentName gen2 = new ComponentName(this, "com.heads.whoopscout.LauncherGen2");
            boolean wantGold = goldenDayNow();
            boolean wantGen2 = !wantGold && gen2SplashNow();
            boolean gOn = aliasEnabled(golden, false), nOn = aliasEnabled(normal, true), xOn = aliasEnabled(gen2, false);
            if (wantGold) {
                if (gOn && !nOn && !xOn) return;
            } else if (wantGen2) {
                if (xOn && !nOn && !gOn) return;
            } else if (nOn && !gOn && !xOn) return;
            PackageManager pm = getPackageManager();
            ComponentName on = wantGold ? golden : (wantGen2 ? gen2 : normal);
            pm.setComponentEnabledSetting(on, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
            if (!on.equals(normal)) pm.setComponentEnabledSetting(normal, PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
            if (!on.equals(golden)) pm.setComponentEnabledSetting(golden, PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
            if (!on.equals(gen2)) pm.setComponentEnabledSetting(gen2, PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        } catch (Exception e) { Log.w("WhoopScout", "applyLauncherIcon", e); }
    }

    // ---- Gen 2 launch art (Red Giant): the default launch theme once Gen 2 is live (2027-01-02T05:00:00Z). The game (JS) reports
    // its trusted-time answer through gen2SplashReport(); once reported "on" it sticks. Otherwise the phone's clock decides.
    // Golden Day and the Xmas window keep priority over it (see onCreate).
    private static final String GEN2_PREFS = "ws_gen2_splash";
    private static final long GEN2_RELEASE_MS = 1798866000000L;   // 2027-01-02T05:00:00Z, same as D.GEN2_RELEASE.utc
    private boolean gen2SplashNow() {
        try {
            if (getSharedPreferences(GEN2_PREFS, MODE_PRIVATE).getBoolean("on", false)) return true;
            return System.currentTimeMillis() >= GEN2_RELEASE_MS;
        } catch (Exception e) { return false; }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Keep AppTheme (#FEF9F3) for the Head Games launch splash; seasonal loading art renders in WebView underneath.
        super.onCreate(savedInstanceState);
        applyLauncherIcon();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        locationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);

        web = new WebView(this);
        web.setBackgroundColor(HEAD_GAMES_BG);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setHapticFeedbackEnabled(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        // Identify the app to OpenFreeMap / Overpass per their usage policies.
        s.setUserAgentString(s.getUserAgentString() + " WhoopScoutDemo/0.9.4 (com.heads.whoopscout; FPV GPS game demo)");

        PushNotify.init(this);
        cloud = new AuthCloud(this, new AuthCloud.Js() { @Override public void run(String code) { js(code); } });
        friends = new FriendsCloud(new AuthCloud.Js() { @Override public void run(String code) { js(code); } });
        PushNotify.refreshToken(this);
        updater = new UpdateChecker();
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                android.util.Log.d("WhoopScout", m.message() + " @" + m.sourceId() + ":" + m.lineNumber());
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                if (!ASSET_HOST.equals(req.getUrl().getHost())) return null; // network as usual
                String path = req.getUrl().getPath();
                if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
                try {
                    InputStream in = getAssets().open("www" + path);
                    String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.US);
                    String mime = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
                    WebResourceResponse r = new WebResourceResponse(mime, "utf-8", in);
                    Map<String, String> h = new HashMap<>();
                    h.put("Access-Control-Allow-Origin", "*");
                    h.put("Cache-Control", "no-cache");
                    r.setResponseHeaders(h);
                    return r;
                } catch (Exception e) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
                }
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !ASSET_HOST.equals(req.getUrl().getHost());
            }
            // The WebView renderer died (out of memory on small tablets, or a driver crash): rebuild instead of dying.
            @Override
            @android.annotation.TargetApi(26)
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                Log.e("WhoopScout", "WebView render process gone, crashed=" + (detail != null && detail.didCrash()) + " count=" + renderGoneCount);
                if (++renderGoneCount <= 2) main.post(new Runnable() { @Override public void run() { recreate(); } });
                return true;
            }
            @Override
            public void onPageFinished(WebView view, String url) {
                pageReady = true;
                js("window.onNativeReady && window.onNativeReady(" + hasLocationPermission() + ")");
                js("window.onNativeLocationGuard && window.onNativeLocationGuard(" + locationGuard.toJson() + ")");
                if (hasLocationPermission()) startLocation();
            }
        });
        Log.i("WhoopScout", "WebView: " + webViewVersionString() + " | Android " + Build.VERSION.RELEASE + " (SDK " + Build.VERSION.SDK_INT + ") | "
                + Build.MANUFACTURER + " " + Build.MODEL);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(HEAD_GAMES_BG);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        nativeSplash = new ImageView(this);
        nativeSplash.setImageResource(R.drawable.head_games_splash);
        nativeSplash.setScaleType(ImageView.ScaleType.CENTER_CROP);
        nativeSplash.setBackgroundColor(HEAD_GAMES_BG);
        root.addView(nativeSplash, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        // Safety fallback so native overlay always clears even if WebView fails to paint.
        main.postDelayed(new Runnable() { @Override public void run() { removeNativeSplash(); } }, 2200);
        web.loadUrl(START_URL);
        main.postDelayed(new Runnable() { @Override public void run() { warnIfWebViewTooOld(); } }, 600);
        // Cold start: check for an update (maybeCheck also runs from onResume; at most once every 15 min).
        if (updater != null) updater.maybeCheck(this);
    }

    // ---------------- WebView version guard ----------------
    private String webViewVersionString() {
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                PackageInfo pi = WebView.getCurrentWebViewPackage();
                if (pi != null) return pi.packageName + " " + pi.versionName;
            }
        } catch (Throwable ignored) { }
        return "Chrome/" + webViewMajor() + " (package unknown)";
    }
    private int webViewMajor() {
        try {
            String ua = web != null ? web.getSettings().getUserAgentString() : null;
            if (ua != null) {
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrome/(\\d+)").matcher(ua);
                if (m.find()) return Integer.parseInt(m.group(1));
            }
        } catch (Throwable ignored) { }
        return 0;
    }
    private void openWebViewUpdatePage() {
        String pkg = "com.google.android.webview";
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                PackageInfo pi = WebView.getCurrentWebViewPackage();
                if (pi != null && "com.android.chrome".equals(pi.packageName)) pkg = pi.packageName; // Chrome is the provider on some Android 7-9 builds
            }
        } catch (Throwable ignored) { }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception e) {
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + pkg)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
            catch (Exception ignored) { }
        }
    }
    /** Native heads-up for a WebView older than MIN_WEBVIEW_MAJOR. Shown once per WebView major; the in-page boot guard still covers real failures. */
    private void warnIfWebViewTooOld() {
        if (isFinishing()) return;
        final int major = webViewMajor();
        if (major <= 0 || major >= MIN_WEBVIEW_MAJOR) return;
        final SharedPreferences sp = getSharedPreferences("whoop_webview", MODE_PRIVATE);
        if (sp.getInt("warned_major", -1) == major) return;
        new AlertDialog.Builder(this)
            .setTitle("Update Android System WebView")
            .setMessage("Your WebView (Chrome " + major + ") is too old to run Whoop Scout reliably. Update \"Android System WebView\" in the Play Store, then reopen the game.")
            .setPositiveButton("Update", new DialogInterface.OnClickListener() {
                @Override public void onClick(DialogInterface d, int w) { openWebViewUpdatePage(); }
            })
            .setNegativeButton("Try anyway", new DialogInterface.OnClickListener() {
                @Override public void onClick(DialogInterface d, int w) { sp.edit().putInt("warned_major", major).apply(); }
            })
            .show();
    }

    // ---------------- JS bridge ----------------
    private void removeNativeSplash() {
        if (nativeSplash == null) return;
        ViewGroup parent = (ViewGroup) nativeSplash.getParent();
        if (parent != null) parent.removeView(nativeSplash);
        nativeSplash = null;
    }

    private void applyDarkGameChrome() {
        removeNativeSplash();
        if (web != null) web.setBackgroundColor(DARK_GAME_BG);
        try {
            getWindow().setStatusBarColor(DARK_GAME_BG);
            getWindow().setNavigationBarColor(DARK_GAME_BG);
            if (Build.VERSION.SDK_INT >= 23) {
                View decor = getWindow().getDecorView();
                decor.setSystemUiVisibility(decor.getSystemUiVisibility() & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
            }
        } catch (Throwable ignored) { }
    }

    public class Bridge {
        @JavascriptInterface public String webViewVersion() { return webViewVersionString(); }
        @JavascriptInterface public void openWebViewUpdate() {
            main.post(new Runnable() { @Override public void run() { openWebViewUpdatePage(); } });
        }
        @JavascriptInterface public boolean isNative() { return true; }
        @JavascriptInterface public void hideNativeSplash() {
            main.post(new Runnable() { @Override public void run() { removeNativeSplash(); } });
        }
        @JavascriptInterface public void onSplashDismissed() {
            main.post(new Runnable() { @Override public void run() { applyDarkGameChrome(); } });
        }
        @JavascriptInterface public void setScreensaver(final boolean on) {
            main.post(new Runnable() {
                @Override public void run() {
                    screensaverOn = on;
                    applyScreensaverBrightness(on);
                }
            });
        }
        @JavascriptInterface public boolean hasLocationPermission() { return MainActivity.this.hasLocationPermission(); }
        @JavascriptInterface public void requestLocationPermission() {
            main.post(new Runnable() { @Override public void run() { askLocation(); } });
        }
        @JavascriptInterface public void startLocation() {
            main.post(new Runnable() { @Override public void run() { MainActivity.this.startLocation(); } });
        }
        @JavascriptInterface public boolean isOnline() {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkInfo ni = cm == null ? null : cm.getActiveNetworkInfo();
            return ni != null && ni.isConnected();
        }
        // Fix #17: server clock offset (server time - phone time, ms) from an HTTPS Date header, or "" when unknown.
        // Golden Day: the game's trusted-time answer (golden = it is Golden Day, masterOn = EVENTS.newyear.on). Drives the launcher icon.
        @JavascriptInterface public void goldenDayReport(final boolean golden, final boolean masterOn) {
            try {
                getSharedPreferences(GOLD_PREFS, MODE_PRIVATE).edit().putString("rec", phoneDayKey() + ":" + (golden ? "1" : "0")).putBoolean("newyearOn", masterOn).apply();
            } catch (Exception e) { Log.w("WhoopScout", "goldenDayReport", e); }
            main.post(new Runnable() { @Override public void run() { applyLauncherIcon(); } });
        }
        // Gen 2 launch art: the game's trusted-time answer (on = Gen 2 is live).
        @JavascriptInterface public void gen2SplashReport(final boolean on) {
            try { getSharedPreferences(GEN2_PREFS, MODE_PRIVATE).edit().putBoolean("on", on).apply(); } catch (Exception e) { Log.w("WhoopScout", "gen2SplashReport", e); }
            main.post(new Runnable() { @Override public void run() { applyLauncherIcon(); } });
        }
        @JavascriptInterface public String xmasEventFlag() {
            return cloud == null ? "" : cloud.xmasEventFlag();
        }
        @JavascriptInterface public String powerHourFlag() {   // Hump Day PowerHour override (JSON) from config/xmasEvent, or ""
            return cloud == null ? "" : cloud.powerHourFlag();
        }
        @JavascriptInterface public String serverTimeOffsetMs() {
            return serverClock.offsetMs(System.currentTimeMillis(), android.os.SystemClock.elapsedRealtime());   // GEN2-LOCK: live, not a stale fixed offset
        }
        // Fix D: durable second copy of the save (SharedPreferences apply() is flushed before the activity stops,
        // unlike WebView localStorage, which commits a few seconds later and can lose the last write when the app is closed).
        @JavascriptInterface public void saveMirrorPut(final String uid, final String json) {
            if (uid == null || uid.isEmpty() || json == null) return;
            try { getSharedPreferences("ws_save_mirror", MODE_PRIVATE).edit().putString("save." + uid, json).apply(); } catch (Exception e) { Log.w("WhoopScout", "saveMirrorPut", e); }
        }
        @JavascriptInterface public String saveMirrorGet(final String uid) {
            if (uid == null || uid.isEmpty()) return "";
            try { return getSharedPreferences("ws_save_mirror", MODE_PRIVATE).getString("save." + uid, ""); } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public String appVersion() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
            catch (Exception e) { return "?"; }
        }
        /** Settings "Clean up storage": delete leftover update APKs in the app cache. Returns JSON. */
        @JavascriptInterface public String cleanupStorage() {
            if (updater == null) updater = new UpdateChecker();
            return updater.cleanStorage(MainActivity.this);
        }
        /** Opens the system Downloads screen so the player can delete browser-saved APKs. */
        @JavascriptInterface public void openDownloads() {
            main.post(new Runnable() {
                @Override public void run() {
                    try {
                        startActivity(new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS)
                            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this,
                            "Open your Files app and delete old Whoop Scout APKs in Downloads.",
                            Toast.LENGTH_LONG).show();
                    }
                }
            });
        }
        // ---- Google sign-in + Firestore cloud save (see AuthCloud) ----
        @JavascriptInterface public String getAuthUser() { return cloud == null ? "" : cloud.currentUserJson(); }
        @JavascriptInterface public void signIn() {
            main.post(new Runnable() { @Override public void run() { cloud.signIn(); } });
        }
        @JavascriptInterface public void signOut() {
            main.post(new Runnable() { @Override public void run() { cloud.signOut(); } });
        }
        @JavascriptInterface public void cloudLoad() {
            main.post(new Runnable() { @Override public void run() { cloud.load(); } });
        }
        @JavascriptInterface public void cloudSave(final String stateJson, final double updatedAtMs) {
            final String ver = appVersion();
            main.post(new Runnable() { @Override public void run() { cloud.save(stateJson, (long) updatedAtMs, ver, false); } });
        }
        /** Same as cloudSave, with the explicit-reset flag (the Settings reset is the only caller that passes true). */
        @JavascriptInterface public void cloudSaveGuarded(final String stateJson, final double updatedAtMs, final boolean allowReset) {
            final String ver = appVersion();
            main.post(new Runnable() { @Override public void run() { cloud.save(stateJson, (long) updatedAtMs, ver, allowReset); } });
        }
        @JavascriptInterface public void friendsStart(final String profileJson) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.start(profileJson); } });
        }
        @JavascriptInterface public void friendsStop() {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.stop(); } });
        }
        @JavascriptInterface public void friendsSyncProfile(final String opId, final String patchJson) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.syncProfile(opId, patchJson); } });
        }
        @JavascriptInterface public void friendsGetProfile(final String opId, final String uid) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.getProfile(opId, uid); } });
        }
        @JavascriptInterface public void friendsClaimHandle(final String opId, final String handle) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.claimHandle(opId, handle); } });
        }
        @JavascriptInterface public void friendsSendRequest(final String opId, final String queryJson) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.sendRequest(opId, queryJson); } });
        }
        @JavascriptInterface public void friendsAccept(final String opId, final String requestId) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.accept(opId, requestId); } });
        }
        @JavascriptInterface public void friendsDecline(final String opId, final String requestId) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.decline(opId, requestId); } });
        }
        @JavascriptInterface public void friendsRemove(final String opId, final String uid) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.remove(opId, uid); } });
        }
        @JavascriptInterface public void friendsBlock(final String opId, final String uid) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.block(opId, uid); } });
        }
        @JavascriptInterface public void friendsOfferTrade(final String opId, final String json) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.offerTrade(opId, json); } });
        }
        @JavascriptInterface public void friendsReplyTrade(final String opId, final String json) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.replyTrade(opId, json); } });
        }
        @JavascriptInterface public void friendsAcceptTrade(final String opId, final String json) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.acceptTrade(opId, json); } });
        }
        @JavascriptInterface public void friendsBoardPin(final String opId, final String json) {   // t766u Pilot Board
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.boardPin(opId, json); } });
        }
        @JavascriptInterface public void friendsBoardMine(final String opId, final String unused) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.boardMine(opId); } });
        }
        @JavascriptInterface public void friendsBoardList(final String opId, final String json) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.boardList(opId, json); } });
        }
        @JavascriptInterface public void friendsMapTileGet(final String opId, final String tile) {   // permanent map spots registry
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.mapTileGet(opId, tile); } });
        }
        @JavascriptInterface public void friendsMapTilePut(final String opId, final String json) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.mapTilePut(opId, json); } });
        }
        @JavascriptInterface public void friendsAckResult(final String opId, final String tradeId) {   // fix #1
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.ackResult(opId, tradeId); } });
        }
        @JavascriptInterface public void friendsSendPresent(final String opId, final String json) {   // Xmas update A
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.sendPresent(opId, json); } });
        }
        @JavascriptInterface public void friendsClaimPresent(final String opId, final String presentId) {   // Xmas update A
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.claimPresent(opId, presentId); } });
        }
        // Friend battles (async): battleTeam/{uid}, battleSent/{me}/to/{friend}, battleResults/{id}
        @JavascriptInterface public void friendsBattleTeamSave(final String opId, final String json) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.battleTeamSave(opId, json); } });
        }
        @JavascriptInterface public void friendsBattleTeamGet(final String opId, final String uid) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.battleTeamGet(opId, uid); } });
        }
        @JavascriptInterface public void friendsBattleStart(final String opId, final String json) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.battleStart(opId, json); } });
        }
        @JavascriptInterface public void friendsBattleResult(final String opId, final String json) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.battleResult(opId, json); } });
        }
        @JavascriptInterface public void friendsClaimBattleResult(final String opId, final String id) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.claimBattleResult(opId, id); } });
        }
        @JavascriptInterface public void friendsSweepExpired(final String opId, final String ignored) {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.sweepExpired(opId); } });
        }
        // 1.1.4: Crew tab asks for fresh friend profiles (crew challenge + raid boss hits).
        @JavascriptInterface public void friendsRefreshProfiles() {
            main.post(new Runnable() { @Override public void run() { if (friends != null) friends.refreshFriendProfiles(); } });
        }
        @JavascriptInterface public String notifyStatus() {
            return PushNotify.statusJson(MainActivity.this);
        }
        @JavascriptInterface public void notifySync(final String json) {
            PushNotify.sync(MainActivity.this, json);
        }
        @JavascriptInterface public void notifyRequestPermission() {
            main.post(new Runnable() { @Override public void run() { askNotifyPermission(); } });
        }
        @JavascriptInterface public void notifyOpenSettings() {
            main.post(new Runnable() { @Override public void run() { PushNotify.openSystemSettings(MainActivity.this); } });
        }
        private Vibrator resolveVibrator() {
            if (Build.VERSION.SDK_INT >= 31) {
                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) {
                    Vibrator v = vm.getDefaultVibrator();
                    if (v != null) return v;
                }
            }
            return (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        }
        @JavascriptInterface public boolean hasVibrator() {
            try {
                Vibrator v = resolveVibrator();
                return v != null && v.hasVibrator();
            } catch (Exception e) {
                Log.w("WhoopScout", "hasVibrator check failed", e);
                return false;
            }
        }
        @JavascriptInterface public void vibrate(final double ms) {
            final long dur = Math.max(85L, Math.min(400L, Math.round(ms)));
            main.post(new Runnable() {
                @Override public void run() {
                    try {
                        Vibrator v = resolveVibrator();
                        if (v == null || !v.hasVibrator()) return;
                        if (Build.VERSION.SDK_INT >= 26) {
                            int amp = v.hasAmplitudeControl() ? 255 : VibrationEffect.DEFAULT_AMPLITUDE;
                            v.vibrate(VibrationEffect.createOneShot(dur, amp));
                        } else {
                            v.vibrate(dur);
                        }
                    } catch (Exception e) {
                        Log.w("WhoopScout", "vibrate failed", e);
                    }
                }
            });
        }
        @JavascriptInterface public String getLocationGuardState() {
            return locationGuard.toJson();
        }
        @JavascriptInterface public boolean isGpsEnabled() {
            try { return locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER); }
            catch (Exception e) { return false; }
        }
    }

    private boolean hasLocationPermission() {
        if (Build.VERSION.SDK_INT < 23) return true;
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void askLocation() {
        if (hasLocationPermission()) { startLocation(); js("window.onNativePermission && window.onNativePermission(true)"); return; }
        if (Build.VERSION.SDK_INT >= 23) {
            requestPermissions(new String[]{ Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, REQ_LOCATION);
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        if (code == REQ_NOTIFY) {
            PushNotify.markAsked(this);
            boolean granted = PushNotify.hasPermission(this) && PushNotify.notificationsEnabled(this);
            js("window.onNativeNotifyPermission && window.onNativeNotifyPermission(" + granted + ")");
            return;
        }
        if (code != REQ_LOCATION) return;
        boolean ok = hasLocationPermission();
        if (ok) startLocation();
        js("window.onNativePermission && window.onNativePermission(" + ok + ")");
    }

    private void askNotifyPermission() {
        PushNotify.markAsked(this);
        if (Build.VERSION.SDK_INT >= 33 && !PushNotify.hasPermission(this)) {
            requestPermissions(new String[]{ Manifest.permission.POST_NOTIFICATIONS }, REQ_NOTIFY);
            return;
        }
        boolean granted = PushNotify.notificationsEnabled(this);
        js("window.onNativeNotifyPermission && window.onNativeNotifyPermission(" + granted + ")");
    }

    @SuppressWarnings("MissingPermission")
    private void startLocation() {
        if (locationRunning || !hasLocationPermission() || locationManager == null) return;
        try {
            Location best = null;
            for (String p : new String[]{ LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER }) {
                if (!locationManager.getAllProviders().contains(p)) continue;
                Location l = locationManager.getLastKnownLocation(p);
                if (l != null) {
                    if (LocationGuard.isLocationMock(l)) {
                        pushLocation(l);
                    } else if (best == null || l.getTime() > best.getTime()) {
                        best = l;
                    }
                }
                locationManager.requestLocationUpdates(p, 1000L, 1f, locationListener, Looper.getMainLooper());
            }
            locationRunning = true;
            if (best != null) pushLocation(best);
        } catch (SecurityException e) {
            js("window.onNativePermission && window.onNativePermission(false)");
        } catch (Exception e) {
            android.util.Log.w("WhoopScout", "location start failed", e);
        }
    }

    private void stopLocation() {
        if (!locationRunning) return;
        try { locationManager.removeUpdates(locationListener); } catch (Exception ignored) { }
        locationRunning = false;
    }

    private void pushLocation(Location l) {
        if (l == null) return;
        LocationGuard.Result guard = locationGuard.inspect(l, android.os.SystemClock.elapsedRealtime());
        if (guard.stateChanged || !guard.forwardToGame) {
            js("window.onNativeLocationGuard && window.onNativeLocationGuard(" + guard.stateJson + ")");
        }
        if (!guard.forwardToGame) return;
        try {
            GeomagneticField g = new GeomagneticField((float) l.getLatitude(), (float) l.getLongitude(),
                (float) l.getAltitude(), System.currentTimeMillis());
            declination = g.getDeclination();
        } catch (Exception ignored) { }
        String speed = l.hasSpeed() ? String.valueOf(l.getSpeed()) : "null";
        String bearing = l.hasBearing() ? String.valueOf(l.getBearing()) : "null";
        String acc = l.hasAccuracy() ? String.valueOf(l.getAccuracy()) : "null";
        js(String.format(Locale.US, "window.onNativeLocation && window.onNativeLocation(%.7f,%.7f,%s,%s,%s,%d,'%s')",
            l.getLatitude(), l.getLongitude(), acc, speed, bearing, l.getTime(), l.getProvider()));
    }

    // ---------------- compass ----------------
    @Override
    public void onSensorChanged(SensorEvent e) {
        if (e.sensor.getType() != Sensor.TYPE_ROTATION_VECTOR) return;
        SensorManager.getRotationMatrixFromVector(rotationMatrix, e.values);
        int rot = getWindowManager().getDefaultDisplay().getRotation();
        int ax = SensorManager.AXIS_X, ay = SensorManager.AXIS_Y;
        if (rot == Surface.ROTATION_90) { ax = SensorManager.AXIS_Y; ay = SensorManager.AXIS_MINUS_X; }
        else if (rot == Surface.ROTATION_270) { ax = SensorManager.AXIS_MINUS_Y; ay = SensorManager.AXIS_X; }
        SensorManager.remapCoordinateSystem(rotationMatrix, ax, ay, remapped);
        SensorManager.getOrientation(remapped, orientation);
        float az = (float) Math.toDegrees(orientation[0]) + declination;
        az = (az + 360f) % 360f;
        if (Float.isNaN(smoothedHeading)) smoothedHeading = az;
        float diff = ((az - smoothedHeading + 540f) % 360f) - 180f;
        smoothedHeading = (smoothedHeading + diff * 0.15f + 360f) % 360f;
        long now = System.currentTimeMillis();
        if (now - lastHeadingPush > 100) {
            lastHeadingPush = now;
            js(String.format(Locale.US, "window.onNativeHeading && window.onNativeHeading(%.1f)", smoothedHeading));
        }
    }

    @Override public void onAccuracyChanged(Sensor s, int a) { }

    private void js(final String code) {
        if (!pageReady || web == null) return;
        main.post(new Runnable() { @Override public void run() { if (web != null) web.evaluateJavascript(code, null); } });
    }

    private void applyScreensaverBrightness(boolean on) {
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        lp.screenBrightness = on ? 0.01f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
        getWindow().setAttributes(lp);
    }

    // t488 perf: JS timers are paused while the app is in the background (after the save flush has run).
    private boolean activityPaused = false;

    // Fix #17: timers (Beacon, Bando restock, GiftCard delivery, Stick Time) no longer trust the phone clock alone.
    // We read the Date header of a tiny HTTPS request and keep the difference; the game uses it as "real now".
    // GEN2-LOCK (leak hunt): anchored to elapsedRealtime, so changing the phone clock after a fetch can't move "real now" (ServerClock.java).
    private final ServerClock serverClock = new ServerClock();
    private volatile long serverOffsetCheckedAt = 0;
    private void refreshServerClock() {
        long nowMono = android.os.SystemClock.elapsedRealtime();
        if (serverOffsetCheckedAt != 0 && nowMono - serverOffsetCheckedAt < 10L * 60L * 1000L) return;
        serverOffsetCheckedAt = nowMono;
        new Thread(new Runnable() {
            @Override public void run() {
                java.net.HttpURLConnection c = null;
                try {
                    long m0 = android.os.SystemClock.elapsedRealtime();
                    c = (java.net.HttpURLConnection) new java.net.URL("https://www.gstatic.com/generate_204").openConnection();
                    c.setRequestMethod("HEAD");
                    c.setConnectTimeout(5000);
                    c.setReadTimeout(5000);
                    c.setUseCaches(false);
                    c.getResponseCode();
                    long m1 = android.os.SystemClock.elapsedRealtime();
                    long date = c.getHeaderFieldDate("Date", 0L);
                    if (date > 0) serverClock.set(date + 500L, (m0 + m1) / 2L);   // Date has 1 s resolution
                } catch (Exception e) {
                    serverOffsetCheckedAt = 0;   // try again on the next resume
                } finally {
                    if (c != null) c.disconnect();
                }
            }
        }, "WhoopServerClock").start();
    }

    @Override
    protected void onResume() {
        super.onResume();
        activityPaused = false;
        PushNotify.setForeground(true);
        PushNotify.stopSocialWatch();
        applyLauncherIcon();
        if (web != null) { web.resumeTimers(); web.onResume(); }
        if (friends != null) friends.resume();
        if (cloud != null) cloud.resume();
        PushNotify.refreshToken(this);
        Sensor rv = sensorManager == null ? null : sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
        if (rv != null) sensorManager.registerListener(this, rv, SensorManager.SENSOR_DELAY_UI);
        if (pageReady && hasLocationPermission()) startLocation();
        applyScreensaverBrightness(screensaverOn);
        js("window.onNativeResume && window.onNativeResume()");
        // Returning to the app: check again if the 15-min interval (or a 1-hour rate-limit backoff) has passed.
        if (updater != null) updater.maybeCheck(this);
        refreshServerClock();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, android.content.Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (cloud != null) cloud.onActivityResult(requestCode, data);
        if (updater != null) updater.onActivityResult(this, requestCode);
    }

    @Override
    protected void onPause() {
        // Flush the cloud save (Firestore keeps it in its on-device cache if we're offline), then pause the page's JS
        // timers once that flush has actually run (t488 perf). The flush hands the save to Firestore synchronously
        // through the bridge, so it completes before the callback fires.
        activityPaused = true;
        if (web != null && pageReady) {
            main.post(new Runnable() { @Override public void run() {
                if (web == null) return;
                web.evaluateJavascript("(window.onNativePause && window.onNativePause(), 'flushed')", new android.webkit.ValueCallback<String>() {
                    @Override public void onReceiveValue(String v) { if (activityPaused && web != null) web.pauseTimers(); }
                });
            } });
        } else if (web != null) {
            web.pauseTimers();
        }
        if (friends != null) friends.pause();
        if (cloud != null) cloud.pause();
        PushNotify.setForeground(false);
        PushNotify.startSocialWatch();
        // Foreground-only location: stop GPS and sensors whenever the game is not visible.
        if (sensorManager != null) sensorManager.unregisterListener(this);
        if (screensaverOn) applyScreensaverBrightness(false);
        stopLocation();
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    public void onBackPressed() {
        if (web != null) {
            web.evaluateJavascript("window.onNativeBack ? window.onNativeBack() : false", new android.webkit.ValueCallback<String>() {
                @Override public void onReceiveValue(String handled) {
                    if (!"true".equals(handled)) MainActivity.super.onBackPressed();
                }
            });
        } else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        // Closing the activity must leave native notifications enabled for background delivery.
        if (isFinishing()) PushNotify.setForeground(false);
        stopLocation();
        if (friends != null) friends.stop();
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
