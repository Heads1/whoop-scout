package com.heads.whoopscout;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Checks GitHub Releases latest endpoint (on open or resume, at most once every 15 minutes;
 * 1 hour after a 403/429 rate-limit), prompts when a newer build is
 * available, requests unknown-sources install permission if needed, downloads the APK
 * into the app's own cache/updates folder under one fixed filename (UPDATE_ASSET),
 * and opens the Android package installer via FileProvider.
 *
 * Cached APKs are deleted before a new download, on launch once the installed
 * versionCode is >= the cached APK's, and from Settings "Clean up storage".
 * Browser-downloaded copies in the public Downloads folder cannot be deleted
 * without a broad storage permission; the Settings screen tells the player how
 * to remove those by hand.
 */
public final class UpdateChecker {

    private static final String TAG = "WhoopUpdater";
    private static final String PREFS = "whoop_update_prefs";
    private static final String KEY_LAST_CHECK_MS = "last_check_ms";
    private static final String KEY_LATER_VC = "later_vc";          // fix #18: the build the player said "Later" to
    private static final String KEY_LATER_AT = "later_at_ms";
    private static final String KEY_MIN_VC = "min_vc";              // fix #10: last minimum versionCode seen
    private static final String KEY_MIN_URL = "min_url";
    private static final long LATER_SNOOZE_MS = 24L * 60L * 60L * 1000L;     // fix #18: "Later" quiets that build for a day
    private static final long ERROR_RETRY_MS = 30L * 60L * 1000L;            // fix #18: failed check -> retry in 30 min, not every resume
    private static final long RATE_LIMIT_BACKOFF_MS = 60L * 60L * 1000L;     // 403/429: wait 1 hour, not just the 15-min interval
    static final String UPDATES_SUBDIR = "updates";
    static final String CLEANUP_TIP =
        "Old APKs you downloaded in a browser stay in your Downloads folder — this can't remove those. Open Files and delete WhoopScout.apk / WhoopScout-test.apk (and copies like WhoopScout-test (1).apk).";
    // Called from MainActivity onCreate (cold start) and onResume; at most one GitHub check every 15 minutes.
    private static final long CHECK_INTERVAL_MS = 15L * 60L * 1000L;
    public static final int REQ_UNKNOWN_SOURCES = 4201;

    private final Handler main = new Handler(Looper.getMainLooper());
    private boolean checking = false;
    private boolean promptShownThisSession = false;
    private boolean downloading = false;
    private String pendingDownloadUrl = null;
    private long pendingExpectedSize = -1;
    private boolean forcedShowing = false;

    public void maybeCheck(final Activity activity) {
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) return;

        cleanupStaleOnLaunch(activity);

        // If returning from Settings "Install unknown apps", resume the pending install.
        if (pendingDownloadUrl != null && canInstallApks(activity)) {
            String url = pendingDownloadUrl;
            pendingDownloadUrl = null;
            startDownloadAndInstall(activity, url);
            return;
        }

        if (!BuildConfig.UPDATE_ENABLED) return;
        String repo = BuildConfig.UPDATE_REPO;
        if (repo == null || repo.trim().isEmpty()) return;
        final SharedPreferences sp = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        // Fix #10: once a minimum version was seen, an older build asks to update on every launch/resume, even offline.
        int knownMin = sp.getInt(KEY_MIN_VC, -1);
        if (knownMin > 0 && BuildConfig.VERSION_CODE < knownMin && !downloading) {
            String u = sp.getString(KEY_MIN_URL, null);
            if (u == null || !u.startsWith("https://")) u = "https://github.com/" + BuildConfig.UPDATE_REPO + "/releases/latest/download/" + BuildConfig.UPDATE_ASSET;
            showForcedDialog(activity, u, -1);
        }
        if (checking || downloading || promptShownThisSession) return;
        if (!isOnline(activity)) return;

