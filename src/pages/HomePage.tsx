import { useId, useMemo, useState } from "react";
import { ArrowRight, Bell, CalendarDays, ChevronLeft, ChevronRight, Droplets, Milk, Package, Pill } from "lucide-react";
import { Link } from "react-router-dom";
import { addCalendarDays, calendarPrompt, daysBetween, homeGroups, kindShortLabel } from "@/domain";
import { useNow } from "@/clock";
import { useDb, usePhotoUrl } from "@/state/hooks";
import { dateStrip, expiryCalendar, reminderHints } from "./homeDashboard";
import type { ExpiryEntry } from "./homeDashboard";
import "./HomePage.css";

const itemIcons = { food: Milk, cosmetic: Droplets, medicine: Pill, appliance: Package, reminder: Bell };
const locale = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("zh-CN", { weekday: "short", timeZone: "UTC" });
const withYear = new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
const stripLabel = (start: string, end: string) => `${locale.format(new Date(start))} – ${locale.format(new Date(end))}`;

export function HomePage() {
  const { today, time } = useNow();
  const { items, exports, rewriteIds } = useDb();
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? today;
  const selectedTitle = useId();
  const { byDate, dates } = useMemo(() => expiryCalendar(items), [items]);
  const strip = dateStrip(today, selected);
  const selectedEntries = byDate.get(selected) ?? [];
  const isToday = selected === today;
  const older = dates.filter((date) => date < today);
  const overdueCount = older.reduce((count, date) => count + (byDate.get(date)?.length ?? 0), 0);
  const nextDate = dates.find((date) => date > selected);
  const reminders = reminderHints(homeGroups(items, today), calendarPrompt(items, exports, today, time, rewriteIds));

  return (
    <div className="home-dashboard">
      <header className="home-masthead">
        <span className="home-wordmark"><span aria-hidden="true" />未央</span>
        <Link to="/items" className="home-records">全部记录 <ArrowRight aria-hidden="true" size={15} /></Link>
      </header>

      <h1 className="home-headline">到期日历</h1>
      <section className="home-calendar" aria-label="按日期查看到期">
        <div className="home-calendar-header">
          <div>
            <p className="home-range">{stripLabel(strip[0], strip[6])}</p>
            <p className="home-year">{strip[0].slice(0, 4) === strip[6].slice(0, 4) ? strip[0].slice(0, 4) : `${strip[0].slice(0, 4)}–${strip[6].slice(0, 4)}`} 年</p>
          </div>
          <div className="home-week-actions">
            {!isToday ? <button className="home-reset" type="button" onClick={() => setPicked(null)}>回今天</button> : null}
            <button type="button" aria-label="前七天" className="home-week-arrow" onClick={() => setPicked(addCalendarDays(selected, -7))}><ChevronLeft aria-hidden="true" size={18} /></button>
            <button type="button" aria-label="后七天" className="home-week-arrow" onClick={() => setPicked(addCalendarDays(selected, 7))}><ChevronRight aria-hidden="true" size={18} /></button>
          </div>
        </div>
        <div className="home-date-strip">
          {strip.map((date) => {
            const count = byDate.get(date)?.length ?? 0;
            return (
              <button type="button" key={date} className="home-day" data-date={date} data-has-expiry={count > 0}
                aria-label={`${withYear.format(new Date(date))}${date === today ? "，今天" : ""}，${count} 项到期`}
                aria-pressed={date === selected} onClick={() => setPicked(date)}>
                <span>{date === today ? "今天" : weekday.format(new Date(date))}</span>
                <strong>{Number(date.slice(-2))}</strong>
                <i aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>

      <section className="home-agenda" aria-labelledby={selectedTitle}>
        <div className="home-agenda-heading" aria-live="polite">
          <h2 id={selectedTitle}>{isToday ? "今天到期" : `${locale.format(new Date(selected))}到期`}</h2>
          <span>{selectedEntries.length} 项</span>
        </div>
        {selectedEntries.length ? (
          <ul className="home-item-list">{selectedEntries.map((entry) => <ExpiryRow key={entry.item.id} entry={entry} today={today} />)}</ul>
        ) : (
          <div className="home-agenda-empty">
            <CalendarDays aria-hidden="true" size={20} strokeWidth={1.65} />
            <span>{items.length === 0 ? "还没有物品，拍照记下第一件。" : isToday ? "今天没有物品到期。" : "这天没有物品到期。"}</span>
            {items.length === 0 ? <Link to="/items/new">手动添加</Link> : null}
          </div>
        )}
        {nextDate && !selectedEntries.length ? (
          <button type="button" className="home-next" onClick={() => setPicked(nextDate)}>
            <span>下次到期 · {nextDate.slice(0, 4) === today.slice(0, 4) ? locale.format(new Date(nextDate)) : withYear.format(new Date(nextDate))}</span>
            <ArrowRight aria-hidden="true" size={15} />
          </button>
        ) : null}
      </section>

      {overdueCount > 0 ? (
        <section className="home-overdue" aria-labelledby="home-overdue-title">
          <div className="home-agenda-heading">
            <h2 id="home-overdue-title">已过期</h2>
            <span>{overdueCount} 项</span>
          </div>
          {isToday ? (
            <ul className="home-item-list">{older.flatMap((date) => byDate.get(date) ?? []).map((entry) => <ExpiryRow key={entry.item.id} entry={entry} today={today} />)}</ul>
          ) : <button type="button" className="home-next" onClick={() => setPicked(null)}>回今天查看 <ArrowRight aria-hidden="true" size={15} /></button>}
        </section>
      ) : null}

      {reminders.length ? (
        <Link to="/reminders" className="home-reminders">
          <Bell aria-hidden="true" size={17} />
          <span><strong>提醒与库存</strong><small>{reminders.join(" · ")}</small></span>
          <ChevronRight className="home-chevron" aria-hidden="true" size={16} />
        </Link>
      ) : null}
    </div>
  );
}

function ExpiryRow({ entry, today }: { entry: ExpiryEntry; today: string }) {
  const { item, date } = entry;
  const days = daysBetween(today, date);
  const photo = usePhotoUrl(item.photoId);
  const Icon = itemIcons[item.kind];

  return (
    <li>
      <Link to={`/items/${item.id}`} className="home-item">
        <span className="home-thumb">{photo ? <img src={photo} alt="" /> : <Icon aria-hidden="true" size={17} strokeWidth={1.55} />}</span>
        <span className="home-item-summary"><strong>{item.name}</strong><small>{kindShortLabel(item.kind)}</small></span>
        {days < 0 ? <span className="home-late">逾期 {Math.abs(days)} 天</span> : null}
        <ChevronRight className="home-chevron" aria-hidden="true" size={16} />
      </Link>
    </li>
  );
}
