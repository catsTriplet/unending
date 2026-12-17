import { cn } from "@/lib/utils";
import { usePhotoUrl } from "@/state/hooks";

export function PhotoThumb({ photoId, className }: { photoId: string | null; className?: string }) {
  const url = usePhotoUrl(photoId);
  if (!photoId || !url) return null;
  return (
    <span className="relative inline-flex shrink-0">
      <img src={url} alt="" className={cn("size-10 rounded-sm object-cover", className)} />
      <span className="pointer-events-none absolute inset-0 rounded-sm border-[1.5px] border-primary/55" style={{ filter: "url(#rough)" }} />
    </span>
  );
}
