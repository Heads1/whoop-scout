package com.heads.whoopscout;

import android.location.Location;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;

import java.util.Locale;

/**
 * Multi-layer native Android GPS anti-spoofing monitor.
 *
 * Layer 1: Direct Android mock-location detection via Location.isMock() (API 31+) /
 *          Location.isFromMockProvider() (API 18-30) plus known mock extra flags.
 * Layer 2: GPS_PROVIDER vs NETWORK_PROVIDER sanity check (> 80 km disagreement across
 *          3+ consecutive GPS fixes while network fix is fresh and reasonable < 5 km acc),
 *          paired with a conservative synthetic-stream heuristic (soft signal only).
 */
public class LocationGuard {

    private static final long MAX_PAIR_AGE_MS = 120_000L;
    private static final float MAX_NET_ACCURACY_M = 5000f;
    private static final double MISMATCH_KM_DEFAULT = 80.0;
    private static final double MISMATCH_KM_SYNTHETIC = 50.0;
    private static final int MISMATCH_STREAK_DEFAULT = 3;
    private static final int MISMATCH_STREAK_SYNTHETIC = 2;
    private static final int CLEAN_FIXES_TO_CLEAR_MOCK = 3;
    private static final long CLEAN_MS_TO_CLEAR_MOCK = 3000L;
    private static final int SYNTHETIC_STREAK_THRESHOLD = 6;

    public static final class Result {
        public final boolean forwardToGame;
        public final boolean stateChanged;
        public final String stateJson;

        Result(boolean forwardToGame, boolean stateChanged, String stateJson) {
            this.forwardToGame = forwardToGame;
            this.stateChanged = stateChanged;
            this.stateJson = stateJson;
        }
    }

    private boolean mockProviderActive = false;
    private long lastMockAtMono = 0L;
    private int cleanAfterMockStreak = 0;

    private Location lastGpsFix = null;
    private long lastGpsMono = 0L;
    private Location lastNetFix = null;
    private long lastNetMono = 0L;

    private int mismatchStreak = 0;
    private int agreeAfterMismatchStreak = 0;
    private boolean gpsNetworkMismatch = false;
    private double lastMismatchKm = 0.0;

    private Location prevMovingGpsFix = null;
    private float prevMovingGpsAcc = Float.NaN;
    private int syntheticStreak = 0;
    private boolean syntheticSignal = false;

