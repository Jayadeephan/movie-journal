import { useEffect, useState } from 'react';

/**
 * The poster's main colour from its pixels (RGBA): colourful pixels count most, near-black,
 * near-white and grey barely at all. Kept mid-dark so text over it stays readable.
 * Undefined for a grey or empty poster.
 */
export function pickTint(data: Uint8ClampedArray): string | undefined {
  let r = 0, g = 0, b = 0, weight = 0, n = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    n++;
    const max = Math.max(data[i], data[i + 1], data[i + 2]);
    const min = Math.min(data[i], data[i + 1], data[i + 2]);
    if (max < 40) continue;
    const sat = max ? (max - min) / max : 0;
    const w = sat * sat;
    r += data[i] * w;
    g += data[i + 1] * w;
    b += data[i + 2] * w;
    weight += w;
  }
  if (!n || weight / n < 0.02) return undefined;
  const top = Math.max(r, g, b) / weight;
  const k = top > 200 ? 200 / top : 1;
  const hex = (v: number) => Math.round((v / weight) * k).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/** The tint of a poster image (a blob: URL), worked out on a tiny canvas. */
export function usePosterTint(url?: string): string | undefined {
  const [tint, setTint] = useState<string>();
  useEffect(() => {
    setTint(undefined);
    if (!url) return;
    let live = true;
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 24;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 24, 24);
        const t = pickTint(ctx.getImageData(0, 0, 24, 24).data);
        if (live) setTint(t);
      } catch {
        /* unreadable image: no tint */
      }
    };
    img.src = url;
    return () => {
      live = false;
    };
  }, [url]);
  return tint;
}

/** While a page is open, colours the phone's status bar (Android) with the poster's tint. */
export function useStatusBarTint(tint?: string) {
  useEffect(() => {
    if (!tint) return;
    const metas = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
    const before = metas.map((m) => m.content);
    metas.forEach((m) => (m.content = tint));
    return () => metas.forEach((m, i) => (m.content = before[i]));
  }, [tint]);
}
