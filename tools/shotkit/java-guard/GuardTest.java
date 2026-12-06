import org.json.*;

public class GuardTest {
    static int fails = 0, passes = 0;
    static void check(String name, boolean ok) { if (ok) { passes++; System.out.println("PASS  " + name); } else { fails++; System.out.println("FAIL  " + name); } }

    static JSONObject save(int level, int xp, int fights, int spins, int catches, int epoch, int tradeRev) throws Exception {
        JSONObject s = new JSONObject();
        s.put("level", level); s.put("xp", xp); s.put("resetEpoch", epoch); s.put("tradeRevision", tradeRev);
        JSONObject j = new JSONObject(); j.put("fights", fights); j.put("spins", spins); j.put("catches", catches); j.put("parkWins", 0); j.put("evolves", 0);
        s.put("journal", j);
        s.put("drones", new JSONArray().put("local-drone"));
        return s;
    }

    public static void main(String[] a) throws Exception {
        // Real GR8 SCOTT numbers: level 18, xp 5337, 423 fights, 497 spins, 278 catches, 33 park wins
        JSONObject real = save(18, 5337, 423, 497, 278, 1, 5);
        real.getJSONObject("journal").put("parkWins", 33);
        JSONObject blank = save(1, 0, 0, 0, 0, 1, 0);
        JSONObject older = save(17, 100, 400, 480, 270, 1, 5);
        JSONObject newer = save(18, 6000, 430, 500, 280, 1, 5);

        check("score: blank is 0", GuardUnderTest.progressScore(blank) == 0);
        check("score: real > older > blank", GuardUnderTest.progressScore(real) > GuardUnderTest.progressScore(older) && GuardUnderTest.progressScore(older) > 0);
        check("score: missing journal/level tolerated", GuardUnderTest.progressScore(new JSONObject()) == 0);
        check("score: level above cap is clamped", GuardUnderTest.progressScore(save(500, 0, 0, 0, 0, 1, 0)) == GuardUnderTest.progressScore(save(90, 0, 0, 0, 0, 1, 0)));
        check("score: xp ignored at max level", GuardUnderTest.progressScore(save(90, 12345, 0, 0, 0, 1, 0)) == GuardUnderTest.progressScore(save(90, 0, 0, 0, 0, 1, 0)));
        // parity with JS: xpNeed(1)=168 (100+55+12.5+0.1=167.6 -> 168)
        check("score: level 2 with 0 xp == xpNeed(1) == 168", GuardUnderTest.progressScore(save(2, 0, 0, 0, 0, 1, 0)) == 168);
        // Option B parity: 1-30 unchanged; xpNeed(40)=33700, xpNeed(50)=141600
        check("score: level 41 with 0 xp == 408215 (cum through 40)", GuardUnderTest.progressScore(save(41, 0, 0, 0, 0, 1, 0)) == 408215L);
        check("score: level 50 to 51 gap == xpNeed(50) == 141600",
            GuardUnderTest.progressScore(save(51, 0, 0, 0, 0, 1, 0)) - GuardUnderTest.progressScore(save(50, 0, 0, 0, 0, 1, 0)) == 141600L);
        check("score: leftover XP at level 52 is kept, not a new level",
            GuardUnderTest.progressScore(save(52, 20000, 0, 0, 0, 1, 0)) - GuardUnderTest.progressScore(save(52, 0, 0, 0, 0, 1, 0)) == 20000L);

        check("blank local vs real cloud -> refused", GuardUnderTest.guardedState(blank, real, false) == null);
        check("older local vs newer cloud -> refused", GuardUnderTest.guardedState(older, real, false) == null);
        check("newer local vs older cloud -> written (local)", GuardUnderTest.guardedState(newer, real, false) == newer);
        check("equal progress -> written (local)", GuardUnderTest.guardedState(real, real, false) == real);
        check("explicit reset (allowReset) writes blank over real", GuardUnderTest.guardedState(blank, real, true) == blank);
        // epochs
        JSONObject wiped = save(1, 0, 0, 0, 0, 2, 0);
        JSONObject oldEpoch = save(30, 0, 900, 900, 900, 1, 0);
        check("newer local epoch (the 1.0 wipe) overwrites an old-epoch cloud", GuardUnderTest.guardedState(wiped, oldEpoch, false) == wiped);
        check("older local epoch never overwrites a newer-epoch cloud", GuardUnderTest.guardedState(oldEpoch, wiped, false) == wiped);
        // trades: server tradeRevision ahead, local has more progress -> drones/trade fields come from the server, rest from local
        JSONObject srv = save(18, 5337, 423, 497, 278, 1, 9);
        srv.put("drones", new JSONArray().put("server-drone-after-trade"));
        srv.put("activeDroneId", "d-server"); srv.put("battleTeam", new JSONArray().put("d-server"));
        srv.put("friends", new JSONObject().put("appliedTradeIds", new JSONArray().put("tr-1")));
        JSONObject loc = save(19, 10, 500, 520, 300, 1, 5);
        loc.put("friends", new JSONObject().put("handle", "GR8").put("appliedTradeIds", new JSONArray()));
        JSONObject merged = GuardUnderTest.guardedState(loc, srv, false);
        check("trade merge: result is not null", merged != null);
        check("trade merge: server drones kept", merged != null && merged.getJSONArray("drones").getString(0).equals("server-drone-after-trade"));
        check("trade merge: server tradeRevision kept", merged != null && merged.getLong("tradeRevision") == 9);
        check("trade merge: local progress kept (level 19)", merged != null && merged.getInt("level") == 19);
        check("trade merge: friends.appliedTradeIds from server, handle from local", merged != null && merged.getJSONObject("friends").getJSONArray("appliedTradeIds").getString(0).equals("tr-1") && merged.getJSONObject("friends").getString("handle").equals("GR8"));
        // trade landed on cloud but local has LESS progress -> refused (reload cloud, which already has the trade)
        check("trade on cloud + local behind -> refused", GuardUnderTest.guardedState(older, srv, false) == null);
        System.out.println(passes + " passed, " + fails + " failed");
        if (fails > 0) System.exit(1);
    }
}
