package com.heads.whoopscout;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** Runs Android's persisted background check, including after the game is swiped away or the phone restarts. */
public class PushSocialJob extends JobService {
    @Override
    public boolean onStartJob(final JobParameters params) {
        final RunningJob holder = new RunningJob();
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    PushNotify.init(getApplicationContext());
                    PushSocial.poll(getApplicationContext());
                } catch (Exception e) {
                    android.util.Log.w("WhoopScoutPush", "social job", e);
                } finally {
                    if (!holder.stopped) jobFinished(params, false);
                }
            }
        }, "WhoopScoutSocialPush").start();
        current = holder;
        return true;
    }

    private static final class RunningJob { volatile boolean stopped; }
    private RunningJob current;

    @Override
    public boolean onStopJob(JobParameters params) {
        if (current != null) current.stopped = true;
        return false;
    }
}
