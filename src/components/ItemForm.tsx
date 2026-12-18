import { androidReminders } from "@/native/NativeReminders";
import { SpecimenSection } from "@/components/SpecimenPage";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  PRESET_DOSE_UNITS,
  computeExpiry,
  explainExpiry,
  explainStock,
  expiryPhrase,
  formatChineseDate,
  isValidTime,
  kindLabel,
  withAttachments,
} from "@/domain";
import type { Item, ItemKind, LeadDays } from "@/domain";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DateField } from "./DateField";
import { PhotoField } from "./PhotoField";

const inputClass = "h-11 bg-background text-base md:text-base";

export function ItemForm({
  draft,
  today,
  error,
  calendarWarning,
  onChange,
  onSave,
  onExport,
}: {
  draft: Item;
  today: string;
  error: string | null;
  calendarWarning: boolean;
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
    if (androidReminders) onSave();
    else onExport();
  }

  function setLead(lead: LeadDays, on: boolean) {
    const next = new Set(draft.reminderLeads);
    if (on) next.add(lead);
    else next.delete(lead);
    onChange({ ...draft, reminderLeads: [...next].sort((a, b) => b - a) });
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
      <Section title="是什么">
        <Field label={draft.kind === "reminder" ? "标题" : "名称"}>
          <Input
            className={inputClass}
            value={draft.name}
            autoFocus
            placeholder={draft.kind === "reminder" ? "例如：交电费、取快递" : "例如：开封的牛奶、维生素C、吹风机"}
            onChange={(event) => onChange({ ...draft, name: event.target.value })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          {(["food", "cosmetic", "medicine", "appliance", "reminder"] as ItemKind[]).map((kind) => (
            <Choice key={kind} active={draft.kind === kind} onClick={() => onChange({ ...draft, kind })}>
              {kindLabel(kind)}
            </Choice>
          ))}
        </div>
      </Section>

      {draft.kind === "reminder" ? (
        <Section title="什么时候提醒" hint="日期可以之后再填。未设日期时只保存记录，不生成提醒。">
          <DateInput label="日期（可选）" value={draft.reminderDate} onChange={(reminderDate) => onChange({ ...draft, reminderDate })} />
          {expiry.effective ? <Field label="时间（可选）" hint="留空时默认为上午 9 点。">
            <Input className={inputClass} type="time" value={draft.reminderTime ?? ""} onChange={(event) => onChange({ ...draft, reminderTime: event.target.value ? event.target.value.slice(0, 5) : null })} />
          </Field> : null}
        </Section>
      ) : null}

      {draft.kind === "food" ? (
        <Section title="什么时候到期" hint="开封天数和包装日期可以只填一个。两个都填时，用较早的那天。">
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
        <Section title="什么时候到期" hint="按开封日加保质月数，或填未开封期限。两个都填时，用较早的那天。">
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
        <Section title="什么时候到期" hint="包装上的日期建议填写。不填也可以只记你自己的服药时间。开封天数和填写的日期都有时，用较早的那天。">
          <DateInput label="到期日" value={draft.typedExpiryDate} onChange={(typedExpiryDate) => onChange({ ...draft, typedExpiryDate })} />
          <DateInput label="开封日期（可选）" value={draft.openedDate} onChange={(openedDate) => onChange({ ...draft, openedDate })} />
          <Field label="开封后再放几天（可选）">
            <Input
              className={inputClass}
              inputMode="numeric"
              placeholder="不填就只用上面的到期日"
              value={draft.openedPlusDays ?? ""}
              onChange={(event) => onChange({ ...draft, openedPlusDays: integerOrNull(event.target.value) })}
            />
          </Field>
        </Section>
      ) : null}

      {draft.kind === "appliance" ? (
        <Section title="保修到哪一天" hint="按购买日加保修月数，或直接填截止日期。两个都填时，用较早的那天。">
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

      <section className="border-y border-border/80 px-1 py-4">
        <p className="text-sm text-muted-foreground">算出来的日期</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight">
          {expiry.effective ? formatChineseDate(expiry.effective) : draft.kind === "reminder" ? "还没有提醒日" : "还没有到期日"}
        </p>
        <p className="mt-1 text-sm">{expiry.effective ? expiryPhrase(expiry.effective, today) : draft.kind === "reminder" ? "可以先保存，之后再补日期。" : "填好上面的日期后，这里会变成具体的一天。"}</p>
        {expiry.effective ? <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{explainExpiry(draft)}</p> : null}
        {stockTextExplain ? <p className="mt-2 text-sm leading-relaxed">{stockTextExplain}</p> : null}
        {draft.kind !== "reminder" || expiry.effective ? <div className="mt-3">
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
              <DateInput label="你要使用的到期日" value={draft.expiryOverride} onChange={(expiryOverride) => onChange({ ...draft, expiryOverride })} />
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
        </div> : null}
      </section>

      {draft.kind === "medicine" ? (
        <Section
          title="服药时间和库存"
          hint="都可以不填。时间按你已经在用的安排填写，这里只负责到点提醒，不判断该不该吃、吃多少。"
        >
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
            <span className="text-sm font-medium">每天这些时间</span>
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
            <p className="text-xs leading-relaxed text-muted-foreground">同一天里每个时间只记一次。这一版按每天这些时间提醒，没有隔天或按星期。</p>
          </div>
          <Field label="当前库存" hint="留空表示不追踪库存。单位和每次用量相同。">
            <Input className={inputClass} inputMode="decimal" placeholder="不填就不追踪" value={stockText} onChange={(event) => {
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
            <p className="text-xs leading-relaxed text-muted-foreground">
              默认按剩余天数，不超过 3 天就会出现在首页的库存不足里。没有每天的时间时，改按剩余次数判断。
            </p>
          </div>
        </Section>
      ) : null}

      {draft.kind !== "reminder" || expiry.effective ? <Section title="提前提醒" hint={draft.kind === "reminder" ? "没填时间时，当天上午 9 点提醒；也可以再提前几天。已经过去的日期不会再生成。" : "到期日当天上午 9 点，以及你勾选的提前几天。已经过去的提醒日不会再生成。"}>
        {([7, 3, 0] as LeadDays[]).map((lead) => (
          <label key={lead} className="flex items-center gap-3 text-sm">
            <Checkbox checked={draft.reminderLeads.includes(lead)} onCheckedChange={(checked) => setLead(lead, checked === true)} />
            <span>{lead === 0 ? "当天" : `提前 ${lead} 天`}</span>
          </label>
        ))}
      </Section> : null}

      <Section title="备注和照片">
        <Field label="备注">
          <Textarea value={draft.notes} placeholder="只写给你自己看的话" onChange={(event) => onChange({ ...draft, notes: event.target.value })} />
        </Field>
        <PhotoField attachments={draft.attachments} onChange={(attachments) => onChange(withAttachments(draft, attachments))} />
      </Section>

      {calendarWarning ? (
        <p className="rounded-xl bg-accent px-4 py-3 text-sm leading-relaxed text-accent-foreground">
          这些修改不会自动改掉已经写入系统日历的旧事件。保存后，请到日历里手动删除旧提醒；新的提醒要等你导出才会另存一份。
        </p>
      ) : null}
      {error ? <p ref={errorRef} className="text-sm text-destructive">{error}</p> : null}

      <div className="grid gap-2 pb-2">
        {androidReminders ? (
          <Button type="submit" className="h-12 text-base">{draft.kind === "reminder" ? "保存提醒" : "保存记录"}</Button>
        ) : draft.kind === "reminder" && !expiry.effective ? (
          <Button type="button" className="h-12 text-base" onClick={onSave}>保存提醒</Button>
        ) : <>
          <Button type="submit" className="h-12 text-base">保存并导出日历文件</Button>
          <Button type="button" variant="outline" className="h-12 text-base" onClick={onSave}>仅保存</Button>
        </>}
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
    <Field label={label}>
      <DateField label={label} value={value} onChange={onChange} />
    </Field>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <SpecimenSection title={title} hint={hint}>{children}</SpecimenSection>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint ? <span className="text-xs leading-relaxed text-muted-foreground">{hint}</span> : null}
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
