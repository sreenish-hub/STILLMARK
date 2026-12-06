import {
  TEXT_FONT_MAP,
  isFontAvailable,
} from '../../data/fonts/textStudioFonts.ts';
import type { TextLayer } from '../../types';

function wrapLayerLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxW && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/**
 * Renders independent, art-directed Text Studio layers onto the canvas
 * as separate compositing layers without modifying underlying photo pixels.
 */
export function drawTextLayers(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  unit: number,
  layers: TextLayer[] = []
): void {
  if (!layers || layers.length === 0) return;

  for (const layer of layers) {
    const content = layer.text;
    if (!content || !content.trim()) continue;

    const fontDef = TEXT_FONT_MAP.get(layer.fontId);
    if (!fontDef) continue;
    // Never silently substitute an unlicensed/missing commercial font
    if (fontDef.isCommercial && !isFontAvailable(fontDef.id)) continue;

    const style = layer.italic && fontDef.hasItalic ? 'italic' : 'normal';
    const weight = fontDef.weights.includes(layer.fontWeight)
      ? layer.fontWeight
      : fontDef.weights[0];
    const fontSizePx = Math.max(8 * unit, layer.fontSize * unit);
    const lineHeightPx = fontSizePx * Math.max(0.85, Math.min(2.6, layer.lineHeight || 1.25));
    const maxW = Math.max(60 * unit, ((layer.maxWidth || 70) / 100) * width);

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity ?? 1));
    ctx.font = `${style} ${weight} ${fontSizePx}px ${fontDef.cssFamily}`;
    ctx.fillStyle = layer.color || '#FFFFFF';
    ctx.textAlign = layer.alignment || 'center';
    ctx.textBaseline = 'middle';

    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${
        (layer.letterSpacing ?? 0) * unit
      }px`;
    }

    if (
      fontDef.openType.smallCaps &&
      layer.openType?.smallCaps &&
      'fontVariantCaps' in ctx
    ) {
      (ctx as CanvasRenderingContext2D & { fontVariantCaps: string }).fontVariantCaps =
        'small-caps';
    }

    // Apply OpenType feature hints to the canvas element when supported
    const otFeatures: string[] = [];
    if (fontDef.openType.ligatures && layer.openType?.ligatures) otFeatures.push('"liga" 1');
    if (fontDef.openType.swash && layer.openType?.swash) otFeatures.push('"swsh" 1');
    if (fontDef.openType.stylisticAlternates && layer.openType?.stylisticAlternates) {
      otFeatures.push('"salt" 1');
    }
    const prevFeatureSettings = ctx.canvas?.style?.fontFeatureSettings ?? '';
    if (ctx.canvas?.style && otFeatures.length > 0) {
      ctx.canvas.style.fontFeatureSettings = otFeatures.join(', ');
    }

    if (layer.shadow?.enabled) {
      ctx.shadowColor = `rgba(0, 0, 0, ${Math.max(0, Math.min(1, layer.shadow.opacity ?? 0.32))})`;
      ctx.shadowBlur = Math.max(0, (layer.shadow.blur ?? 10) * unit);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = (layer.shadow.offsetY ?? 2) * unit;
    }

    const lines = wrapLayerLines(ctx, content, maxW);
    const totalH = lines.length * lineHeightPx;
    const anchorX = ((layer.x ?? 50) / 100) * width;
    const anchorY = ((layer.y ?? 50) / 100) * height;

    ctx.translate(anchorX, anchorY);
    if (layer.rotation) {
      ctx.rotate((layer.rotation * Math.PI) / 180);
    }

    const startY = -totalH / 2 + lineHeightPx / 2;
    const useDecorInitial =
      Boolean(layer.openType?.decorativeInitial) &&
      fontDef.openType.decorativeInitial &&
      lines.length > 0 &&
      lines[0].length > 1 &&
      layer.alignment === 'left';

    lines.forEach((line, idx) => {
      const yPos = startY + idx * lineHeightPx;
      if (idx === 0 && useDecorInitial) {
        const firstChar = line.charAt(0);
        const rest = line.slice(1);
        const bigPx = fontSizePx * 1.28;
        ctx.save();
        ctx.font = `${style} ${weight} ${bigPx}px ${fontDef.cssFamily}`;
        ctx.fillText(firstChar, 0, yPos - fontSizePx * 0.04);
        const firstW = ctx.measureText(firstChar).width;
        ctx.restore();
        ctx.fillText(rest, firstW, yPos);
      } else {
        ctx.fillText(line, 0, yPos);
      }
    });

    if (ctx.canvas?.style && otFeatures.length > 0) {
      ctx.canvas.style.fontFeatureSettings = prevFeatureSettings;
    }
    ctx.restore();
  }
}
