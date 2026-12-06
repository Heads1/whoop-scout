import com.heads.whoopscout.UpdateVersionUtil;
// Fixes #9 / #10: update-check parsing. Runs the real UpdateVersionUtil on a desktop JDK.
public class UpdateUtilTest {
  static int pass = 0, fail = 0;
  static void check(String name, boolean ok) { if (ok) pass++; else fail++; System.out.println((ok ? "PASS " : "FAIL ") + name); }
  public static void main(String[] a) {
    check("tag -b77 newer than 76", UpdateVersionUtil.isUpdateAvailable(76, "1.0.3", "v1.0.3a-b77", ""));
    check("tag -b74 not newer than 76", !UpdateVersionUtil.isUpdateAvailable(76, "1.0.3", "v1.0.2b-b74", ""));
    check("#9 notes saying 'build 3' don't silence a newer semver tag", UpdateVersionUtil.isUpdateAvailable(76, "1.0.3", "v1.0.4", "Fixed the build 3 crash and the -b2 thing"));
    check("#9 notes words are not read as versionCode", UpdateVersionUtil.parseRemoteVersionCode("v1.0.4", "Fixed the build 3 crash") == -1);
    check("explicit versionCode line still works", UpdateVersionUtil.parseRemoteVersionCode("v1.0.4", "Notes\nversionCode: 80\n") == 80);
    check("explicit versionCode newer -> update", UpdateVersionUtil.isUpdateAvailable(76, "1.0.3", "v1.0.3", "versionCode: 80"));
    check("#10 minVersionCode parsed", UpdateVersionUtil.parseMinVersionCode("Big update\nminVersionCode: 76\n") == 76);
    check("#10 below minimum", UpdateVersionUtil.isBelowMinimum(74, "minVersionCode: 76"));
    check("#10 at minimum is fine", !UpdateVersionUtil.isBelowMinimum(76, "minVersionCode: 76"));
    check("#10 no line -> no minimum", UpdateVersionUtil.parseMinVersionCode("We need a min version soon") == -1);
    check("#10 mid-sentence mention ignored", UpdateVersionUtil.parseMinVersionCode("set minVersionCode: 90 later") == -1);
    System.out.println("UPDATE-UTIL " + pass + " passed, " + fail + " failed");
    System.exit(fail == 0 ? 0 : 1);
  }
}
