import { kindLabel } from "@/domain";
import type { ItemKind } from "@/domain";
import { cn } from "@/lib/utils";

const TONE: Record<ItemKind, string> = {
  food: "bg-[#F6EBE7] text-[#8C4034]",
  cosmetic: "bg-[#F6E8EA] text-[#8A4E58]",
  medicine: "bg-[#E7F0EA] text-[#3D684E]",
  appliance: "bg-[#EEEAE4] text-[#5C564F]",
  reminder: "bg-[#F6EBE7] text-[#8C4034]",
};

export function KindBadge({ kind }: { kind: ItemKind }) {
  return (
    <span className={cn("inline-flex rounded-md px-2 py-0.5 text-xs font-medium", TONE[kind])}>
      {kindLabel(kind)}
    </span>
  );
}
