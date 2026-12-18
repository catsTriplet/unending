import { useState } from "react";
import { todayLocal } from "@/clock";
import { formatDose, type Item } from "@/domain";
import { performCheckIn, performUndo } from "@/storage/db";
import { useStorageAction, useToast } from "./toast";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";

export function DoseAction({ item, slot, today, done }: { item: Item; slot: string; today: string; done: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const toast = useToast();
  const action = useStorageAction();
  const record = (approved: boolean) => action(async () => {
    setConfirm(false);
    const now = new Date();
    if (todayLocal(now) !== today) return toast("日期已变更，请刷新记录");
    if (done) {
      const result = await performUndo(item.id, slot, today, now.toISOString());
      if (!result.ok) return toast("没有可撤销的记录");
      return toast(result.restored > 0 ? `已撤销，库存加回 ${formatDose(result.restored)}${item.doseUnit}` : "已撤销");
    }
    const result = await performCheckIn(item.id, slot, today, now.toISOString(), approved);
    if (!result.ok) {
      if (result.reason === "insufficient-stock") return setConfirm(true);
      if (result.reason === "expired") return toast("药品已过期，已暂停打卡");
      return toast(result.reason === "duplicate" ? "这个时段已打卡" : "未能打卡，请检查记录");
    }
    toast(result.notice === "stock-empty" ? "已打卡，库存为 0" : "已打卡");
  });
  return <>
    <Button type="button" variant={done ? "outline" : "default"} className="h-10 shrink-0 rounded-full px-4" onClick={record(false)}>
      {done ? "撤销" : "已吃"}
    </Button>
    {confirm && <Dialog open onOpenChange={setConfirm}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>库存不足一次用量</DialogTitle>
          <DialogDescription>
            {item.name} 登记剩余 {item.stock}{item.doseUnit}，每次 {item.doseAmount}{item.doseUnit}。
            确认已服用并记录 {slot} 这次吗？打卡后库存将记为 0。
          </DialogDescription>
        </DialogHeader>
        <Button onClick={record(true)}>确认已服用</Button>
        <Button variant="outline" onClick={() => setConfirm(false)}>取消</Button>
      </DialogContent>
    </Dialog>}
  </>;
}
