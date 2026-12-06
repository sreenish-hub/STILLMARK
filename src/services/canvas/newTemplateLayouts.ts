import { CAMERA_BRANDS, type CameraBrandId } from '../../data/brands/cameraBrands.ts';
import {
  formatCameraDisplay,
  formatQuartzDate,
  getMetadataFieldValue,
  joinMetadataParts,
  normalizeHookedAperture,
} from '../exif/exifService.ts';
import { extractPaletteFromImage } from '../color/colorExtractor.ts';
import { computeAutoColorsForBackground, type SemanticColors } from '../../utils/colorContrast.ts';
import {
  drawBlindEmbossSeal,
  drawChinagraphSelectionBox,
  drawCircularApertureSeal,
  drawDxBarcode,
  drawFilmSprocketBand,
  drawFittedText,
  drawFrostedGlassCapsule,
  drawGeoCrosshair,
  drawHankoChopSeal,
  drawHasselbladVNotches,
  drawLensFocusScaleBar,
  drawOpticalBrandMark,
  drawProceduralQuartzDate,
  drawRoundedRect,
  resolveCanvasFontFamily,
} from './canvasPrimitives.ts';
import type { EditorState, ExifMetadata, FrameLayoutMode, MetadataFieldKey } from '../../types';

export const NEW_LAYOUT_MODES = new Set<FrameLayoutMode>([
  'wetzlar-mat',
  'cereal-whisper',
  'aperture-monograph',
  'gothenburg-studio',
  'magnum-contact-sheet',
  'gate-120-vnotch',
  'rebate-35mm-dx',
  'lightbox-slide-mount',
  'street-28mm-snap',
  'darkroom-silver-print',
  'anamorphic-slate',
  'nocturne-800t',
  'frosted-glass-pill',
  'chroma-strip',
  'quartz-94-imprint',
  'steidl-diary',
  'brutalist-proof-grid',
  'apartamento-zine',
  'washi-hanko',
  'mack-silence',
  'lens-barrel-spec',
  'geo-telemetry',
  'side-rail-plaque',
  'overprint-kinetic',
  'circular-aperture-seal',
  'pure-optical-mat',
  'instant-polaroid',
  'sprocket-rocket-bleed',
  'kodak-box-strip',
  'magnum-provenance',
  'foam-boxed-spread',
  'helions-colophon',
  'paris-staircase',
  'polaroid-monograph',
  'vsco-diptych-gallery',
  'quiet-kind-of-green',
]);

export interface NewLayoutRenderContext {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  image: HTMLImageElement;
  exif: ExifMetadata;
  state: EditorState;
  semantic: SemanticColors & { signatureText: string };
  resolvedBrand: Exclude<CameraBrandId, 'auto' | 'none'> | null;
  brandLogoImage: HTMLImageElement | null;
  unit: number;
  width: number;
  height: number;
  clipX: number;
  clipY: number;
  clipW: number;
  clipH: number;
  padT: number;
  padR: number;
  padB: number;
  padL: number;
  isExport: boolean;
}

function val(
  key: MetadataFieldKey,
  exif: ExifMetadata,
  state: EditorState,
  gpsFormat: 'decimal' | 'dms' = 'decimal'
): string | null {
  const cfg = state.metadata.fields.find((f) => f.key === key);
  if (cfg && !cfg.visible) return null;
  return getMetadataFieldValue(
    key,
    exif,
    cfg,
    state.metadata.includeLocation,
    state.metadata.focalLengthMode ?? 'physical',
    { gpsFormat, filmStock: state.metadata.filmStock }
  );
}

function getRawOrOverride(
  key: MetadataFieldKey,
  exif: ExifMetadata,
  state: EditorState,
  gpsFormat: 'decimal' | 'dms' = 'decimal'
): string | null {
  const cfg = state.metadata.fields.find((f) => f.key === key);
  return getMetadataFieldValue(
    key,
    exif,
    cfg,
    state.metadata.includeLocation,
    state.metadata.focalLengthMode ?? 'physical',
    { gpsFormat, filmStock: state.metadata.filmStock }
  );
}

function getYearOrDate(exif: ExifMetadata, state: EditorState): string | null {
  const d = getRawOrOverride('dateTaken', exif, state);
  if (!d) return null;
  const year = d.match(/\b(19|20)\d{2}\b/);
  return year ? year[0] : d;
}

function drawCreditIfShown(
  c: NewLayoutRenderContext,
  x: number,
  y: number,
  maxW: number,
  align: CanvasTextAlign,
  fontPx: number,
  color: string,
  uppercase = false
) {
  if (c.state.metadata.showPhotographerCredit === false) return;
  const raw = c.state.metadata.photographerName?.trim();
  if (!raw) return;
  const text = uppercase ? raw.toUpperCase() : raw;
  const sigFont = resolveCanvasFontFamily(
    c.state.metadata.signatureFontFamily ?? c.state.metadata.fontFamily,
    c.state.metadata.fontVariant
  );
  const weight =
    c.state.metadata.signatureFontWeight === 'semibold'
      ? 600
      : c.state.metadata.signatureFontWeight === 'normal'
      ? 400
      : 500;
  drawFittedText(c.ctx, text, x, y, maxW, fontPx, weight, sigFont, color, align, c.unit);
}

/**
 * Computes custom photo box geometry before photo drawing for special architectural layouts
 * (darkroom gates, contact sheets, monochrome galleries, seamless carousels, asymmetrical spreads).
 */
export function computeNewLayoutPhotoBox(params: {
  layout: FrameLayoutMode;
  width: number;
  height: number;
  unit: number;
  padT: number;
  padR: number;
  padB: number;
  padL: number;
  gap: number;
  aspectRatio?: string;
}): {
  photoBoxX: number;
  photoBoxY: number;
  photoBoxW: number;
  photoBoxH: number;
  innerBorderInset?: number;
  opticalLiftY?: number;
} | null {
  const { layout, width, height, unit, padT, padR, padB, padL, gap } = params;
  if (!NEW_LAYOUT_MODES.has(layout)) return null;

  switch (layout) {
    case 'aperture-monograph': {
      const colW = Math.max(220 * unit, width * 0.30);
      return {
        photoBoxX: padL,
        photoBoxY: padT,
        photoBoxW: Math.max(60, width - padL - padR - colW - gap),
        photoBoxH: Math.max(60, height - padT - padB),
      };
    }
    case 'side-rail-plaque': {
      const colW = Math.max(150 * unit, width * 0.19);
      return {
        photoBoxX: padL,
        photoBoxY: padT,
        photoBoxW: Math.max(60, width - padL - padR - colW - gap),
        photoBoxH: Math.max(60, height - padT - padB),
      };
    }
    case 'washi-hanko': {
      const railW = Math.max(115 * unit, width * 0.145);
      return {
        photoBoxX: padL,
        photoBoxY: padT,
        photoBoxW: Math.max(60, width - padL - padR - railW - gap),
        photoBoxH: Math.max(60, height - padT - padB),
      };
    }
    case 'mack-silence': {
      // Extreme negative space (~23% margins, optically lifted slightly above geometric center)
      const marginX = Math.max(padL, width * 0.23);
      const marginTop = Math.max(padT, height * 0.20);
      const marginBot = Math.max(padB, height * 0.27);
      return {
        photoBoxX: marginX,
        photoBoxY: marginTop,
        photoBoxW: Math.max(60, width - marginX * 2),
        photoBoxH: Math.max(60, height - marginTop - marginBot),
        opticalLiftY: -height * 0.02,
      };
    }
    case 'magnum-contact-sheet': {
      const outerX = Math.max(28 * unit, width * 0.045);
      const outerTop = Math.max(28 * unit, height * 0.045);
      const outerBot = Math.max(68 * unit, height * 0.11);
      // Leave horizontal room on left & right for adjacent ghost negative frames (24A | 25A | 26A)
      const ghostSide = Math.max(46 * unit, width * 0.11);
      const negPadY = Math.max(44 * unit, height * 0.075);
      return {
        photoBoxX: outerX + ghostSide,
        photoBoxY: outerTop + negPadY,
        photoBoxW: Math.max(60, width - (outerX + ghostSide) * 2),
        photoBoxH: Math.max(60, height - (outerTop + negPadY) - (outerBot + negPadY)),
      };
    }
    case 'gate-120-vnotch': {
      const outer = Math.max(54 * unit, Math.min(width, height) * 0.075);
      const gate = Math.max(18 * unit, Math.min(width, height) * 0.028);
      const gateBottom = Math.max(30 * unit, gate * 1.45);
      return {
        photoBoxX: outer + gate,
        photoBoxY: outer + gate,
        photoBoxW: Math.max(60, width - (outer + gate) * 2),
        photoBoxH: Math.max(60, height - outer * 2 - gate - gateBottom),
      };
    }
    case 'rebate-35mm-dx': {
      const sidePad = Math.max(20 * unit, width * 0.025);
      const railH = Math.max(68 * unit, height * 0.135);
      return {
        photoBoxX: sidePad,
        photoBoxY: railH,
        photoBoxW: Math.max(60, width - sidePad * 2),
        photoBoxH: Math.max(60, height - railH * 2),
      };
    }
    case 'anamorphic-slate': {
      const barH = Math.max(76 * unit, height * 0.14);
      return {
        photoBoxX: 0,
        photoBoxY: barH,
        photoBoxW: width,
        photoBoxH: Math.max(60, height - barH * 2),
      };
    }
    case 'brutalist-proof-grid': {
      const m = Math.max(24 * unit, padL);
      const gridFoot = Math.max(110 * unit, padB);
      return {
        photoBoxX: m,
        photoBoxY: m,
        photoBoxW: Math.max(60, width - m * 2),
        photoBoxH: Math.max(60, height - m - gridFoot),
      };
    }
    case 'apartamento-zine': {
      return {
        photoBoxX: padL,
        photoBoxY: Math.max(82 * unit, padT),
        photoBoxW: Math.max(60, width - padL - padR),
        photoBoxH: Math.max(60, height - Math.max(82 * unit, padT) - Math.max(56 * unit, padB)),
      };
    }
    case 'sprocket-rocket-bleed':
    case 'quiet-kind-of-green': {
      return {
        photoBoxX: 0,
        photoBoxY: 0,
        photoBoxW: width,
        photoBoxH: height,
      };
    }
    case 'kodak-box-strip': {
      const railW = Math.max(108 * unit, width * 0.145);
      const bottomH = Math.max(52 * unit, padB);
      return {
        photoBoxX: padL + railW + gap,
        photoBoxY: padT,
        photoBoxW: Math.max(60, width - padL - padR - railW - gap),
        photoBoxH: Math.max(60, height - padT - bottomH),
      };
    }
    case 'magnum-provenance': {
      const provBot = Math.max(145 * unit, height * 0.19);
      return {
        photoBoxX: padL,
        photoBoxY: padT,
        photoBoxW: Math.max(60, width - padL - padR),
        photoBoxH: Math.max(60, height - padT - provBot),
      };
    }
    case 'foam-boxed-spread': {
      const edgeW = Math.max(46 * unit, width * 0.065);
      const topH = Math.max(58 * unit, padT);
      return {
        photoBoxX: padL + edgeW,
        photoBoxY: topH,
        photoBoxW: Math.max(60, width - padL - padR - edgeW),
        photoBoxH: Math.max(60, height - topH - padB),
      };
    }
    case 'helions-colophon': {
      const colBot = Math.max(110 * unit, height * 0.135);
      return {
        photoBoxX: padL,
        photoBoxY: padT,
        photoBoxW: Math.max(60, width - padL - padR),
        photoBoxH: Math.max(60, height - padT - colBot),
      };
    }
    case 'paris-staircase': {
      const topBand = Math.max(50 * unit, height * 0.075);
      const botBand = Math.max(132 * unit, height * 0.185);
      return {
        photoBoxX: padL,
        photoBoxY: topBand,
        photoBoxW: Math.max(60, width - padL - padR),
        photoBoxH: Math.max(60, height - topBand - botBand),
      };
    }
    case 'polaroid-monograph': {
      const gutterW = Math.max(92 * unit, width * 0.145);
      const cardPadX = Math.max(36 * unit, width * 0.055);
      const cardPadTop = Math.max(42 * unit, height * 0.065);
      const cardPadBot = Math.max(115 * unit, height * 0.165);
      return {
        photoBoxX: gutterW + cardPadX,
        photoBoxY: cardPadTop,
        photoBoxW: Math.max(60, width - gutterW - cardPadX * 2),
        photoBoxH: Math.max(60, height - cardPadTop - cardPadBot),
      };
    }
    case 'vsco-diptych-gallery': {
      const side = Math.max(48 * unit, width * 0.06);
      const top = Math.max(48 * unit, height * 0.06);
      const bot = Math.max(76 * unit, height * 0.095);
      return {
        photoBoxX: side,
        photoBoxY: top,
        photoBoxW: Math.max(60, width - side * 2),
        photoBoxH: Math.max(60, height - top - bot),
      };
    }
    default:
      return {
        photoBoxX: padL,
        photoBoxY: padT,
        photoBoxW: Math.max(40, width - padL - padR),
        photoBoxH: Math.max(40, height - padT - padB),
      };
  }
}

/**
 * Draws pre-photo structural backgrounds (contact-sheet negative base, 120 film gate, slide mount bevel, outer keyline).
 */
