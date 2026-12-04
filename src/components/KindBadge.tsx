import { kindLabel } from "@/domain";
import type { ItemKind } from "@/domain";
import { cn } from "@/lib/utils";

const TONE: Record<ItemKind, string> = {
  food: "bg-primary/15 text-primary",
  cosmetic: "bg-rose-400/15 text-rose-200",
  medicine: "bg-sky-300/15 text-sky-100",
  appliance: "bg-stone-300/15 text-stone-200",
  reminder: "bg-primary/15 text-primary",
};

export function KindBadge({ kind }: { kind: ItemKind }) {
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", TONE[kind])}>
      {kindLabel(kind)}
    </span>
  );
}
