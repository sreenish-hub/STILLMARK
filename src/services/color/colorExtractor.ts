/**
 * Client-side 5-color palette extraction and photo tonal telemetry.
 * Used by Chroma Strip Colophon (#14), Photo-Sampled Muted Mattes,
 * and Smart Shuffle orientation/mood recommendation.
 */

export interface ExtractedPhotoPalette {
  swatches: string[]; // 5 crisp HEX swatches sorted shadow -> accent/light
  mutedMattes: Array<{ label: string; hex: string }>;
  averageLuminance: number; // 0..1
  averageSaturation: number; // 0..1
  warmth: number; // -1 (cool) to +1 (warm)
}

const DEFAULT_PALETTE: ExtractedPhotoPalette = {
  swatches: ['#1E2A36', '#4E6B85', '#8C9C7B', '#D9B26F', '#C8643C'],
  mutedMattes: [
    { label: 'Soft Neutral Matte', hex: '#EAEAEA' },
    { label: 'Warm Studio Tint', hex: '#F3EFE8' },
    { label: 'Shadow Slate Matte', hex: '#1B2026' },
    { label: 'Deep Obsidian', hex: '#111214' },
  ],
  averageLuminance: 0.5,
  averageSaturation: 0.35,
  warmth: 0.1,
};

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h, s, l };
}

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  if (s === 0) {
    const v = clampByte(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: clampByte(hue2rgb(p, q, h + 1 / 3) * 255),
    g: clampByte(hue2rgb(p, q, h) * 255),
    b: clampByte(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

function colorDistSq(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
}

/**
 * Quantizes raw RGBA pixel data into 5 balanced swatches + desaturated tonal mattes.
 * Deterministic k-means initialization with farthest-point seeding.
 */
export function extractPaletteFromPixels(
  rgbaPixels: Uint8ClampedArray,
  width: number,
  height: number
): ExtractedPhotoPalette {
  const totalPixels = Math.max(0, Math.min(width * height, Math.floor(rgbaPixels.length / 4)));
  if (totalPixels === 0) return DEFAULT_PALETTE;

  const stride = Math.max(1, Math.floor(totalPixels / 1400));
  const samples: Array<[number, number, number]> = [];
  let lumSum = 0;
  let satSum = 0;
  let warmSum = 0;

  for (let i = 0; i < totalPixels; i += stride) {
    const off = i * 4;
    const a = rgbaPixels[off + 3];
    if (a < 32) continue;
    const r = rgbaPixels[off];
    const g = rgbaPixels[off + 1];
    const b = rgbaPixels[off + 2];
    samples.push([r, g, b]);

    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const hsl = rgbToHsl(r, g, b);
    lumSum += lum;
    satSum += hsl.s;
    warmSum += (r - b) / 255;
  }

  if (samples.length === 0) return DEFAULT_PALETTE;

  const count = samples.length;
  const averageLuminance = lumSum / count;
  const averageSaturation = satSum / count;
  const warmth = warmSum / count;

  // Deterministic farthest-point seed selection for 5 well-separated centers
  const centers: Array<[number, number, number]> = [samples[Math.floor(count / 2)]];
  while (centers.length < 5) {
    let bestIdx = 0;
    let bestMinDist = -1;
    for (let i = 0; i < samples.length; i++) {
      let minD = Infinity;
      for (const c of centers) {
        const d = colorDistSq(samples[i], c);
        if (d < minD) minD = d;
      }
      if (minD > bestMinDist) {
        bestMinDist = minD;
        bestIdx = i;
      }
    }
    centers.push(samples[bestIdx]);
  }

  // 6 quick Lloyd iterations
  for (let iter = 0; iter < 6; iter++) {
    const sums: Array<[number, number, number, number]> = centers.map(() => [0, 0, 0, 0]);
    for (const s of samples) {
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const d = colorDistSq(s, centers[c]);
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      sums[bestC][0] += s[0];
      sums[bestC][1] += s[1];
      sums[bestC][2] += s[2];
      sums[bestC][3] += 1;
    }
    for (let c = 0; c < centers.length; c++) {
      const n = sums[c][3];
      if (n > 0) {
        centers[c] = [sums[c][0] / n, sums[c][1] / n, sums[c][2] / n];
      }
    }
  }

  // Sort by perceived luminance so strip reads harmoniously from anchor to highlight
  const sorted = [...centers].sort(
    (a, b) => 0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2] - (0.299 * b[0] + 0.587 * b[1] + 0.114 * b[2])
  );
  const swatches = sorted.map(([r, g, b]) => rgbToHex(r, g, b));

  // Derive 4 muted desaturated tonal mattes (light paper tint, soft mid tint, shadow matte, archival obsidian)
  const midRgb = sorted[2] ?? sorted[0];
  const darkRgb = sorted[0];
  const midHsl = rgbToHsl(midRgb[0], midRgb[1], midRgb[2]);
  const darkHsl = rgbToHsl(darkRgb[0], darkRgb[1], darkRgb[2]);

  const lightTintRgb = hslToRgb(midHsl.h, Math.min(0.14, midHsl.s * 0.3), 0.93);
  const warmStoneRgb = hslToRgb(midHsl.h, Math.min(0.1, midHsl.s * 0.22), 0.86);
  const shadowMatteRgb = hslToRgb(darkHsl.h, Math.min(0.16, darkHsl.s * 0.35), 0.13);

  return {
    swatches,
    mutedMattes: [
      { label: 'Photo Tinted Paper', hex: rgbToHex(lightTintRgb.r, lightTintRgb.g, lightTintRgb.b) },
      { label: 'Muted Stone Matte', hex: rgbToHex(warmStoneRgb.r, warmStoneRgb.g, warmStoneRgb.b) },
      { label: 'Photo Shadow Matte', hex: rgbToHex(shadowMatteRgb.r, shadowMatteRgb.g, shadowMatteRgb.b) },
      { label: 'Warm Archival Darkroom', hex: '#020202' },
    ],
    averageLuminance,
    averageSaturation,
    warmth,
  };
}

const imagePaletteCache = new Map<string, ExtractedPhotoPalette>();

export function extractPaletteFromImage(
  image: HTMLImageElement,
  cacheKey?: string
): ExtractedPhotoPalette {
  const key = cacheKey || image.src;
  const cached = imagePaletteCache.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined' || !image.naturalWidth || !image.naturalHeight) {
    return DEFAULT_PALETTE;
  }

  try {
    const sampleSize = 56;
    const aspect = image.naturalWidth / Math.max(1, image.naturalHeight);
    const w = aspect >= 1 ? sampleSize : Math.max(16, Math.round(sampleSize * aspect));
    const h = aspect >= 1 ? Math.max(16, Math.round(sampleSize / aspect)) : sampleSize;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return DEFAULT_PALETTE;

    ctx.drawImage(image, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const extracted = extractPaletteFromPixels(data, w, h);
    imagePaletteCache.set(key, extracted);

    if (imagePaletteCache.size > 24) {
      const oldest = imagePaletteCache.keys().next().value;
      if (oldest) imagePaletteCache.delete(oldest);
    }

    canvas.width = 0;
    canvas.height = 0;
    return extracted;
  } catch {
    return DEFAULT_PALETTE;
  }
}
