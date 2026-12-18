package app.unending.weiyang;

import android.Manifest;
import android.app.AlarmManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Reminders", permissions = {
    @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
})
public class RemindersPlugin extends Plugin {
    @PluginMethod
    public void enable(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && !ReminderScheduler.notificationsEnabled(getContext())) {
            requestPermissionForAlias("notifications", call, "onNotifications");
        } else {
            onNotifications(call);
        }
    }

    @PermissionCallback
    private void onNotifications(PluginCall call) {
        call.resolve();
    }

    @PluginMethod
    public void settings(PluginCall call) {
        boolean exact = Boolean.TRUE.equals(call.getBoolean("exact"));
        String app = getContext().getPackageName();
        Intent intent = exact && Build.VERSION.SDK_INT >= 31
            ? new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + app))
            : new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, app);
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (RuntimeException error) {
            call.reject("请在系统设置中打开未央的权限");
        }
    }

    @PluginMethod
    public void replace(PluginCall call) {
        try {
            boolean enabled = ReminderScheduler.replace(getContext(), call.getArray("plans").toString());
            JSObject result = new JSObject();
            result.put("enabled", enabled);
            result.put("exact", Build.VERSION.SDK_INT < 31 ||
                getContext().getSystemService(AlarmManager.class).canScheduleExactAlarms());
            call.resolve(result);
        } catch (Exception ignored) {
            call.reject("无法安排本机提醒");
        }
    }

    @PluginMethod
    public void getLaunchTarget(PluginCall call) {
        call.resolve(readTarget(getActivity().getIntent()));
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        JSObject target = readTarget(intent);
        if (target.has("itemId")) notifyListeners("openItem", target, true);
    }

    private JSObject readTarget(Intent intent) {
        JSObject result = new JSObject();
        if (intent != null) {
            String item = intent.getStringExtra(ReminderScheduler.OPEN_ITEM);
            if (item != null) {
                intent.removeExtra(ReminderScheduler.OPEN_ITEM);
                result.put("itemId", item);
            }
        }
        return result;
    }
}
