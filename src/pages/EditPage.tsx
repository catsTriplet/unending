import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  createEmptyItem,
  editAffectsExportedCalendar,
  generateEvents,
  kindLabel,
  pendingEvents,
  reconcileExportedKeys,
  toExportKey,
  validateItem,
} from "@/domain";
import type { CalendarEvent, Item, ItemKind } from "@/domain";
import { useNow } from "@/clock";
import { downloadIcs } from "@/reminders/download";
import { useDb } from "@/state/hooks";
import { markRewrite, recordWritten, saveItem } from "@/storage/db";
import { getSettings } from "@/storage/settings";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ExportDialog } from "@/components/ExportDialog";
import { ItemForm } from "@/components/ItemForm";
import { useToast } from "@/components/toast";

const KINDS: { kind: ItemKind; text: string }[] = [
  { kind: "food", text: "开封后再放几天，或包装上的日期" },
  { kind: "cosmetic", text: "开封后按月计算，或未开封期限" },
  { kind: "medicine", text: "到期日、你自己的服药时间和剩余库存" },
  { kind: "appliance", text: "购买后的保修月数，或保修截止日" },
  { kind: "reminder", text: "一个日期，到了再提醒你" },
];

export function EditPage() {
  const { id } = useParams();
  const db = useDb();
  const now = useNow();
  const navigate = useNavigate();
  const toast = useToast();
  const saving = useRef(false);
  const existing = id ? db.items.find((item) => item.id === id) : undefined;
  const [baseline] = useState<Item | null>(() => (existing ? structuredClone(existing) : null));
  const [pendingItem, setPendingItem] = useState<Item | null>(null);
  const [pendingMode, setPendingMode] = useState<"save" | "export">("save");
  const [draft, setDraft] = useState<Item | null>(() => {
    if (existing) return structuredClone(existing);
    const kind = new URLSearchParams(window.location.search).get("kind");
    if (kind !== "food" && kind !== "cosmetic" && kind !== "medicine" && kind !== "appliance" && kind !== "reminder") return null;
    const settings = getSettings();
    const item = createEmptyItem(kind, crypto.randomUUID(), new Date().toISOString());
    return {
      ...item,
      reminderLeads: [...settings.reminderLeads],
      lowStockMode: settings.lowStockMode,
      lowStockThreshold: settings.lowStockThreshold,
    };
  });
  const [error, setError] = useState<string | null>(null);
  const [warnOpen, setWarnOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [queue, setQueue] = useState<CalendarEvent[]>([]);

  if (id && !existing) {
    return (
      <div className="grid gap-3">
        <p>找不到这条记录。</p>
        <Button asChild variant="outline"><Link to="/items">回全部记录</Link></Button>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="grid gap-3">
        <button type="button" onClick={() => navigate(-1)} className="inline-flex h-11 w-fit items-center text-sm text-muted-foreground">返回</button>
        <p className="text-sm leading-relaxed text-muted-foreground">先选种类。日期都可以之后再改。</p>
        <div className="mt-4">
        {KINDS.map((option) => (
          <button
            key={option.kind}
            type="button"
            className="mb-2.5 flex w-full items-baseline justify-between gap-4 rounded-xl border border-border bg-card px-4 py-4 text-left"
            onClick={() => {
              const settings = getSettings();
              const item = createEmptyItem(option.kind, crypto.randomUUID(), new Date().toISOString());
              setDraft({
                ...item,
                reminderLeads: [...settings.reminderLeads],
                lowStockMode: settings.lowStockMode,
                lowStockThreshold: settings.lowStockThreshold,
              });
            }}
          >
            <span>
              <span className="block">{kindLabel(option.kind)}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{option.text}</span>
            </span>
          </button>
        ))}
        </div>
      </div>
    );
  }

  const calendarWarning = baseline
    ? editAffectsExportedCalendar(baseline, draft, db.exports, now.today)
    : false;

  function prepare(mode: "save" | "export") {
    if (!draft) return;
    const next: Item = {
      ...draft,
      name: draft.name.trim(),
      doseUnit: draft.doseUnit?.trim() ? draft.doseUnit.trim() : null,
      notes: draft.notes.trim(),
      updatedAt: new Date().toISOString(),
    };
    const message = validateItem(next);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setDraft(next);
    setPendingItem(next);
    setPendingMode(mode);
    if (baseline && editAffectsExportedCalendar(baseline, next, db.exports, now.today)) {
      setWarnOpen(true);
      return;
    }
    void commit(next, mode);
  }

  async function commit(item: Item, mode: "save" | "export") {
    const exportsAfter = baseline
      ? reconcileExportedKeys(baseline, item, db.exports, now.today, now.time)
      : db.exports;
    const events = pendingEvents(generateEvents(item, now.today, now.time), exportsAfter);
    if (saving.current) return;
    saving.current = true;
    try {
      await saveItem(item, now.today, now.time, mode === "save" && events.length > 0);
    } catch {
      setError("没有保存成功。修改还在这页，请重试。");
      return;
    } finally {
      saving.current = false;
    }
    if (mode === "save" || events.length === 0) {
      toast(mode === "export" ? "已保存。没有新的提醒需要导出" : "已保存在这台设备上");
      navigate(`/items/${item.id}`, { replace: true });
      return;
    }
    setQueue(events);
    setExportOpen(true);
  }

  return (
    <div className="grid gap-4">
      <div>
        <Link
          to={id ? `/items/${id}` : draft.kind === "reminder" ? "/reminders" : "/categories"}
          className="inline-flex h-11 items-center text-sm text-muted-foreground"
        >
          返回
        </Link>
      </div>
      <ItemForm
        key={draft.id}
        draft={draft}
        today={now.today}
        error={error}
        calendarWarning={calendarWarning}
        onChange={setDraft}
        onSave={() => prepare("save")}
        onExport={() => prepare("export")}
      />
      <Dialog open={warnOpen} onOpenChange={setWarnOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>日历里的旧事件不会自动取消</DialogTitle>
            <DialogDescription>
              已经写入系统日历的未来事件不会自动取消或改期。若要去掉它们，需要你在系统日历里手动删除。本机会按新的内容重新计算，等你导出时再写入新事件。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Button
              className="h-11"
              onClick={() => {
                setWarnOpen(false);
                if (pendingItem) void commit(pendingItem, pendingMode);
              }}
            >
              继续保存
            </Button>
            <Button variant="outline" className="h-11" onClick={() => setWarnOpen(false)}>返回修改</Button>
          </div>
        </DialogContent>
      </Dialog>
      <ExportDialog
        open={exportOpen}
        title="保存并导出日历"
        events={queue}
        calendarWarning={Boolean(baseline && db.exports.some((key) => key.itemId === draft.id))}
        onConfirm={() => {
          const item = pendingItem ?? draft;
          setExportOpen(false);
          navigate(`/items/${item.id}`, { replace: true });
          void (async () => {
            try {
              const delivery = await downloadIcs(queue, `未央-${now.today}.ics`);
              if (delivery === "cancelled") {
                await markRewrite(item.id);
                toast("已保存。日历还没导出，首页会出现补写");
                return;
              }
              await recordWritten(queue.map(toExportKey), now.today, now.time);
              toast(delivery === "shared" ? `已交出 ${queue.length} 条日历事件` : `已下载 ${queue.length} 条日历事件`);
            } catch {
              try { await markRewrite(item.id); } catch { toast("没能保存日历状态，请重试。"); return; }
              toast("导出没有完成，记录已留在本机");
            }
          })();
        }}
        onSkip={async () => {
          const item = pendingItem ?? draft;
          try { await markRewrite(item.id); } catch { toast("没能保存日历状态，请重试。"); return; }
          setExportOpen(false);
          toast("已保存。日历还没导出，首页会出现补写");
          navigate(`/items/${item.id}`, { replace: true });
        }}
      />
    </div>
  );
}