export function renderNewLayoutUnderlay(c: NewLayoutRenderContext): void {
  const { ctx, width, height, clipX, clipY, clipW, clipH, unit, state } = c;
  const { layout } = state.frame;

  // 1px outer gallery hairline on light gallery templates so white borders never vanish into feeds
  if (
    state.frame.outerHairline &&
    !c.semantic.isDarkSurface &&
    !(c.isExport && state.exportSettings.transparentBackground && state.exportSettings.format === 'image/png')
  ) {
    ctx.save();
    ctx.strokeStyle = '#E6E6E2';
    ctx.lineWidth = Math.max(1, 1.2 * unit);
    ctx.strokeRect(0.6, 0.6, width - 1.2, height - 1.2);
    ctx.restore();
  }

  if (layout === 'magnum-contact-sheet') {
    const outerX = Math.max(28 * unit, width * 0.045);
    const outerTop = Math.max(28 * unit, height * 0.045);
    const outerBot = Math.max(68 * unit, height * 0.11);
    const negX = outerX;
    const negY = outerTop;
    const negW = width - outerX * 2;
    const negH = height - outerTop - outerBot;

    ctx.save();
    ctx.fillStyle = '#0D0D0D';
    ctx.fillRect(negX, negY, negW, negH);

    // Adjacent ghost negative frames (24A left, 26A right) for authentic contact-sheet rhythm
    const frameGap = Math.max(10 * unit, 12 * unit);
    const leftGhostW = Math.max(16 * unit, clipX - frameGap - (negX + 10 * unit));
    const rightGhostX = clipX + clipW + frameGap;
    const rightGhostW = Math.max(16 * unit, negX + negW - 10 * unit - rightGhostX);

    for (const [gx, gw] of [
      [negX + 10 * unit, leftGhostW],
      [rightGhostX, rightGhostW],
    ]) {
      if (gw > 14 * unit) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(gx, clipY, gw, clipH);
        ctx.clip();
        ctx.globalAlpha = 0.28;
        const sc = Math.max(gw / Math.max(1, c.image.naturalWidth), clipH / Math.max(1, c.image.naturalHeight));
        const dw = c.image.naturalWidth * sc;
        const dh = c.image.naturalHeight * sc;
        ctx.drawImage(c.image, gx + (gw - dw) / 2, clipY + (clipH - dh) / 2, dw, dh);
        ctx.restore();
      }
    }

    const bandH = Math.max(10 * unit, (clipY - negY) * 0.28);
    drawFilmSprocketBand(
      ctx,
      negX + 12 * unit,
      negY,
      negW - 24 * unit,
      negH,
      negY + 10 * unit,
      negY + negH - bandH - 10 * unit,
      bandH,
      unit,
      '#242424'
    );
    ctx.restore();
  }

  if (layout === 'gate-120-vnotch') {
    const outer = Math.max(54 * unit, Math.min(width, height) * 0.075);
    const gate = Math.max(18 * unit, Math.min(width, height) * 0.028);
    const gateBottom = Math.max(30 * unit, gate * 1.45);
    const gx = Math.max(outer * 0.5, clipX - gate);
    const gy = Math.max(outer * 0.5, clipY - gate);
    const gw = clipW + gate * 2;
    const gh = clipH + gate + gateBottom;

    ctx.save();
    ctx.fillStyle = '#0B0B0B';
    ctx.fillRect(gx, gy, gw, gh);
    ctx.restore();
  }

  if (layout === 'lightbox-slide-mount') {
    // Inner bevel depth simulating 5000K transparency slide mount
    const bevel = Math.max(3 * unit, 4 * unit);
    const isCharcoal = state.frame.slideMountTone === 'charcoal';
    ctx.save();
    drawRoundedRect(
      ctx,
      clipX - bevel,
      clipY - bevel,
      clipW + bevel * 2,
      clipH + bevel * 2,
      Math.max(8 * unit, state.frame.borderRadius * unit + bevel * 0.5)
    );
    ctx.fillStyle = isCharcoal ? 'rgba(0,0,0,0.45)' : 'rgba(0,0,0,0.09)';
    ctx.fill();
    ctx.strokeStyle = isCharcoal ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.78)';
    ctx.lineWidth = Math.max(1, 1.2 * unit);
    ctx.stroke();
    ctx.restore();
  }

  if (layout === 'brutalist-proof-grid') {
    const lineColor = c.semantic.isDarkSurface ? '#EAEAE6' : '#0E0E0E';
    ctx.save();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = Math.max(1.5, 1.8 * unit);
    ctx.strokeRect(
      clipX - 0.5,
      clipY - 0.5,
      clipW + 1,
      clipH + 1
    );
    ctx.restore();
  }

  if (layout === 'kodak-box-strip') {
    const railW = Math.max(108 * unit, width * 0.145);
    const railX = c.padL;
    const railY = c.padT;
    const railH = Math.max(80, clipH);
    ctx.save();
    // Kodak Trade-Dress Yellow vertical rail
    ctx.fillStyle = '#FFB81C';
    ctx.fillRect(railX, railY, railW, railH);
    // Crimson top accent block
    ctx.fillStyle = '#E30613';
    ctx.fillRect(railX, railY, railW, railH * 0.14);
    // Carbon black bottom spec block
    ctx.fillStyle = '#111111';
    ctx.fillRect(railX, railY + railH * 0.84, railW, railH * 0.16);
    ctx.restore();
  }

  if (layout === 'polaroid-monograph') {
    const gutterW = Math.max(92 * unit, width * 0.145);
    const cardPadX = Math.max(36 * unit, width * 0.055);
    const cardPadTop = Math.max(42 * unit, height * 0.065);
    const cardPadBot = Math.max(115 * unit, height * 0.165);
    const cardX = gutterW + cardPadX * 0.48;
    const cardY = cardPadTop * 0.48;
    const cardW = width - cardX - cardPadX * 0.48;
    const cardH = height - cardY - cardPadTop * 0.48;

    ctx.save();
    // Subtle book-spread center gutter crease
    ctx.strokeStyle = '#E6E2DC';
    ctx.lineWidth = Math.max(1, 1.5 * unit);
    ctx.beginPath();
    ctx.moveTo(gutterW, 0);
    ctx.lineTo(gutterW, height);
    ctx.stroke();

    // Physical Polaroid card nested inside the editorial book spread
    ctx.shadowColor = 'rgba(0, 0, 0, 0.10)';
    ctx.shadowBlur = 22 * unit;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 8 * unit;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cardX, cardY, cardW, cardH);

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#E4E0D8';
    ctx.lineWidth = Math.max(1, 1 * unit);
    ctx.strokeRect(cardX, cardY, cardW, cardH);
    ctx.restore();
    void cardPadBot;
  }
}

/**
 * Renders the complete typography, telemetry, seals, film rebates, palettes,
 * and architectural structures for all 25 documented templates.
 */
