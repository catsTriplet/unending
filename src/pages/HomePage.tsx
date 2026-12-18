import { DoseAction } from "@/components/DoseAction";
import { useStorageAction } from "@/components/toast";
import { androidReminders } from "@/native/NativeReminders";
import { setReminderClosed } from "@/storage/db";
import { useMemo, useState } from "react";
import { Bell, ChevronRight, Droplets, Milk, Package, Pill } from "lucide-react";
import { Link } from "react-router-dom";
import { calendarPrompt, daysBetween, homeGroups, kindShortLabel } from "@/domain";
import { useNow } from "@/clock";
import { useDb, usePhotoUrl } from "@/state/hooks";
import { agenda, expiryCalendar, reminderHints } from "./homeDashboard";
import type { ExpiryEntry } from "./homeDashboard";

const icons = { food: Milk, cosmetic: Droplets, medicine: Pill, appliance: Package, reminder: Bell };
const weekday = new Intl.DateTimeFormat("zh-CN", { weekday: "short", timeZone: "UTC" });
const shortDate = (date: string) => `${Number(date.slice(5,7))}月${Number(date.slice(8,10))}日`;

export function HomePage() {
  const { today, time } = useNow();
  const { items, exports, rewriteIds } = useDb();
  const { byDate, dates } = useMemo(() => expiryCalendar(items), [items]);
  const [showAll, setShowAll] = useState(false);
  const due = dates.filter((date) => date <= today).flatMap((date) => byDate.get(date) ?? []);
  const future = dates.filter((date) => date > today).flatMap((date) => byDate.get(date) ?? []);
  const soon = future.filter(({ date }) => daysBetween(today, date) <= 7);
  const next = showAll ? future : soon.slice(0,3);
  const groups = homeGroups(items, today);
  const tasks = agenda(items, groups, today);
  const [showDone, setShowDone] = useState(false);
  const pending = tasks.filter(task => !task.done);
  const done = tasks.length - pending.length;
  const storageAction = useStorageAction();
  const reminders = reminderHints(groups, androidReminders ? null : calendarPrompt(items, exports, today, time, rewriteIds));
  return (
    <div>
      <header className="flex min-h-11 items-center justify-between gap-3">
        <p className="text-base font-semibold tracking-wider">未央 <span className="ml-1 text-xs font-normal tracking-normal text-muted-foreground">日常标本册</span></p>
        <Link to="/items" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">全部记录</Link>
      </header>
      <div className="specimen-chronicle">
        <time className="specimen-day" dateTime={today}><span>{Number(today.slice(5,7))} 月 · {weekday.format(new Date(today))}</span><strong>{Number(today.slice(8,10))}</strong></time>
        <div className="min-w-0"><h1 className="text-2xl font-bold tracking-tight">今天要处理</h1><p className="mt-0.5 text-xs text-muted-foreground">{[pending.length && `${pending.length} 项待办`, due.length && `${due.length} 件到期或逾期`].filter(Boolean).join(" · ") || (done ? "今天的待办已完成" : "看看接下来要到期的物品")}</p></div>
      </div>
      {tasks.length > 0 && <section aria-label="今日待办">
        {(showDone ? tasks : pending).map(({ item, date, time: slot, done: completed, detail }) =>
          <div key={item.id + ":" + slot} className="flex min-h-16 items-center gap-3 border-b py-2">
            <time className={date < today ? "text-sm text-destructive" : "text-sm font-semibold text-primary"}>{slot}</time>
            <Link className="min-w-0 flex-1" to={`/items/${item.id}`}>
              <span className={`block truncate text-[15px] font-semibold ${completed ? "line-through" : ""}`}>{item.name}</span>
              <span className="block text-xs text-muted-foreground">{completed ? "已完成" : detail}</span>
            </Link>
            {item.kind === "medicine"
              ? <DoseAction item={item} slot={slot} today={today} done={completed} />
              : <button className="min-h-11 rounded-full px-4 text-sm font-medium text-primary"
                  onClick={storageAction(() => setReminderClosed(item.id, !completed, new Date().toISOString()))}>
                  {completed ? "撤销" : "完成"}
                </button>}
          </div>)}
        {done > 0 && <button className="min-h-11 text-sm text-muted-foreground" aria-expanded={showDone}
          onClick={() => setShowDone(!showDone)}>{showDone ? "收起已完成" : `已完成 ${done} 项 ›`}</button>}
      </section>}
      <section aria-label="今天到期和已过期">
        {due.length ? <Rows entries={due} today={today} /> : tasks.length ? null : (
          <div className="flex items-center gap-3 border-b py-4">
            <svg viewBox="0 0 55 57" aria-hidden="true" className="size-12 shrink-0 text-primary/70" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 53c3-9 8-15 11-25 2-7 3-14 3-22M28 39C24 30 17 24 8 23m24 7c7-3 14-9 17-16M33 19c-5-4-9-10-8-16 6 4 10 9 8 16m-18 9c-7-2-9-6-11-11 7 0 14 3 13 13m21-4c1-9 7-14 14-14-1 7-7 13-14 14m-11 17c-7-7-14-7-18-5 4 7 11 9 18 5" />
            </svg>
            <div><p className="text-sm font-semibold">今天没有要处理的物品</p><p className="mt-0.5 text-sm text-muted-foreground">{!items.length ? "拍张包装上的日期，记下第一件。" : "未来到期的物品在下面。"}</p></div>
          </div>
        )}
      </section>
      <section aria-labelledby="specimen-next">
        <div className="mt-5 flex items-center justify-between gap-3 border-b pb-2"><h2 id="specimen-next" className="text-[15px] font-semibold">接下来到期</h2><span className="text-xs text-muted-foreground">{showAll ? "全部未来日期" : "未来 7 天"}</span></div>
        {next.length ? <Rows entries={next} today={today} /> : <p className="py-3 text-sm text-muted-foreground">未来 7 天没有物品到期。</p>}
        {future.length > 0 ? <button type="button" onClick={() => setShowAll(!showAll)} className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm text-muted-foreground">{showAll ? "只看未来 7 天" : "查看所有将到期的记录"}<ChevronRight size={16} aria-hidden="true" /></button> : null}
      </section>
      {reminders.length ? <Link to="/reminders" className="mt-3 flex min-h-11 items-center gap-2 border-t text-sm text-muted-foreground"><Bell size={16} aria-hidden="true"/><span><strong className="text-foreground">提醒与库存</strong> <small>{reminders.join(" · ")}</small></span></Link> : null}
      {!items.length ? <Link to="/items/new" className="inline-flex min-h-11 items-center text-sm font-medium text-primary">不用拍照，手动添加</Link> : null}
    </div>
  );
}

function Rows({ entries, today }: { entries: ExpiryEntry[]; today: string }) {
  return <ul>{entries.map((entry) => <li key={entry.item.id} className="border-b"><Row entry={entry} today={today} /></li>)}</ul>;
}
function Row({ entry: { item, date }, today }: { entry: ExpiryEntry; today: string }) {
  const days = daysBetween(today, date);
  const img = usePhotoUrl(item.photoId);
  const Icon = icons[item.kind];
  const label = days < 0 ? (item.kind === "appliance" ? "已出保" : item.kind === "medicine" ? "过期 · 已暂停" : "已过期") : days === 0 ? (item.kind === "appliance" ? "今天出保" : "今天到期") : days === 1 ? "明天" : days <= 31 ? `${days} 天后` : shortDate(date);
  return (
    <Link className="flex min-h-[3.8rem] items-center gap-2.5 py-2" to={`/items/${item.id}`}>
      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-primary">{img ? <img src={img} className="size-full object-cover" alt="" /> : <Icon size={17} aria-hidden="true" />}</span>
      <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{item.name}</span><span className="block text-xs text-muted-foreground">{kindShortLabel(item.kind)}</span></span>
      <span className="shrink-0 text-right"><strong className={`block text-sm ${days < 0 ? "text-destructive" : days === 0 ? "specimen-due" : "specimen-soon"}`}>{label}</strong><time dateTime={date} className="block text-xs text-muted-foreground">{days > 31 ? date.slice(0,4) : shortDate(date)}</time></span>
      <ChevronRight aria-hidden="true" size={14} className="shrink-0 text-muted-foreground"/>
    </Link>
  );
}
