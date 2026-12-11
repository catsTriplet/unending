import { ArrowUpRight, Bell, CalendarCheck, ChevronRight, Droplets, Milk, Package, Pill } from "lucide-react";
import { Link } from "react-router-dom";
import { calendarPrompt, homeGroups, kindShortLabel } from "@/domain";
import type { HomeCard } from "@/domain";
import { useNow } from "@/clock";
import { useDb, usePhotoUrl } from "@/state/hooks";
import { buildHomeDashboard } from "./homeDashboard";
import "./HomePage.css";

const itemIcons = { food: Milk, cosmetic: Droplets, medicine: Pill, appliance: Package, reminder: Bell };
const UPCOMING_LIMIT = 5;
const dayLabel = new Intl.DateTimeFormat("zh-CN", {
  month: "long", day: "numeric", weekday: "long", timeZone: "UTC",
});

export function HomePage() {
  const { today, time } = useNow();
  const { items, exports, rewriteIds } = useDb();
  const { attention, next, reminders } = buildHomeDashboard(
    homeGroups(items, today), calendarPrompt(items, exports, today, time, rewriteIds),
  );
  const firstUse = items.length === 0;

  return (
    <div className="home-dashboard">
      <header className="home-masthead">
        <div>
          <p className="home-wordmark">未央<span aria-hidden="true" /></p>
          <time className="home-today" dateTime={today}>{dayLabel.format(new Date(today))}</time>
        </div>
        <Link to="/items" className="home-records">
          全部记录 <ArrowUpRight aria-hidden="true" size={14} />
        </Link>
      </header>

      <section aria-labelledby="home-attention">
        <div className="home-section-title home-section-title-main">
          <h1 id="home-attention">今天要处理</h1>
          {attention.length > 0 ? <span className="home-section-meta">{attention.length} 项</span> : null}
        </div>
        {attention.length ? (
          <ul className="home-item-list">{attention.map((card) => <ExpiryRow key={card.item.id} card={card} />)}</ul>
        ) : (
          <div className="home-empty">
            <CalendarCheck aria-hidden="true" size={23} strokeWidth={1.65} />
            <div>
              <p>{firstUse ? "还没有到期记录" : "今天没有到期的物品"}</p>
              <span>{firstUse ? "拍下包装日期，记下第一件物品。" : "下方可以看看接下来要到期的物品。"}</span>
              {firstUse ? <Link to="/items/new">手动添加 <ChevronRight aria-hidden="true" size={14} /></Link> : null}
            </div>
          </div>
        )}
      </section>

      <section className="home-upcoming" aria-labelledby="home-upcoming">
        <div className="home-section-title">
          <h2 id="home-upcoming">接下来到期</h2>
          <span className="home-section-meta">未来 7 天</span>
        </div>
        {next.length ? (
          <>
            <ul className="home-item-list">{next.slice(0, UPCOMING_LIMIT).map((card) => <ExpiryRow key={card.item.id} card={card} />)}</ul>
            {next.length > UPCOMING_LIMIT ? <Link to="/items?status=upcoming" className="home-more">查看全部近期记录 <ChevronRight aria-hidden="true" size={15} /></Link> : null}
          </>
        ) : <p className="home-empty-upcoming">未来 7 天没有物品到期。</p>}
      </section>

      {reminders.length ? (
        <Link to="/reminders" className="home-reminders">
          <Bell aria-hidden="true" size={17} />
          <span><strong>提醒与库存</strong><small>{reminders.join(" · ")}</small></span>
          <ChevronRight className="home-chevron" aria-hidden="true" size={15} />
        </Link>
      ) : null}
    </div>
  );
}

function ExpiryRow({ card }: { card: HomeCard }) {
  const { item, expiry, daysUntilExpiry } = card;
  const days = daysUntilExpiry ?? 0;
  const date = expiry ?? "";
  const label = days < 0 ? (item.kind === "appliance" ? "保修已结束" : "已过期") : days === 0 ? "今天" : `${days} 天后`;
  const photo = usePhotoUrl(item.photoId);
  const Icon = itemIcons[item.kind];

  return (
    <li>
      <Link to={`/items/${item.id}`} className="home-item">
        <span className="home-thumb">{photo ? <img src={photo} alt="" /> : <Icon aria-hidden="true" size={18} strokeWidth={1.6} />}</span>
        <span className="home-item-summary">
          <span className="home-item-name">{item.name}</span>
          <span className="home-item-kind">{kindShortLabel(item.kind)}</span>
        </span>
        <span className="home-item-date">
          <span className="home-due" data-tone={days < 0 ? "overdue" : days === 0 ? "today" : "soon"}>{label}</span>
          <time dateTime={date} title={date}>{date}</time>
        </span>
        <ChevronRight className="home-chevron" aria-hidden="true" size={14} />
      </Link>
    </li>
  );
}
