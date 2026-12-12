package com.heads.whoopscout;

// Server clock anchored to the monotonic clock (SystemClock.elapsedRealtime(), which counts deep sleep and never moves when the
// phone clock is changed). The old code kept "server - phone" as a fixed number taken at fetch time, so moving the phone clock
// forward after a fetch moved "real now" forward too (until the next fetch, at most every 10 min). That let a pilot set the date to
// Jan 2 and unlock Gen 2 early, which the game then remembers for good (ws-gen2-live). Now the offset is worked out on every read:
// server time at the fetch + monotonic time since, minus the phone clock right now. Pure Java (no Android imports) so it is unit
// tested on a desktop JDK: tools/shotkit/java-clock/run_clock_test.sh.
final class ServerClock {
    private long serverMsAtFetch = 0, monoMsAtFetch = 0;
    private boolean known = false;

    // serverMs: server time (Date header) that corresponds to monoMs (elapsedRealtime at the request's midpoint).
    synchronized void set(long serverMs, long monoMs) { serverMsAtFetch = serverMs; monoMsAtFetch = monoMs; known = true; }

    synchronized boolean isKnown() { return known; }

    // "server time - phone time" in ms right now, or "" when unknown (same contract as before for the web layer).
    synchronized String offsetMs(long wallNowMs, long monoNowMs) {
        if (!known) return "";
        return String.valueOf(serverMsAtFetch + (monoNowMs - monoMsAtFetch) - wallNowMs);
    }
}