        long last = sp.getLong(KEY_LAST_CHECK_MS, 0L);
        long now = System.currentTimeMillis();
        boolean mustRecheck = knownMin > 0 && BuildConfig.VERSION_CODE < knownMin;
        if (!mustRecheck && now - last < CHECK_INTERVAL_MS) return;

        checking = true;
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    String apiUrl = "https://api.github.com/repos/" + BuildConfig.UPDATE_REPO + "/releases/latest";
                    HttpURLConnection conn = (HttpURLConnection) new URL(apiUrl).openConnection();
                    conn.setRequestMethod("GET");
                    conn.setConnectTimeout(6000);
                    conn.setReadTimeout(6000);
                    conn.setRequestProperty("Accept", "application/vnd.github+json");
                    conn.setRequestProperty("User-Agent", "WhoopScout/" + BuildConfig.VERSION_NAME + "-b" + BuildConfig.VERSION_CODE);
                    int code = conn.getResponseCode();
                    if (code == 403 || code == 429) {
                        // Rate-limited: back off 1 hour (not just the 15-min check interval), fail silently.
                        sp.edit().putLong(KEY_LAST_CHECK_MS, System.currentTimeMillis() - CHECK_INTERVAL_MS + RATE_LIMIT_BACKOFF_MS).apply();
                        return;
                    }
                    if (code != 200) {
                        // Fix #18: any other failure waits 30 min before trying again (it used to retry on every resume).
                        Log.d(TAG, "Release check HTTP " + code);
                        sp.edit().putLong(KEY_LAST_CHECK_MS, System.currentTimeMillis() - CHECK_INTERVAL_MS + ERROR_RETRY_MS).apply();
                        return;
                    }
                    sp.edit().putLong(KEY_LAST_CHECK_MS, System.currentTimeMillis()).apply();

                    String jsonStr = readUtf8(conn.getInputStream(), 262144);
                    JSONObject obj = new JSONObject(jsonStr);
                    final String tagName = obj.optString("tag_name", "");
                    final String body = obj.optString("body", "");
                    final int minVc = UpdateVersionUtil.parseMinVersionCode(body);
                    final String assetUrl = resolveAssetUrl(obj, BuildConfig.UPDATE_ASSET);
                    final long assetSize = resolveAssetSize(obj, BuildConfig.UPDATE_ASSET);
                    // Fix #10: remember the minimum (or clear it when Heads removes the line).
                    sp.edit().putInt(KEY_MIN_VC, minVc).putString(KEY_MIN_URL, assetUrl == null ? "" : assetUrl).apply();
                    if (UpdateVersionUtil.isBelowMinimum(BuildConfig.VERSION_CODE, body) && assetUrl != null && assetUrl.startsWith("https://")) {
                        main.post(new Runnable() {
                            @Override public void run() { showForcedDialog(activity, assetUrl, assetSize); }
                        });
                        return;
                    }
                    if (!UpdateVersionUtil.isUpdateAvailable(
                            BuildConfig.VERSION_CODE, BuildConfig.VERSION_NAME, tagName, body)) {
                        return;
                    }
                    if (assetUrl == null || !assetUrl.startsWith("https://")) return;

