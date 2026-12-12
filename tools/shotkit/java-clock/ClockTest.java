package com.heads.whoopscout;

// Unit test for ServerClock (the server-time anchor behind the Gen 2 lock, Golden Day and the clock-guarded timers).
public class ClockTest {
    static int fails = 0;
    static void check(String name, boolean ok, String d) { System.out.println((ok ? "PASS  " : "FAIL  ") + name + (d.isEmpty() ? "" : "  — " + d)); if (!ok) fails++; }
    public static void main(String[] a) {
        final long DAY = 86400000L;
        final long server = 1797958800000L;          // some real server time at the fetch (Dec 2026)
        long wall = server - 4000L, mono = 1000000L;   // phone clock 4 s slow, uptime 1000 s
        ServerClock c = new ServerClock();
        check("unknown before the first fetch: \"\" (web layer keeps Gen 2 hidden)", "".equals(c.offsetMs(wall, mono)) && !c.isKnown(), "");
        c.set(server, mono);
        long off = Long.parseLong(c.offsetMs(wall, mono));
        check("right after the fetch: phone + offset = server time", wall + off == server, "off=" + off);
        // 10 minutes pass normally
        long w2 = wall + 600000L, m2 = mono + 600000L;
        check("10 min later, clock untouched: still exact", w2 + Long.parseLong(c.offsetMs(w2, m2)) == server + 600000L, "");
        // pilot moves the phone clock 3 weeks forward (to Jan 2) 1 minute after the fetch, no new fetch
        long w3 = wall + 60000L + 21 * DAY, m3 = mono + 60000L;
        long now3 = w3 + Long.parseLong(c.offsetMs(w3, m3));
        check("phone clock moved 3 weeks forward after a fetch: real now does NOT move (was the Gen 2 early-unlock leak)", now3 == server + 60000L, "now-server=" + (now3 - server));
        // and back
        long w4 = wall + 120000L - 30 * DAY, m4 = mono + 120000L;
        check("phone clock moved a month back: real now does not move either", w4 + Long.parseLong(c.offsetMs(w4, m4)) == server + 120000L, "");
        // deep sleep: wall and elapsedRealtime both advance 8 h
        long w5 = wall + 8 * 3600000L, m5 = mono + 8 * 3600000L;
        check("8 h of deep sleep (elapsedRealtime counts it): real now advances 8 h", w5 + Long.parseLong(c.offsetMs(w5, m5)) == server + 8 * 3600000L, "");
        // a new fetch re-anchors
        c.set(server + DAY, mono + DAY);
        check("a new fetch re-anchors", (wall + DAY) + Long.parseLong(c.offsetMs(wall + DAY, mono + DAY)) == server + DAY, "");
        System.out.println(fails == 0 ? "ALL PASS" : fails + " FAILED");
        System.exit(fails == 0 ? 0 : 1);
    }
}
