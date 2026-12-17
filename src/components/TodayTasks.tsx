import { useState } from "react";
import { Link } from "react-router-dom";
import { computeExpiry, EXPIRY_EVENT_TIME, homeGroups } from "@/domain";
import type { Item, TodayDose } from "@/domain";
import { performCheckIn, performUndo, setReminderClosed } from "@/storage/db";
import { useToast } from "./toast";

type Task = { item: Item; time: string; dose?: TodayDose; completed: boolean; expiry?: boolean };

export function TodayTasks({ items, today, medicineOnly = false }: { items: Item[]; today: string; medicineOnly?: boolean }) {
  const toast = useToast();
  const [expanded, setExpanded] = useState(false);
  const tasks: Task[] = homeGroups(items, today).todayDoses.map(dose => ({
    item: dose.item, time: dose.slot, dose, completed: dose.checkedIn,
  }));
  if (!medicineOnly) {
    for (const item of items) {
      if (computeExpiry(item).effective !== today || (item.closedAt && item.kind !== "reminder")) continue;
      tasks.push({ item, time: item.kind === "reminder" ? item.reminderTime || EXPIRY_EVENT_TIME : "",
        completed: Boolean(item.closedAt), expiry: item.kind !== "reminder" });
    }
  }
  tasks.sort((a, b) => Number(Boolean(a.expiry)) - Number(Boolean(b.expiry))
    || (a.time || "24:00").localeCompare(b.time || "24:00") || a.item.name.localeCompare(b.item.name, "zh"));
  const pending = tasks.filter(task => !task.completed);
  const done = tasks.filter(task => task.completed);
  const visible = expanded || medicineOnly ? pending : pending.slice(0, 3);

  function act(task: Task) {
    const stamp = new Date().toISOString();
    if (!task.dose) {
      setReminderClosed(task.item.id, !task.completed, stamp);
      toast(task.completed ? "已撤销" : "提醒已完成");
    } else if (task.completed) {
      toast(performUndo(task.item.id, task.time, today, stamp).ok ? "已撤销服药打卡" : "没有可撤销的记录");
    } else {
      const result = performCheckIn(task.item.id, task.time, today, stamp);
      toast(!result.ok ? "这次没记上" : result.notice === "stock-empty" ? "已记下，库存已是 0" : "已记下这次服药");
    }
  }

  function row(task: Task) {
    return <div className="task-row" key={task.item.id + (task.dose ? task.time : "-due")}>
      <span className="task-clock">{task.time || (task.expiry ? "今日到期" : "全天")}</span>
      <Link className="min-w-0 flex-1 break-words py-2" to={`/items/${task.item.id}`}>
        {task.item.name}{task.dose?.doseLabel && <small className="block text-muted-foreground">{task.dose.doseLabel}</small>}
      </Link>
      {task.expiry ? <Link to={`/items/${task.item.id}`} className="task-action">查看</Link> :
        <button type="button" className="task-action" onClick={() => act(task)}>
          {task.completed ? "撤销" : task.dose ? "已吃" : "完成"}
        </button>}
    </div>;
  }

  return <section className="journal-cover mb-6 px-4 py-3">
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-2xl">{medicineOnly ? "今日服药" : "今日待办"}</h2>
      {pending.length > 0 && <span className="text-xs text-muted-foreground">{pending.length} 项待办</span>}
    </div>
    {visible.map(row)}
    {!pending.length && <p className="mt-1 text-sm text-muted-foreground">{done.length ? "今天的待办都完成了" : medicineOnly ? "今天没有服药安排" : "今天没有待办"}</p>}
    {!medicineOnly && pending.length > 3 && <button className="min-h-11 text-sm text-primary" onClick={() => setExpanded(!expanded)}>
      {expanded ? "收起" : `查看全部 ${pending.length} 项`}
    </button>}
    {done.length > 0 && <details className="mt-2 border-t border-border"><summary className="cursor-pointer py-3 text-sm text-muted-foreground">已完成（{done.length}）</summary>{done.map(row)}</details>}
  </section>;
}
