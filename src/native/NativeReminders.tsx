import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { MedicineAlarms } from "@/reminders/medicineNative";
import { itemNotificationTarget, openNotificationTarget, syncNativeReminders } from "@/reminders/native";
import { subscribe } from "@/storage/db";

export function NativeReminders() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const refresh = () => { void syncNativeReminders().catch(() => undefined); };
    refresh();
    const unsubscribe = subscribe(refresh);
    const resume = App.addListener("appStateChange", ({ isActive }) => { if (isActive) refresh(); });
    const tap = LocalNotifications.addListener("localNotificationActionPerformed", ({ notification }) => {
      const target = openNotificationTarget(notification.extra);
      if (target) navigate(target);
    });
    let active = true;
    const openMedicine = ({ itemId }: { itemId?: string }) => {
      const target = itemNotificationTarget(itemId);
      if (active && target) navigate(target);
    };
    const doseTap = Capacitor.getPlatform() === "android" ? MedicineAlarms.addListener("openMedicine", openMedicine) : null;
    void doseTap?.then(() => active ? MedicineAlarms.getLaunchTarget().then(openMedicine) : undefined).catch(() => undefined);
    return () => {
      active = false;
      unsubscribe();
      void doseTap?.then((listener) => listener.remove()).catch(() => undefined);
      void resume.then((listener) => listener.remove()).catch(() => undefined);
      void tap.then((listener) => listener.remove()).catch(() => undefined);
    };
  }, [navigate]);
  return null;
}
