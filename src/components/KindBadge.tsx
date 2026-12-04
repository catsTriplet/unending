import { kindLabel } from "@/domain";
import type { ItemKind } from "@/domain";
import { cn } from "@/lib/utils";

const TONE: Record<ItemKind, string> = {
  food: "bg-orange-100 text-orange-950",
  cosmetic: "bg-rose-100 text-rose-950",
  medicine: "bg-sky-100 text-sky-950",
  appliance: "bg-emerald-100 text-emerald-950",
};

export function KindBadge({ kind }: { kind: ItemKind }) {
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", TONE[kind])}>
      {kindLabel(kind)}
    </span>
  );
}
