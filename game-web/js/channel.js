// Build channel for the web layer. This source copy says 'dev' (local/debug: new features ON).
// tools/build_apk.sh overwrites this file in the APK copy with 'live' or 'test' to match
// -PwhoopChannel (Gradle's default is live), so nobody has to hand-flip feature flags.
window.WS_CHANNEL = window.WS_CHANNEL || 'dev';
