# Keep the WebView JavaScript bridge methods (called by name from JS).
-keepclassmembers class com.heads.whoopscout.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
# Credential Manager / Google ID (per androidx.credentials docs)
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** {
  *;
}
