package app.unending.weiyang;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (ReminderScheduler.ACTION.equals(intent.getAction())) {
            ReminderScheduler.deliver(context, intent.getLongExtra(ReminderScheduler.TRIGGER, 0));
        } else {
            ReminderScheduler.refresh(context);
        }
    }
}
