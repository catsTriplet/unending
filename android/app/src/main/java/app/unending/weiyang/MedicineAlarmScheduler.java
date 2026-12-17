package app.unending.weiyang;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class MedicineAlarmScheduler {
    static final String ACTION = "app.unending.weiyang.DOSE_ALARM";
    static final String OPEN_ITEM = "weiyang.dose.item";
    static final String TRIGGER = "trigger";
    private static final String PLANS = "plans";
    private static final String EXACT = "exact";
    private static final String CHANNEL = "medicine_dose";
    private static final int REQUEST = 14627;
    private static final long MAX_DELAY = 2 * 60 * 60 * 1000;

    private MedicineAlarmScheduler() {}

    static synchronized boolean replace(Context context, String json) throws JSONException {
        List<Plan> plans = parsePlans(json);
        SharedPreferences prefs = preferences(context);
        boolean changed = !json.equals(prefs.getString(PLANS, "[]"));
        if (changed && !prefs.edit().putString(PLANS, json).commit()) {
            throw new IllegalStateException("Could not save medicine plan");
        }
        schedule(context, plans, changed);
        return notificationsEnabled(context);
    }

    static synchronized void refresh(Context context) {
        try {
            schedule(context, parsePlans(preferences(context).getString(PLANS, "[]")), true);
        } catch (JSONException | RuntimeException ignored) {
            // A corrupt plan must not generate a notification.
        }
    }

    static synchronized void deliver(Context context, long trigger) {
        SharedPreferences prefs = preferences(context);
        if (trigger == 0 || prefs.getLong(TRIGGER, 0) != trigger) return;
        long now = System.currentTimeMillis();
        try {
            List<Plan> plans = parsePlans(prefs.getString(PLANS, "[]"));
            if (!prefs.edit().remove(TRIGGER).commit()) return;
            if (now >= trigger && now - trigger <= MAX_DELAY && notificationsEnabled(context)) {
                ZoneId zone = ZoneId.systemDefault();
                for (Plan plan : plans) {
                    for (LocalTime time : plan.times) {
                        if (plan.next(time, trigger - 1, zone) == trigger) {
                            try { notify(context, plan, time); } catch (SecurityException ignored) {
                                // Notification permission can change while the alarm is being delivered.
                            }
                        }
                    }
                }
            }
            schedule(context, plans, true);
        } catch (JSONException | RuntimeException ignored) {
            // The app tries again on resume if Android could not rearm.
        }
    }

    private static void schedule(Context context, List<Plan> plans, boolean force) {
        AlarmManager manager = context.getSystemService(AlarmManager.class);
        SharedPreferences prefs = preferences(context);
        long now = System.currentTimeMillis();
        boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager.canScheduleExactAlarms();
        long existing = prefs.getLong(TRIGGER, 0);
        boolean enabled = notificationsEnabled(context);
        if (enabled && !force && existing > 0 && existing >= now - MAX_DELAY && exact == prefs.getBoolean(EXACT, false)) {
            return;
        }

        long next = Long.MAX_VALUE;
        if (enabled) {
            ZoneId zone = ZoneId.systemDefault();
            for (Plan plan : plans) {
                for (LocalTime time : plan.times) next = Math.min(next, plan.next(time, now, zone));
            }
        }
        if (next == Long.MAX_VALUE) {
            if (existing != 0) manager.cancel(alarmIntent(context, 0));
            if (!prefs.edit().remove(TRIGGER).commit()) throw new IllegalStateException("Could not clear medicine alarm");
            return;
        }

        if (!prefs.edit().putLong(TRIGGER, next).putBoolean(EXACT, exact).commit()) {
            throw new IllegalStateException("Could not save medicine alarm");
        }
        PendingIntent alarm = alarmIntent(context, next);
        try {
            if (exact) manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm);
            else manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm);
        } catch (SecurityException ignored) {
            // The user can revoke precise alarm permission between the check and the call.
            prefs.edit().putBoolean(EXACT, false).apply();
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm);
        }
    }

    private static boolean notificationsEnabled(Context context) {
        if (Build.VERSION.SDK_INT >= 33
            && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return manager.areNotificationsEnabled() && (channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    private static void notify(Context context, Plan plan, LocalTime time) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "服药提醒", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(context, MainActivity.class)
            .setData(Uri.parse("weiyang-dose://item/" + Uri.encode(plan.id)))
            .putExtra(OPEN_ITEM, plan.id)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification notification = new Notification.Builder(context, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle("服药提醒")
            .setContentText(plan.name + " · " + plan.dose)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(tap)
            .build();
        manager.notify("dose:" + plan.id + ":" + time, REQUEST, notification);
    }

    private static PendingIntent alarmIntent(Context context, long trigger) {
        Intent intent = new Intent(context, MedicineAlarmReceiver.class).setAction(ACTION).putExtra(TRIGGER, trigger);
        return PendingIntent.getBroadcast(context, REQUEST, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("medicine_schedule", Context.MODE_PRIVATE);
    }

    private static List<Plan> parsePlans(String raw) throws JSONException {
        JSONArray list = new JSONArray(raw);
        List<Plan> plans = new ArrayList<>();
        for (int i = 0; i < list.length(); i++) {
            JSONObject item = list.getJSONObject(i);
            List<LocalTime> times = new ArrayList<>();
            JSONArray slots = item.getJSONArray("times");
            for (int j = 0; j < slots.length(); j++) times.add(LocalTime.parse(slots.getString(j)));
            int days = item.getInt("days");
            String from = item.optString("from", "");
            String through = item.optString("through", "");
            List<String> taken = new ArrayList<>();
            JSONArray checkIns = item.getJSONArray("taken");
            for (int j = 0; j < checkIns.length(); j++) taken.add(checkIns.getString(j));
            if (days != 0 && !times.isEmpty()) {
                plans.add(new Plan(item.getString("id"), item.getString("name"), item.getString("dose"),
                    times, days, from.isEmpty() ? null : LocalDate.parse(from),
                    through.isEmpty() ? null : LocalDate.parse(through), taken));
            }
        }
        return plans;
    }

    private record Plan(String id, String name, String dose, List<LocalTime> times, int days,
                        LocalDate from, LocalDate through, List<String> taken) {
        long next(LocalTime time, long after, ZoneId zone) {
            ZonedDateTime now = Instant.ofEpochMilli(after).atZone(zone);
            LocalDate start = from != null && from.isAfter(now.toLocalDate()) ? from : now.toLocalDate();
            // Seven days cover a weekly schedule. Additional days cover already taken slots.
            for (int offset = 0; offset < 14; offset++) {
                LocalDate date = start.plusDays(offset);
                if (through != null && date.isAfter(through)) break;
                if ((days & (1 << (date.getDayOfWeek().getValue() - 1))) == 0) continue;
                long at = date.atTime(time).atZone(zone).toInstant().toEpochMilli();
                if (at > after && !taken.contains(date + "T" + time)) return at;
            }
            return Long.MAX_VALUE;
        }
    }
}
