import { useEffect, useRef, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import { App } from "@capacitor/app";
import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { timeLocal, todayLocal } from "@/clock";
import { useToast } from "@/components/toast";
import { alarmPlans, type AlarmPlan } from "@/reminders/plans";
import { getSnapshot, subscribe } from "@/storage/db";

type Target = { itemId?: string };
type Status = "loading" | "ready" | "inexact" | "off" | "error";
const reminders = registerPlugin<{
  replace(input: { plans: AlarmPlan[] }): Promise<{ enabled: boolean; exact: boolean }>;
  enable(): Promise<void>;
  settings(input: { exact: boolean }): Promise<void>;
  getLaunchTarget(): Promise<Target>;
  addListener(event: "openItem", handler: (target: Target) => void): Promise<PluginListenerHandle>;
}>("Reminders");

export const androidReminders = Capacitor.getPlatform() === "android";
const asked = "weiyang:asked-notifications";
const listeners = new Set<() => void>();
function subscribeStatus(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
let status: Status = "loading";
let tail = Promise.resolve();

function sync() {
  tail = tail.then(async () => {
    const now = new Date();
    const plans = alarmPlans(getSnapshot().items, todayLocal(now), timeLocal(now));
    let state = await reminders.replace({ plans });
    if (plans.length && !state.enabled && !localStorage.getItem(asked)) {
      localStorage.setItem(asked, "1");
      await reminders.enable();
      const current = new Date();
      state = await reminders.replace({ plans: alarmPlans(getSnapshot().items, todayLocal(current), timeLocal(current)) });
    }
    status = !state.enabled ? "off" : state.exact ? "ready" : "inexact";
  }).catch(() => { status = "error"; }).finally(() => listeners.forEach(fn => fn()));
}

export function NativeReminders() {
  const navigate = useNavigate();
  const navigation = useRef(navigate);
  const toast = useToast();
  const show = useRef(toast);
  useEffect(() => { navigation.current = navigate; show.current = toast; }, [navigate, toast]);
  useEffect(() => {
    if (!androidReminders) return;
    let active = true;
    const open = ({ itemId }: Target) => {
      if (active && itemId && getSnapshot().items.some(item => item.id === itemId)) {
        navigation.current("/items/" + encodeURIComponent(itemId));
      }
    };
    const tap = reminders.addListener("openItem", open);
    void tap.then(() => active ? reminders.getLaunchTarget().then(open) : undefined).catch(() => undefined);
    const resume = App.addListener("appStateChange", ({ isActive }) => { if (isActive) sync(); });
    const unsubscribe = subscribe(sync);
    let previous: Status = "loading";
    const off = subscribeStatus(() => {
      if (status === previous) return;
      previous = status;
      if (status === "error") show.current("本机提醒未能更新，请到提醒页重试");
      if (status === "off" && localStorage.getItem(asked)) show.current("通知未开启，可在提醒页设置");
    });
    sync();
    return () => {
      active = false;
      unsubscribe();
      off();
      for (const handle of [tap, resume]) void handle.then(h => h.remove()).catch(() => undefined);
    };
  }, []);
  return null;
}

export function ReminderStatus() {
  const current = useSyncExternalStore(subscribeStatus, () => status);
  const toast = useToast();
  const labels = {
    ready: "本机通知已开启", off: "本机通知未开启", loading: "正在检查本机通知…",
    inexact: "通知已开启，系统可能延后提醒", error: "本机提醒更新失败",
  };
  async function handleClick() {
    try {
      if (current === "error") sync();
      else if (current === "off" && !localStorage.getItem(asked)) {
        localStorage.setItem(asked, "1");
        await reminders.enable();
        sync();
      } else await reminders.settings({ exact: current === "inexact" });
    } catch { toast("请在系统设置中检查未央的通知权限"); }
  }
  return <div className="mb-3 flex items-center justify-between gap-2 border-y py-1 text-sm">
    <span role="status">{labels[current]}</span>
    <button className="min-h-11 shrink-0 font-semibold text-primary" disabled={current === "loading"} onClick={() => void handleClick()}>
      {current === "error" ? "重试" : current === "inexact" ? "准时提醒" : current === "off" ? "去开启" : "设置"}
    </button>
  </div>;
}
