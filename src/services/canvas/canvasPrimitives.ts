import { CAMERA_BRANDS, type CameraBrandId } from '../../data/brands/cameraBrands.ts';
import { computeOpticalDrawSize, measureBrandOpticalBounds } from '../brands/brandLogoMetrics.ts';
import { getRelativeLuminance } from '../../utils/colorContrast.ts';
import type { FontFamilyOption } from '../../types';

export function resolveCanvasFontFamily(
  option: FontFamilyOption,
  variant: 'default' | 'grotesk' | 'typewriter' = 'default'
): string {
  if (variant === 'typewriter') {
    return '"Courier Prime", "JetBrains Mono", ui-monospace, monospace';
  }
  if (variant === 'grotesk') {
    return '"Inter", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  }
  switch (option) {
    case 'serif':
      return '"Instrument Serif", Georgia, serif';
    case 'mono':
      return '"JetBrains Mono", ui-monospace, monospace';
    case 'sans':
    default:
      return '"Plus Jakarta Sans", "Inter", -apple-system, BlinkMacSystemFont, sans-serif';
  }
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  baseFontPx: number,
  fontWeight: number | string,
  fontFamily: string,
  color: string,
  align: CanvasTextAlign,
  unit: number,
  italic = false
) {
  if (!text || maxW <= 6) return;
  ctx.save();
  const prefix = italic ? 'italic ' : '';
  ctx.font = `${prefix}${fontWeight} ${baseFontPx}px ${fontFamily}`;
  let measured = ctx.measureText(text).width;

  if (measured > maxW) {
    const minPx = Math.max(7.5 * unit, baseFontPx * 0.68);
    const curPx = Math.max(minPx, baseFontPx * (maxW / measured));
    ctx.font = `${prefix}${fontWeight} ${curPx}px ${fontFamily}`;
    measured = ctx.measureText(text).width;
  }

  let out = text;
  if (measured > maxW) {
    while (out.length > 2 && ctx.measureText(out + '…').width > maxW) {
      out = out.slice(0, -1);
    }
    out = out.trimEnd() + '…';
  }

  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(out, x, y);
  ctx.restore();
}

const tintedBrandCache = new Map<string, HTMLCanvasElement>();

function getTintedBrandLogoCanvas(
  cacheKey: string,
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  targetColor: string
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const fullKey = `${cacheKey}:${targetColor}`;
  const cached = tintedBrandCache.get(fullKey);
  if (cached) return cached;

  const maxSide = 512;
  const scale = Math.min(1, maxSide / Math.max(1, sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));

  const offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const octx = offscreen.getContext('2d');
  if (!octx) return null;

  octx.clearRect(0, 0, w, h);
  octx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = targetColor;
  octx.fillRect(0, 0, w, h);

  if (tintedBrandCache.size > 64) {
    const first = tintedBrandCache.keys().next().value;
    if (first) tintedBrandCache.delete(first);
  }
  tintedBrandCache.set(fullKey, offscreen);
  return offscreen;
}

/**
 * Draws an optically-trimmed, visual-mass-normalized brand mark,
 * automatically falling back to crisp tracked wordmark when PNG asset is unavailable.
 */
export function drawOpticalBrandMark(
  ctx: CanvasRenderingContext2D,
  brandId: Exclude<CameraBrandId, 'auto' | 'none'> | null,
  brandLogoImage: HTMLImageElement | null,
  displayMode: 'logo' | 'text' | 'both',
  cx: number,
  cy: number,
  size: number,
  inkColor: string,
  unit: number,
  maxW?: number,
  maxH?: number
): number {
  if (!brandId) return 0;
  const def = CAMERA_BRANDS[brandId];
  if (!def) return 0;

  ctx.save();
  const showLogo = (displayMode === 'logo' || displayMode === 'both') && brandLogoImage !== null;
  const showText = displayMode === 'text' || displayMode === 'both' || !brandLogoImage;

  const boxMaxW = maxW ?? size * 4.6;
  const boxMaxH = maxH ?? size * 1.45;
  let renderedW = 0;

  if (showLogo && brandLogoImage) {
    const bounds = measureBrandOpticalBounds(def.pngPath, brandLogoImage);
    const { drawWidth, drawHeight } = computeOpticalDrawSize(
      bounds,
      size * 1.05,
      boxMaxW,
      boxMaxH
    );
    renderedW = drawWidth;
    const logoCy = showText && displayMode === 'both' ? cy - drawHeight * 0.22 : cy;

    const isLightInk = getRelativeLuminance(inkColor) >= 0.45;
    const isMono = bounds.isMonochrome !== false;
    const avgLum = bounds.averageLuminance ?? 0;

    // Never run CSS invert() on colored brand marks (which turns Canon red into blue).
    // Instead, use clean source-in monochrome tinting when contrast requires it.
    let tintColor: string | null = null;
    if (isMono) {
      if (isLightInk && avgLum < 0.55) {
        tintColor = '#FFFFFF';
      } else if (!isLightInk && avgLum > 0.55) {
        tintColor = '#141414';
      }
    } else if (isLightInk && (brandId === 'canon' || avgLum < 0.22)) {
      // Dark-colored brand marks (e.g. Canon Red) switch to crisp white monochrome on dark frames
      tintColor = '#FFFFFF';
    }

    const tinted = tintColor
      ? getTintedBrandLogoCanvas(
          def.pngPath,
          brandLogoImage,
          bounds.sx,
          bounds.sy,
          bounds.sw,
          bounds.sh,
          tintColor
        )
      : null;

    if (tinted) {
      ctx.drawImage(
        tinted,
        0,
        0,
        tinted.width,
        tinted.height,
        cx - drawWidth / 2,
        logoCy - drawHeight / 2,
        drawWidth,
        drawHeight
      );
    } else {
      ctx.drawImage(
        brandLogoImage,
        bounds.sx,
        bounds.sy,
        bounds.sw,
        bounds.sh,
        cx - drawWidth / 2,
        logoCy - drawHeight / 2,
        drawWidth,
        drawHeight
      );
    }
  }

  if (showText && (!showLogo || displayMode === 'both')) {
    const textY = showLogo ? cy + boxMaxH * 0.48 : cy;
    const label = def.shortLabel.toUpperCase();
    const fontPx = Math.max(9.5 * unit, size * 0.65);
    ctx.font = `700 ${fontPx}px "Plus Jakarta Sans", "Inter", sans-serif`;
    ctx.fillStyle = inkColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${1.1 * unit}px`;
    }
    ctx.fillText(label, cx, textY);
    renderedW = Math.max(renderedW, ctx.measureText(label).width);
  }
  ctx.restore();
  return renderedW;
}

/**
 * Draws rounded-rectangle 35mm sprocket holes along top and bottom film edges.
 */
export function drawFilmSprocketBand(
  ctx: CanvasRenderingContext2D,
  x: number,
  _y: number,
  w: number,
  _h: number,
  holeYTop: number,
  holeYBottom: number,
  holeH: number,
  unit: number,
  holeFill = '#ECEAE4'
) {
  ctx.save();
  ctx.fillStyle = holeFill;
  const holeW = Math.max(8 * unit, holeH * 0.72);
  const gap = holeW * 1.45;
  const count = Math.max(4, Math.floor((w - gap) / (holeW + gap)));
  const totalSpan = count * holeW + (count - 1) * gap;
  const startX = x + (w - totalSpan) / 2;
  const radius = Math.max(1.5 * unit, holeH * 0.16);

  for (let i = 0; i < count; i++) {
    const hx = startX + i * (holeW + gap);
    drawRoundedRect(ctx, hx, holeYTop, holeW, holeH, radius);
    ctx.fill();
    drawRoundedRect(ctx, hx, holeYBottom, holeW, holeH, radius);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws dual Hasselblad-style medium-format V-notches along the left film gate border.
 */
export function drawHasselbladVNotches(
  ctx: CanvasRenderingContext2D,
  gateLeftX: number,
  photoTopY: number,
  photoH: number,
  unit: number,
  notchFill = '#0B0B0B'
) {
  ctx.save();
  ctx.fillStyle = notchFill;
  const depth = Math.max(4 * unit, photoH * 0.012);
  const halfH = depth * 0.95;

  for (const frac of [0.22, 0.28]) {
    const cy = photoTopY + photoH * frac;
    ctx.beginPath();
    ctx.moveTo(gateLeftX - 0.5, cy - halfH);
    ctx.lineTo(gateLeftX + depth, cy);
    ctx.lineTo(gateLeftX - 0.5, cy + halfH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws procedural binary DX film barcode block along 35mm emulsion edge.
 */
export function drawDxBarcode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seedText: string,
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars = 16;
  const step = w / bars;
  for (let i = 0; i < bars; i++) {
    const bit = ((hash >>> (i % 24)) ^ (i * 3)) & 1;
    const barW = Math.max(1, step * (bit ? 0.72 : 0.34));
    ctx.fillRect(x + i * step, y, barW, h);
  }
  ctx.restore();
}

/**
 * Draws an organic chinagraph grease-pencil selection frame with slight hand-drawn curve.
 */
export function drawChinagraphSelectionBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  unit: number
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.2 * unit, w * 0.008);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.92;

  const pad = Math.max(4 * unit, w * 0.016);
  const bx = x - pad;
  const by = y - pad;
  const bw = w + pad * 2;
  const bh = h + pad * 2;

  // Two subtle layered strokes for authentic waxy chinagraph texture
  for (const offset of [0, 1.1 * unit]) {
    ctx.beginPath();
    ctx.moveTo(bx + offset, by + 2 * unit);
    ctx.quadraticCurveTo(bx + bw * 0.5, by - 1.8 * unit, bx + bw + 2 * unit, by + offset);
    ctx.quadraticCurveTo(bx + bw + 2.5 * unit, by + bh * 0.5, bx + bw - offset, by + bh + 1.5 * unit);
    ctx.quadraticCurveTo(bx + bw * 0.45, by + bh + 2.4 * unit, bx - 1.5 * unit, by + bh - offset);
    ctx.quadraticCurveTo(bx - 2 * unit, by + bh * 0.48, bx + 2.5 * unit + offset, by - 2 * unit);
    ctx.stroke();
    ctx.globalAlpha = 0.45;
    ctx.lineWidth *= 0.65;
  }
  ctx.restore();
}

/**
 * Procedural beveled 7-segment quartz LED date stamp (never a generic digital font).
 */
const SEGMENT_MAP: Record<string, number[]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  '-': [0, 0, 0, 0, 0, 0, 1],
};

function drawSingleHBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  thick: number
) {
  const b = thick * 0.45;
  ctx.beginPath();
  ctx.moveTo(x + b, y);
  ctx.lineTo(x + len - b, y);
  ctx.lineTo(x + len, y + thick / 2);
  ctx.lineTo(x + len - b, y + thick);
  ctx.lineTo(x + b, y + thick);
  ctx.lineTo(x, y + thick / 2);
  ctx.closePath();
  ctx.fill();
}

function drawSingleVBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  thick: number
) {
  const b = thick * 0.45;
  ctx.beginPath();
  ctx.moveTo(x + thick / 2, y);
  ctx.lineTo(x + thick, y + b);
  ctx.lineTo(x + thick, y + len - b);
  ctx.lineTo(x + thick / 2, y + len);
  ctx.lineTo(x, y + len - b);
  ctx.lineTo(x, y + b);
  ctx.closePath();
  ctx.fill();
}

export function drawProceduralQuartzDate(
  ctx: CanvasRenderingContext2D,
  dateString: string,
  rightEdgeX: number,
  bottomY: number,
  digitHeight: number,
  color: string,
  unit: number
) {
  if (!dateString) return;
  const clean = dateString.trim();
  const digitW = digitHeight * 0.56;
  const thick = Math.max(1.4 * unit, digitHeight * 0.14);
  const charAdvance = digitW * 1.24;
  const spaceAdvance = digitW * 0.58;
  const dotAdvance = digitW * 0.46;

  // Measure total width first so stamp aligns crisply to rightEdgeX
  let totalW = 0;
  for (const ch of clean) {
    if (ch === ' ') totalW += spaceAdvance;
    else if (ch === '\'' || ch === '.' || ch === ':') totalW += dotAdvance;
    else totalW += charAdvance;
  }

  let curX = rightEdgeX - totalW;
  const topY = bottomY - digitHeight;

  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = Math.max(3 * unit, digitHeight * 0.24);
  ctx.globalAlpha = 0.94;

  // Slight classic quartz italic slant
  const skewX = -0.09;

  for (const ch of clean) {
    if (ch === ' ') {
      curX += spaceAdvance;
      continue;
    }
    if (ch === '\'') {
      ctx.fillRect(curX + dotAdvance * 0.25, topY + thick * 0.1, thick * 1.05, digitHeight * 0.24);
      curX += dotAdvance;
      continue;
    }
    if (ch === '.') {
      ctx.fillRect(curX + dotAdvance * 0.2, bottomY - thick * 1.2, thick * 1.15, thick * 1.15);
      curX += dotAdvance;
      continue;
    }

    const segs = SEGMENT_MAP[ch];
    if (!segs) {
      curX += charAdvance;
      continue;
    }

    ctx.save();
    ctx.translate(curX, topY);
    ctx.transform(1, 0, skewX, 1, 0, 0);

    const segHLen = digitW - thick * 0.4;
    const halfH = digitHeight / 2;
    const segVLen = halfH - thick * 0.55;

    // a (top), b (top-right), c (bottom-right), d (bottom), e (bottom-left), f (top-left), g (middle)
    if (segs[0]) drawSingleHBar(ctx, thick * 0.2, 0, segHLen, thick);
    if (segs[1]) drawSingleVBar(ctx, digitW - thick, thick * 0.4, segVLen, thick);
    if (segs[2]) drawSingleVBar(ctx, digitW - thick, halfH + thick * 0.15, segVLen, thick);
    if (segs[3]) drawSingleHBar(ctx, thick * 0.2, digitHeight - thick, segHLen, thick);
    if (segs[4]) drawSingleVBar(ctx, 0, halfH + thick * 0.15, segVLen, thick);
    if (segs[5]) drawSingleVBar(ctx, 0, thick * 0.4, segVLen, thick);
    if (segs[6]) drawSingleHBar(ctx, thick * 0.2, halfH - thick / 2, segHLen, thick);

    ctx.restore();
    curX += charAdvance;
  }

  ctx.restore();
}

/**
 * Draws a procedural cinnabar vermilion Japanese hanko chop stamp.
 */
export function drawHankoChopSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  text: string,
  color = '#C83E2B'
) {
  ctx.save();
  const half = size / 2;
  ctx.fillStyle = color;
  drawRoundedRect(ctx, cx - half, cy - half, size, size, size * 0.08);
  ctx.fill();

  // Inner carved border hairline
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = Math.max(1, size * 0.055);
  drawRoundedRect(
    ctx,
    cx - half + size * 0.12,
    cy - half + size * 0.12,
    size * 0.76,
    size * 0.76,
    size * 0.04
  );
  ctx.stroke();

  const label = (text.trim() || 'SM').slice(0, 4);
  ctx.fillStyle = '#FAF6EF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (label.length <= 2) {
    ctx.font = `700 ${size * 0.42}px "Instrument Serif", Georgia, serif`;
    ctx.fillText(label, cx, cy + size * 0.03);
  } else {
    // Stacked 2x2 seal layout
    const top = label.slice(0, 2);
    const bot = label.slice(2, 4);
    ctx.font = `700 ${size * 0.3}px "Instrument Serif", Georgia, serif`;
    ctx.fillText(top, cx, cy - size * 0.15);
    ctx.fillText(bot, cx, cy + size * 0.19);
  }
  ctx.restore();
}

/**
 * Draws a subtle directional highlight/shadow blind-emboss seal directly on archival paper mats.
 */
export function drawBlindEmbossSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  monogram: string,
  isDarkMat: boolean,
  unit: number
) {
  ctx.save();
  const shadowCol = isDarkMat ? 'rgba(0,0,0,0.42)' : 'rgba(0,0,0,0.12)';
  const highlightCol = isDarkMat ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.85)';
  const strokeW = Math.max(0.8 * unit, radius * 0.055);
  const label = (monogram.trim() || 'SM').slice(0, 3).toUpperCase();

  for (const pass of [
    { dx: -strokeW * 0.75, dy: -strokeW * 0.75, color: shadowCol },
    { dx: strokeW * 0.75, dy: strokeW * 0.75, color: highlightCol },
  ]) {
    ctx.strokeStyle = pass.color;
    ctx.fillStyle = pass.color;
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.arc(cx + pass.dx, cy + pass.dy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = `600 ${radius * 0.62}px "Instrument Serif", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx + pass.dx, cy + pass.dy + radius * 0.04);
  }
  ctx.restore();
}

