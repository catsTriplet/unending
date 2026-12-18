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
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class ReminderScheduler {
    static final String ACTION = "app.unending.weiyang.LOCAL_REMINDER";
    static final String OPEN_ITEM = "weiyang.reminder.item";
    static final String TRIGGER = "trigger";
    private static final String PLANS = "plans";
    private static final String CHANNEL = "local_reminders";
    private static final int REQUEST = 14627;
    private static final long MAX_DELAY = 2 * 60 * 60 * 1000;

    private ReminderScheduler() {}

    static synchronized boolean replace(Context context, String json) throws JSONException {
        List<Plan> plans = parsePlans(json);
        SharedPreferences prefs = preferences(context);
        boolean changed = !json.equals(prefs.getString(PLANS, "[]"));
        if (changed && !prefs.edit().putString(PLANS, json).commit()) {
            throw new IllegalStateException("Could not save reminder plan");
        }
        schedule(context, plans);
        return notificationsEnabled(context);
    }

    static synchronized void refresh(Context context) {
        try {
            schedule(context, parsePlans(preferences(context).getString(PLANS, "[]")));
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
            if (now >= trigger && notificationsEnabled(context)) {
                ZoneId zone = ZoneId.systemDefault();
                // Inexact delivery may cover several slots. Include each due slot once.
                long start = Math.max(trigger, now - MAX_DELAY);
                LocalDate today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate();
                for (Plan plan : plans) {
                    if (plan.next(start - 1, zone) <= now && plan.validOn(today)) {
                        try { notify(context, plan); } catch (SecurityException ignored) {
                            // Permission may change during delivery.
                        }
                    }
                }
            }
            schedule(context, plans);
        } catch (JSONException | RuntimeException ignored) {
            // The app tries again on resume if Android could not rearm.
        }
    }

    private static void schedule(Context context, List<Plan> plans) {
        AlarmManager manager = context.getSystemService(AlarmManager.class);
        SharedPreferences prefs = preferences(context);
        long now = System.currentTimeMillis();
        boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager.canScheduleExactAlarms();
        long existing = prefs.getLong(TRIGGER, 0);
        boolean enabled = notificationsEnabled(context);

        long next = Long.MAX_VALUE;
        if (enabled) {
            ZoneId zone = ZoneId.systemDefault();
            for (Plan plan : plans) {
                next = Math.min(next, plan.next(now, zone));
            }
        }
        if (next == Long.MAX_VALUE) {
            if (existing != 0) manager.cancel(alarmIntent(context, 0));
            if (!prefs.edit().remove(TRIGGER).commit()) throw new IllegalStateException("Could not clear reminder alarm");
            return;
        }

        if (!prefs.edit().putLong(TRIGGER, next).commit()) {
            throw new IllegalStateException("Could not save reminder alarm");
        }
        PendingIntent alarm = alarmIntent(context, next);
        try {
            if (exact) manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm);
            else manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm);
        } catch (SecurityException ignored) {
            // The user can revoke precise alarm permission between the check and the call.
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm);
        }
    }

    static boolean notificationsEnabled(Context context) {
        if (Build.VERSION.SDK_INT >= 33
            && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
        return manager.areNotificationsEnabled() && (channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    private static void notify(Context context, Plan plan) {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "未央提醒", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(context, MainActivity.class)
            .setData(Uri.parse("weiyang-reminder://item/" + Uri.encode(plan.id)))
            .putExtra(OPEN_ITEM, plan.id)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification notification = new Notification.Builder(context, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle(plan.title)
            .setContentText(plan.body)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setContentIntent(tap)
            .build();
        manager.notify(plan.kind + ":" + plan.id + ":" + plan.time, REQUEST, notification);
    }

    private static PendingIntent alarmIntent(Context context, long trigger) {
        Intent intent = new Intent(context, ReminderReceiver.class).setAction(ACTION).putExtra(TRIGGER, trigger);
        return PendingIntent.getBroadcast(context, REQUEST, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("reminder_schedule", Context.MODE_PRIVATE);
    }

    private static List<Plan> parsePlans(String raw) throws JSONException {
        JSONArray list = new JSONArray(raw);
        List<Plan> plans = new ArrayList<>();
        for (int i = 0; i < list.length(); i++) {
            JSONObject item = list.getJSONObject(i);
            String date = item.optString("date", "");
            String through = item.optString("through", "");
            plans.add(new Plan(item.getString("id"), item.getString("kind"), item.getString("title"),
                item.getString("body"), LocalTime.parse(item.getString("time")),
                date.isEmpty() ? null : LocalDate.parse(date),
                through.isEmpty() ? null : LocalDate.parse(through), item.optString("taken", "")));
        }
        return plans;
    }

    // Fixed-date alerts and daily dose slots share one OS alarm. Recompute in local
    // wall time after each delivery, clock change, reboot or time-zone change.
    private record Plan(String id, String kind, String title, String body, LocalTime time,
                        LocalDate date, LocalDate through, String taken) {
        boolean validOn(LocalDate day) {
            return through == null || !day.isAfter(through);
        }

        long next(long after, ZoneId zone) {
            LocalDate day = date != null ? date : Instant.ofEpochMilli(after).atZone(zone).toLocalDate();
            for (int i = 0; i < 3 && validOn(day); i++, day = day.plusDays(1)) {
                long at = day.atTime(time).atZone(zone).toInstant().toEpochMilli();
                if (at > after && !day.toString().equals(taken)) return at;
                if (date != null) break;
            }
            return Long.MAX_VALUE;
        }
    }
}
