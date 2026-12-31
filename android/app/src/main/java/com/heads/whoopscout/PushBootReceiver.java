package com.heads.whoopscout;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Restores scheduled local notifications after reboot or app update. */
public class PushBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String a = intent.getAction();
        boolean clock = Intent.ACTION_TIME_CHANGED.equals(a) || Intent.ACTION_TIMEZONE_CHANGED.equals(a);
        if (!Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a) && !clock) return;
        PushNotify.init(context);
        if (clock) PushNotify.clockChanged(context);
        long now = System.currentTimeMillis();
        android.content.SharedPreferences p = PushNotify.prefs(context);
        fireIfDue(context, "raid", p.getLong("raidAt", 0L), now);
        fireIfDue(context, "daily", p.getLong("dailyAt", 0L), now);
        fireIfDue(context, "giftcard", p.getLong("giftcardAt", 0L), now);
        PushNotify.reschedule(context);
    }

    private static void fireIfDue(Context c, String cat, long at, long now) {
        if (at > 0L && at <= now) PushNotify.onAlarm(c, cat);
    }
}
