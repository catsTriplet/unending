import { Link } from "react-router-dom";
import type { LeadDays } from "@/domain";
import { useSettings } from "@/state/hooks";
import { saveSettings } from "@/storage/settings";
import { CATEGORY_ORDER } from "@/storage/settingsTypes";
import { kindShortLabel } from "@/domain";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

const LEADS: { value: LeadDays; label: string }[] = [
  { value: 7, label: "提前 7 天" },
  { value: 3, label: "提前 3 天" },
  { value: 0, label: "当天" },
];

export function SettingsPage() {
  const settings = useSettings();

  function toggleLead(lead: LeadDays, on: boolean) {
    const next = new Set(settings.reminderLeads);
    if (on) next.add(lead);
    else next.delete(lead);
    saveSettings({ ...settings, reminderLeads: [...next].sort((a, b) => b - a) });
  }

  return (
    <div>
      <Link to="/me" className="mb-4 inline-flex h-11 items-center text-sm text-muted-foreground">返回</Link>

      <section className="mb-4 rounded-xl border border-border bg-card px-4 py-4">
        <h2 className="font-hand text-lg">显示分类</h2>
        <p className="mt-1 text-sm text-muted-foreground">选择在首页和「我的」中显示的分类。</p>
        {CATEGORY_ORDER.map(kind => (
          <label key={kind} className="flex min-h-11 items-center gap-3 border-b border-border/70 text-sm last:border-0">
            <Checkbox checked={settings.visibleCategories.includes(kind)} onCheckedChange={checked =>
              saveSettings({ ...settings, visibleCategories: checked === true
                ? [...settings.visibleCategories, kind] : settings.visibleCategories.filter(entry => entry !== kind) })} />
            <span>{kindShortLabel(kind)}</span>
          </label>
        ))}
      </section>

      <section className="mb-4 rounded-xl border border-border bg-card px-4 py-4">
        <h2 className="text-xs text-muted-foreground">到期和保修的默认提醒</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">用于新建的食品、化妆品、药品和家电记录。</p>
        <div className="mt-3">
          {LEADS.map((lead) => (
            <label key={lead.value} className="flex min-h-11 items-center gap-3 border-b border-border/70 text-sm">
              <Checkbox checked={settings.reminderLeads.includes(lead.value)} onCheckedChange={(checked) => toggleLead(lead.value, checked === true)} />
              <span>{lead.label}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card px-4 py-4">
        <h2 className="text-xs text-muted-foreground">新建时的库存不足</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">药品可以改成自己的阈值。这里是默认。</p>
        <div className="mt-3 flex gap-6 text-sm">
          <button type="button" className={settings.lowStockMode === "doseDays" ? "border-b border-foreground pb-0.5" : "text-muted-foreground"} onClick={() => saveSettings({ ...settings, lowStockMode: "doseDays" })}>
            按剩余天数
          </button>
          <button type="button" className={settings.lowStockMode === "remainingTimes" ? "border-b border-foreground pb-0.5" : "text-muted-foreground"} onClick={() => saveSettings({ ...settings, lowStockMode: "remainingTimes" })}>
            按剩余次数
          </button>
        </div>
        <label className="mt-4 grid gap-1.5 text-sm">
          <span>{settings.lowStockMode === "doseDays" ? "剩余天数不超过" : "剩余次数不超过"}</span>
          <Input
            className="h-11 max-w-28 text-base"
            inputMode="numeric"
            value={settings.lowStockThreshold}
            onChange={(event) => {
              if (!/^\d*$/.test(event.target.value)) return;
              const value = event.target.value === "" ? 0 : Number(event.target.value);
              saveSettings({ ...settings, lowStockThreshold: value });
            }}
          />
        </label>
      </section>

      <Link to="/me/backup" className="mt-4 flex h-12 items-center rounded-xl border border-border bg-card px-4 text-sm">备份</Link>
    </div>
  );
}
