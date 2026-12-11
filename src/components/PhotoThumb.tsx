import { cn } from "@/lib/utils";
import { usePhotoUrl } from "@/state/hooks";

export function PhotoThumb({ photoId, className }: { photoId: string | null; className?: string }) {
  const url = usePhotoUrl(photoId);
  if (!photoId || !url) return null;
  return (
    <img src={url} alt="" className={cn("size-10 shrink-0 rounded-md object-cover", className)} />
  );
}
