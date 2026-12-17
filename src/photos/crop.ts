export type CropRect = { left: number; top: number; right: number; bottom: number };
export type CropPoint = { x: number; y: number };

const clamp = (value: number) => Math.max(0, Math.min(1, value));

export function rectFromPoints(a: CropPoint, b: CropPoint): CropRect {
  return {
    left: clamp(Math.min(a.x, b.x)), top: clamp(Math.min(a.y, b.y)),
    right: clamp(Math.max(a.x, b.x)), bottom: clamp(Math.max(a.y, b.y)),
  };
}

export function cropPixels(rect: CropRect, width: number, height: number) {
  const x = Math.floor(rect.left * width);
  const y = Math.floor(rect.top * height);
  return { x, y, width: Math.ceil(rect.right * width) - x, height: Math.ceil(rect.bottom * height) - y };
}

function jpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(
    (blob) => blob ? resolve(blob) : reject(new Error("无法处理框选区域。")), "image/jpeg", 0.94,
  ));
}

export async function cropScanImage(source: Blob, rect: CropRect, enhance = true): Promise<{ preview: Blob; enhanced?: Blob }> {
  const bitmap = await createImageBitmap(source);
  try {
    const crop = cropPixels(rect, bitmap.width, bitmap.height);
    if (crop.width < 24 || crop.height < 24) throw new Error("框选范围太小，请把日期和旁边的标签一起框进去。");
    const canvas = document.createElement("canvas");
    const scale = Math.min(2, 1440 / Math.max(crop.width, crop.height));
    canvas.width = Math.max(1, Math.round(crop.width * scale));
    canvas.height = Math.max(1, Math.round(crop.height * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("无法处理框选区域。");
    context.drawImage(bitmap, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
    const preview = await jpeg(canvas);
    if (!enhance) return { preview };
    const image = context.getImageData(0, 0, canvas.width, canvas.height);
    const histogram = new Uint32Array(256);
    const gray = new Uint8Array(canvas.width * canvas.height);
    for (let i = 0; i < gray.length; i++) {
      const offset = i * 4;
      const value = Math.round(0.299 * image.data[offset] + 0.587 * image.data[offset + 1] + 0.114 * image.data[offset + 2]);
      gray[i] = value;
      histogram[value]++;
    }
    const quantile = (fraction: number) => {
      let count = 0;
      for (const [value, pixels] of histogram.entries()) {
        count += pixels;
        if (count >= fraction * gray.length) return value;
      }
      return 255;
    };
    const low = quantile(0.02);
    const high = Math.max(low + 1, quantile(0.98));
    for (let i = 0; i < gray.length; i++) {
      const x = i % canvas.width;
      const y = Math.floor(i / canvas.width);
      // Join near pixels in dotted ink without changing the crop shown for review.
      const ink = y > 0 && y < canvas.height - 1 && x > 0 && x < canvas.width - 1
        ? Math.min(gray[i], gray[i - 1], gray[i + 1], gray[i - canvas.width], gray[i + canvas.width]) : gray[i];
      const value = clamp((ink - low) / (high - low)) * 255;
      image.data.fill(value, i * 4, i * 4 + 3);
    }
    context.putImageData(image, 0, 0);
    return { preview, enhanced: await jpeg(canvas) };
  } finally {
    bitmap.close();
  }
}
