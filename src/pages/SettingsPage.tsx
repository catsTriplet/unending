import { useState } from "react";
import type { LeadDays } from "@/domain";
import { deleteAllPhotos } from "@/photos/db";
import { useSettings } from "@/state/hooks";
import { clearRecords } from "@/storage/db";
import { resetSettings, saveSettings } from "@/storage/settings";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/toast";

const LEADS: { value: LeadDays; label: string }[] = [
  { value: 7, label: "提前 7 天" },
  { value: 3, label: "提前 3 天" },
  { value: 0, label: "当天" },
];

export function SettingsPage() {
  const settings = useSettings();
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);

  function toggleLead(lead: LeadDays, on: boolean) {
    const next = new Set(settings.reminderLeads);
    if (on) next.add(lead);
    else next.delete(lead);
    saveSettings({ ...settings, reminderLeads: [...next].sort((a, b) => b - a) });
  }

  return (
    <div>
      <h1 className="mb-8 text-[2rem] leading-none font-normal tracking-tight">设置</h1>

      <section className="mb-10">
        <h2 className="text-xs text-muted-foreground">新建时的提前提醒</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">只影响之后新记的条目。已经记下的不会改。</p>
        <div className="mt-3">
          {LEADS.map((lead) => (
            <label key={lead.value} className="flex min-h-11 items-center gap-3 border-b border-border/70 text-sm">
              <Checkbox checked={settings.reminderLeads.includes(lead.value)} onCheckedChange={(checked) => toggleLead(lead.value, checked === true)} />
              <span>{lead.label}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="mb-10">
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

      <section className="mb-10">
        <h2 className="text-xs text-muted-foreground">日历</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          保存并导出时，未央会下载一份 ICS 日历文件。用手机或电脑的日历打开它，才会真正提醒。这个浏览器版本不能直接写入系统日历。
        </p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          微信小程序版将支持一键写入系统日历。改过或删掉记录之后，已经写进日历的旧事件不会自动取消，需要你在日历里手动删除。
        </p>
      </section>

      <section className="mb-10">
        <h2 className="text-xs text-muted-foreground">关于未央</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          未央把开封食品、化妆品、药品和家电保修记在这台设备上。没有账号，也不会上传。没有广告，没有会员。
        </p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          药品的时间和用量由你填写，按你已经在用的安排提醒。这里只帮你记住，不判断该怎么吃。
        </p>
      </section>

      <section>
        <h2 className="text-xs text-muted-foreground">数据</h2>
        <button type="button" onClick={() => setConfirmOpen(true)} className="mt-3 inline-flex h-11 items-center text-sm text-destructive">
          清除本机数据
        </button>
      </section>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>清除这台设备上的记录？</DialogTitle>
            <DialogDescription>
              条目、照片和导出记录都会去掉，提醒默认也会回到最初。已经写入系统日历的事件不会自动取消。
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Button
              variant="destructive"
              className="h-11"
              onClick={() => {
                clearRecords();
                resetSettings();
                void deleteAllPhotos().catch(() => undefined);
                setConfirmOpen(false);
                toast("已清除本机数据");
              }}
            >
              清除
            </Button>
            <Button variant="outline" className="h-11" onClick={() => setConfirmOpen(false)}>留下</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
