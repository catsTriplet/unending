import { useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { rectFromPoints, type CropPoint, type CropRect } from "@/photos/crop";

const DEFAULT_RECT: CropRect = { left: 0.2, top: 0.35, right: 0.8, bottom: 0.65 };

function pointerPoint(event: PointerEvent<HTMLDivElement>): CropPoint {
  const bounds = event.currentTarget.getBoundingClientRect();
  return { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height };
}

export function DateCropDialog({ source, onClose, onRecognize, onAiRecognize }: {
  source: string;
  onClose: () => void;
  onRecognize: (rect: CropRect) => void;
  onAiRecognize?: (rect: CropRect) => void;
}) {
  const [rect, setRect] = useState(DEFAULT_RECT);
  const drag = useRef<{ id: number; start: CropPoint; previous: CropRect } | null>(null);

  function end(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const current = drag.current;
    if (current?.id !== event.pointerId) return;
    drag.current = null;
    const next = rectFromPoints(current.start, pointerPoint(event));
    setRect(cancelled || next.right - next.left < 0.015 || next.bottom - next.top < 0.015 ? current.previous : next);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>框选日期区域</DialogTitle>
          <DialogDescription>在照片上拖出一个框，尽量把日期和旁边的标签一起框进去。</DialogDescription>
        </DialogHeader>
        <div data-crop-surface className="relative mx-auto w-fit max-w-full touch-none select-none overflow-hidden rounded-lg"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0 || drag.current) return;
            drag.current = { id: event.pointerId, start: pointerPoint(event), previous: rect };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (drag.current?.id === event.pointerId) setRect(rectFromPoints(drag.current.start, pointerPoint(event)));
          }}
          onPointerUp={(event) => end(event)}
          onPointerCancel={(event) => end(event, true)}
        >
          <img src={source} draggable={false} className="block max-h-[53dvh] w-auto max-w-full" alt="待框选的包装原图" />
          <div className="pointer-events-none absolute border-2 border-white [box-shadow:0_0_0_200vmax_rgba(0,0,0,0.48)]" style={{
            left: `${rect.left * 100}%`, top: `${rect.top * 100}%`,
            width: `${(rect.right - rect.left) * 100}%`, height: `${(rect.bottom - rect.top) * 100}%`,
          }} />
        </div>
        <details className="text-sm text-muted-foreground">
          <summary>微调选区</summary>
          {([
            ["left", "左边", 0, rect.right - 0.02],
            ["right", "右边", rect.left + 0.02, 1],
            ["top", "上边", 0, rect.bottom - 0.02],
            ["bottom", "下边", rect.top + 0.02, 1],
          ] as const).map(([side, label, min, max]) => (
            <label key={side} className="grid grid-cols-[3rem_1fr] items-center gap-2 py-1">
              {label}
              <input type="range" min={min} max={max} step={0.005} value={rect[side]}
                onChange={(event) => setRect({ ...rect, [side]: Number(event.target.value) })} />
            </label>
          ))}
        </details>
        <div className="grid gap-2">
          <Button type="button" className="h-11" onClick={() => onRecognize(rect)}>本机识别框选区域</Button>
          {onAiRecognize ? (
            <>
              <Button type="button" variant="outline" className="h-11" onClick={() => onAiRecognize(rect)}>发送框选区域给 AI</Button>
              <p className="text-xs text-muted-foreground">只把框内图片发给你配置的服务。</p>
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
