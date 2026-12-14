package com.sakuratreat.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public final class ReminderReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (Reminders.TEST.equals(action) || Reminders.CHECK.equals(action)) {
            boolean sample = Reminders.TEST.equals(action);
            long at = intent.getLongExtra("at", 0);
            long revision = intent.getLongExtra("revision", -1);
            PendingResult work = goAsync();
            new Thread(() -> {
                try { Reminders.runCheck(context, at, revision, sample); }
                finally { work.finish(); }
            }, sample ? "sakura-test" : "sakura-reminder").start();
        } else {
            // Recompute wall-clock slots after reboot, upgrade, time or zone changes.
            Reminders.reset(context);
        }
    }
}
