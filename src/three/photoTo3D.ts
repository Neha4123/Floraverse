export interface ExtractedPhotoPalette {
  petalBase: string;
  petalTip: string;
  petalVein: string;
  sheenColor: string;
  centerColor: string;
  centerAccentColor: string;
  nearestColorName: 'Blue' | 'Orange' | 'Pink' | 'Purple' | 'Red' | 'White' | 'Yellow';
  sampleCount: number;
  usedFoliageFallback: boolean;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface Hsl {
  h: number; // 0..360
  s: number; // 0..1
  l: number; // 0..1
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function rgbToHex({ r, g, b }: Rgb): string {
  const toHex = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return { h: 0, s: 0, l };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return { h: h * 360, s, l };
}

function hslToRgb({ h, s, l }: Hsl): Rgb {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s === 0) {
    const v = clampByte(l * 255);
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return {
    r: clampByte(hue2rgb(hn + 1 / 3) * 255),
    g: clampByte(hue2rgb(hn) * 255),
    b: clampByte(hue2rgb(hn - 1 / 3) * 255),
  };
}

function classifyNearestColorName(rgb: Rgb): ExtractedPhotoPalette['nearestColorName'] {
  const { h, s, l } = rgbToHsl(rgb);
  if (s < 0.16 || l > 0.86) return 'White';
  if (h < 18 || h >= 342) return s > 0.38 && l < 0.55 ? 'Red' : 'Pink';
  if (h < 42) return 'Orange';
  if (h < 72) return 'Yellow';
  if (h < 165) return l > 0.72 ? 'White' : 'Yellow';
  if (h < 252) return 'Blue';
  if (h < 305) return 'Purple';
  return 'Pink';
}

function buildPaletteFromDominant(
  dominant: Rgb,
  centerRgb: Rgb | null,
  sampleCount: number,
  usedFoliageFallback: boolean
): ExtractedPhotoPalette {
  const domHsl = rgbToHsl(dominant);
  const isNearWhite = domHsl.s < 0.16 || domHsl.l > 0.88;

  const baseHsl: Hsl = isNearWhite
    ? { h: domHsl.h, s: Math.min(0.18, domHsl.s + 0.05), l: 0.83 }
    : {
        h: domHsl.h,
        s: Math.max(0.28, Math.min(0.88, domHsl.s)),
        l: Math.max(0.32, Math.min(0.68, domHsl.l)),
      };

  const tipHsl: Hsl = isNearWhite
    ? { h: baseHsl.h, s: 0.12, l: 0.95 }
    : {
        h: (baseHsl.h + 6) % 360,
        s: Math.max(0.24, Math.min(0.92, baseHsl.s * 0.92)),
        l: Math.min(0.86, baseHsl.l + 0.18),
      };

  const veinHsl: Hsl = isNearWhite
    ? { h: baseHsl.h, s: 0.14, l: 0.6 }
    : {
        h: (baseHsl.h - 4 + 360) % 360,
        s: Math.min(0.92, baseHsl.s * 1.05),
        l: Math.max(0.16, baseHsl.l - 0.18),
      };

  const sheenHsl: Hsl = isNearWhite
    ? { h: 45, s: 0.2, l: 0.97 }
    : {
        h: tipHsl.h,
        s: Math.max(0.18, tipHsl.s * 0.55),
        l: Math.min(0.94, tipHsl.l + 0.1),
      };

  // Pick a natural botanical center if the photo center doesn't strongly contrast
  const fallbackCenter: Rgb = { r: 217, g: 165, b: 34 };
  const resolvedCenter = centerRgb || fallbackCenter;
  const centerHsl = rgbToHsl(resolvedCenter);
  const centerAccentHsl: Hsl = {
    h: centerHsl.h,
    s: Math.min(0.85, Math.max(0.25, centerHsl.s)),
    l: Math.max(0.18, centerHsl.l - 0.24),
  };

  return {
    petalBase: rgbToHex(hslToRgb(baseHsl)),
    petalTip: rgbToHex(hslToRgb(tipHsl)),
    petalVein: rgbToHex(hslToRgb(veinHsl)),
    sheenColor: rgbToHex(hslToRgb(sheenHsl)),
    centerColor: rgbToHex(resolvedCenter),
    centerAccentColor: rgbToHex(hslToRgb(centerAccentHsl)),
    nearestColorName: classifyNearestColorName(dominant),
    sampleCount,
    usedFoliageFallback,
  };
}

/**
 * Pure pixel analyzer: extracts dominant floral petal and center colours from raw RGBA bytes.
 * Weights pixels near the center of the photo, filters out backgrounds & foliage greens first,
 * and falls back gracefully if the image is predominantly neutral/white or green.
 */
export function extractFloralPaletteFromPixels(
  data: Uint8ClampedArray | number[],
  width: number,
  height: number
): ExtractedPhotoPalette | null {
  if (!width || !height || data.length < width * height * 4) return null;

  const buckets = new Map<number, { weight: number; r: number; g: number; b: number }>();
  const centerBuckets = new Map<number, { weight: number; r: number; g: number; b: number }>();
  const fallbackBuckets = new Map<number, { weight: number; r: number; g: number; b: number }>();

  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxDist = Math.hypot(cx, cy) || 1;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const a = data[idx + 3];
      if (a < 180) continue;

      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const hsl = rgbToHsl({ r, g, b });

      // Skip deep shadow / pure black background
      if (hsl.l < 0.08) continue;

      const distNorm = Math.hypot(x - cx, y - cy) / maxDist;
      const centerWeight = Math.max(0.15, 1 - distNorm * 1.15);

      const qKey = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const isFoliageGreen = hsl.h >= 72 && hsl.h <= 165 && hsl.s >= 0.16 && hsl.l <= 0.72;
      const isGreyBackground = hsl.s < 0.14 && hsl.l > 0.25 && hsl.l < 0.85;

      // Always track soft fallback buckets (excluding only deep dark shadows)
      if (!isGreyBackground) {
        const fb = fallbackBuckets.get(qKey) || { weight: 0, r: 0, g: 0, b: 0 };
        fb.weight += centerWeight * (0.4 + hsl.s);
        fb.r += r * centerWeight * (0.4 + hsl.s);
        fb.g += g * centerWeight * (0.4 + hsl.s);
        fb.b += b * centerWeight * (0.4 + hsl.s);
        fallbackBuckets.set(qKey, fb);
      }

      // Strong petal candidate: vivid flower colour (or bright white blossom near center)
      const isBrightWhitePetal = hsl.l >= 0.85 && hsl.s < 0.2 && distNorm < 0.55;
      if (!isFoliageGreen && (!isGreyBackground || isBrightWhitePetal)) {
        const satBoost = isBrightWhitePetal ? 0.55 : 0.45 + hsl.s * 2.2;
        const w = centerWeight * satBoost;
        const entry = buckets.get(qKey) || { weight: 0, r: 0, g: 0, b: 0 };
        entry.weight += w;
        entry.r += r * w;
        entry.g += g * w;
        entry.b += b * w;
        buckets.set(qKey, entry);
      }

      // Inner flower center candidate (core 28% radius)
      if (distNorm < 0.28 && !isFoliageGreen) {
        const w = (0.5 + hsl.s * 1.4) * (1 - distNorm);
        const entry = centerBuckets.get(qKey) || { weight: 0, r: 0, g: 0, b: 0 };
        entry.weight += w;
        entry.r += r * w;
        entry.g += g * w;
        entry.b += b * w;
        centerBuckets.set(qKey, entry);
      }
    }
  }

  const pickTopRgb = (map: Map<number, { weight: number; r: number; g: number; b: number }>, exclude?: Rgb) => {
    let best: { weight: number; rgb: Rgb } | null = null;
    for (const entry of map.values()) {
      if (entry.weight <= 0) continue;
      const rgb: Rgb = {
        r: entry.r / entry.weight,
        g: entry.g / entry.weight,
        b: entry.b / entry.weight,
      };
      if (exclude) {
        const diff = Math.abs(rgb.r - exclude.r) + Math.abs(rgb.g - exclude.g) + Math.abs(rgb.b - exclude.b);
        if (diff < 85) continue;
      }
      if (!best || entry.weight > best.weight) {
        best = { weight: entry.weight, rgb };
      }
    }
    return best;
  };

  let usedFallback = false;
  let primary = pickTopRgb(buckets);
  if (!primary) {
    primary = pickTopRgb(fallbackBuckets);
    usedFallback = true;
  }
  if (!primary) return null;

  const secondaryCenter = pickTopRgb(centerBuckets, primary.rgb);
  const sampleCount = buckets.size > 0 ? buckets.size : fallbackBuckets.size;

  return buildPaletteFromDominant(
    primary.rgb,
    secondaryCenter?.rgb || null,
    sampleCount,
    usedFallback
  );
}

/**
 * Browser-side instant analyzer for an uploaded File (zero network, zero CORS).
 */
export async function analyzeUploadedImageFile(file: File): Promise<ExtractedPhotoPalette | null> {
  if (typeof document === 'undefined' || !file) return null;
  const objectUrl = URL.createObjectURL(file);
  try {
    return await analyzeImageUrlSafe(objectUrl, false);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Browser-side safe image URL analyzer (skips tainted canvas errors silently).
 */
export function analyzeImageUrlSafe(url: string, useCors = true): Promise<ExtractedPhotoPalette | null> {
  if (typeof document === 'undefined' || !url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (useCors && !url.startsWith('blob:') && !url.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size);
        resolve(extractFloralPaletteFromPixels(imageData.data, size, size));
      } catch {
        // Cross-origin tainted canvas — fall back silently
        resolve(null);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}