                    final int remoteVc = UpdateVersionUtil.parseRemoteVersionCode(tagName, body);
                    // Fix #18: "Later" is remembered for that build for 24 h (it used to come back on the next check).
                    int laterVc = sp.getInt(KEY_LATER_VC, -1);
                    long laterAt = sp.getLong(KEY_LATER_AT, 0L);
                    if (remoteVc > 0 && laterVc == remoteVc && System.currentTimeMillis() - laterAt < LATER_SNOOZE_MS) return;
                    final String displayVer = UpdateVersionUtil.formatDisplayVersion(tagName, remoteVc);
                    main.post(new Runnable() {
                        @Override public void run() {
                            showUpdateDialog(activity, displayVer, assetUrl, assetSize, remoteVc);
                        }
                    });
                } catch (Exception e) {
                    Log.d(TAG, "Update check skipped: " + e.getMessage());
                } finally {
                    checking = false;
                }
            }
        }, "WhoopUpdateCheck").start();
    }

    public void onActivityResult(Activity activity, int requestCode) {
        if (requestCode != REQ_UNKNOWN_SOURCES) return;
        if (pendingDownloadUrl != null && canInstallApks(activity)) {
            String url = pendingDownloadUrl;
            pendingDownloadUrl = null;
            startDownloadAndInstall(activity, url);
        }
    }

    private static long resolveAssetSize(JSONObject release, String targetAsset) {
        JSONArray assets = release.optJSONArray("assets");
        if (assets != null) {
            for (int i = 0; i < assets.length(); i++) {
                JSONObject a = assets.optJSONObject(i);
                if (a != null && targetAsset.equals(a.optString("name", ""))) return a.optLong("size", -1);
            }
        }
        return -1;
    }

    // Fix #10: the build is older than the minimum. No "Later": the game can't be played until it updates.
    private void showForcedDialog(final Activity activity, final String downloadUrl, final long expectedSize) {
        if (activity == null || activity.isFinishing() || activity.isDestroyed() || forcedShowing || downloading) return;
        forcedShowing = true;
        promptShownThisSession = true;
        new AlertDialog.Builder(activity)
            .setTitle("Update required")
            .setMessage("This version of Whoop Scout is too old to keep playing safely. Please install the update to continue. Your progress is saved.")
            .setCancelable(false)
            .setPositiveButton("Update now", new DialogInterface.OnClickListener() {
                @Override public void onClick(DialogInterface dialog, int which) {
                    forcedShowing = false;
                    pendingExpectedSize = expectedSize;
                    handleUpdateAccepted(activity, downloadUrl);
                }
            })
            .show();
    }

    private static String resolveAssetUrl(JSONObject release, String targetAsset) {
        JSONArray assets = release.optJSONArray("assets");
        if (assets != null) {
            for (int i = 0; i < assets.length(); i++) {
                JSONObject a = assets.optJSONObject(i);
                if (a == null) continue;
                if (targetAsset.equals(a.optString("name", ""))) {
                    String url = a.optString("browser_download_url", "");
                    if (!url.isEmpty()) return url;
                }
            }
        }
        return "https://github.com/" + BuildConfig.UPDATE_REPO + "/releases/latest/download/" + targetAsset;
    }

    private void showUpdateDialog(final Activity activity, final String displayVer, final String downloadUrl, final long expectedSize, final int remoteVc) {
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) return;
        if (promptShownThisSession) return;
        promptShownThisSession = true;
        final SharedPreferences sp = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);

        new AlertDialog.Builder(activity)
            .setTitle("Update available")
            .setMessage("A new Whoop Scout build (" + displayVer + ") is ready to install.")
            .setPositiveButton("Update", new DialogInterface.OnClickListener() {
                @Override public void onClick(DialogInterface dialog, int which) {
                    pendingExpectedSize = expectedSize;
                    handleUpdateAccepted(activity, downloadUrl);
                }
            })
            .setNegativeButton("Later", new DialogInterface.OnClickListener() {
                @Override public void onClick(DialogInterface dialog, int which) {
                    sp.edit().putInt(KEY_LATER_VC, remoteVc).putLong(KEY_LATER_AT, System.currentTimeMillis()).apply();
                }
            })
            .show();
    }

    private void handleUpdateAccepted(final Activity activity, final String downloadUrl) {
        if (!canInstallApks(activity)) {
            pendingDownloadUrl = downloadUrl;
            try {
                Intent perm = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + activity.getPackageName()));
                activity.startActivityForResult(perm, REQ_UNKNOWN_SOURCES);
                Toast.makeText(activity, "Allow Whoop Scout to install updates, then return.", Toast.LENGTH_LONG).show();
            } catch (Exception e) {
                pendingDownloadUrl = null;
                Toast.makeText(activity, "Could not open install permission settings.", Toast.LENGTH_SHORT).show();
            }
            return;
        }
        startDownloadAndInstall(activity, downloadUrl);
    }

    private void startDownloadAndInstall(final Activity activity, final String downloadUrl) {
        if (downloading || activity == null || activity.isFinishing() || activity.isDestroyed()) return;
        downloading = true;

        final AlertDialog progressDialog = buildProgressDialog(activity);
        progressDialog.show();

        new Thread(new Runnable() {
            @Override public void run() {
                File tmpFile = null;
                try {
                    File dir = new File(activity.getCacheDir(), UPDATES_SUBDIR);
                    if (!dir.exists() && !dir.mkdirs()) {
                        throw new IllegalStateException("Cannot create updates dir");
                    }
                    File[] oldFiles = dir.listFiles();
                    if (oldFiles != null) {
                        for (File f : oldFiles) {
                            //noinspection ResultOfMethodCallIgnored
                            f.delete();
                        }
                    }

                    File apkFile = new File(dir, BuildConfig.UPDATE_ASSET);
                    tmpFile = new File(dir, BuildConfig.UPDATE_ASSET + ".tmp");

                    HttpURLConnection conn = openWithRedirects(downloadUrl);
                    int code = conn.getResponseCode();
                    if (code != 200) throw new IllegalStateException("HTTP " + code);

                    try (InputStream in = new BufferedInputStream(conn.getInputStream());
                         FileOutputStream out = new FileOutputStream(tmpFile)) {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = in.read(buf)) != -1) {
                            out.write(buf, 0, n);
                        }
                        out.flush();
                    }
                    // Fix #18: check the download before installing: right size (when GitHub tells us), a real Whoop
                    // Scout package, and newer than what is installed. A broken/partial file is deleted instead.
                    long expected = pendingExpectedSize;
                    if (expected > 0 && tmpFile.length() != expected) {
                        throw new IllegalStateException("Size mismatch " + tmpFile.length() + " != " + expected);
                    }
                    if (!tmpFile.renameTo(apkFile)) {
                        throw new IllegalStateException("Failed to finalize APK file");
                    }
                    Integer dlVc = apkVersionCode(activity, apkFile, activity.getPackageName());
                    if (dlVc == null || dlVc <= BuildConfig.VERSION_CODE) {
                        //noinspection ResultOfMethodCallIgnored
                        apkFile.delete();
                        throw new IllegalStateException("Downloaded file is not a newer Whoop Scout build");
                    }

                    final File finalApk = apkFile;
                    main.post(new Runnable() {
                        @Override public void run() {
                            dismissQuietly(progressDialog);
                            launchInstaller(activity, finalApk);
                        }
                    });
                } catch (Exception e) {
                    Log.w(TAG, "Update download failed", e);
                    if (tmpFile != null && tmpFile.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        tmpFile.delete();
                    }
                    main.post(new Runnable() {
                        @Override public void run() {
                            dismissQuietly(progressDialog);
                            if (!activity.isFinishing() && !activity.isDestroyed()) {
                                Toast.makeText(activity, "Update download failed. Try again later.", Toast.LENGTH_SHORT).show();
                                // Fix #10: a required update asks again right away.
                                SharedPreferences sp2 = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                                int min = sp2.getInt(KEY_MIN_VC, -1);
                                if (min > 0 && BuildConfig.VERSION_CODE < min) showForcedDialog(activity, downloadUrl, pendingExpectedSize);
                            }
                        }
                    });
                } finally {
                    downloading = false;
                }
            }
        }, "WhoopUpdateDownload").start();
    }

    private static HttpURLConnection openWithRedirects(String urlStr) throws Exception {
        String current = urlStr;
        for (int i = 0; i < 6; i++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "WhoopScout/" + BuildConfig.VERSION_NAME + "-b" + BuildConfig.VERSION_CODE);
            int code = conn.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.isEmpty()) throw new IllegalStateException("Empty redirect");
                current = new URL(new URL(current), loc).toString();
                continue;
            }
            return conn;
        }
        throw new IllegalStateException("Too many redirects");
    }

    private static void launchInstaller(Activity activity, File apkFile) {
        if (activity == null || activity.isFinishing() || activity.isDestroyed()) return;
        try {
            Uri uri = FileProvider.getUriForFile(
                activity, activity.getPackageName() + ".fileprovider", apkFile);
            Intent install = new Intent(Intent.ACTION_VIEW);
            install.setDataAndType(uri, "application/vnd.android.package-archive");
            install.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.startActivity(install);
        } catch (Exception e) {
            Log.w(TAG, "Installer launch failed", e);
            Toast.makeText(activity, "Unable to start APK installer.", Toast.LENGTH_SHORT).show();
        }
    }

    private static AlertDialog buildProgressDialog(Activity activity) {
        int pad = Math.round(20 * activity.getResources().getDisplayMetrics().density);
        LinearLayout row = new LinearLayout(activity);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(pad, pad, pad, pad);
        row.setGravity(android.view.Gravity.CENTER_VERTICAL);

        ProgressBar pb = new ProgressBar(activity);
        pb.setIndeterminate(true);
        row.addView(pb);

        TextView tv = new TextView(activity);
        tv.setText("Downloading update…");
        tv.setTextSize(15f);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.leftMargin = Math.round(16 * activity.getResources().getDisplayMetrics().density);
        row.addView(tv, lp);

        return new AlertDialog.Builder(activity)
            .setTitle("Updating Whoop Scout")
            .setView(row)
            .setCancelable(false)
            .create();
    }

    private static void dismissQuietly(AlertDialog dlg) {
        try {
            if (dlg != null && dlg.isShowing()) dlg.dismiss();
        } catch (Exception ignored) { }
    }

    /**
     * Deletes leftover update APKs in the app cache once this install is already
     * at least as new as the cached file. Partial .tmp downloads are always removed.
     * A newer cached APK (downloaded but not yet installed) is kept.
     */
    public void cleanupStaleOnLaunch(Context ctx) {
        if (ctx == null || downloading) return;
        int installed = BuildConfig.VERSION_CODE;
        String pkg = ctx.getPackageName();
        for (File dir : updateDirs(ctx)) {
            File[] files = dir.listFiles();
            if (files == null) continue;
            for (File f : files) {
                String name = f.getName();
                if (name.endsWith(".tmp")) {
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                    continue;
                }
                if (!isWhoopApkName(name)) continue;
                Integer apkVc = apkVersionCode(ctx, f, pkg);
                if (apkVc != null && isStaleUpdate(apkVc, installed)) {
                    //noinspection ResultOfMethodCallIgnored
                    f.delete();
                }
            }
        }
    }

    /**
     * Settings "Clean up storage": delete every file this updater created in the
     * app's updates cache (including a newer not-yet-installed APK). Returns a
     * JSON object with freedBytes, freedLabel, deleted, busy, and tip.
     */
    public String cleanStorage(Context ctx) {
        JSONObject o = new JSONObject();
        try {
            if (downloading) {
                o.put("freedBytes", 0);
                o.put("freedLabel", formatBytes(0));
                o.put("deleted", 0);
                o.put("busy", true);
                o.put("message", "An update is downloading — try again in a moment.");
                o.put("tip", CLEANUP_TIP);
                return o.toString();
            }
            long[] r = deleteAllUpdateFiles(ctx);
            o.put("freedBytes", r[0]);
            o.put("freedLabel", formatBytes(r[0]));
            o.put("deleted", (int) r[1]);
            o.put("busy", false);
            o.put("message", r[0] > 0
                ? ("Freed " + formatBytes(r[0]) + ".")
                : "No leftover update files to remove.");
            o.put("tip", CLEANUP_TIP);
        } catch (Exception e) {
            try {
                o.put("freedBytes", 0);
                o.put("freedLabel", formatBytes(0));
                o.put("deleted", 0);
                o.put("busy", false);
                o.put("message", "Could not clean up storage.");
                o.put("tip", CLEANUP_TIP);
            } catch (Exception ignored) { }
        }
        return o.toString();
    }

    /** Visible for tests: Whoop Scout update APK / temp names only. */
    static boolean isWhoopApkName(String name) {
        if (name == null) return false;
        String n = name.toLowerCase(Locale.US);
        if (!n.startsWith("whoopscout")) return false;
        return n.endsWith(".apk") || n.endsWith(".apk.tmp") || n.endsWith(".tmp");
    }

    /** Visible for tests: stale once the installed build is >= the cached APK. */
    static boolean isStaleUpdate(int apkVersionCode, int installedVersionCode) {
        return apkVersionCode > 0 && apkVersionCode <= installedVersionCode;
    }

    /** Visible for tests. */
    static String formatBytes(long bytes) {
        if (bytes < 0) bytes = 0;
        if (bytes < 1024L) return bytes + " B";
        if (bytes < 1024L * 1024L) return String.format(Locale.US, "%.1f KB", bytes / 1024.0);
        return String.format(Locale.US, "%.1f MB", bytes / (1024.0 * 1024.0));
    }

    private static List<File> updateDirs(Context ctx) {
        List<File> dirs = new ArrayList<>();
        File internal = ctx.getCacheDir();
        if (internal != null) dirs.add(new File(internal, UPDATES_SUBDIR));
        File ext = ctx.getExternalCacheDir();
        if (ext != null) dirs.add(new File(ext, UPDATES_SUBDIR));
        File extFiles = ctx.getExternalFilesDir(null);
        if (extFiles != null) dirs.add(new File(extFiles, UPDATES_SUBDIR));
        return dirs;
    }

    /** @return [bytesFreed, filesDeleted] */
    private static long[] deleteAllUpdateFiles(Context ctx) {
        long freed = 0;
        long deleted = 0;
        for (File dir : updateDirs(ctx)) {
            File[] files = dir.listFiles();
            if (files == null) continue;
            for (File f : files) {
                if (!f.isFile()) continue;
                String name = f.getName();
                if (!isWhoopApkName(name) && !name.endsWith(".tmp")) continue;
                long sz = f.length();
                if (f.delete()) {
                    freed += Math.max(0, sz);
                    deleted++;
                }
            }
        }
        return new long[] { freed, deleted };
    }

    /**
     * @return the cached APK's versionCode if it is a Whoop Scout package, else null
     *         (unknown / unreadable — leave in place until a force clean).
     */
    private static Integer apkVersionCode(Context ctx, File apk, String installedPkg) {
        if (apk == null || !apk.isFile()) return null;
        try {
            PackageManager pm = ctx.getPackageManager();
            PackageInfo pi;
            if (Build.VERSION.SDK_INT >= 33) {
                pi = pm.getPackageArchiveInfo(apk.getAbsolutePath(), PackageManager.PackageInfoFlags.of(0));
            } else {
                pi = pm.getPackageArchiveInfo(apk.getAbsolutePath(), 0);
            }
            if (pi == null || pi.packageName == null) return null;
            if (!pi.packageName.equals(installedPkg)) return null;
            if (Build.VERSION.SDK_INT >= 28) return (int) pi.getLongVersionCode();
            return pi.versionCode;
        } catch (Exception e) {
            return null;
        }
    }

    private static boolean canInstallApks(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        try {
            return ctx.getPackageManager().canRequestPackageInstalls();
        } catch (Exception e) {
            return false;
        }
    }

    private static boolean isOnline(Context ctx) {
        try {
            ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkInfo ni = cm == null ? null : cm.getActiveNetworkInfo();
            return ni != null && ni.isConnected();
        } catch (Exception e) {
            return false;
        }
    }

    private static String readUtf8(InputStream in, int maxBytes) throws Exception {
        try (InputStream bin = new BufferedInputStream(in);
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int total = 0;
            int n;
            while ((n = bin.read(buf)) != -1) {
                total += n;
                if (total > maxBytes) throw new IllegalStateException("Response too large");
                out.write(buf, 0, n);
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
