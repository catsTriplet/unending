import { Capacitor } from "@capacitor/core";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  PRESET_DOSE_UNITS,
  DOSE_WEEKDAYS,
  DOSE_WEEKDAY_NAMES,
  computeExpiry,
  explainExpiry,
  explainStock,
  expiryPhrase,
  formatChineseDate,
  isValidTime,
  withAttachments,
} from "@/domain";
import type { Item, LeadDays } from "@/domain";
import { IOS_DOSE_WINDOW_DAYS } from "@/reminders/native";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DateField } from "./DateField";
import { ReminderDateField } from "./ReminderDateField";
import { PhotoField } from "./PhotoField";

const inputClass = "h-11 bg-background text-base md:text-base";

export function ItemForm({
  draft,
  today,
  editing,
  error,
  calendarWarning,
  nativeSave,
  saving,
  onChange,
  onSave,
  onExport,
}: {
  draft: Item;
  today: string;
  editing: boolean;
  error: string | null;
  calendarWarning: boolean;
  nativeSave: boolean;
  saving: boolean;
  onChange: (item: Item) => void;
  onSave: () => void;
  onExport: () => void;
}) {
  const [doseText, setDoseText] = useState(draft.doseAmount == null ? "" : String(draft.doseAmount));
  const [stockText, setStockText] = useState(draft.stock == null ? "" : String(draft.stock));
  const [slotDraft, setSlotDraft] = useState("08:00");
  const [slotError, setSlotError] = useState<string | null>(null);
  const [customUnit, setCustomUnit] = useState(
    () => Boolean(draft.doseUnit) && !PRESET_DOSE_UNITS.includes(draft.doseUnit as (typeof PRESET_DOSE_UNITS)[number]),
  );
  const [customPeriod, setCustomPeriod] = useState(
    () => draft.periodMonths != null && draft.periodMonths !== 6 && draft.periodMonths !== 12,
  );
  const [customWarranty, setCustomWarranty] = useState(
    () => draft.warrantyMonths != null && ![12, 24, 36].includes(draft.warrantyMonths),
  );
  const [overrideOpen, setOverrideOpen] = useState(draft.expiryOverride != null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);
  const expiry = computeExpiry(draft);
  const stockTextExplain = explainStock(draft, today);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (nativeSave) onSave();
    else onExport();
  }

  function setLead(lead: LeadDays, on: boolean) {
    const next = new Set(draft.reminderLeads);
    if (on) next.add(lead);
    else next.delete(lead);
    onChange({ ...draft, reminderLeads: [...next].sort((a, b) => b - a) });
  }

  function leadOptions(leads: LeadDays[]) {
    return leads.map(lead => (
      <label key={lead} className="flex items-center gap-3 text-sm">
        <Checkbox checked={draft.reminderLeads.includes(lead)} onCheckedChange={checked => setLead(lead, checked === true)} />
        <span>{lead === 0 ? "当天" : `提前 ${lead} 天`}</span>
      </label>
    ));
  }

  function addSlot(raw: string) {
    const current = draftRef.current;
    const slot = raw.slice(0, 5);
    if (!isValidTime(slot)) {
      setSlotError("时间格式应为 08:00");
      return;
    }
    if (current.timeSlots.includes(slot)) {
      setSlotError("这个时间已经有了");
      return;
    }
    setSlotError(null);
    const next = { ...current, timeSlots: [...current.timeSlots, slot].sort() };
    draftRef.current = next;
    onChange(next);
  }

  function removeSlot(slot: string) {
    const current = draftRef.current;
    const next = { ...current, timeSlots: current.timeSlots.filter((item) => item !== slot) };
    draftRef.current = next;
    onChange(next);
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <Section>
        <Field label={draft.kind === "reminder" ? "标题" : "名称"}>
          <Input
            className={inputClass}
            value={draft.name}
            autoFocus={draft.kind !== "food" || !nativeSave}
            placeholder={draft.kind === "reminder" ? "例如：交电费、取快递" : "例如：开封的牛奶、维生素C、吹风机"}
            onChange={(event) => onChange({ ...draft, name: event.target.value })}
          />
        </Field>
        <Field label="备注">
          <Textarea value={draft.notes} onChange={(event) => onChange({ ...draft, notes: event.target.value })} />
        </Field>
        <PhotoField attachments={draft.attachments} onChange={(attachments) => onChange(withAttachments(draft, attachments))} />
      </Section>

      {draft.kind === "reminder" ? (
        <Section>
          <ReminderDateField label="提醒日期" today={today} value={draft.reminderDate} onChange={(reminderDate) => onChange({ ...draft, reminderDate })} />
          <Field label="时间（可选）">
            <Input className={inputClass} type="time" value={draft.reminderTime ?? ""} onChange={(event) => onChange({ ...draft, reminderTime: event.target.value ? event.target.value.slice(0, 5) : null })} />
          </Field>
        </Section>
      ) : null}

      {draft.kind === "food" ? (
        <Section>
          <DateInput label="开封日期" value={draft.openedDate} onChange={(openedDate) => onChange({ ...draft, openedDate })} />
          <Field label="开封后再放几天">
            <Input
              className={inputClass}
              inputMode="numeric"
              placeholder="例如 7"
              value={draft.openedPlusDays ?? ""}
              onChange={(event) => onChange({ ...draft, openedPlusDays: integerOrNull(event.target.value) })}
            />
          </Field>
          <DateInput label="包装上的日期" value={draft.packExpiryDate} onChange={(packExpiryDate) => onChange({ ...draft, packExpiryDate })} />
        </Section>
      ) : null}

      {draft.kind === "cosmetic" ? (
        <Section>
          <DateInput label="开封日期" value={draft.openedDate} onChange={(openedDate) => onChange({ ...draft, openedDate })} />
          <div className="grid gap-2">
            <span className="text-sm font-medium">开封后保质</span>
            <div className="flex flex-wrap gap-2">
              <Choice active={!customPeriod && draft.periodMonths === 6} onClick={() => { setCustomPeriod(false); onChange({ ...draft, periodMonths: 6 }); }}>6 个月</Choice>
              <Choice active={!customPeriod && draft.periodMonths === 12} onClick={() => { setCustomPeriod(false); onChange({ ...draft, periodMonths: 12 }); }}>12 个月</Choice>
              <Choice
                active={customPeriod}
                onClick={() => {
                  setCustomPeriod(true);
                  if (draft.periodMonths == null || draft.periodMonths === 6 || draft.periodMonths === 12) {
                    onChange({ ...draft, periodMonths: 1 });
                  }
                }}
              >
                自定义
              </Choice>
            </div>
            {customPeriod ? (
              <Field label="自定义月数">
                <Input
                  className={inputClass}
                  inputMode="numeric"
                  value={draft.periodMonths ?? ""}
                  onChange={(event) => onChange({ ...draft, periodMonths: positiveIntOrNull(event.target.value) })}
                />
              </Field>
            ) : null}
          </div>
          <DateInput label="未开封期限" value={draft.unopenedExpiryDate} onChange={(unopenedExpiryDate) => onChange({ ...draft, unopenedExpiryDate })} />
        </Section>
      ) : null}

      {draft.kind === "medicine" ? (
        <Section>
          <DateInput label="到期日" value={draft.typedExpiryDate} onChange={(typedExpiryDate) => onChange({ ...draft, typedExpiryDate })} />
          <DateInput label="开封日期（可选）" value={draft.openedDate} onChange={(openedDate) => onChange({ ...draft, openedDate })} />
          <Field label="开封后再放几天（可选）">
            <Input
              className={inputClass}
              inputMode="numeric"
              placeholder="例如 7"
              value={draft.openedPlusDays ?? ""}
              onChange={(event) => onChange({ ...draft, openedPlusDays: integerOrNull(event.target.value) })}
            />
          </Field>
        </Section>
      ) : null}

      {draft.kind === "appliance" ? (
        <Section>
          <DateInput label="购买日期" value={draft.purchaseDate} onChange={(purchaseDate) => onChange({ ...draft, purchaseDate })} />
          <div className="grid gap-2">
            <span className="text-sm font-medium">保修时长</span>
            <div className="flex flex-wrap gap-2">
              {[12, 24, 36].map((months) => (
                <Choice key={months} active={!customWarranty && draft.warrantyMonths === months} onClick={() => { setCustomWarranty(false); onChange({ ...draft, warrantyMonths: months }); }}>
                  {months} 个月
                </Choice>
              ))}
              <Choice
                active={customWarranty}
                onClick={() => {
                  setCustomWarranty(true);
                  if (draft.warrantyMonths == null || [12, 24, 36].includes(draft.warrantyMonths)) {
                    onChange({ ...draft, warrantyMonths: 18 });
                  }
                }}
              >
                自定义
              </Choice>
            </div>
            {customWarranty ? (
              <Field label="自定义月数">
                <Input
                  className={inputClass}
                  inputMode="numeric"
                  value={draft.warrantyMonths ?? ""}
                  onChange={(event) => onChange({ ...draft, warrantyMonths: positiveIntOrNull(event.target.value) })}
                />
              </Field>
            ) : null}
          </div>
          <DateInput label="保修截止日期" value={draft.warrantyEndDate} onChange={(warrantyEndDate) => onChange({ ...draft, warrantyEndDate })} />
        </Section>
      ) : null}

      {editing ? (
        <section className="border-y border-border/80 px-1 py-4">
          <p className="text-sm text-muted-foreground">算出来的日期</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">
            {expiry.effective ? formatChineseDate(expiry.effective) : draft.kind === "reminder" ? "还没有提醒日" : "还没有到期日"}
          </p>
          <p className="mt-1 text-sm">{expiry.effective ? expiryPhrase(expiry.effective, today) : draft.kind === "reminder" ? "填一个日期，到那天会提醒你。" : "填好上面的日期后，这里会变成具体的一天。"}</p>
          {expiry.effective ? <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{explainExpiry(draft)}</p> : null}
          {stockTextExplain ? <p className="mt-2 text-sm leading-relaxed">{stockTextExplain}</p> : null}
          <div className="mt-3">
            {!overrideOpen ? (
              <Button
                type="button"
                variant="outline"
                className="h-10 bg-background"
                onClick={() => {
                  setOverrideOpen(true);
                  onChange({ ...draft, expiryOverride: draft.expiryOverride ?? expiry.computed ?? today });
                }}
              >
                {draft.kind === "reminder" ? "改用别的提醒日" : "改用别的到期日"}
              </Button>
            ) : (
              <div className="grid gap-2">
                {draft.kind === "reminder" ? (
                  <ReminderDateField label="自定提醒日期" today={today} value={draft.expiryOverride}
                    onChange={(expiryOverride) => onChange({ ...draft, expiryOverride })} />
                ) : (
                  <DateInput label="你要使用的到期日" value={draft.expiryOverride}
                    onChange={(expiryOverride) => onChange({ ...draft, expiryOverride })} />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  className="h-10 justify-start px-0"
                  onClick={() => {
                    setOverrideOpen(false);
                    onChange({ ...draft, expiryOverride: null });
                  }}
                >
                  恢复为计算日期
                </Button>
              </div>
            )}
          </div>
        </section>
      ) : null}

      {draft.kind === "medicine" ? (
        <Section title="服药时间和库存">
          <Field label="每次用量">
            <Input className={inputClass} inputMode="decimal" placeholder="例如 1" value={doseText} onChange={(event) => {
              const raw = event.target.value;
              if (raw !== "" && !/^\d*\.?\d*$/.test(raw)) return;
              setDoseText(raw);
              onChange({ ...draft, doseAmount: raw.trim() === "" || raw === "." ? null : Number(raw) });
            }} />
          </Field>
          <div className="grid gap-2">
            <span className="text-sm font-medium">单位</span>
            <div className="flex flex-wrap gap-2">
              {PRESET_DOSE_UNITS.map((unit) => (
                <Choice key={unit} active={!customUnit && draft.doseUnit === unit} onClick={() => { setCustomUnit(false); onChange({ ...draft, doseUnit: unit }); }}>
                  {unit}
                </Choice>
              ))}
              <Choice active={customUnit} onClick={() => { setCustomUnit(true); onChange({ ...draft, doseUnit: customUnit ? draft.doseUnit : "" }); }}>
                自定义
              </Choice>
            </div>
            {customUnit ? (
              <Input className={inputClass} placeholder="自己的单位" value={draft.doseUnit ?? ""} onChange={(event) => onChange({ ...draft, doseUnit: event.target.value })} />
            ) : null}
          </div>
          <div className="grid gap-2">
            <span className="text-sm font-medium">服药时段</span>
            <div className="flex flex-wrap gap-2">
              {draft.timeSlots.map((slot) => (
                <button key={slot} type="button" className="h-9 rounded-full bg-secondary px-3 text-sm text-foreground" onClick={() => removeSlot(slot)}>
                  {slot} ×
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input className={inputClass} type="time" value={slotDraft} onChange={(event) => setSlotDraft(event.target.value)} />
              <Button type="button" variant="outline" className="h-11" onClick={() => addSlot(slotDraft)}>添加</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {["08:00", "12:00", "20:00"].map((slot) => (
                <Button key={slot} type="button" variant="ghost" className="h-8 px-2" onClick={() => addSlot(slot)}>
                  加上 {slot}
                </Button>
              ))}
            </div>
            {slotError ? <p className="text-sm text-destructive">{slotError}</p> : null}

          </div>
          {draft.timeSlots.length > 0 ? (
            <fieldset className="grid gap-3 rounded-lg border border-border p-3">
              <legend className="px-1 font-hand text-sm font-medium">服药计划</legend>
              {Capacitor.getPlatform() === "ios" && (
                <p className="text-xs text-muted-foreground">iPhone 优先安排近期时段，最多预排 {IOS_DOSE_WINDOW_DAYS} 天。打开未央时会补排。</p>
              )}
              <div className="grid grid-cols-7 gap-1">
                {DOSE_WEEKDAYS.map((day) => {
                  const active = draft.doseWeekdays.includes(day);
                  return (
                    <button key={day} type="button" aria-label={`周${DOSE_WEEKDAY_NAMES[day]}`} aria-pressed={active}
                      className={cn("min-h-10 rounded-lg border text-sm", active ? "border-primary bg-secondary text-primary" : "bg-card text-muted-foreground")}
                      onClick={() => onChange({ ...draft, doseWeekdays: DOSE_WEEKDAYS.filter((entry) =>
                        entry === day ? !active : draft.doseWeekdays.includes(entry),
                      ) })}>
                      {DOSE_WEEKDAY_NAMES[day]}
                    </button>
                  );
                })}
              </div>
              <DateInput label="服药开始日期（可选）" value={draft.doseStartDate} onChange={(doseStartDate) => onChange({ ...draft, doseStartDate })} />
              <DateInput label="服药结束日期（可选）" value={draft.doseEndDate} onChange={(doseEndDate) => onChange({ ...draft, doseEndDate })} />
            </fieldset>
          ) : null}
          <Field label="当前库存（可选）">
            <Input className={inputClass} inputMode="decimal" value={stockText} onChange={(event) => {
              const raw = event.target.value;
              if (raw !== "" && !/^\d*\.?\d*$/.test(raw)) return;
              setStockText(raw);
              onChange({ ...draft, stock: raw.trim() === "" || raw === "." ? null : Number(raw) });
            }} />
          </Field>
          <div className="grid gap-2">
            <span className="text-sm font-medium">库存不足</span>
            <div className="flex flex-wrap gap-2">
              <Choice active={draft.lowStockMode === "doseDays"} onClick={() => onChange({ ...draft, lowStockMode: "doseDays" })}>按剩余天数</Choice>
              <Choice active={draft.lowStockMode === "remainingTimes"} onClick={() => onChange({ ...draft, lowStockMode: "remainingTimes" })}>按剩余次数</Choice>
            </div>
            <Field label={draft.lowStockMode === "doseDays" ? "剩余天数不超过" : "剩余次数不超过"}>
              <Input
                className={inputClass}
                inputMode="numeric"
                value={draft.lowStockThreshold}
                onChange={(event) => onChange({ ...draft, lowStockThreshold: integerOrNull(event.target.value) ?? 0 })}
              />
            </Field>
          </div>
        </Section>
      ) : null}

      {draft.kind === "reminder" ? (
        <details className="rounded-xl border border-border bg-card px-4">
          <summary className="cursor-pointer py-3 font-hand text-sm">更多选项</summary>
          <fieldset className="mb-4 mt-1 grid gap-3">
            <legend className="mb-2 text-sm">提前提醒</legend>
            {leadOptions(editing ? [7, 3, 0] : [7, 3])}
          </fieldset>
        </details>
      ) : (
        <Section title="提前提醒">{leadOptions([7, 3, 0])}</Section>
      )}

      {calendarWarning ? (
        <p className="rounded-xl bg-accent px-4 py-3 text-sm leading-relaxed text-accent-foreground">
          这些修改不会自动改掉已经写入系统日历的旧事件。保存后，请到日历里手动删除旧提醒；新的提醒要等你导出才会另存一份。
        </p>
      ) : null}
      {error ? <p ref={errorRef} className="text-sm text-destructive">{error}</p> : null}

      <div className="grid gap-2 pb-2">
        {nativeSave ? (
          <Button type="submit" className="h-12 text-base" disabled={saving}>保存记录</Button>
        ) : (
          <>
            <Button type="submit" className="h-12 text-base" disabled={saving}>保存并导出日历</Button>
            <Button type="button" variant="outline" className="h-12 text-base" disabled={saving} onClick={onSave}>仅保存</Button>
          </>
        )}
      </div>
    </form>
  );
}

function DateInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="pb-1.5 font-hand text-sm font-medium">{label}</legend>
      <DateField label={label} value={value} onChange={onChange} />
    </fieldset>
  );
}

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      {title && <h2 className="journal-section-title text-lg">{title}</h2>}
      <div className={cn("grid gap-3", title && "mt-3")}>{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

function Choice({ active, children, onClick }: { active: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-10 rounded-xl border px-3 text-sm",
        active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background",
      )}
    >
      {children}
    </button>
  );
}

function integerOrNull(raw: string): number | null {
  if (raw.trim() === "") return null;
  if (!/^\d+$/.test(raw)) return null;
  return Number(raw);
}

function positiveIntOrNull(raw: string): number | null {
  const value = integerOrNull(raw);
  if (value == null || value < 1) return null;
  return value;
}
