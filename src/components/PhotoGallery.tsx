import { useState } from "react";
import type { Attachment } from "@/domain";
import { usePhotoUrl } from "@/state/hooks";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function PhotoGallery({
  attachments,
  onRemove,
  hero = false,
}: {
  attachments: readonly Attachment[];
  onRemove?: (id: string) => void;
  hero?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<Attachment | null>(null);
  const fullUrl = usePhotoUrl(active?.id ?? null);
  if (attachments.length === 0) return null;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {attachments.map((attachment, index) => (
          <PhotoTile
            key={attachment.id}
            attachment={attachment}
            featured={hero && index === 0}
            onOpen={() => {
              setActive(attachment);
              setOpen(true);
            }}
            onRemove={onRemove ? () => onRemove(attachment.id) : undefined}
          />
        ))}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-background">
          <DialogHeader>
            <DialogTitle>{active?.name || "照片"}</DialogTitle>
            <DialogDescription>只保存在这台设备上。</DialogDescription>
          </DialogHeader>
          {fullUrl ? (
            <img src={fullUrl} alt={active?.name || "照片"} className="max-h-[70vh] w-full rounded-xl object-contain" />
          ) : (
            <p className="text-sm leading-relaxed text-muted-foreground">这张照片不在这台设备上。</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function PhotoTile({
  attachment,
  onOpen,
  onRemove,
  featured,
}: {
  attachment: Attachment;
  onOpen: () => void;
  onRemove?: () => void;
  featured: boolean;
}) {
  const url = usePhotoUrl(attachment.id);
  const label = attachment.name || "照片";
  return (
    <div className={featured ? "relative h-44 w-full" : "relative size-16"}>
      <button type="button" onClick={onOpen} className="size-full overflow-hidden rounded-xl bg-muted" aria-label={`查看${label}`}>
        {url ? (
          <img src={url} alt="" className={featured ? "size-full object-contain" : "size-full object-cover"} />
        ) : (
          <span className="flex size-full items-center justify-center px-1 text-center text-[10px] leading-tight text-muted-foreground">不在本机</span>
        )}
      </button>
      {onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`移除${label}`}
          className="no-ink absolute -top-1 -right-1 flex size-6 items-center justify-center rounded-full bg-background text-xs text-foreground ring-1 ring-foreground/70"
        >
          ×
        </button>
      ) : null}
    </div>
  );
}