/**
 * Draws curved circular museum-stamp text around an aperture seal ring.
 */
export function drawCircularApertureSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  ringText: string,
  centerMonogram: string,
  inkColor: string,
  accentColor: string,
  unit: number
) {
  ctx.save();
  // Outer hairline circle + inner circle
  ctx.strokeStyle = inkColor;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = Math.max(0.75 * unit, radius * 0.025);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Curved ring typography around perimeter
  const cleanRing = (ringText.trim() || 'STILLMARK · ARCHIVAL PRINT').toUpperCase();
  const ringR = radius * 0.81;
  const charFontPx = Math.max(5.5 * unit, radius * 0.16);
  ctx.font = `600 ${charFontPx}px "JetBrains Mono", monospace`;
  ctx.fillStyle = inkColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const chars = [...cleanRing];
  const stepAngle = (Math.PI * 2) / Math.max(chars.length + 2, 22);
  const startAngle = -Math.PI / 2 - ((chars.length - 1) * stepAngle) / 2;

  for (let i = 0; i < chars.length; i++) {
    const theta = startAngle + i * stepAngle;
    ctx.save();
    ctx.translate(cx + Math.cos(theta) * ringR, cy + Math.sin(theta) * ringR);
    ctx.rotate(theta + Math.PI / 2);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }

  // Center editorial serif monogram + accent aperture pip
  const mono = (centerMonogram.trim() || 'SM').slice(0, 3).toUpperCase();
  ctx.font = `400 ${Math.max(9 * unit, radius * 0.42)}px "Instrument Serif", Georgia, serif`;
  ctx.fillStyle = inkColor;
  ctx.fillText(mono, cx, cy - radius * 0.04);

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(cx, cy + radius * 0.28, Math.max(1.8 * unit, radius * 0.055), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a calibrated lens-barrel focal-length scale bar with crimson index marker.
 */
export function drawLensFocusScaleBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  focalValue: string | null,
  inkColor: string,
  mutedColor: string,
  accentColor: string,
  unit: number
) {
  ctx.save();
  const marks = [18, 24, 35, 50, 85, 135];
  // Main horizontal hairline
  ctx.strokeStyle = mutedColor;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = Math.max(0.8 * unit, 0.9);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();

  const totalTicks = 40;
  for (let i = 0; i <= totalTicks; i++) {
    const tx = x + (i / totalTicks) * w;
    const isMajor = i % 8 === 0;
    const tickH = isMajor ? 5.5 * unit : 2.8 * unit;
    ctx.beginPath();
    ctx.moveTo(tx, y - tickH);
    ctx.lineTo(tx, y);
    ctx.stroke();

    if (isMajor) {
      const mIdx = Math.round(i / 8);
      if (marks[mIdx] !== undefined) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = inkColor;
        ctx.font = `500 ${Math.max(6.5 * unit, 7.5 * unit)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`${marks[mIdx]}`, tx, y - 6.5 * unit);
        ctx.restore();
      }
    }
  }

  // Crimson index pointer mapped to detected focal length
  const numMatch = focalValue?.match(/(\d+(?:\.\d+)?)/);
  const mm = numMatch ? parseFloat(numMatch[1]) : 35;
  const clampedMm = Math.max(18, Math.min(135, mm));
  const norm = (Math.log(clampedMm) - Math.log(18)) / (Math.log(135) - Math.log(18));
  const pointerX = x + Math.max(0.04, Math.min(0.96, norm)) * w;

  ctx.globalAlpha = 1;
  ctx.fillStyle = accentColor;
  const ps = 4.2 * unit;
  ctx.beginPath();
  ctx.moveTo(pointerX, y + 1.5 * unit);
  ctx.lineTo(pointerX - ps * 0.75, y + ps * 1.45);
  ctx.lineTo(pointerX + ps * 0.75, y + ps * 1.45);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a precision cartographic crosshair glyph for Geo-Telemetry Overview.
 */
export function drawGeoCrosshair(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  unit: number
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1 * unit, radius * 0.14);
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - radius, cy);
  ctx.lineTo(cx - radius * 0.35, cy);
  ctx.moveTo(cx + radius * 0.35, cy);
  ctx.lineTo(cx + radius, cy);
  ctx.moveTo(cx, cy - radius);
  ctx.lineTo(cx, cy - radius * 0.35);
  ctx.moveTo(cx, cy + radius * 0.35);
  ctx.lineTo(cx, cy + radius);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a frosted glass pill directly onto Canvas with real blurred backdrop sampling
 * so exported images retain the exact Liquid Glass appearance seen in live preview.
 */
export function drawFrostedGlassCapsule(
  ctx: CanvasRenderingContext2D,
  pillX: number,
  pillY: number,
  pillW: number,
  pillH: number,
  sourceCanvas: HTMLCanvasElement,
  unit: number
) {
  const radius = pillH / 2;
  ctx.save();
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, radius);
  ctx.clip();

  // Sample & blur behind pill when canvas supports filter
  if ('filter' in ctx && sourceCanvas.width > 0 && sourceCanvas.height > 0) {
    ctx.save();
    ctx.filter = `blur(${Math.round(14 * unit)}px) saturate(1.15)`;
    ctx.drawImage(
      sourceCanvas,
      pillX,
      pillY,
      pillW,
      pillH,
      pillX - 8 * unit,
      pillY - 8 * unit,
      pillW + 16 * unit,
      pillH + 16 * unit
    );
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(20, 20, 22, 0.56)';
  ctx.fillRect(pillX, pillY, pillW, pillH);
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, radius);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = Math.max(1, 1.1 * unit);
  ctx.stroke();
  ctx.restore();
}
