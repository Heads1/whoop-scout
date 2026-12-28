package com.heads.whoopscout;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Fires local raid / daily / GoodBang notifications scheduled with AlarmManager. */
public class PushReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String cat = intent.getStringExtra("cat");
        PushNotify.init(context);
        PushNotify.onAlarm(context.getApplicationContext(), cat);
    }
}
