package com.heads.whoopscout;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pure-JDK version/tag parsing and comparison for GitHub Releases update checks.
 */
public final class UpdateVersionUtil {

    private static final Pattern TAG_BUILD_PATTERN =
        Pattern.compile("(?i)(?:^|[^a-z0-9])b(\\d+)(?:$|[^0-9])");
    // Fix #9: only an explicit "versionCode: N" line counts. Ordinary words in the notes ("build 3", "-b2 fix") used to be
    // read as the version and could silence the update alert.
    private static final Pattern BODY_VC_PATTERN =
        Pattern.compile("(?im)^\\s*versionCode\\s*[:=]\\s*(\\d+)\\s*$");
    // Fix #10: forced update. A line "minVersionCode: N" in the latest release notes makes every older build update first.
    private static final Pattern BODY_MIN_PATTERN =
        Pattern.compile("(?im)^\\s*minVersionCode\\s*[:=]\\s*(\\d+)\\s*$");
    private static final Pattern SEMVER_PATTERN =
        Pattern.compile("^[^0-9]*(\\d+)\\.(\\d+)\\.(\\d+)");

    private UpdateVersionUtil() { }

    /**
     * Extracts remote Android versionCode from tagName (e.g. "v0.9.5-b27" -> 27,
     * "test-0.9.5-b28" -> 28), releaseBody metadata ("versionCode: 28"), or legacy
     * bare release tags ("v0.9.5" -> 26). Returns -1 if unknown.
     */
    public static int parseRemoteVersionCode(String tagName, String releaseBody) {
        if (tagName != null) {
            Matcher m = TAG_BUILD_PATTERN.matcher(tagName.trim());
            int last = -1;
            while (m.find()) {
                try {
                    last = Integer.parseInt(m.group(1));
                } catch (NumberFormatException ignored) { }
            }
            if (last > 0) return last;
        }
        if (releaseBody != null) {
            Matcher m = BODY_VC_PATTERN.matcher(releaseBody);
            if (m.find()) {
                try {
                    int vc = Integer.parseInt(m.group(1));
                    if (vc > 0) return vc;
                } catch (NumberFormatException ignored) { }
            }
        }
        if (tagName != null) {
            String bare = tagName.trim().toLowerCase(Locale.US);
            if (bare.startsWith("v")) bare = bare.substring(1);
            if ("0.9.5".equals(bare)) return 26;
            if ("0.9.4".equals(bare)) return 25;
            if ("0.9.3".equals(bare)) return 24;
            if ("0.9.2".equals(bare)) return 23;
            if ("0.9.1".equals(bare)) return 22;
            if ("0.9.0".equals(bare)) return 21;
        }
        return -1;
    }

    /** Fix #10: minimum supported versionCode from the release notes ("minVersionCode: 76"), or -1. */
    public static int parseMinVersionCode(String releaseBody) {
        if (releaseBody == null) return -1;
        Matcher m = BODY_MIN_PATTERN.matcher(releaseBody);
        if (m.find()) {
            try { int v = Integer.parseInt(m.group(1)); return v > 0 ? v : -1; } catch (NumberFormatException ignored) { }
        }
        return -1;
    }

    public static boolean isBelowMinimum(int localVersionCode, String releaseBody) {
        int min = parseMinVersionCode(releaseBody);
        return min > 0 && localVersionCode < min;
    }

    public static int[] parseSemver(String s) {
        if (s == null) return null;
        Matcher m = SEMVER_PATTERN.matcher(s.trim());
        if (!m.find()) return null;
        try {
            return new int[] {
                Integer.parseInt(m.group(1)),
                Integer.parseInt(m.group(2)),
                Integer.parseInt(m.group(3))
            };
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public static int compareSemver(int[] a, int[] b) {
        if (a == null || b == null) return 0;
        for (int i = 0; i < 3; i++) {
            if (a[i] != b[i]) return a[i] > b[i] ? 1 : -1;
        }
        return 0;
    }

    public static boolean isUpdateAvailable(
            int localVersionCode,
            String localVersionName,
            String remoteTag,
            String remoteBody) {
        boolean hasTag = remoteTag != null && !remoteTag.trim().isEmpty();
        boolean hasBody = remoteBody != null && !remoteBody.trim().isEmpty();
        if (!hasTag && !hasBody) return false;

        int remoteVc = parseRemoteVersionCode(remoteTag, remoteBody);
        if (remoteVc > localVersionCode) return true;
        // Fix #9: a newer version number in the tag always counts, whatever the notes say.
        int[] r = parseSemver(remoteTag);
        int[] l = parseSemver(localVersionName);
        boolean semverNewer = r != null && l != null && compareSemver(r, l) > 0;
        if (remoteVc > 0 && tagHasBuild(remoteTag)) return false;   // the tag's own -bNN is authoritative
        return semverNewer;
    }

    private static boolean tagHasBuild(String tag) {
        return tag != null && TAG_BUILD_PATTERN.matcher(tag.trim()).find();
    }

    public static String formatDisplayVersion(String tagName, int remoteVc) {
        if (tagName != null && !tagName.trim().isEmpty()) return tagName.trim();
        if (remoteVc > 0) return "build " + remoteVc;
        return "latest";
    }
}
