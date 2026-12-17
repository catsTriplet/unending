import { SpecimenHeading, SpecimenSection, specimenChoice } from "@/components/SpecimenPage";
import type { LeadDays } from "@/domain";
import { useSettings } from "@/state/hooks";
import { saveSettings } from "@/storage/settings";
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
    <div className="grid gap-5">
      <SpecimenHeading title="设置" context="我的" back={{ to: "/me", label: "返回我的" }} />

      <SpecimenSection title="提前提醒" hint="只影响新建的记录。">
        <div>
          {LEADS.map((lead) => (
            <label key={lead.value} className="flex min-h-11 items-center gap-3 border-b border-border/70 text-sm">
              <Checkbox checked={settings.reminderLeads.includes(lead.value)} onCheckedChange={(checked) => toggleLead(lead.value, checked === true)} />
              <span>{lead.label}</span>
            </label>
          ))}
        </div>
      </SpecimenSection>

      <SpecimenSection title="库存提醒" hint="这里设置新建药品的默认阈值。">
        <div className="flex flex-wrap gap-1">
          <button type="button" aria-pressed={settings.lowStockMode === "doseDays"} className={specimenChoice} onClick={() => saveSettings({ ...settings, lowStockMode: "doseDays" })}>
            按剩余天数
          </button>
          <button type="button" aria-pressed={settings.lowStockMode === "remainingTimes"} className={specimenChoice} onClick={() => saveSettings({ ...settings, lowStockMode: "remainingTimes" })}>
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
      </SpecimenSection>
    </div>
  );
}
