package app.unending.weiyang;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class MedicineAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (MedicineAlarmScheduler.ACTION.equals(intent.getAction())) {
            MedicineAlarmScheduler.deliver(context, intent.getLongExtra(MedicineAlarmScheduler.TRIGGER, 0));
        } else {
            MedicineAlarmScheduler.refresh(context);
        }
    }
}