    @SuppressWarnings("deprecation")
    public static boolean isLocationMock(Location l) {
        if (l == null) return false;
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                if (l.isMock()) return true;
            } else if (Build.VERSION.SDK_INT >= 18) {
                if (l.isFromMockProvider()) return true;
            }
            Bundle extras = l.getExtras();
            if (extras != null) {
                if (extras.getBoolean("mockLocation", false)) return true;
                if (extras.getBoolean("isMock", false)) return true;
            }
        } catch (Throwable ignored) { }
        return false;
    }

    public synchronized Result inspect(Location l, long nowMono) {
        if (l == null) return new Result(false, false, toJsonLocked());

        final boolean prevMock = mockProviderActive;
        final boolean prevMismatch = gpsNetworkMismatch;
        final boolean prevSynthetic = syntheticSignal;

        if (isLocationMock(l)) {
            mockProviderActive = true;
            lastMockAtMono = nowMono;
            cleanAfterMockStreak = 0;
            boolean changed = !prevMock || prevMismatch != gpsNetworkMismatch;
            return new Result(false, changed, toJsonLocked());
        }

        // Non-mock fix received.
        if (mockProviderActive) {
            cleanAfterMockStreak++;
            if (cleanAfterMockStreak >= CLEAN_FIXES_TO_CLEAR_MOCK
                    && (nowMono - lastMockAtMono) >= CLEAN_MS_TO_CLEAR_MOCK) {
                mockProviderActive = false;
                cleanAfterMockStreak = 0;
            }
        }

        String prov = l.getProvider();
        if (LocationManager.GPS_PROVIDER.equals(prov)) {
            // Conservative synthetic-stream check (soft signal only, never blocks by itself).
            if (prevMovingGpsFix != null) {
                float stepM = l.distanceTo(prevMovingGpsFix);
                if (stepM >= 3.0f) {
                    boolean flatAlt = !l.hasAltitude() || l.getAltitude() == 0.0;
                    boolean flatAcc = l.hasAccuracy() && (
                            l.getAccuracy() == 0.0f
                            || (!Float.isNaN(prevMovingGpsAcc) && Math.abs(l.getAccuracy() - prevMovingGpsAcc) < 0.001f));
                    boolean flatSpd = !l.hasSpeed() || l.getSpeed() == 0.0f;
                    if (flatAlt && flatAcc && flatSpd) {
                        syntheticStreak++;
                    } else {
                        syntheticStreak = 0;
                    }
                    syntheticSignal = syntheticStreak >= SYNTHETIC_STREAK_THRESHOLD;
                    prevMovingGpsFix = l;
                    prevMovingGpsAcc = l.hasAccuracy() ? l.getAccuracy() : Float.NaN;
                }
            } else {
                prevMovingGpsFix = l;
                prevMovingGpsAcc = l.hasAccuracy() ? l.getAccuracy() : Float.NaN;
            }

            lastGpsFix = l;
            lastGpsMono = nowMono;

            if (lastNetFix != null
                    && (nowMono - lastNetMono) <= MAX_PAIR_AGE_MS
                    && lastNetFix.hasAccuracy()
                    && lastNetFix.getAccuracy() > 0f
                    && lastNetFix.getAccuracy() < MAX_NET_ACCURACY_M) {
                double km = lastGpsFix.distanceTo(lastNetFix) / 1000.0;
                double threshKm = syntheticSignal ? MISMATCH_KM_SYNTHETIC : MISMATCH_KM_DEFAULT;
                int reqStreak = syntheticSignal ? MISMATCH_STREAK_SYNTHETIC : MISMATCH_STREAK_DEFAULT;
                if (km > threshKm) {
                    mismatchStreak++;
                    agreeAfterMismatchStreak = 0;
                    lastMismatchKm = km;
                    if (mismatchStreak >= reqStreak) {
                        gpsNetworkMismatch = true;
                    }
                } else {
                    mismatchStreak = 0;
                    if (gpsNetworkMismatch) {
                        agreeAfterMismatchStreak++;
                        if (agreeAfterMismatchStreak >= 2 || km <= 20.0) {
                            gpsNetworkMismatch = false;
                            lastMismatchKm = 0.0;
                            agreeAfterMismatchStreak = 0;
                        }
                    }
                }
            }
        } else if (LocationManager.NETWORK_PROVIDER.equals(prov)) {
            lastNetFix = l;
            lastNetMono = nowMono;
            // If network catches up (e.g. after landing from a flight) and agrees with GPS, clear mismatch.
            if (gpsNetworkMismatch
                    && lastGpsFix != null
                    && (nowMono - lastGpsMono) <= MAX_PAIR_AGE_MS
                    && l.hasAccuracy()
                    && l.getAccuracy() > 0f
                    && l.getAccuracy() < MAX_NET_ACCURACY_M) {
                double km = lastGpsFix.distanceTo(l) / 1000.0;
                if (km <= MISMATCH_KM_DEFAULT) {
                    mismatchStreak = 0;
                    gpsNetworkMismatch = false;
                    lastMismatchKm = 0.0;
                    agreeAfterMismatchStreak = 0;
                }
            }
        }

        boolean changed = (prevMock != mockProviderActive)
                || (prevMismatch != gpsNetworkMismatch)
                || (prevSynthetic != syntheticSignal);
        boolean forward = !mockProviderActive;
        return new Result(forward, changed, toJsonLocked());
    }

    public synchronized boolean isBlocked() {
        return mockProviderActive || gpsNetworkMismatch;
    }

    public synchronized String toJson() {
        return toJsonLocked();
    }

    private String toJsonLocked() {
        boolean blocked = mockProviderActive || gpsNetworkMismatch;
        String reason = mockProviderActive ? "mock_provider"
                : (gpsNetworkMismatch ? "gps_network_mismatch" : "");
        return String.format(
                Locale.US,
                "{\"blocked\":%s,\"reason\":\"%s\",\"mock\":%s,\"mismatch\":%s,\"mismatchKm\":%.1f,\"synthetic\":%s}",
                blocked ? "true" : "false",
                reason,
                mockProviderActive ? "true" : "false",
                gpsNetworkMismatch ? "true" : "false",
                lastMismatchKm,
                syntheticSignal ? "true" : "false"
        );
    }
}
