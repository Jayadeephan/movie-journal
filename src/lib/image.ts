export function fitWithin(w: number, h: number, max: number): { w: number; h: number } {
  const long = Math.max(w, h);
  if (long <= max) return { w, h };
  const k = max / long;
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

async function decode(file: Blob): Promise<CanvasImageSource & { width: number; height: number }> {
  if ('createImageBitmap' in window) return createImageBitmap(file);
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Shrinks a photo so a diary full of them stays light on her phone and in her Drive. */
export async function compressImage(file: File, maxEdge = 1600, quality = 0.82): Promise<Blob> {
  const src = await decode(file);
  const { w, h } = fitWithin(src.width, src.height, maxEdge);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(src, 0, 0, w, h);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read this photo'))), 'image/jpeg', quality),
  );
}

/** A photo's width and height in pixels. */
export async function imageSize(blob: Blob): Promise<{ w: number; h: number }> {
  const src = await decode(blob);
  const size = { w: src.width, h: src.height };
  if ('close' in src && typeof src.close === 'function') src.close();
  if (!size.w || !size.h) throw new Error('Could not read this photo');
  return size;
}
