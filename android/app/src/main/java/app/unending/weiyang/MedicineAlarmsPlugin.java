package app.unending.weiyang;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "MedicineAlarms")
public class MedicineAlarmsPlugin extends Plugin {
    @PluginMethod
    public void replace(PluginCall call) {
        try {
            boolean enabled = MedicineAlarmScheduler.replace(getContext(), call.getArray("plans").toString());
            JSObject result = new JSObject();
            result.put("enabled", enabled);
            call.resolve(result);
        } catch (Exception ignored) {
            call.reject("无法安排本机服药提醒");
        }
    }

    @PluginMethod
    public void getLaunchTarget(PluginCall call) {
        call.resolve(readTarget(getActivity().getIntent()));
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        JSObject target = readTarget(intent);
        if (target.has("itemId")) notifyListeners("openMedicine", target, true);
    }

    private JSObject readTarget(Intent intent) {
        JSObject result = new JSObject();
        if (intent != null) {
            String item = intent.getStringExtra(MedicineAlarmScheduler.OPEN_ITEM);
            if (item != null) {
                intent.removeExtra(MedicineAlarmScheduler.OPEN_ITEM);
                result.put("itemId", item);
            }
        }
        return result;
    }
}