export function renderNewTemplateLayout(c: NewLayoutRenderContext): boolean {
  const {
    ctx,
    canvas,
    image,
    exif,
    state,
    semantic,
    resolvedBrand,
    brandLogoImage,
    unit,
    width,
    height,
    clipX,
    clipY,
    clipW,
    clipH,
    padR,
    padB,
  } = c;

  const { frame, metadata } = state;
  const { layout } = frame;
  if (!NEW_LAYOUT_MODES.has(layout)) return false;

  const primaryInk = semantic.primaryText;
  const secondaryInk = semantic.secondaryText;
  const mutedInk = semantic.mutedText;
  const accent = frame.accentColor || '#C83228';

  const sansFont = resolveCanvasFontFamily('sans', metadata.fontVariant);
  const serifFont = resolveCanvasFontFamily('serif');
  const monoFont = resolveCanvasFontFamily('mono', metadata.fontVariant === 'typewriter' ? 'typewriter' : 'default');
  const activeFont = resolveCanvasFontFamily(metadata.fontFamily, metadata.fontVariant);

  const camera = val('camera', exif, state) || formatCameraDisplay(exif);
  const lens = val('lens', exif, state);
  const focal = val('focalLength', exif, state);
  const aperture = val('aperture', exif, state);
  const shutter = val('shutterSpeed', exif, state);
  const iso = val('iso', exif, state);
  const ev = val('exposureCompensation', exif, state);
  const dateStr = val('dateTaken', exif, state);
  const filmStock = val('filmStock', exif, state) || metadata.filmStock?.trim() || null;
  const location =
    metadata.locationLabel?.trim() ||
    val('location', exif, state, layout === 'geo-telemetry' ? 'dms' : 'decimal') ||
    null;
  const customNote = val('customNote', exif, state);
  const exposureTriad = joinMetadataParts([focal, aperture, shutter, iso], ' · ');
  const basePx = Math.max(10 * unit, metadata.fontSize * unit);
  const brandSizePx = 19 * (frame.logoSize ?? 1) * unit;

  ctx.save();
  ctx.textBaseline = 'middle';

  switch (layout) {
    // -------------------------------------------------------------------------
    // 01. WETZLAR GALLERY MAT
    // -------------------------------------------------------------------------
    case 'wetzlar-mat': {
      const footerTop = clipY + clipH;
      const footerH = Math.max(48 * unit, height - footerTop);
      const cy = footerTop + footerH * 0.54;

      // Subtle hairline aligned strictly to image edges
      ctx.save();
      ctx.strokeStyle = semantic.dividerColor;
      ctx.lineWidth = Math.max(0.8, 1 * unit);
      ctx.beginPath();
      ctx.moveTo(clipX, footerTop + footerH * 0.16);
      ctx.lineTo(clipX + clipW, footerTop + footerH * 0.16);
      ctx.stroke();
      ctx.restore();

      // Bottom-left: Camera body + Lens
      const leftMain = camera || 'STILLMARK ARCHIVE';
      const leftSub = joinMetadataParts([lens, metadata.showPhotographerCredit !== false ? metadata.photographerName : null], ' · ');
      const rightReserve = clipW * 0.52;
      drawFittedText(
        ctx,
        leftMain,
        clipX,
        leftSub ? cy - 8 * unit : cy,
        clipW - rightReserve - 16 * unit,
        basePx * 0.96,
        600,
        sansFont,
        primaryInk,
        'left',
        unit
      );
      if (leftSub) {
        drawFittedText(
          ctx,
          leftSub,
          clipX,
          cy + 9 * unit,
          clipW - rightReserve - 16 * unit,
          basePx * 0.78,
          400,
          sansFont,
          secondaryInk,
          'left',
          unit
        );
      }

      // Bottom-right: Exposure triad (JetBrains Mono) + 6px crimson dot + normalized Brand Mark
      const rightText = exposureTriad || dateStr || 'STUDIO PRINT';
      let cursorRight = clipX + clipW;

      ctx.save();
      ctx.font = `400 ${basePx * 0.82}px ${monoFont}`;
      const triadW = Math.min(clipW * 0.42, ctx.measureText(rightText).width);
      drawFittedText(
        ctx,
        rightText,
        cursorRight,
        cy,
        clipW * 0.42,
        basePx * 0.82,
        400,
        monoFont,
        secondaryInk,
        'right',
        unit
      );
      cursorRight -= triadW + 12 * unit;

      // 6px crimson dot accent
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cursorRight, cy, 3 * unit, 0, Math.PI * 2);
      ctx.fill();
      cursorRight -= 12 * unit;

      if (resolvedBrand) {
        // Razor-thin vertical divider
        ctx.strokeStyle = semantic.dividerColor;
        ctx.lineWidth = Math.max(0.8, 1 * unit);
        ctx.beginPath();
        ctx.moveTo(cursorRight, cy - 10 * unit);
        ctx.lineTo(cursorRight, cy + 10 * unit);
        ctx.stroke();
        cursorRight -= 14 * unit;

        drawOpticalBrandMark(
          ctx,
          resolvedBrand,
          brandLogoImage,
          frame.brandDisplayMode ?? 'logo',
          cursorRight - 28 * unit,
          cy,
          brandSizePx * 0.85,
          primaryInk,
          unit,
          64 * unit,
          22 * unit
        );
      }
      ctx.restore();
      break;
    }

    // -------------------------------------------------------------------------
    // 02. CEREAL WHISPER
    // -------------------------------------------------------------------------
    case 'cereal-whisper': {
      // Anchor upward pointer tightly below the bottom-left image corner
      const arrowY = clipY + clipH + Math.max(14 * unit, 16 * unit);
      const microSpecs = joinMetadataParts([
        focal,
        aperture,
        shutter,
        location && customNote ? location : null,
        camera,
      ]);
      const arrowLine = microSpecs ? `↑  ${microSpecs}` : `↑  ${metadata.photographerName}`;
      drawFittedText(
        ctx,
        arrowLine,
        clipX,
        arrowY,
        clipW,
        basePx * 0.78,
        400,
        sansFont,
        secondaryInk,
        'left',
        unit
      );

      const titleLine = customNote || location || metadata.photographerName || 'Quiet Study';
      drawFittedText(
        ctx,
        titleLine,
        clipX,
        arrowY + 21 * unit,
        clipW,
        basePx * 1.48,
        400,
        serifFont,
        primaryInk,
        'left',
        unit
      );
      break;
    }

    // -------------------------------------------------------------------------
    // 03. APERTURE MONOGRAPH PLATE
    // -------------------------------------------------------------------------
    case 'aperture-monograph': {
      const railX = clipX + clipW + frame.innerGap * unit + 6 * unit;
      const railW = Math.max(80 * unit, width - railX - padR);
      const plate = metadata.plateNumber?.trim() || 'PLATE 01';
      const title = customNote || location || camera || 'Monograph Study';
      const year = getYearOrDate(exif, state) || new Date().getFullYear().toString();

      drawFittedText(
        ctx,
        plate.toUpperCase(),
        railX,
        clipY + 12 * unit,
        railW,
        basePx * 0.72,
        600,
        sansFont,
        secondaryInk,
        'left',
        unit
      );

      // Oversized Editorial Serif title in top half of rail
      const words = title.split(/\s+/);
      const lines: string[] = [];
      let cur = '';
      for (const w of words) {
        if ((cur + ' ' + w).trim().length <= 16) cur = (cur + ' ' + w).trim();
        else {
          if (cur) lines.push(cur);
          cur = w;
        }
      }
      if (cur) lines.push(cur);

      lines.slice(0, 3).forEach((ln, idx) => {
        drawFittedText(
          ctx,
          ln,
          railX,
          clipY + (44 + idx * 32) * unit,
          railW,
          basePx * 1.95,
          400,
          serifFont,
          primaryInk,
          'left',
          unit,
          idx === 1
        );
      });

      // Archival bottom colophon in opposite margin
      const colophonLines = [
        metadata.showPhotographerCredit !== false ? metadata.photographerName : null,
        joinMetadataParts([camera, lens], ' · '),
        joinMetadataParts([exposureTriad, location, year], ' · '),
      ].filter((s): s is string => Boolean(s));

      const bottomBase = clipY + clipH - (colophonLines.length - 1) * 18 * unit;
      colophonLines.forEach((ln, idx) => {
        drawFittedText(
          ctx,
          ln,
          railX,
          bottomBase + idx * 18 * unit,
          railW,
          idx === 0 ? basePx * 0.88 : basePx * 0.76,
          idx === 0 ? 600 : 400,
          sansFont,
          idx === 0 ? primaryInk : secondaryInk,
          'left',
          unit
        );
      });
      break;
    }

    // -------------------------------------------------------------------------
    // 04. GOTHENBURG STUDIO
    // -------------------------------------------------------------------------
    case 'gothenburg-studio': {
      const footerCenterY = clipY + clipH + Math.max(46 * unit, (height - (clipY + clipH)) * 0.5);
      const centerX = width / 2;

      if (metadata.showPhotographerCredit !== false && metadata.photographerName.trim()) {
        ctx.save();
        if ('letterSpacing' in ctx) {
          (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${2.8 * unit}px`;
        }
        drawFittedText(
          ctx,
          metadata.photographerName.trim().toUpperCase(),
          centerX,
          footerCenterY - 12 * unit,
          clipW * 0.9,
          basePx * 0.86,
          600,
          sansFont,
          primaryInk,
          'center',
          unit
        );
        ctx.restore();
      }

      const techLine = joinMetadataParts([
        camera,
        lens,
        focal,
        aperture,
        shutter,
        iso,
      ]);

      if (techLine) {
        const y2 = footerCenterY + 11 * unit;
        ctx.save();
        ctx.font = `400 ${basePx * 0.78}px ${monoFont}`;
        const tw = Math.min(clipW * 0.85, ctx.measureText(techLine).width);
        // Subtle warm-amber micro-pip left of technical text
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(centerX - tw / 2 - 11 * unit, y2, 2.8 * unit, 0, Math.PI * 2);
        ctx.fill();
        drawFittedText(
          ctx,
          techLine,
          centerX,
          y2,
          clipW * 0.85,
          basePx * 0.78,
          400,
          monoFont,
          secondaryInk,
          'center',
          unit
        );
        ctx.restore();
      }

      // Subtle blind-emboss seal in bottom-right archival corner
      drawBlindEmbossSeal(
        ctx,
        width - Math.max(44 * unit, padR * 0.55),
        height - Math.max(44 * unit, padB * 0.34),
        Math.max(18 * unit, 21 * unit),
        metadata.monogram || 'SM',
        semantic.isDarkSurface,
        unit
      );
      break;
    }

    // -------------------------------------------------------------------------
    // 05. MAGNUM CONTACT SHEET
    // -------------------------------------------------------------------------
    case 'magnum-contact-sheet': {
      const outerX = Math.max(28 * unit, width * 0.045);
      const outerBot = Math.max(68 * unit, height * 0.11);
      const plate = metadata.plateNumber?.trim() || '25A';
      const stock = filmStock || camera || 'TRIX 400 · KODAK SAFETY';

      // Top emulsion metadata inside dark strip
      drawFittedText(
        ctx,
        `${plate.toUpperCase()}   ▶   ${stock.toUpperCase()}`,
        clipX,
        clipY - 14 * unit,
        clipW,
        Math.max(8 * unit, basePx * 0.68),
        600,
        monoFont,
        '#D6D4CE',
        'left',
        unit
      );

      // Emulsion number bottom inside dark strip
      const bottomEdgeInfo = joinMetadataParts([
        exposureTriad,
        resolvedBrand ? CAMERA_BRANDS[resolvedBrand].shortLabel.toUpperCase() : null,
      ]);
      if (bottomEdgeInfo) {
        drawFittedText(
          ctx,
          bottomEdgeInfo,
          clipX + clipW,
          clipY + clipH + 15 * unit,
          clipW,
          Math.max(8 * unit, basePx * 0.68),
          500,
          monoFont,
          '#D99B43',
          'right',
          unit
        );
      }

      // Waxy vermilion chinagraph grease-pencil selection frame around photo
      drawChinagraphSelectionBox(ctx, clipX, clipY, clipW, clipH, accent, unit);

      // Margin note in white bottom gallery paper border
      const noteY = height - outerBot * 0.44;
      const whiteInk = '#1A1A18';
      const noteLeft = joinMetadataParts([
        location,
        dateStr,
        customNote,
      ], '  /  ');
      drawFittedText(
        ctx,
        noteLeft || metadata.photographerName,
        outerX,
        noteY,
        (width - outerX * 2) * 0.62,
        Math.max(10 * unit, basePx * 0.88),
        500,
        monoFont,
        whiteInk,
        'left',
        unit
      );
      drawCreditIfShown(
        c,
        width - outerX,
        noteY,
        (width - outerX * 2) * 0.35,
        'right',
        Math.max(9.5 * unit, basePx * 0.8),
        '#5C5C57',
        true
      );
      break;
    }

    // -------------------------------------------------------------------------
    // 06. 120 GATE & V-NOTCH
    // -------------------------------------------------------------------------
    case 'gate-120-vnotch': {
      // Hasselblad-style dual V-notches carved on left film gate edge
      drawHasselbladVNotches(ctx, clipX, clipY, clipH, unit, '#0B0B0B');

      // Soft-glow amber Contax/Mamiya 645 optical edge-code inside bottom dark gate
      const edgeText = joinMetadataParts(
        [
          camera,
          filmStock,
          focal,
          aperture,
          shutter,
          iso,
        ],
        '   '
      );
      if (edgeText) {
        ctx.save();
        ctx.shadowColor = accent;
        ctx.shadowBlur = 4 * unit;
        drawFittedText(
          ctx,
          edgeText.toUpperCase(),
          clipX,
          clipY + clipH + 19 * unit,
          clipW,
          Math.max(8.5 * unit, basePx * 0.72),
          500,
          monoFont,
          accent,
          'left',
          unit
        );
        ctx.restore();
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 07. 35MM REBATE & DX
    // -------------------------------------------------------------------------
    case 'rebate-35mm-dx': {
      const railH = Math.max(68 * unit, height * 0.135);
      const holeH = Math.max(16 * unit, railH * 0.28);
      drawFilmSprocketBand(
        ctx,
        clipX,
        0,
        clipW,
        height,
        12 * unit,
        height - holeH - 12 * unit,
        holeH,
        unit,
        '#ECEAE4'
      );

      // Optional half-frame diptych black divider
      if (frame.filmStripMode === 'diptych') {
        ctx.save();
        ctx.fillStyle = '#0A0A0A';
        ctx.fillRect(clipX + clipW / 2 - 6 * unit, clipY, 12 * unit, clipH);
        ctx.restore();
      }

      const emulsionColor = frame.accentColor || '#D99B43';
      const plate = metadata.plateNumber?.trim() || '14A';
      const topLabel = joinMetadataParts([
        `▲ ${plate.toUpperCase()}`,
        filmStock || 'KODAK 5074 / STILLMARK',
        camera,
      ], '     ');

      ctx.save();
      ctx.shadowColor = emulsionColor;
      ctx.shadowBlur = 3 * unit;
      drawFittedText(
        ctx,
        topLabel.toUpperCase(),
        clipX + 4 * unit,
        railH - 18 * unit,
        clipW - 8 * unit,
        Math.max(8.5 * unit, basePx * 0.74),
        600,
        monoFont,
        emulsionColor,
        'left',
        unit
      );

      const dxW = Math.max(66 * unit, clipW * 0.14);
      drawDxBarcode(
        ctx,
        clipX + 4 * unit,
        clipY + clipH + 11 * unit,
        dxW,
        12 * unit,
        `${iso ?? '400'}-${camera ?? 'SM'}`,
        emulsionColor
      );

      const botSpec = joinMetadataParts([
        exposureTriad,
        dateStr,
        metadata.showPhotographerCredit !== false ? metadata.photographerName : null,
      ], '   ');
      drawFittedText(
        ctx,
        botSpec.toUpperCase() || `${plate.toUpperCase()} · STILLMARK 35MM`,
        clipX + clipW - 4 * unit,
        clipY + clipH + 17 * unit,
        clipW - dxW - 24 * unit,
        Math.max(8.5 * unit, basePx * 0.74),
        500,
        monoFont,
        emulsionColor,
        'right',
        unit
      );
      ctx.restore();
      break;
    }

    // -------------------------------------------------------------------------
    // 08. E-6 LIGHTBOX SLIDE MOUNT
    // -------------------------------------------------------------------------
    case 'lightbox-slide-mount': {
      // Embossed registration corner ticks
      ctx.save();
      ctx.strokeStyle = semantic.dividerColor;
      ctx.lineWidth = Math.max(1, 1.1 * unit);
      const tickOff = 14 * unit;
      const tickLen = 10 * unit;
      for (const [cx, cy, dx, dy] of [
        [tickOff, tickOff, 1, 1],
        [width - tickOff, tickOff, -1, 1],
        [tickOff, height - tickOff, 1, -1],
        [width - tickOff, height - tickOff, -1, -1],
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx + tickLen * dx, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + tickLen * dy);
        ctx.stroke();
      }
      ctx.restore();

      const headerLeft = filmStock?.toUpperCase() || 'FUJICHROME TRANSPARENCY';
      const headerRight = camera ? camera.toUpperCase() : 'SLIDE PROCESS E-6';
      const topY = Math.max(24 * unit, clipY * 0.48);

      drawFittedText(
        ctx,
        headerLeft,
        clipX,
        topY,
        clipW * 0.56,
        basePx * 0.84,
        700,
        sansFont,
        accent,
        'left',
        unit
      );
      drawFittedText(
        ctx,
        headerRight,
        clipX + clipW,
        topY,
        clipW * 0.42,
        basePx * 0.78,
        600,
        monoFont,
        secondaryInk,
        'right',
        unit
      );

      const botY = clipY + clipH + Math.max(28 * unit, (height - (clipY + clipH)) * 0.52);
      const slideNo = metadata.plateNumber?.trim() || 'SLIDE #014';
      const botLeft = joinMetadataParts([slideNo.toUpperCase(), exposureTriad, dateStr], '  ·  ');
      drawFittedText(
        ctx,
        botLeft,
        clipX,
        botY,
        clipW * 0.68,
        basePx * 0.78,
        500,
        monoFont,
        primaryInk,
        'left',
        unit
      );
      drawCreditIfShown(c, clipX + clipW, botY, clipW * 0.3, 'right', basePx * 0.76, secondaryInk, true);
      break;
    }

    // -------------------------------------------------------------------------
    // 09. STREET 28MM SNAP
    // -------------------------------------------------------------------------
    case 'street-28mm-snap': {
      const stripY = clipY + clipH + Math.max(16 * unit, (height - (clipY + clipH)) * 0.5);
      drawCreditIfShown(c, clipX, stripY, clipW * 0.38, 'left', basePx * 0.76, secondaryInk, true);

      const snapLine = joinMetadataParts(
        [
          focal || '28MM',
          filmStock || 'SNAP 2.5M',
          aperture,
          shutter,
          iso,
        ],
        ' · '
      ).toUpperCase();

      ctx.save();
      ctx.font = `500 ${basePx * 0.76}px ${monoFont}`;
      const sw = Math.min(clipW * 0.56, ctx.measureText(snapLine).width);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(clipX + clipW - sw - 11 * unit, stripY, 2.8 * unit, 0, Math.PI * 2);
      ctx.fill();
      drawFittedText(
        ctx,
        snapLine,
        clipX + clipW,
        stripY,
        clipW * 0.56,
        basePx * 0.76,
        500,
        monoFont,
        primaryInk,
        'right',
        unit
      );
      ctx.restore();
      break;
    }

    // -------------------------------------------------------------------------
    // 10. DARKROOM SILVER PRINT
    // -------------------------------------------------------------------------
    case 'darkroom-silver-print': {
      // Crisp 1px carbon-black inner keyline inset outside the photo perimeter
      const inset = 4.5 * unit;
      ctx.save();
      ctx.strokeStyle = primaryInk;
      ctx.lineWidth = Math.max(1, 1.1 * unit);
      ctx.strokeRect(clipX - inset, clipY - inset, clipW + inset * 2, clipH + inset * 2);
      ctx.restore();

      const footTop = clipY + clipH;
      const cy = footTop + Math.max(36 * unit, (height - footTop) * 0.5);
      const labLine = joinMetadataParts([
        location,
        filmStock || 'SILVER GELATIN',
        customNote,
      ], '  —  ');
      const specLine = joinMetadataParts([camera, lens, focal, aperture, shutter, iso], '  /  ');

      drawFittedText(
        ctx,
        labLine.toUpperCase(),
        clipX,
        cy - 9 * unit,
        clipW * 0.72,
        basePx * 0.84,
        600,
        sansFont,
        primaryInk,
        'left',
        unit
      );
      if (specLine) {
        drawFittedText(
          ctx,
          specLine,
          clipX,
          cy + 9 * unit,
          clipW * 0.72,
          basePx * 0.74,
          400,
          monoFont,
          secondaryInk,
          'left',
          unit
        );
      }
      drawCreditIfShown(c, clipX + clipW, cy - 8 * unit, clipW * 0.26, 'right', basePx * 0.74, secondaryInk, true);
      if (dateStr) {
        drawFittedText(
          ctx,
          dateStr,
          clipX + clipW,
          cy + 9 * unit,
          clipW * 0.26,
          basePx * 0.72,
          400,
          monoFont,
          mutedInk,
          'right',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 11. ANAMORPHIC 2.39 SLATE
    // -------------------------------------------------------------------------
    case 'anamorphic-slate': {
      const botBarTop = clipY + clipH;
      const barH = Math.max(60 * unit, height - botBarTop);
      const cy = botBarTop + barH * 0.52;

      const cinemaTelemetry = joinMetadataParts(
        [
          '2.39:1',
          lens || 'ANAMORPHIC',
          metadata.kelvinNote?.trim() || '3200K',
          iso ? iso.replace(/^ISO\s+/i, 'EI ') : null,
          shutter,
          aperture,
        ],
        '  ·  '
      ).toUpperCase();

      ctx.save();
      ctx.font = `400 ${basePx * 0.76}px ${monoFont}`;
      const tw = Math.min(width * 0.82, ctx.measureText(cinemaTelemetry).width);
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(width / 2 - tw / 2 - 12 * unit, cy - 8 * unit, 2.8 * unit, 0, Math.PI * 2);
      ctx.fill();
      drawFittedText(
        ctx,
        cinemaTelemetry,
        width / 2,
        cy - 8 * unit,
        width * 0.82,
        basePx * 0.76,
        400,
        monoFont,
        '#BFBFBA',
        'center',
        unit
      );
      ctx.restore();

      const subRow = joinMetadataParts([
        camera?.toUpperCase(),
        metadata.showPhotographerCredit !== false ? metadata.photographerName?.toUpperCase() : null,
        location?.toUpperCase(),
      ], '   —   ');
      if (subRow) {
        drawFittedText(
          ctx,
          subRow,
          width / 2,
          cy + 12 * unit,
          width * 0.8,
          basePx * 0.68,
          500,
          sansFont,
          '#6E7075',
          'center',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 12. 800T NOCTURNE HALATION
    // -------------------------------------------------------------------------
    case 'nocturne-800t': {
      const footTop = clipY + clipH;
      const footH = Math.max(60 * unit, height - footTop);
      const cy = footTop + footH * 0.54;
      const colW = clipW / 3;

      // Subtle cool steel hairlines separating 3 columns
      ctx.save();
      ctx.strokeStyle = '#2A3B47';
      ctx.lineWidth = Math.max(1, 1 * unit);
      ctx.beginPath();
      ctx.moveTo(clipX, footTop + 10 * unit);
      ctx.lineTo(clipX + clipW, footTop + 10 * unit);
      ctx.moveTo(clipX + colW * 1.15, footTop + 18 * unit);
      ctx.lineTo(clipX + colW * 1.15, height - 18 * unit);
      ctx.moveTo(clipX + colW * 2.35, footTop + 18 * unit);
      ctx.lineTo(clipX + colW * 2.35, height - 18 * unit);
      ctx.stroke();
      ctx.restore();

      // Col 1: Camera + Lens
      drawFittedText(
        ctx,
        (camera || 'NOCTURNE STILL').toUpperCase(),
        clipX,
        cy - 8 * unit,
        colW * 1.08,
        basePx * 0.84,
        600,
        sansFont,
        primaryInk,
        'left',
        unit
      );
      if (lens || metadata.photographerName) {
        drawFittedText(
          ctx,
          (lens || metadata.photographerName).toUpperCase(),
          clipX,
          cy + 9 * unit,
          colW * 1.08,
          basePx * 0.7,
          400,
          monoFont,
          secondaryInk,
          'left',
          unit
        );
      }

      // Col 2: EI / 3200K / Shutter / Aperture
      const midCenter = clipX + colW * 1.75;
      const lineA = joinMetadataParts([
        iso ? iso.replace(/^ISO\s*/i, 'EI ') : 'EI 800',
        metadata.kelvinNote?.trim() || '3200K',
      ], '  ·  ');
      const lineB = joinMetadataParts([focal, aperture, shutter], '  ·  ');
      drawFittedText(ctx, lineA, midCenter, cy - 8 * unit, colW * 1.1, basePx * 0.82, 500, monoFont, primaryInk, 'center', unit);
      if (lineB) {
        drawFittedText(ctx, lineB, midCenter, cy + 9 * unit, colW * 1.1, basePx * 0.72, 400, monoFont, secondaryInk, 'center', unit);
      }

      // Col 3: Crimson halation 800T stock stamp
      const badgeX = clipX + clipW - 22 * unit;
      ctx.save();
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 8 * unit;
      ctx.beginPath();
      ctx.arc(badgeX, cy, 14 * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.max(7.5 * unit, 8.5 * unit)}px ${monoFont}`;
      ctx.textAlign = 'center';
      ctx.fillText((filmStock || '800T').slice(0, 5).toUpperCase(), badgeX, cy + 0.5 * unit);
      ctx.restore();
      break;
    }

    // -------------------------------------------------------------------------
    // 13. FROSTED GLASS CAPSULE
    // -------------------------------------------------------------------------
    case 'frosted-glass-pill': {
      const specText =
        joinMetadataParts([
          camera,
          focal,
          aperture,
          shutter,
          iso,
        ], '  ·  ') || metadata.photographerName;

      const fontPx = Math.max(10.5 * unit, basePx * 0.82);
      ctx.save();
      ctx.font = `500 ${fontPx}px ${sansFont}`;
      const textW = Math.min(clipW * 0.74, ctx.measureText(specText).width);
      const iconReserve = resolvedBrand ? 34 * unit : 0;
      const pillW = Math.min(clipW - 40 * unit, textW + iconReserve + 42 * unit);
      const pillH = Math.max(36 * unit, fontPx * 2.55);
      const pillX = metadata.alignment === 'left'
        ? clipX + 20 * unit
        : metadata.alignment === 'right'
        ? clipX + clipW - pillW - 20 * unit
        : clipX + (clipW - pillW) / 2;
      const pillY = clipY + clipH - pillH - 22 * unit;
      ctx.restore();

      drawFrostedGlassCapsule(ctx, pillX, pillY, pillW, pillH, canvas, unit);

      const innerLeft = pillX + 20 * unit;
      if (resolvedBrand) {
        drawOpticalBrandMark(
          ctx,
          resolvedBrand,
          brandLogoImage,
          'logo',
          innerLeft + 12 * unit,
          pillY + pillH / 2,
          14 * unit,
          '#FFFFFF',
          unit,
          26 * unit,
          16 * unit
        );
      }
      drawFittedText(
        ctx,
        specText,
        innerLeft + iconReserve,
        pillY + pillH / 2,
        pillW - iconReserve - 36 * unit,
        fontPx,
        500,
        sansFont,
        '#FFFFFF',
        'left',
        unit
      );
      break;
    }

    // -------------------------------------------------------------------------
    // 14. CHROMA STRIP COLOPHON
    // -------------------------------------------------------------------------
    case 'chroma-strip': {
      const palette = extractPaletteFromImage(image, state.templateId + ':' + image.src);
      const footTop = clipY + clipH;
      const footH = Math.max(54 * unit, height - footTop);
      const cy = footTop + footH * 0.52;

      const swatchSize = Math.max(18 * unit, Math.min(28 * unit, footH * 0.36));
      const swatchGap = Math.max(6 * unit, 8 * unit);

      // Left: 5 extracted color swatches + micro HEX label underneath
      palette.swatches.forEach((hex, idx) => {
        const sx = clipX + idx * (swatchSize + swatchGap);
        const sy = cy - swatchSize * 0.58;
        ctx.save();
        ctx.fillStyle = hex;
        ctx.fillRect(sx, sy, swatchSize, swatchSize);
        ctx.strokeStyle = semantic.dividerColor;
        ctx.lineWidth = Math.max(0.75, 0.8 * unit);
        ctx.strokeRect(sx, sy, swatchSize, swatchSize);
        ctx.restore();

        drawFittedText(
          ctx,
          hex,
          sx + swatchSize / 2,
          sy + swatchSize + 9 * unit,
          swatchSize + swatchGap,
          Math.max(5.5 * unit, 6.2 * unit),
          500,
          monoFont,
          mutedInk,
          'center',
          unit
        );
      });

      const stripTotalW = palette.swatches.length * (swatchSize + swatchGap);
      const maxRightW = Math.max(80 * unit, clipW - stripTotalW - 18 * unit);

      // Right: Camera + Lens + Exposure
      const line1 = joinMetadataParts([camera, lens], ' · ') || metadata.photographerName;
      drawFittedText(
        ctx,
        line1,
        clipX + clipW,
        cy - 8 * unit,
        maxRightW,
        basePx * 0.86,
        600,
        sansFont,
        primaryInk,
        'right',
        unit
      );
      if (exposureTriad) {
        drawFittedText(
          ctx,
          exposureTriad,
          clipX + clipW,
          cy + 9 * unit,
          maxRightW,
          basePx * 0.76,
          400,
          monoFont,
          secondaryInk,
          'right',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 15. QUARTZ '94 IMPRINT
    // -------------------------------------------------------------------------
    case 'quartz-94-imprint': {
      const quartzStr = formatQuartzDate(dateStr) || "'26 12 01";
      const ledColor = frame.quartzColor || frame.accentColor || '#FFB43C';
      const insetX = Math.max(24 * unit, width * 0.042);
      const insetY = Math.max(24 * unit, height * 0.045);
      // Scale digit height cleanly so entire date width stays near ~18-22% width (height ~4% width)
      const digitH = Math.max(22 * unit, width * 0.038);

      drawProceduralQuartzDate(
        ctx,
        quartzStr,
        clipX + clipW - insetX,
        clipY + clipH - insetY,
        digitH,
        ledColor,
        unit
      );

      // Subtle optional corner micro-spec on opposite bottom-left corner
      const microLeft = joinMetadataParts([
        metadata.showCameraBadge ? camera : null,
        focal,
        aperture,
      ], ' · ');
      if (microLeft) {
        drawFittedText(
          ctx,
          microLeft.toUpperCase(),
          clipX + insetX,
          clipY + clipH - insetY - digitH * 0.35,
          clipW * 0.45,
          Math.max(8.5 * unit, basePx * 0.7),
          500,
          monoFont,
          'rgba(255,255,255,0.68)',
          'left',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 16. STEIDL GREY VISUAL DIARY
    // -------------------------------------------------------------------------
    case 'steidl-diary': {
      const footTop = clipY + clipH + Math.max(22 * unit, (height - (clipY + clipH)) * 0.26);
      const diaryLine1 = joinMetadataParts([location, dateStr], '   /   ') || metadata.photographerName;
      const diaryLine2 = joinMetadataParts([camera, filmStock, exposureTriad], ' · ');
      const diaryLine3 = customNote;

      // Subtle staggered typewriter offsets for hand-typed Steidl book authenticity
      drawFittedText(
        ctx,
        diaryLine1.toUpperCase(),
        clipX,
        footTop,
        clipW * 0.78,
        basePx * 0.9,
        700,
        monoFont,
        primaryInk,
        'left',
        unit
      );
      if (diaryLine2) {
        drawFittedText(
          ctx,
          diaryLine2.toUpperCase(),
          clipX + 10 * unit,
          footTop + 18 * unit,
          clipW * 0.84,
          basePx * 0.76,
          400,
          monoFont,
          secondaryInk,
          'left',
          unit
        );
      }
      if (diaryLine3) {
        drawFittedText(
          ctx,
          diaryLine3.toUpperCase(),
          clipX + 4 * unit,
          footTop + 35 * unit,
          clipW * 0.85,
          basePx * 0.74,
          400,
          monoFont,
          secondaryInk,
          'left',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 17. BRUTALIST PROOF GRID
    // -------------------------------------------------------------------------
    case 'brutalist-proof-grid': {
      const tableTop = clipY + clipH;
      const tableH = Math.max(76 * unit, height - tableTop - clipY);
      const ruleColor = semantic.isDarkSurface ? '#EAEAE6' : '#0E0E0E';
      const lineW = Math.max(1.5, 1.8 * unit);

      const cells: Array<{ idx: string; label: string; value: string; accentIdx?: boolean }> = [
        {
          idx: '01',
          label: 'CAMERA / LENS',
          value: joinMetadataParts([camera, lens], ' · ') || 'SYSTEM UNKNOWN',
        },
        {
          idx: '02',
          label: 'OPTICS',
          value: joinMetadataParts([focal, aperture], ' · ') || normalizeHookedAperture('ƒ/—') || '—',
        },
        {
          idx: '03',
          label: 'EXPOSURE',
          value: joinMetadataParts([shutter, iso, ev], ' · ') || 'MANUAL',
        },
        {
          idx: '04',
          label: 'CREDIT / DATE',
          value:
            joinMetadataParts([
              location || (metadata.showPhotographerCredit !== false ? metadata.photographerName : null),
              dateStr,
            ], ' · ') || metadata.photographerName,
          accentIdx: true,
        },
      ];

      // 2x2 Swiss Grid Table below photograph
      const cols = 2;
      const rows = 2;
      const cellW = clipW / cols;
      const cellH = tableH / rows;

      ctx.save();
      ctx.strokeStyle = ruleColor;
      ctx.lineWidth = lineW;
      ctx.strokeRect(clipX - 0.5, tableTop - 0.5, clipW + 1, tableH + 1);

      ctx.beginPath();
      ctx.moveTo(clipX + cellW, tableTop);
      ctx.lineTo(clipX + cellW, tableTop + tableH);
      ctx.moveTo(clipX, tableTop + cellH);
      ctx.lineTo(clipX + clipW, tableTop + cellH);
      ctx.stroke();

      cells.forEach((cell, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = clipX + col * cellW + 12 * unit;
        const cy = tableTop + row * cellH;
        const maxCellTextW = cellW - 24 * unit;

        drawFittedText(
          ctx,
          `${cell.idx}  ${cell.label}`,
          cx,
          cy + cellH * 0.34,
          maxCellTextW,
          Math.max(7.5 * unit, basePx * 0.62),
          700,
          sansFont,
          cell.accentIdx ? accent : mutedInk,
          'left',
          unit
        );
        drawFittedText(
          ctx,
          cell.value.toUpperCase(),
          cx,
          cy + cellH * 0.68,
          maxCellTextW,
          Math.max(8.5 * unit, basePx * 0.78),
          500,
          monoFont,
          primaryInk,
          'left',
          unit
        );
      });
      ctx.restore();
      break;
    }

    // -------------------------------------------------------------------------
    // 18. APARTAMENTO ZINE COVER
    // -------------------------------------------------------------------------
    case 'apartamento-zine': {
      const mastheadY = clipY * 0.54;
      const zineTitle = (
        customNote ||
        location ||
        camera ||
        metadata.photographerName ||
        'stillmark issue'
      )
        .trim()
        .toLowerCase();

      drawFittedText(
        ctx,
        zineTitle,
        clipX,
        mastheadY,
        clipW,
        Math.max(26 * unit, basePx * 2.5),
        400,
        serifFont,
        primaryInk,
        'left',
        unit
      );

      const footY = clipY + clipH + Math.max(24 * unit, (height - (clipY + clipH)) * 0.5);
      const leftCredit = joinMetadataParts([camera, exposureTriad], '  ·  ');
      const rightCredit = joinMetadataParts([location, dateStr, metadata.secondaryCredit], '  ·  ');

      drawFittedText(
        ctx,
        (leftCredit || metadata.photographerName).toUpperCase(),
        clipX,
        footY,
        clipW * 0.6,
        basePx * 0.78,
        600,
        sansFont,
        accent,
        'left',
        unit
      );
      if (rightCredit) {
        drawFittedText(
          ctx,
          rightCredit.toUpperCase(),
          clipX + clipW,
          footY,
          clipW * 0.38,
          basePx * 0.74,
          500,
          sansFont,
          secondaryInk,
          'right',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 19. WASHI & HANKO CHOP
    // -------------------------------------------------------------------------
    case 'washi-hanko': {
      const railX = clipX + clipW + Math.max(26 * unit, frame.innerGap * unit);
      const railCenterX = railX + Math.max(30 * unit, (width - railX - padR) * 0.5);

      // Vertical rule beside right rail
      ctx.save();
      ctx.strokeStyle = semantic.dividerColor;
      ctx.lineWidth = Math.max(0.8, 1 * unit);
      ctx.setLineDash([4 * unit, 3 * unit]);
      ctx.beginPath();
      ctx.moveTo(railX - 8 * unit, clipY);
      ctx.lineTo(railX - 8 * unit, clipY + clipH - 46 * unit);
      ctx.stroke();
      ctx.restore();

      const vertSpec =
        joinMetadataParts([
          camera,
          focal,
          aperture,
          shutter,
          location,
        ], '  ·  ') || metadata.photographerName;

      // 90-degree vertical writing flow down the rail
      ctx.save();
      ctx.translate(railCenterX, clipY + 8 * unit);
      ctx.rotate(Math.PI / 2);
      drawFittedText(
        ctx,
        vertSpec,
        0,
        0,
        Math.max(80 * unit, clipH - 70 * unit),
        basePx * 0.82,
        400,
        monoFont,
        primaryInk,
        'left',
        unit
      );
      ctx.restore();

      // Secondary subtle photographer column if room
      if (metadata.showPhotographerCredit !== false && metadata.photographerName) {
        ctx.save();
        ctx.translate(railCenterX - 18 * unit, clipY + 8 * unit);
        ctx.rotate(Math.PI / 2);
        drawFittedText(
          ctx,
          metadata.photographerName,
          0,
          0,
          Math.max(80 * unit, clipH - 70 * unit),
          basePx * 0.72,
          400,
          serifFont,
          mutedInk,
          'left',
          unit
        );
        ctx.restore();
      }

      // Square vermilion hanko seal anchored cleanly at bottom-right of rail
      const sealSize = Math.max(28 * unit, 34 * unit);
      drawHankoChopSeal(
        ctx,
        railCenterX,
        clipY + clipH - sealSize * 0.55,
        sealSize,
        metadata.hankoText || metadata.monogram || '静印',
        accent
      );
      break;
    }

    // -------------------------------------------------------------------------
    // 20. MACK SILENCE INSET
    // -------------------------------------------------------------------------
    case 'mack-silence': {
      // Hair-thin 0.5px archival keyline around image perimeter
      ctx.save();
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = Math.max(0.6, 0.7 * unit);
      ctx.strokeRect(clipX, clipY, clipW, clipH);
      ctx.restore();

      const line = joinMetadataParts([
        customNote || location || metadata.photographerName,
        focal,
        getYearOrDate(exif, state),
      ], '  ·  ');
      drawFittedText(
        ctx,
        line,
        width / 2,
        height - Math.max(30 * unit, height * 0.055),
        width * 0.75,
        Math.max(9.5 * unit, basePx * 0.76),
        400,
        activeFont,
        mutedInk,
        'center',
        unit
      );
      break;
    }

    // -------------------------------------------------------------------------
    // 21. LENS BARREL SPEC SHEET
    // -------------------------------------------------------------------------
    case 'lens-barrel-spec': {
      const footTop = clipY + clipH;
      const footH = Math.max(66 * unit, height - footTop);
      const rulerY = footTop + footH * 0.52;

      // Top zone above focus-scale ruler: Optically normalized Brand Mark + Lens Model
      const topRowY = footTop + footH * 0.24;
      let textStartX = clipX;
      if (resolvedBrand) {
        const bw = drawOpticalBrandMark(
          ctx,
          resolvedBrand,
          brandLogoImage,
          frame.brandDisplayMode ?? 'logo',
          clipX + 26 * unit,
          topRowY,
          brandSizePx * 0.82,
          primaryInk,
          unit,
          56 * unit,
          18 * unit
        );
        textStartX += Math.max(36 * unit, bw + 16 * unit);
      }

      drawFittedText(
        ctx,
        (lens || camera || 'PRIME OPTICS').toUpperCase(),
        textStartX,
        topRowY,
        clipX + clipW - textStartX - clipW * 0.28,
        basePx * 0.88,
        600,
        sansFont,
        primaryInk,
        'left',
        unit
      );
      if (camera && lens) {
        drawFittedText(
          ctx,
          camera.toUpperCase(),
          clipX + clipW,
          topRowY,
          clipW * 0.26,
          basePx * 0.74,
          400,
          monoFont,
          secondaryInk,
          'right',
          unit
        );
      }

      // Calibrated focal-length scale bar with crimson index triangle
      drawLensFocusScaleBar(
        ctx,
        clipX,
        rulerY,
        clipW,
        focal,
        primaryInk,
        mutedInk,
        accent,
        unit
      );

      // Bottom zone below ruler: Exposure telemetry + EV
      const botRowY = footTop + footH * 0.8;
      const fullSpecs = joinMetadataParts([focal, aperture, shutter, iso, ev], '   ·   ');
      drawFittedText(
        ctx,
        fullSpecs || metadata.photographerName,
        clipX,
        botRowY,
        clipW * 0.7,
        basePx * 0.8,
        500,
        monoFont,
        primaryInk,
        'left',
        unit
      );
      drawCreditIfShown(c, clipX + clipW, botRowY, clipW * 0.28, 'right', basePx * 0.72, secondaryInk, true);
      break;
    }

    // -------------------------------------------------------------------------
    // 22. GEO-TELEMETRY OVERVIEW
    // -------------------------------------------------------------------------
    case 'geo-telemetry': {
      const footTop = clipY + clipH;
      const footH = Math.max(54 * unit, height - footTop);
      const cy = footTop + footH * 0.54;

      // Crosshair glyph on far left
      const crossR = Math.max(9 * unit, 10 * unit);
      drawGeoCrosshair(ctx, clipX + crossR, cy, crossR, accent, unit);

      const dmsStr = exif.gps
        ? getRawOrOverride('location', exif, state, 'dms')
        : null;
      const leftPrimary = dmsStr || location || customNote || 'FIELD TELEMETRY';
      const leftSub = joinMetadataParts([
        dmsStr && metadata.locationLabel.trim() ? metadata.locationLabel.trim() : null,
        dateStr,
      ], ' · ');

      drawFittedText(
        ctx,
        leftPrimary,
        clipX + crossR * 2 + 12 * unit,
        leftSub ? cy - 8 * unit : cy,
        clipW * 0.52,
        basePx * 0.82,
        600,
        monoFont,
        accent,
        'left',
        unit
      );
      if (leftSub) {
        drawFittedText(
          ctx,
          leftSub.toUpperCase(),
          clipX + crossR * 2 + 12 * unit,
          cy + 9 * unit,
          clipW * 0.52,
          basePx * 0.7,
          500,
          sansFont,
          secondaryInk,
          'left',
          unit
        );
      }

      // Bottom-right: Camera + Focal + Exposure
      drawFittedText(
        ctx,
        joinMetadataParts([camera, focal], ' · ') || metadata.photographerName,
        clipX + clipW,
        cy - 8 * unit,
        clipW * 0.38,
        basePx * 0.8,
        600,
        sansFont,
        primaryInk,
        'right',
        unit
      );
      if (exposureTriad) {
        drawFittedText(
          ctx,
          exposureTriad,
          clipX + clipW,
          cy + 9 * unit,
          clipW * 0.38,
          basePx * 0.74,
          400,
          monoFont,
          secondaryInk,
          'right',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 23. SIDE-RAIL EXHIBITION PLAQUE
    // -------------------------------------------------------------------------
    case 'side-rail-plaque': {
      const colX = clipX + clipW + Math.max(16 * unit, frame.innerGap * unit);
      const colW = Math.max(68 * unit, width - colX - padR);

      // 1px vertical exhibition divider hairline
      ctx.save();
      ctx.strokeStyle = semantic.dividerColor;
      ctx.lineWidth = Math.max(1, 1 * unit);
      ctx.beginPath();
      ctx.moveTo(colX - 8 * unit, clipY);
      ctx.lineTo(colX - 8 * unit, clipY + clipH);
      ctx.stroke();
      ctx.restore();

      // Top-aligned Artist / Title
      if (metadata.showPhotographerCredit !== false) {
        drawFittedText(
          ctx,
          metadata.photographerName.toUpperCase(),
          colX,
          clipY + 12 * unit,
          colW,
          basePx * 0.82,
          600,
          sansFont,
          primaryInk,
          'left',
          unit
        );
      }
      const subTop = customNote || location || dateStr;
      if (subTop) {
        drawFittedText(
          ctx,
          subTop,
          colX,
          clipY + 29 * unit,
          colW,
          basePx * 0.74,
          400,
          sansFont,
          secondaryInk,
          'left',
          unit
        );
      }

      // 90-degree rotated technical specs running along vertical middle gutter
      const vertLine = joinMetadataParts([camera, lens, dateStr], ' · ');
      if (vertLine) {
        ctx.save();
        ctx.translate(colX + 6 * unit, clipY + clipH * 0.25);
        ctx.rotate(Math.PI / 2);
        drawFittedText(
          ctx,
          vertLine,
          0,
          0,
          clipH * 0.34,
          basePx * 0.68,
          400,
          monoFont,
          mutedInk,
          'left',
          unit
        );
        ctx.restore();
      }

      // Bottom-aligned Brand Mark + stacked Aperture / Shutter / ISO + crimson pip
      const specs = [focal, aperture, shutter, iso].filter((s): s is string => Boolean(s));
      const specBaseY = clipY + clipH - Math.max(16 * unit, specs.length * 16 * unit);

      if (resolvedBrand) {
        drawOpticalBrandMark(
          ctx,
          resolvedBrand,
          brandLogoImage,
          frame.brandDisplayMode ?? 'logo',
          colX + Math.min(28 * unit, colW * 0.35),
          specBaseY - 26 * unit,
          brandSizePx * 0.82,
          primaryInk,
          unit,
          colW * 0.8,
          20 * unit
        );
      }

      specs.forEach((sp, i) => {
        drawFittedText(
          ctx,
          sp,
          colX,
          specBaseY + i * 16 * unit,
          colW - 10 * unit,
          basePx * 0.74,
          500,
          monoFont,
          primaryInk,
          'left',
          unit
        );
      });

      ctx.save();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(colX + 4 * unit, clipY + clipH - 3 * unit, 2.8 * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    // -------------------------------------------------------------------------
    // 24. OVERPRINT KINETIC EDGE
    // -------------------------------------------------------------------------
    case 'overprint-kinetic': {
      const inset = Math.max(24 * unit, clipW * 0.042);
      const stepLines = [
        camera ? `↗ ${camera.toUpperCase()}` : `↗ ${metadata.photographerName.toUpperCase()}`,
        lens?.toUpperCase() || null,
        focal ? `FOCAL ${focal.toUpperCase()}` : null,
        aperture || null,
        joinMetadataParts([shutter, iso], ' · ')?.toUpperCase() || null,
        location?.toUpperCase() || dateStr?.toUpperCase() || null,
      ].filter((s): s is string => Boolean(s));

      ctx.save();
      const fontPx = Math.max(13 * unit, basePx * 1.15);
      const lineStep = fontPx * 1.68;

      stepLines.forEach((line, idx) => {
        const indent = idx * 14 * unit;
        const x = clipX + inset + indent;
        const y = clipY + inset + idx * lineStep;

        // Crisp translucent ink backing prevents mid-grey muddiness over skies/walls
        ctx.font = `700 ${fontPx}px ${monoFont}`;
        const tw = Math.min(clipW - inset * 2 - indent, ctx.measureText(line).width);
        ctx.fillStyle = 'rgba(13, 13, 13, 0.72)';
        ctx.fillRect(x - 5 * unit, y - fontPx * 0.62, tw + 10 * unit, fontPx * 1.24);

        drawFittedText(
          ctx,
          line,
          x,
          y,
          clipW - inset * 2 - indent,
          fontPx,
          700,
          monoFont,
          '#FFFFFF',
          'left',
          unit
        );

        // Highlight electric cobalt/red underline on key optical line
        if (idx === 1 || idx === 3) {
          ctx.fillStyle = accent;
          ctx.fillRect(x - 5 * unit, y + fontPx * 0.56, tw + 10 * unit, Math.max(2.2 * unit, 2.5 * unit));
        }
      });

      if (metadata.showPhotographerCredit !== false && metadata.photographerName) {
        drawFittedText(
          ctx,
          metadata.photographerName.toUpperCase(),
          clipX + clipW - inset,
          clipY + clipH - inset,
          clipW * 0.5,
          basePx * 0.85,
          600,
          sansFont,
          '#FFFFFF',
          'right',
          unit
        );
      }
      ctx.restore();
      break;
    }

    // -------------------------------------------------------------------------
    // PURE OPTICAL MAT (VSCO / iPhotography White Border Theory)
    // -------------------------------------------------------------------------
    case 'pure-optical-mat': {
      // Zero text/logo noise by default — relies purely on simultaneous brightness contrast
      break;
    }

    // -------------------------------------------------------------------------
    // PORTRAIT INSTANT POLAROID (Prestel / Classic Instant Print)
    // -------------------------------------------------------------------------
    case 'instant-polaroid': {
      // Subtle inner aperture bevel around the emulsion window
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
      ctx.lineWidth = Math.max(1, 1.2 * unit);
      ctx.strokeRect(clipX - 0.5, clipY - 0.5, clipW + 1, clipH + 1);
      ctx.restore();

      const chinTop = clipY + clipH;
      const chinH = Math.max(70 * unit, height - chinTop);
      const cy = chinTop + chinH * 0.46;

      const caption = customNote || location || metadata.photographerName;
      drawFittedText(
        ctx,
        caption,
        width / 2,
        cy - 8 * unit,
        clipW * 0.88,
        Math.max(16 * unit, basePx * 1.38),
        400,
        serifFont,
        primaryInk,
        'center',
        unit
      );

      const subFoot = joinMetadataParts([
        camera,
        dateStr,
        customNote || location ? metadata.photographerName : null,
      ], '  ·  ');
      if (subFoot) {
        drawFittedText(
          ctx,
          subFoot,
          width / 2,
          cy + 16 * unit,
          clipW * 0.85,
          Math.max(8.5 * unit, basePx * 0.72),
          400,
          monoFont,
          secondaryInk,
          'center',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 25. CIRCULAR APERTURE SEAL & RIBBON (+ Seamless 2-Slide Preview)
    // -------------------------------------------------------------------------
    case 'circular-aperture-seal': {
      // Optional center seam preview indicator for 2-slide seamless carousel mode (never exported)
      if (frame.carouselMode && !c.isExport) {
        ctx.save();
        ctx.strokeStyle = 'rgba(200, 50, 40, 0.45)';
        ctx.lineWidth = Math.max(1, 1.2 * unit);
        ctx.setLineDash([6 * unit, 5 * unit]);
        ctx.beginPath();
        ctx.moveTo(width / 2, 0);
        ctx.lineTo(width / 2, height);
        ctx.stroke();
        ctx.setLineDash([]);
        drawFittedText(
          ctx,
          'SLIDE 1 | SLIDE 2',
          width / 2,
          14 * unit,
          140 * unit,
          Math.max(8 * unit, 9 * unit),
          600,
          monoFont,
          accent,
          'center',
          unit
        );
        ctx.restore();
      }

      const footTop = clipY + clipH;
      const footH = Math.max(60 * unit, height - footTop);
      const sealRadius = Math.max(32 * unit, Math.min(46 * unit, footH * 0.48));
      const sealCx = clipX + clipW - sealRadius - 6 * unit;
      const sealCy = footTop + footH * 0.5;

      const year = getYearOrDate(exif, state) || '';
      const ringText = joinMetadataParts([camera, focal, aperture, year], ' · ');

      drawCircularApertureSeal(
        ctx,
        sealCx,
        sealCy,
        sealRadius,
        ringText,
        metadata.monogram || 'SM',
        primaryInk,
        accent,
        unit
      );

      // Left archival caption beside seal
      const leftMaxW = Math.max(80 * unit, sealCx - sealRadius - clipX - 24 * unit);
      const caption1 =
        (metadata.showPhotographerCredit !== false ? metadata.photographerName : null) ||
        camera ||
        'STILLMARK ARCHIVE';
      const caption2 = joinMetadataParts([lens, exposureTriad, location], ' · ');

      drawFittedText(
        ctx,
        caption1,
        clipX,
        caption2 ? sealCy - 9 * unit : sealCy,
        leftMaxW,
        basePx * 0.96,
        600,
        sansFont,
        primaryInk,
        'left',
        unit
      );
      if (caption2) {
        drawFittedText(
          ctx,
          caption2,
          clipX,
          sealCy + 10 * unit,
          leftMaxW,
          basePx * 0.78,
          400,
          monoFont,
          secondaryInk,
          'left',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 28. SPROCKET ROCKET 1:3 BLEED (Ref #31)
    // -------------------------------------------------------------------------
    case 'sprocket-rocket-bleed': {
      // Subtle translucent dark film-edge scrim along top & bottom perforation rails
      const railH = Math.max(52 * unit, height * 0.115);
      const topGrad = ctx.createLinearGradient(0, 0, 0, railH);
      topGrad.addColorStop(0, 'rgba(8, 8, 8, 0.58)');
      topGrad.addColorStop(1, 'rgba(8, 8, 8, 0)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, width, railH);

      const botGrad = ctx.createLinearGradient(0, height - railH, 0, height);
      botGrad.addColorStop(0, 'rgba(8, 8, 8, 0)');
      botGrad.addColorStop(1, 'rgba(8, 8, 8, 0.68)');
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, height - railH, width, railH);

      // Punch authentic rounded-rectangle sprocket holes directly across the exposed image
      const holeH = Math.max(18 * unit, height * 0.032);
      const bandTopY = Math.max(10 * unit, railH * 0.22);
      const bandBotY = height - bandTopY - holeH;
      drawFilmSprocketBand(
        ctx,
        18 * unit,
        0,
        width - 36 * unit,
        height,
        bandTopY,
        bandBotY,
        holeH,
        unit,
        '#F5F3EE'
      );

      // Glowing amber C-41 emulsion edge code tucked just inside the bottom sprocket rail
      const edgeText = joinMetadataParts(
        ['135-36', filmStock || camera || 'SPROCKET', exposureTriad],
        '  ·  '
      );
      if (edgeText) {
        ctx.save();
        ctx.shadowColor = 'rgba(217, 138, 50, 0.55)';
        ctx.shadowBlur = 4 * unit;
        drawFittedText(
          ctx,
          edgeText.toUpperCase(),
          width * 0.5,
          bandBotY - 12 * unit,
          width - 64 * unit,
          Math.max(9.5 * unit, basePx * 0.72),
          600,
          monoFont,
          '#E8A84C',
          'center',
          unit
        );
        ctx.restore();
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 29. KODAK BOX SPEC STRIP (Ref #25)
    // -------------------------------------------------------------------------
    case 'kodak-box-strip': {
      const railW = Math.max(108 * unit, width * 0.145);
      const railX = c.padL;
      const railY = c.padT;
      const railH = Math.max(80, clipH);
      const railCx = railX + railW / 2;

      // Top crimson badge: format / stock code
      drawFittedText(
        ctx,
        '135 · 36',
        railCx,
        railY + railH * 0.07,
        railW - 14 * unit,
        Math.max(10 * unit, basePx * 0.8),
        700,
        monoFont,
        '#FFFFFF',
        'center',
        unit
      );

      // Vertically stacked all-caps manufacturer stamp in the yellow field
      const stackLabel = (filmStock || camera || 'STILLMARK').toUpperCase().slice(0, 12);
      ctx.save();
      ctx.translate(railCx, railY + railH * 0.49);
      ctx.rotate(-Math.PI / 2);
      drawFittedText(
        ctx,
        stackLabel,
        0,
        0,
        railH * 0.54,
        Math.max(14 * unit, basePx * 1.25),
        800,
        sansFont,
        '#111111',
        'center',
        unit
      );
      ctx.restore();

      // Bottom carbon black spec block: ISO / aperture
      const bottomBadge = iso || aperture || 'ISO 400';
      drawFittedText(
        ctx,
        bottomBadge.toUpperCase(),
        railCx,
        railY + railH * 0.92,
        railW - 14 * unit,
        Math.max(10 * unit, basePx * 0.78),
        700,
        monoFont,
        '#FFB81C',
        'center',
        unit
      );

      // Right bottom margin beneath photo: crisp Graphik-style telemetry
      const footY = clipY + clipH + Math.max(24 * unit, (height - (clipY + clipH)) * 0.5);
      const specLine = joinMetadataParts([camera, lens, exposureTriad, dateStr], '  |  ');
      if (specLine) {
        drawFittedText(
          ctx,
          specLine,
          clipX,
          footY,
          clipW,
          basePx * 0.78,
          600,
          monoFont,
          primaryInk,
          'left',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 30. ARCHIVAL PRINT PROVENANCE (Ref #44)
    // -------------------------------------------------------------------------
    case 'magnum-provenance': {
      const footerTop = clipY + clipH;
      const footerH = Math.max(110 * unit, height - footerTop);
      const rowY = footerTop + footerH * 0.48;

      // Layer 1 (Left): Debossed / relief archival title + edition
      const leftTitle = (customNote || camera || 'UNTITLED PLATE').toUpperCase();
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = `600 ${Math.round(basePx * 0.9)}px ${sansFont}`;
      ctx.textAlign = 'left';
      ctx.fillText(leftTitle, clipX + 1 * unit, rowY - 12 * unit + 1 * unit);
      ctx.restore();

      drawFittedText(
        ctx,
        leftTitle,
        clipX,
        rowY - 12 * unit,
        clipW * 0.36,
        basePx * 0.9,
        600,
        sansFont,
        '#9A968E',
        'left',
        unit
      );
      drawFittedText(
        ctx,
        joinMetadataParts(['EDITION 01 / 25', lens], ' · ') || 'ARCHIVE EDITION',
        clipX,
        rowY + 11 * unit,
        clipW * 0.36,
        basePx * 0.72,
        500,
        monoFont,
        secondaryInk,
        'left',
        unit
      );

      // Layer 2 (Center): Utilitarian rubber-stamp ARCHIVE PRINT badge
      const stampW = Math.max(122 * unit, clipW * 0.22);
      const stampH = Math.max(36 * unit, 36 * unit);
      const stampCx = clipX + clipW * 0.5;
      ctx.save();
      ctx.translate(stampCx, rowY);
      ctx.rotate(-0.035);
      ctx.strokeStyle = '#C83228';
      ctx.lineWidth = Math.max(1.4, 1.8 * unit);
      ctx.strokeRect(-stampW / 2, -stampH / 2, stampW, stampH);
      ctx.strokeRect(-stampW / 2 + 3 * unit, -stampH / 2 + 3 * unit, stampW - 6 * unit, stampH - 6 * unit);
      drawFittedText(
        ctx,
        'STILLMARK ARCHIVE',
        0,
        -4 * unit,
        stampW - 14 * unit,
        basePx * 0.66,
        700,
        monoFont,
        '#C83228',
        'center',
        unit
      );
      drawFittedText(
        ctx,
        dateStr || 'SILVER GELATIN',
        0,
        8 * unit,
        stampW - 14 * unit,
        basePx * 0.56,
        600,
        monoFont,
        '#C83228',
        'center',
        unit
      );
      ctx.restore();

      // Layer 3 (Right): Italic serif signature + exposure footnote
      const sigName =
        metadata.showPhotographerCredit !== false && metadata.photographerName
          ? metadata.photographerName
          : 'Shot by STILLMARK';
      drawFittedText(
        ctx,
        sigName,
        clipX + clipW,
        rowY - 10 * unit,
        clipW * 0.34,
        basePx * 1.05,
        400,
        `italic ${serifFont}`,
        primaryInk,
        'right',
        unit
      );
      if (exposureTriad) {
        drawFittedText(
          ctx,
          exposureTriad,
          clipX + clipW,
          rowY + 12 * unit,
          clipW * 0.34,
          basePx * 0.7,
          400,
          monoFont,
          secondaryInk,
          'right',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 31. FOAM BOXED-TAG SPREAD (Ref #18)
    // -------------------------------------------------------------------------
    case 'foam-boxed-spread': {
      // Top modular row of hairline-boxed monospaced EXIF tags
      const tags = [focal, aperture, shutter, iso].filter(Boolean) as string[];
      const boxY = Math.max(16 * unit, clipY * 0.32);
      const boxH = Math.max(24 * unit, clipY * 0.48);
      let cursorX = clipX;
      const borderCol = semantic.isDarkSurface ? '#E5E5E5' : '#0E0E0E';

      for (const tag of tags) {
        const label = tag.toUpperCase();
        const estW = Math.max(54 * unit, label.length * 8.5 * unit + 18 * unit);
        if (cursorX + estW > clipX + clipW) break;
        ctx.save();
        ctx.strokeStyle = borderCol;
        ctx.lineWidth = Math.max(1, 1.2 * unit);
        ctx.strokeRect(cursorX, boxY, estW, boxH);
        drawFittedText(
          ctx,
          label,
          cursorX + estW / 2,
          boxY + boxH / 2,
          estW - 10 * unit,
          basePx * 0.72,
          600,
          monoFont,
          primaryInk,
          'center',
          unit
        );
        ctx.restore();
        cursorX += estW + 8 * unit;
      }

      // 90-degree rotated vertical edge tag along the left margin
      const edgeTag = joinMetadataParts([camera, lens, dateStr], '  /  ');
      if (edgeTag) {
        ctx.save();
        ctx.translate(Math.max(18 * unit, clipX * 0.48), clipY + clipH);
        ctx.rotate(-Math.PI / 2);
        drawFittedText(
          ctx,
          edgeTag.toUpperCase(),
          0,
          0,
          clipH,
          basePx * 0.72,
          500,
          monoFont,
          secondaryInk,
          'left',
          unit
        );
        ctx.restore();
      }

      // Bottom-right quiet credit
      const footY = clipY + clipH + Math.max(18 * unit, (height - (clipY + clipH)) * 0.5);
      const credit =
        metadata.showPhotographerCredit !== false && metadata.photographerName
          ? metadata.photographerName
          : 'FOAM ARCHIVE EDITION';
      drawFittedText(
        ctx,
        credit.toUpperCase(),
        clipX + clipW,
        footY,
        clipW,
        basePx * 0.72,
        600,
        sansFont,
        primaryInk,
        'right',
        unit
      );
      break;
    }

    // -------------------------------------------------------------------------
    // 32. HELIONS EDGE COLOPHON (Ref #42)
    // -------------------------------------------------------------------------
    case 'helions-colophon': {
      const footerTop = clipY + clipH;
      const footerH = Math.max(84 * unit, height - footerTop);
      const cy = footerTop + footerH * 0.52;

      // Geometric 'H'-style film-strip colophon glyph on bottom-left
      const glyphW = 24 * unit;
      const glyphH = 30 * unit;
      const gx = clipX;
      const gy = cy - glyphH / 2;
      ctx.save();
      ctx.fillStyle = primaryInk;
      ctx.fillRect(gx, gy, 5 * unit, glyphH);
      ctx.fillRect(gx + glyphW - 5 * unit, gy, 5 * unit, glyphH);
      ctx.fillStyle = accent;
      ctx.fillRect(gx + 5 * unit, cy - 3 * unit, glyphW - 10 * unit, 6 * unit);
      ctx.restore();

      const plateText = `PLATE NO. 01 · ${getYearOrDate(exif, state) || '2026'}`;
      drawFittedText(
        ctx,
        plateText,
        gx + glyphW + 14 * unit,
        cy - 9 * unit,
        clipW * 0.44,
        basePx * 0.82,
        600,
        monoFont,
        primaryInk,
        'left',
        unit
      );
      if (camera || lens) {
        drawFittedText(
          ctx,
          joinMetadataParts([camera, lens], '  ·  ') || '',
          gx + glyphW + 14 * unit,
          cy + 10 * unit,
          clipW * 0.44,
          basePx * 0.72,
          400,
          monoFont,
          secondaryInk,
          'left',
          unit
        );
      }

      if (exposureTriad) {
        drawFittedText(
          ctx,
          exposureTriad.toUpperCase(),
          clipX + clipW,
          cy,
          clipW * 0.42,
          basePx * 0.78,
          600,
          monoFont,
          primaryInk,
          'right',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 33. PARIS EDITORIAL STAIRCASE (Ref #22)
    // -------------------------------------------------------------------------
    case 'paris-staircase': {
      // Inverted (180-deg rotated) running header at top-right
      ctx.save();
      ctx.translate(clipX + clipW, Math.max(22 * unit, clipY * 0.46));
      ctx.rotate(Math.PI);
      drawFittedText(
        ctx,
        `stillmark — ${(camera || 'editorial plate').toLowerCase()}`,
        0,
        0,
        clipW * 0.65,
        basePx * 0.72,
        400,
        monoFont,
        secondaryInk,
        'left',
        unit
      );
      ctx.restore();

      const footerTop = clipY + clipH;
      const footerH = Math.max(100 * unit, height - footerTop);
      const startY = footerTop + footerH * 0.24;

      // Bottom-left: strictly all-lowercase press serif caption
      const lowerCaption = (joinMetadataParts([camera, lens], ' · ') || 'archival portrait').toLowerCase();
      drawFittedText(
        ctx,
        lowerCaption,
        clipX,
        startY + 6 * unit,
        clipW * 0.48,
        basePx * 0.96,
        400,
        serifFont,
        primaryInk,
        'left',
        unit
      );
      if (location || dateStr) {
        drawFittedText(
          ctx,
          (joinMetadataParts([location, dateStr], ' — ') || '').toLowerCase(),
          clipX,
          startY + 30 * unit,
          clipW * 0.48,
          basePx * 0.76,
          400,
          serifFont,
          secondaryInk,
          'left',
          unit
        );
      }

      // Bottom-right: staggered staircase monospaced EXIF block
      const stairItems = [focal, aperture, shutter, iso].filter(Boolean) as string[];
      stairItems.forEach((item, idx) => {
        const indent = idx * 18 * unit;
        const xPos = clipX + clipW - indent;
        const yPos = startY + idx * 20 * unit;
        drawFittedText(
          ctx,
          item.toLowerCase(),
          xPos,
          yPos,
          clipW * 0.4,
          basePx * 0.74,
          500,
          monoFont,
          primaryInk,
          'right',
          unit
        );
      });
      break;
    }

    // -------------------------------------------------------------------------
    // 34. POLAROID MONOGRAPH SPREAD (Ref #23)
    // -------------------------------------------------------------------------
    case 'polaroid-monograph': {
      const gutterW = Math.max(92 * unit, width * 0.145);

      // Oversized 90-degree rotated wide-sans display title in left gutter
      const displayTitle = (
        metadata.showPhotographerCredit !== false && metadata.photographerName
          ? metadata.photographerName
          : camera || 'MONOGRAPH'
      ).toUpperCase();
      ctx.save();
      ctx.translate(gutterW * 0.5, height * 0.5);
      ctx.rotate(-Math.PI / 2);
      drawFittedText(
        ctx,
        displayTitle,
        0,
        0,
        height * 0.78,
        Math.max(20 * unit, basePx * 1.9),
        800,
        sansFont,
        primaryInk,
        'center',
        unit
      );
      ctx.restore();

      // Classic book-serif EXIF caption inside the Polaroid's bottom chin
      const chinTop = clipY + clipH;
      const chinH = Math.max(64 * unit, height - chinTop);
      const chinCy = chinTop + chinH * 0.46;
      const line1 = joinMetadataParts([camera, lens], '  ·  ') || 'INSTANT MONOGRAPH';
      const line2 = joinMetadataParts([exposureTriad, dateStr], '  ·  ');

      drawFittedText(
        ctx,
        line1,
        clipX + clipW * 0.5,
        line2 ? chinCy - 10 * unit : chinCy,
        clipW,
        basePx * 0.9,
        400,
        serifFont,
        '#141414',
        'center',
        unit
      );
      if (line2) {
        drawFittedText(
          ctx,
          line2,
          clipX + clipW * 0.5,
          chinCy + 12 * unit,
          clipW,
          basePx * 0.74,
          400,
          monoFont,
          '#666666',
          'center',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 35. VSCO PURE DIPTYCH (Ref #57)
    // -------------------------------------------------------------------------
    case 'vsco-diptych-gallery': {
      // Clean center vertical gallery divider splitting the composition into a crisp twin-panel diptych
      const seamW = Math.max(10 * unit, clipW * 0.016);
      const seamX = clipX + (clipW - seamW) / 2;
      ctx.save();
      ctx.fillStyle = resolveEffectiveBackgroundForMatte(state, image);
      ctx.fillRect(seamX, clipY - 1, seamW, clipH + 2);
      ctx.restore();

      // Whisper-quiet minimal bottom-right footnote (zero logo clutter)
      const footY = clipY + clipH + Math.max(22 * unit, (height - (clipY + clipH)) * 0.52);
      const minimalNote = joinMetadataParts([camera, focal, aperture, dateStr], '  ·  ');
      if (minimalNote) {
        drawFittedText(
          ctx,
          minimalNote,
          clipX + clipW,
          footY,
          clipW,
          basePx * 0.72,
          400,
          sansFont,
          secondaryInk,
          'right',
          unit
        );
      }
      break;
    }

    // -------------------------------------------------------------------------
    // 36. QUIET FORM (Cormorant Garamond + DM Sans + IBM Plex Mono + Neutral Blur Fade)
    // -------------------------------------------------------------------------
    case 'quiet-kind-of-green': {
      const cormorantFont = '"Cormorant Garamond", "Bodoni Moda", Georgia, serif';
      const dmSansFont = '"DM Sans", "Plus Jakarta Sans", -apple-system, sans-serif';
      const ibmMonoFont = '"IBM Plex Mono", "JetBrains Mono", ui-monospace, monospace';

      // 1a. Subtle Gaussian blur diffused softly behind the EXIF & signature region
      // (Feathered smoothly from 0% so there is zero rectangular panel or seam)
      const blurStartY = Math.round(height * 0.78);
      const blurH = Math.max(1, height - blurStartY);
      if (typeof document !== 'undefined' && width > 0 && blurH > 0) {
        const blurCanvas = document.createElement('canvas');
        blurCanvas.width = width;
        blurCanvas.height = blurH;
        const bctx = blurCanvas.getContext('2d');
        if (bctx) {
          const pad = Math.round(16 * unit);
          const tempCanvas = document.createElement('canvas');
          tempCanvas.width = width + pad * 2;
          tempCanvas.height = blurH + pad * 2;
          const tctx = tempCanvas.getContext('2d');
          if (tctx) {
            if ('filter' in tctx) {
              tctx.filter = `blur(${Math.max(2, Math.round(8 * unit))}px)`;
            }
            const srcY = Math.max(0, blurStartY - pad);
            const srcH = Math.min(height - srcY, blurH + pad * 2);
            tctx.drawImage(canvas, 0, srcY, width, srcH, pad, srcY - (blurStartY - pad), width, srcH);

            bctx.drawImage(tempCanvas, pad, pad, width, blurH, 0, 0, width, blurH);
            tempCanvas.width = 0;
            tempCanvas.height = 0;

            bctx.globalCompositeOperation = 'destination-in';
            const mask = bctx.createLinearGradient(0, 0, 0, blurH);
            mask.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
            mask.addColorStop(0.35, 'rgba(0, 0, 0, 0.06)');
            mask.addColorStop(0.68, 'rgba(0, 0, 0, 0.28)');
            mask.addColorStop(1.0, 'rgba(0, 0, 0, 0.65)');
            bctx.fillStyle = mask;
            bctx.fillRect(0, 0, width, blurH);

            ctx.drawImage(blurCanvas, 0, blurStartY);
          }
          blurCanvas.width = 0;
          blurCanvas.height = 0;
        }
      }

      // 1b. Ultra-smooth neutral black-to-transparent fade ("felt, not seen")
      // Starts around bottom 26%, reaches max 0.36 only at the absolute bottom edge
      const fadeStartY = Math.round(height * 0.74);
      const grad = ctx.createLinearGradient(0, fadeStartY, 0, height);
      grad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(0.25, 'rgba(0, 0, 0, 0.008)');
      grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.025)');
      grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.075)');
      grad.addColorStop(0.82, 'rgba(0, 0, 0, 0.17)');
      grad.addColorStop(0.94, 'rgba(0, 0, 0, 0.28)');
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.36)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, fadeStartY, width, height - fadeStartY);

      const marginX = Math.max(42 * unit, width * 0.06);
      const bottomMargin = Math.max(28 * unit, height * 0.04);

      const eo = metadata.editorialOverlay ?? {
        heading: 'A moment in stillness',
        paragraph: 'Some moments deserve to be remembered.',
        position: 'auto' as const,
        alignment: 'left' as const,
        headingSize: 48,
        paragraphSize: 14,
      };

      const headingText = eo.heading.trim();
      const paragraphText = eo.paragraph.trim();
      const hPx = Math.max(22 * unit, (eo.headingSize || 48) * unit);
      const pPx = Math.max(10 * unit, (eo.paragraphSize || 14) * unit);
      const pLineH = pPx * 1.5;

      // Resolve effective position (auto negative-space vs explicit preset)
      const placement = analyzeQuietGreenPlacement(image, image.src || 'sample');
      let effectivePos = eo.position || 'auto';
      if (effectivePos === 'auto') {
        if (placement.zone === 'top-right' || placement.zone === 'mid-right') {
          effectivePos = 'upper-right';
        } else if (placement.zone === 'top-center') {
          effectivePos = 'top-center';
        } else if (placement.zone === 'bottom-fallback') {
          effectivePos = 'lower-left';
        } else {
          effectivePos = 'top-left';
        }
      }

      const align: CanvasTextAlign =
        eo.position === 'auto'
          ? effectivePos === 'upper-right'
            ? 'right'
            : effectivePos === 'top-center'
            ? 'center'
            : 'left'
          : eo.alignment || 'left';

      const anchorX =
        align === 'right'
          ? width - marginX
          : align === 'center'
          ? width * 0.5
          : marginX;

      const blockMaxW =
        align === 'center'
          ? Math.min(width * 0.74, 720 * unit)
          : Math.min(width * 0.66, 620 * unit);

      // Wrap supporting paragraph cleanly into lines
      const paraLines: string[] = [];
      if (paragraphText) {
        ctx.save();
        ctx.font = `400 ${Math.round(pPx)}px ${dmSansFont}`;
        const words = paragraphText.split(/\s+/);
        let cur = '';
        for (const w of words) {
          const test = cur ? `${cur} ${w}` : w;
          if (ctx.measureText(test).width > blockMaxW && cur) {
            paraLines.push(cur);
            cur = w;
          } else {
            cur = test;
          }
        }
        if (cur) paraLines.push(cur);
        ctx.restore();
      }

      const paraBlockH = paraLines.length * pLineH;
      const gapBetween = headingText && paraLines.length > 0 ? Math.max(10 * unit, hPx * 0.22) : 0;

      // Determine vertical origin for the (Heading + Paragraph) editorial block
      let blockTopY: number;
      if (effectivePos === 'lower-left') {
        const totalBlockH = (headingText ? hPx : 0) + gapBetween + paraBlockH;
        blockTopY = Math.max(height * 0.48, height - bottomMargin - 54 * unit - totalBlockH);
      } else if (effectivePos === 'center') {
        const totalBlockH = (headingText ? hPx : 0) + gapBetween + paraBlockH;
        blockTopY = Math.max(height * 0.2, (height - totalBlockH) * 0.47);
      } else if (effectivePos === 'upper-right') {
        blockTopY = Math.max(54 * unit, height * 0.095);
      } else {
        blockTopY = Math.max(54 * unit, height * 0.09);
      }

      const useDarkInk = effectivePos !== 'lower-left' && placement.zoneLuminance > 0.63;
      const headingColor = useDarkInk ? '#252923' : '#F1EFE6';
      const paraColor = useDarkInk ? 'rgba(37, 41, 35, 0.82)' : 'rgba(241, 239, 230, 0.86)';
      const headingWeight = hPx < 36 * unit ? 600 : 400;

      // Draw Heading + Supporting Paragraph only if template-scoped Text Studio layers are not overriding them
      const hasTextStudioLayers = Boolean(
        state.templateTextLayers && state.templateTextLayers.length > 0
      );
      let cursorY = blockTopY;
      if (!hasTextStudioLayers && headingText) {
        ctx.save();
        if (!useDarkInk) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
          ctx.shadowBlur = 14 * unit;
          ctx.shadowOffsetY = 2 * unit;
        }
        drawFittedText(
          ctx,
          headingText,
          anchorX,
          cursorY + hPx * 0.5,
          blockMaxW,
          hPx,
          headingWeight,
          cormorantFont,
          headingColor,
          align,
          unit,
          true
        );
        ctx.restore();
        cursorY += hPx + gapBetween;
      }

      if (!hasTextStudioLayers && paraLines.length > 0) {
        ctx.save();
        if (!useDarkInk) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
          ctx.shadowBlur = 10 * unit;
          ctx.shadowOffsetY = 1 * unit;
        }
        ctx.font = `400 ${Math.round(pPx)}px ${dmSansFont}`;
        ctx.fillStyle = paraColor;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        paraLines.forEach((line, idx) => {
          ctx.fillText(line, anchorX, cursorY + pLineH * (idx + 0.5));
        });
        ctx.restore();
      }

      // 3. Refined single-line EXIF (IBM Plex Mono Regular) + Bottom-Right Signature (DM Sans Regular)
      const baselineY = height - bottomMargin;
      const camFormatted = camera ? camera.toUpperCase() : null;
      const apFormatted = aperture ? normalizeHookedAperture(aperture) : null;
      const isoFormatted = iso
        ? /^iso\b/i.test(iso)
          ? iso.toUpperCase()
          : `ISO ${iso}`
        : null;
      const exifLine = joinMetadataParts(
        [camFormatted, focal, apFormatted, shutter, isoFormatted],
        '  ·  '
      );

      const sigText = (
        metadata.showPhotographerCredit !== false && metadata.photographerName
          ? metadata.photographerName
          : 'SHOT BY STILLMARK'
      ).toUpperCase();

      ctx.save();
      ctx.textBaseline = 'alphabetic';

      const sigFontPx = Math.max(9 * unit, Math.min(11.5 * unit, width * 0.0095));
      ctx.font = `400 ${sigFontPx}px ${dmSansFont}`;
      if ('letterSpacing' in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${1.1 * unit}px`;
      }
      const sigMeasuredW = ctx.measureText(sigText).width;
      const sigMaxW = Math.min(width * 0.28, Math.max(sigMeasuredW + 4 * unit, 160 * unit));

      if (exifLine) {
        const exifMaxW = Math.max(120 * unit, width - marginX * 2 - sigMaxW - 24 * unit);
        const exifFontPx = Math.max(10 * unit, Math.min(12.5 * unit, width * 0.0108));
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
        ctx.shadowBlur = 4 * unit;
        ctx.shadowOffsetY = 1 * unit;
        if ('letterSpacing' in ctx) {
          (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${0.4 * unit}px`;
        }
        drawFittedText(
          ctx,
          exifLine,
          marginX,
          baselineY,
          exifMaxW,
          exifFontPx,
          400,
          ibmMonoFont,
          'rgba(245, 244, 240, 0.90)',
          'left',
          unit
        );
        ctx.restore();
      }

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 4 * unit;
      ctx.shadowOffsetY = 1 * unit;
      if ('letterSpacing' in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${1.1 * unit}px`;
      }
      drawFittedText(
        ctx,
        sigText,
        width - marginX,
        baselineY,
        sigMaxW,
        sigFontPx,
        400,
        dmSansFont,
        'rgba(245, 244, 240, 0.76)',
        'right',
        unit
      );
      ctx.restore();

      ctx.restore();
      break;
    }

    default:
      return false;
  }

  ctx.restore();
  return true;
}

export function resolveEffectiveBackgroundForMatte(
  state: EditorState,
  image: HTMLImageElement
): string {
  const { frame } = state;
  if (
    frame.darkModeSafeMatte &&
    frame.backgroundColor.toUpperCase() === '#FFFFFF'
  ) {
    return '#EAEAEA';
  }
  if (frame.matteSource === 'photo-muted') {
    const palette = extractPaletteFromImage(image, state.templateId + ':' + image.src);
    const isDark = computeAutoColorsForBackground(frame.backgroundColor).isDarkSurface;
    return isDark
      ? palette.mutedMattes[2]?.hex ?? '#1B2026'
      : palette.mutedMattes[0]?.hex ?? '#EAEAEA';
  }
  return frame.backgroundColor;
}

export type QuietGreenZone =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'mid-left'
  | 'mid-right'
  | 'bottom-fallback';

export interface QuietGreenPlacement {
  zone: QuietGreenZone;
  zoneLuminance: number;
  edgeEnergy: number;
}

const quietGreenPlacementCache = new Map<string, QuietGreenPlacement>();

/**
 * Evaluates a 48x48 downsampled RGBA buffer to locate calm negative space
 * (low local edge gradient energy) for editorial headline placement.
 */
export function scoreNegativeSpaceZones(
  rgbaPixels: Uint8ClampedArray,
  gridW: number,
  gridH: number
): QuietGreenPlacement {
  const zones: Array<{
    zone: Exclude<QuietGreenZone, 'bottom-fallback'>;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  }> = [
    { zone: 'top-left', x0: 0.04, y0: 0.04, x1: 0.44, y1: 0.24 },
    { zone: 'top-right', x0: 0.56, y0: 0.04, x1: 0.96, y1: 0.24 },
    { zone: 'top-center', x0: 0.28, y0: 0.04, x1: 0.72, y1: 0.22 },
    { zone: 'mid-left', x0: 0.04, y0: 0.26, x1: 0.42, y1: 0.48 },
    { zone: 'mid-right', x0: 0.58, y0: 0.26, x1: 0.96, y1: 0.48 },
  ];

  const lumaAt = (x: number, y: number): number => {
    const cx = Math.max(0, Math.min(gridW - 1, x));
    const cy = Math.max(0, Math.min(gridH - 1, y));
    const idx = (cy * gridW + cx) * 4;
    return (
      (0.2126 * rgbaPixels[idx] +
        0.7152 * rgbaPixels[idx + 1] +
        0.0722 * rgbaPixels[idx + 2]) /
      255
    );
  };

  let best: QuietGreenPlacement | null = null;

  for (const z of zones) {
    const sx = Math.floor(z.x0 * gridW);
    const ex = Math.max(sx + 2, Math.floor(z.x1 * gridW));
    const sy = Math.floor(z.y0 * gridH);
    const ey = Math.max(sy + 2, Math.floor(z.y1 * gridH));

    let count = 0;
    let lumaSum = 0;
    let edgeSum = 0;

    for (let y = sy; y < ey; y++) {
      for (let x = sx; x < ex; x++) {
        const l = lumaAt(x, y);
        const lx = lumaAt(x + 1, y);
        const ly = lumaAt(x, y + 1);
        lumaSum += l;
        edgeSum += Math.abs(l - lx) + Math.abs(l - ly);
        count++;
      }
    }

    if (count === 0) continue;
    const avgLuma = lumaSum / count;
    const avgEdge = edgeSum / count;

    if (!best || avgEdge < best.edgeEnergy) {
      best = {
        zone: z.zone,
        zoneLuminance: avgLuma,
        edgeEnergy: avgEdge,
      };
    }
  }

  // If even the calmest upper zone is very busy, fall back cleanly to the bottom gradient
  if (!best || best.edgeEnergy > 0.145) {
    return {
      zone: 'bottom-fallback',
      zoneLuminance: 0.15,
      edgeEnergy: best?.edgeEnergy ?? 0.2,
    };
  }

  return best;
}

function analyzeQuietGreenPlacement(
  image: HTMLImageElement,
  cacheKey: string
): QuietGreenPlacement {
  const cached = quietGreenPlacementCache.get(cacheKey);
  if (cached) return cached;

  const fallback: QuietGreenPlacement = {
    zone: 'top-left',
    zoneLuminance: 0.45,
    edgeEnergy: 0.04,
  };

  if (typeof document === 'undefined' || !image.naturalWidth || !image.naturalHeight) {
    return fallback;
  }

  try {
    const gw = 48;
    const gh = 48;
    const offscreen = document.createElement('canvas');
    offscreen.width = gw;
    offscreen.height = gh;
    const octx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!octx) return fallback;

    octx.drawImage(image, 0, 0, gw, gh);
    const pixels = octx.getImageData(0, 0, gw, gh).data;
    const res = scoreNegativeSpaceZones(pixels, gw, gh);

    if (quietGreenPlacementCache.size > 32) {
      const first = quietGreenPlacementCache.keys().next().value;
      if (first) quietGreenPlacementCache.delete(first);
    }
    quietGreenPlacementCache.set(cacheKey, res);
    offscreen.width = 0;
    offscreen.height = 0;
    return res;
  } catch {
    return fallback;
  }
}
