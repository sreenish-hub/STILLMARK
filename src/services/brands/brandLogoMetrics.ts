/**
 * Automatic transparent-padding bounding-box trimming and optical visual-mass
 * scaling for camera brand PNG marks so wide wordmarks (Fujifilm, Hasselblad)
 * balance harmoniously alongside compact badges (Leica, Sony Alpha).
 */

export interface BrandOpticalBounds {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  naturalWidth: number;
  naturalHeight: number;
  aspectRatio: number;
  isMonochrome?: boolean;
  averageLuminance?: number;
}

export function computeTrimmedOpticalBounds(
  rgbaPixels: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 14
): BrandOpticalBounds {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);

  let minX = safeW;
  let minY = safeH;
  let maxX = -1;
  let maxY = -1;
  let opaqueCount = 0;
  let chromaSum = 0;
  let lumaSum = 0;

  for (let y = 0; y < safeH; y++) {
    const rowOffset = y * safeW * 4;
    for (let x = 0; x < safeW; x++) {
      const idx = rowOffset + x * 4;
      const alpha = rgbaPixels[idx + 3];
      if (alpha > alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        const r = rgbaPixels[idx];
        const g = rgbaPixels[idx + 1];
        const b = rgbaPixels[idx + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        chromaSum += maxC - minC;
        lumaSum += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        opaqueCount++;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return {
      sx: 0,
      sy: 0,
      sw: safeW,
      sh: safeH,
      naturalWidth: safeW,
      naturalHeight: safeH,
      aspectRatio: safeW / safeH,
      isMonochrome: true,
      averageLuminance: 0,
    };
  }

  const sw = Math.max(1, maxX - minX + 1);
  const sh = Math.max(1, maxY - minY + 1);
  const avgChroma = opaqueCount > 0 ? chromaSum / opaqueCount : 0;
  const averageLuminance = opaqueCount > 0 ? lumaSum / opaqueCount : 0;

  return {
    sx: minX,
    sy: minY,
    sw,
    sh,
    naturalWidth: safeW,
    naturalHeight: safeH,
    aspectRatio: sw / sh,
    isMonochrome: avgChroma < 28,
    averageLuminance,
  };
}

/**
 * Scales trimmed brand artwork by perceptual optical mass rather than raw height:
 * wide wordmarks receive slightly reduced vertical height (~0.78x-0.9x) while
 * compact badges settle nicely inside optical cap-height without towering over metadata.
 */
export function computeOpticalDrawSize(
  bounds: Pick<BrandOpticalBounds, 'sw' | 'sh' | 'aspectRatio'>,
  targetOpticalSize: number,
  maxWidth: number,
  maxHeight: number
): { drawWidth: number; drawHeight: number } {
  const ratio = Math.max(0.5, bounds.aspectRatio || bounds.sw / Math.max(1, bounds.sh));
  // Reference square ratio 1.8 gets 1.0x height; wide 5:1 wordmarks compress vertically ~0.78x
  const massCompensation = Math.pow(Math.min(5.5, Math.max(0.85, ratio)) / 1.8, -0.18);
  const desiredHeight = Math.min(maxHeight, targetOpticalSize * massCompensation);
  let drawHeight = desiredHeight;
  let drawWidth = drawHeight * ratio;

  if (drawWidth > maxWidth) {
    drawWidth = maxWidth;
    drawHeight = drawWidth / ratio;
  }

  return {
    drawWidth: Math.max(1, drawWidth),
    drawHeight: Math.max(1, drawHeight),
  };
}

const metricsCache = new Map<string, BrandOpticalBounds>();

export function measureBrandOpticalBounds(
  cacheKey: string,
  img: HTMLImageElement
): BrandOpticalBounds {
  const cached = metricsCache.get(cacheKey);
  if (cached) return cached;

  const natW = Math.max(1, img.naturalWidth);
  const natH = Math.max(1, img.naturalHeight);
  const fallback: BrandOpticalBounds = {
    sx: 0,
    sy: 0,
    sw: natW,
    sh: natH,
    naturalWidth: natW,
    naturalHeight: natH,
    aspectRatio: natW / natH,
  };

  if (typeof document === 'undefined') return fallback;

  try {
    const sampleScale = Math.min(1, 256 / Math.max(natW, natH));
    const sw = Math.max(1, Math.round(natW * sampleScale));
    const sh = Math.max(1, Math.round(natH * sampleScale));
    const offscreen = document.createElement('canvas');
    offscreen.width = sw;
    offscreen.height = sh;
    const ctx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!ctx) return fallback;

    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(img, 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;
    const sampled = computeTrimmedOpticalBounds(data, sw, sh);

    const inv = 1 / sampleScale;
    const sx = Math.max(0, Math.floor(sampled.sx * inv));
    const sy = Math.max(0, Math.floor(sampled.sy * inv));
    const cropW = Math.max(1, Math.min(natW - sx, Math.ceil(sampled.sw * inv)));
    const cropH = Math.max(1, Math.min(natH - sy, Math.ceil(sampled.sh * inv)));

    const result: BrandOpticalBounds = {
      sx,
      sy,
      sw: cropW,
      sh: cropH,
      naturalWidth: natW,
      naturalHeight: natH,
      aspectRatio: cropW / cropH,
      isMonochrome: sampled.isMonochrome,
      averageLuminance: sampled.averageLuminance,
    };
    metricsCache.set(cacheKey, result);
    offscreen.width = 0;
    offscreen.height = 0;
    return result;
  } catch {
    return fallback;
  }
}
