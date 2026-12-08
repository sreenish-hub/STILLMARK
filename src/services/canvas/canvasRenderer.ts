import { detectCameraBrand, type CameraBrandId } from '../../data/brands/cameraBrands.ts';
import { formatCameraDisplay, getMetadataFieldValue } from '../exif/exifService.ts';
import {
  isJpegMimeType,
  preserveJpegExifOnExportWithDetails,
  type CanvasOutputColorSpace,
} from '../exif/jpegExifPreserver.ts';
import { resolveCanvasSemanticColors } from '../../utils/colorContrast.ts';
import { drawOpticalBrandMark, resolveCanvasFontFamily } from './canvasPrimitives.ts';
import {
  NEW_LAYOUT_MODES,
  computeNewLayoutPhotoBox,
  renderNewLayoutUnderlay,
  renderNewTemplateLayout,
  resolveEffectiveBackgroundForMatte,
} from './newTemplateLayouts.ts';
import { drawTextLayers } from './textLayerRenderer.ts';
import { ensureTextLayerFontsLoaded } from '../../data/fonts/textStudioFonts.ts';
import type {
  AspectRatioPreset,
  BrandBadgeStyle,
  EditorState,
  ExifMetadata,
  FontFamilyOption,
} from '../../types';

function resolveFontFamily(
  option: FontFamilyOption,
  variant: 'default' | 'grotesk' | 'typewriter' = 'default'
): string {
  return resolveCanvasFontFamily(option, variant);
}

function getAspectRatioValue(
  preset: AspectRatioPreset,
  photoW: number,
  photoH: number,
  customW = 1600,
  customH = 1200
): number {
  switch (preset) {
    case '1:1':
      return 1;
    case '3:2':
      return 3 / 2;
    case '4:3':
      return 4 / 3;
    case '4:5':
      return 4 / 5;
    case '5:4':
      return 5 / 4;
    case '9:16':
      return 9 / 16;
    case '16:9':
      return 16 / 9;
    case 'custom':
      return Math.max(1, customW) / Math.max(1, customH);
    case 'original':
    default:
      return photoW > 0 && photoH > 0 ? photoW / photoH : 4 / 3;
  }
}

export function isDarkHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6 && clean.length !== 3) return false;
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

export function resolveEffectiveBrandId(
  brandLogoId: CameraBrandId | undefined,
  brandBadge: BrandBadgeStyle,
  exif: ExifMetadata,
  editedCameraName?: string | null
): Exclude<CameraBrandId, 'auto' | 'none'> | null {
  if (brandLogoId === 'none') return null;
  if (brandLogoId && brandLogoId !== 'auto') return brandLogoId;

  // If user manually edited the camera model field, derive brand from the edited text first
  if (editedCameraName && editedCameraName.trim()) {
    return detectCameraBrand(editedCameraName, editedCameraName);
  }

  // Otherwise auto-detect from actual EXIF Make/Model
  if (exif.cameraMake || exif.cameraModel) {
    return detectCameraBrand(exif.cameraMake, exif.cameraModel);
  }

  // Never display a specific manufacturer logo when EXIF is absent;
  // use a clean generic camera symbol if the layout includes a brand slot.
  return brandBadge !== 'none' ? 'generic' : null;
}

export function computeOutputDimensions(
  imageWidth: number,
  imageHeight: number,
  state: EditorState,
  targetBaseWidth = 1600,
  isExport = false
): { width: number; height: number } {
  const isRotated = state.photo.rotation === 90 || state.photo.rotation === 270;
  const effW = Math.max(1, isRotated ? imageHeight : imageWidth);
  const effH = Math.max(1, isRotated ? imageWidth : imageHeight);

  if (isExport && state.exportSettings.useCustomDimensions) {
    return {
      width: Math.max(200, Math.min(4096, Math.round(state.exportSettings.customWidth))),
      height: Math.max(200, Math.min(4096, Math.round(state.exportSettings.customHeight))),
    };
  }

  const { frame } = state;

  // Seamless 2-Slide Carousel (2160 x 1440 = two continuous 1080 x 1440 3:4 tiles)
  if (frame.layout === 'circular-aperture-seal' && frame.carouselMode) {
    const w = isExport ? 2160 : Math.max(900, targetBaseWidth);
    return {
      width: w,
      height: Math.round((w * 2) / 3),
    };
  }

  const scaleFactor =
    isExport && state.exportSettings.scale === 'original'
      ? Math.max(1, effW / Math.max(1, targetBaseWidth))
      : isExport && typeof state.exportSettings.scale === 'number'
      ? state.exportSettings.scale
      : 1;

  const baseW = Math.round(targetBaseWidth * scaleFactor);

  let width = baseW;
  let height: number;

  if (frame.aspectRatio === 'original') {
    // True Adaptive Original Ratio Mode:
    // Preserve exact photo aspect ratio inside the photo area, and add proportional borders/footer.
    const unit = baseW / 1000;
    const padL = frame.paddingLeft * unit;
    const padR = frame.paddingRight * unit;
    const padT = frame.paddingTop * unit;
    const padB = frame.paddingBottom * unit;
    const gap = frame.innerGap * unit;

    const isSide =
      frame.layout === 'side-column' ||
      frame.layout === 'editorial-side-table' ||
      frame.layout === 'side-panel' ||
      frame.layout === 'aperture-monograph' ||
      frame.layout === 'side-rail-plaque' ||
      frame.layout === 'washi-hanko' ||
      frame.layout === 'kodak-box-strip' ||
      frame.layout === 'foam-boxed-spread' ||
      frame.layout === 'polaroid-monograph';

    const colWidth =
      frame.layout === 'aperture-monograph'
        ? Math.max(220 * unit, baseW * 0.30) + gap
        : frame.layout === 'side-rail-plaque'
        ? Math.max(150 * unit, baseW * 0.19) + gap
        : frame.layout === 'washi-hanko' || frame.layout === 'kodak-box-strip'
        ? Math.max(115 * unit, baseW * 0.145) + gap
        : frame.layout === 'polaroid-monograph'
        ? Math.max(92 * unit, baseW * 0.145)
        : frame.layout === 'foam-boxed-spread'
        ? Math.max(46 * unit, baseW * 0.065)
        : isSide
        ? Math.max(200 * unit, baseW * 0.31) + gap
        : 0;

    const photoW = Math.max(100, baseW - padL - padR - colWidth);
    const photoH = Math.round(photoW / (effW / effH));
    const minSideH = isSide ? Math.round(420 * unit) : 0;
    height = Math.max(Math.round(photoH + padT + padB), minSideH);
  } else {
    const ratio = getAspectRatioValue(
      frame.aspectRatio,
      effW,
      effH,
      frame.customWidth,
      frame.customHeight
    );
    height = Math.round(width / ratio);
  }

  const maxDim = 4096;
  if (height > maxDim) {
    const s = maxDim / height;
    height = maxDim;
    width = Math.round(width * s);
  }
  if (width > maxDim) {
    const s = maxDim / width;
    width = maxDim;
    height = Math.round(height * s);
  }

  return { width: Math.max(200, width), height: Math.max(200, height) };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawBackgroundTexture(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  texture: EditorState['frame']['backgroundTexture'],
  image?: HTMLImageElement
) {
  if (texture === 'none') return;

  if (texture === 'blur-backdrop' && image) {
    ctx.save();
    const scaleCover = Math.max(width / image.naturalWidth, height / image.naturalHeight) * 1.15;
    const dw = image.naturalWidth * scaleCover;
    const dh = image.naturalHeight * scaleCover;
    if ('filter' in ctx) {
      ctx.filter = `blur(${Math.round(width * 0.04)}px) brightness(0.78) saturate(1.15)`;
    }
    ctx.drawImage(image, (width - dw) / 2, (height - dh) / 2, dw, dh);
    ctx.restore();

    ctx.save();
    const grad = ctx.createLinearGradient(0, height * 0.65, 0, height);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, height * 0.65, width, height * 0.35);
    ctx.restore();
    return;
  }

  ctx.save();
  const step = texture === 'paper' ? 6 : 4;
  const alpha = texture === 'paper' ? 0.025 : 0.045;
  ctx.fillStyle =
    texture === 'paper' ? `rgba(120, 110, 95, ${alpha})` : `rgba(255, 255, 255, ${alpha})`;
  for (let y = 0; y < height; y += step * 2) {
    for (let x = (y * 7) % (step * 3); x < width; x += step * 3) {
      if ((x * 13 + y * 31) % 7 === 0) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }
  }
  ctx.restore();
}

function drawFilmSprockets(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  padTop: number,
  padBottom: number,
  unit: number
) {
  ctx.save();
  const holeW = 14 * unit;
  const holeH = 20 * unit;
  const radius = 3 * unit;
  const spacing = 32 * unit;

  ctx.fillStyle = '#F5F3EE';
  const topY = Math.max(8 * unit, (padTop - holeH) / 2);
  const botY = height - Math.max(8 * unit, (padBottom + holeH) / 2);

  for (let x = 24 * unit; x < width - 24 * unit; x += spacing) {
    drawRoundedRectPath(ctx, x, topY, holeW, holeH, radius);
    ctx.fill();
    drawRoundedRectPath(ctx, x, botY, holeW, holeH, radius);
    ctx.fill();
  }
  ctx.restore();
}

function drawFittedText(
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
  if (!text || maxW <= 10) return;
  ctx.save();
  const prefix = italic ? 'italic ' : '';
  ctx.font = `${prefix}${fontWeight} ${baseFontPx}px ${fontFamily}`;
  let curPx = baseFontPx;
  let measured = ctx.measureText(text).width;

  if (measured > maxW) {
    const minPx = Math.max(8 * unit, baseFontPx * 0.72);
    curPx = Math.max(minPx, baseFontPx * (maxW / measured));
    ctx.font = `${prefix}${fontWeight} ${curPx}px ${fontFamily}`;
    measured = ctx.measureText(text).width;
  }

  let out = text;
  if (measured > maxW) {
    while (out.length > 3 && ctx.measureText(out + '…').width > maxW) {
      out = out.slice(0, -1);
    }
    out = out.trimEnd() + '…';
  }

  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(out, x, y);
  ctx.restore();
}

function drawResolvedBrand(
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
) {
  drawOpticalBrandMark(
    ctx,
    brandId,
    brandLogoImage,
    displayMode,
    cx,
    cy,
    size,
    inkColor,
    unit,
    maxW,
    maxH
  );
}

function resolveWatermarkFillColor(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sampleX: number,
  sampleY: number,
  wm: EditorState['watermark'],
  fallbackDarkSurface: boolean
): string {
  const autoEnabled =
    wm.autoContrast === true ||
    (wm.autoContrast === undefined && wm.color.trim().toUpperCase() === '#FFFFFF');
  if (!autoEnabled) {
    return wm.color;
  }
  if (wm.repeatPattern) {
    return fallbackDarkSurface ? '#FFFFFF' : '#1A1A18';
  }
  try {
    const sx = Math.max(0, Math.min(width - 5, Math.round(sampleX - 2)));
    const sy = Math.max(0, Math.min(height - 5, Math.round(sampleY - 2)));
    const data = ctx.getImageData(sx, sy, Math.min(5, width - sx), Math.min(5, height - sy)).data;
    let totalLum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3] / 255;
      if (a < 0.1) continue;
      totalLum += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      count++;
    }
    if (count === 0) {
      return fallbackDarkSurface ? '#FFFFFF' : '#1A1A18';
    }
    return totalLum / count < 0.52 ? '#FFFFFF' : '#1A1A18';
  } catch {
    return fallbackDarkSurface ? '#FFFFFF' : '#1A1A18';
  }
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: EditorState,
  logoImage: HTMLImageElement | null,
  unit: number,
  isDarkSurface: boolean
) {
  const wm = state.watermark;
  if (!wm.enabled) return;

  const hasText = (wm.mode === 'text' || wm.mode === 'both') && wm.text.trim().length > 0;
  const hasLogo = (wm.mode === 'logo' || wm.mode === 'both') && logoImage !== null;
  if (!hasText && !hasLogo) return;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, wm.opacity));

  const fontSize = wm.fontSize * wm.scale * unit;
  ctx.font = `${fontSize}px ${resolveFontFamily(wm.fontFamily)}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const drawSingle = (cx: number, cy: number) => {
    ctx.fillStyle = resolveWatermarkFillColor(ctx, width, height, cx, cy, wm, isDarkSurface);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((wm.rotation * Math.PI) / 180);

    let yOffset = 0;
    if (hasLogo && logoImage) {
      const maxLogoH = 44 * wm.scale * unit;
      const aspect = logoImage.naturalWidth / Math.max(1, logoImage.naturalHeight);
      const drawH = maxLogoH;
      const drawW = drawH * aspect;
      const logoY = hasText ? -drawH * 0.65 : -drawH / 2;
      ctx.drawImage(logoImage, -drawW / 2, logoY, drawW, drawH);
      yOffset = hasText ? drawH * 0.55 : 0;
    }

    if (hasText) {
      if ('letterSpacing' in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${wm.letterSpacing * unit}px`;
      }
      ctx.fillText(wm.text, 0, yOffset);
    }
    ctx.restore();
  };

  if (wm.repeatPattern) {
    const gap = Math.max(60, wm.patternGap) * unit;
    for (let y = gap / 2; y < height + gap; y += gap) {
      for (let x = gap / 2; x < width + gap; x += gap) {
        drawSingle(x, y);
      }
    }
  } else {
    const marginX = 48 * unit;
    const marginY = 42 * unit;
    let cx = width / 2;
    let cy = height / 2;

    switch (wm.position) {
      case 'top-left':
        cx = marginX + 60 * unit;
        cy = marginY;
        break;
      case 'top-center':
        cx = width / 2;
        cy = marginY;
        break;
      case 'top-right':
        cx = width - marginX - 60 * unit;
        cy = marginY;
        break;
      case 'center':
        cx = width / 2;
        cy = height / 2;
        break;
      case 'bottom-left':
        cx = marginX + 60 * unit;
        cy = height - marginY;
        break;
      case 'bottom-center':
        cx = width / 2;
        cy = height - marginY;
        break;
      case 'bottom-right':
        cx = width - marginX - 60 * unit;
        cy = height - marginY;
        break;
      case 'custom':
        cx = (wm.customX / 100) * width;
        cy = (wm.customY / 100) * height;
        break;
    }

    drawSingle(cx, cy);
  }

  ctx.restore();
}

export interface RenderOptions {
  canvas: HTMLCanvasElement;
  image: HTMLImageElement;
  logoImage?: HTMLImageElement | null;
  brandLogoImage?: HTMLImageElement | null;
  exif: ExifMetadata;
  state: EditorState;
  targetBaseWidth?: number;
  isExport?: boolean;
}

function getFieldVal(
  key: EditorState['metadata']['fields'][number]['key'],
  exif: ExifMetadata,
  state: EditorState
): string | null {
  const cfg = state.metadata.fields.find((f) => f.key === key);
  if (cfg && !cfg.visible) return null;
  return getMetadataFieldValue(
    key,
    exif,
    cfg,
    state.metadata.includeLocation,
    state.metadata.focalLengthMode ?? 'physical',
    { filmStock: state.metadata.filmStock }
  );
}

function buildExposureString(exif: ExifMetadata, state: EditorState): string {
  const parts = [
    getFieldVal('focalLength', exif, state),
    getFieldVal('aperture', exif, state),
    getFieldVal('shutterSpeed', exif, state),
    getFieldVal('iso', exif, state),
  ].filter(Boolean);
  return parts.join('   ');
}

export function renderComposition({
  canvas,
  image,
  logoImage = null,
  brandLogoImage = null,
  exif,
  state,
  targetBaseWidth = 1200,
  isExport = false,
}: RenderOptions): { width: number; height: number } {
  const { width, height } = computeOutputDimensions(
    image.naturalWidth,
    image.naturalHeight,
    state,
    targetBaseWidth,
    isExport
  );

  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return { width, height };

  const unit = width / 1000;
  const { frame, photo, metadata } = state;

  const isTransparentExport =
    isExport &&
    state.exportSettings.format === 'image/png' &&
    state.exportSettings.transparentBackground;

  const isOverlay =
    frame.layout === 'editorial-overlay' || frame.layout === 'cinematic-caption';
  const isBlurBg =
    frame.backgroundType === 'blur' || frame.backgroundTexture === 'blur-backdrop';

  const effectiveBgHex = resolveEffectiveBackgroundForMatte(state, image);
  const semantic = resolveCanvasSemanticColors({
    backgroundColor: effectiveBgHex,
    backgroundType: frame.backgroundType,
    gradientColor1: frame.gradientColor1,
    gradientColor2: frame.gradientColor2,
    hasOverlayScrim: isOverlay || isBlurBg,
    autoContrast: metadata.autoContrast !== false,
    manualPrimaryText: metadata.textColor,
    manualSecondaryText: metadata.secondaryTextColor,
    signatureColor: metadata.signatureColor,
  });

  // 1. Background
  ctx.clearRect(0, 0, width, height);
  if (!isTransparentExport) {
    if (frame.backgroundType === 'gradient' && frame.gradientColor1 && frame.gradientColor2) {
      const angleRad = (((frame.gradientAngle ?? 135) - 90) * Math.PI) / 180;
      const dx = Math.cos(angleRad) * (width / 2);
      const dy = Math.sin(angleRad) * (height / 2);
      const grad = ctx.createLinearGradient(
        width / 2 - dx,
        height / 2 - dy,
        width / 2 + dx,
        height / 2 + dy
      );
      grad.addColorStop(0, frame.gradientColor1);
      grad.addColorStop(1, frame.gradientColor2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.fillStyle = effectiveBgHex;
      ctx.fillRect(0, 0, width, height);
    }
    drawBackgroundTexture(
      ctx,
      width,
      height,
      isBlurBg ? 'blur-backdrop' : frame.backgroundTexture,
      image
    );
  }

  // 2. Photo Box
  const padT = frame.paddingTop * unit;
  const padR = frame.paddingRight * unit;
  const padB = frame.paddingBottom * unit;
  const padL = frame.paddingLeft * unit;
  const gap = frame.innerGap * unit;

  const newBox = computeNewLayoutPhotoBox({
    layout: frame.layout,
    width,
    height,
    unit,
    padT,
    padR,
    padB,
    padL,
    gap,
    aspectRatio: frame.aspectRatio,
  });

  let photoBoxX = newBox ? newBox.photoBoxX : padL;
  let photoBoxY = newBox ? newBox.photoBoxY : padT;
  let photoBoxW = newBox ? newBox.photoBoxW : Math.max(40, width - padL - padR);
  let photoBoxH = newBox ? newBox.photoBoxH : Math.max(40, height - padT - padB);

  const isSideColumn =
    frame.layout === 'side-column' ||
    frame.layout === 'editorial-side-table' ||
    frame.layout === 'side-panel';
  const isFilmStrip = frame.layout === 'film-strip';

  if (!newBox && isSideColumn) {
    const colWidth = Math.max(200 * unit, width * 0.31);
    photoBoxW = Math.max(40, width - padL - padR - colWidth - gap);
    photoBoxH = Math.max(40, height - padT - padB);
  }

  // 3. Draw photo
  const isRotated = photo.rotation === 90 || photo.rotation === 270;
  const srcW = isRotated ? image.naturalHeight : image.naturalWidth;
  const srcH = isRotated ? image.naturalWidth : image.naturalHeight;

  const scaleContain = Math.min(photoBoxW / srcW, photoBoxH / srcH);
  const scaleCover = Math.max(photoBoxW / srcW, photoBoxH / srcH);
  const baseScale = photo.fitMode === 'cover' ? scaleCover : scaleContain;
  const finalScale = baseScale * photo.zoom;

  const drawnW = image.naturalWidth * finalScale;
  const drawnH = image.naturalHeight * finalScale;

  let clipX = photoBoxX;
  let clipY = photoBoxY;
  let clipW = photoBoxW;
  let clipH = photoBoxH;

  if (photo.fitMode === 'contain' && !isOverlay) {
    const fittedW = Math.min(photoBoxW, srcW * finalScale);
    const fittedH = Math.min(photoBoxH, srcH * finalScale);
    if (frame.alignment === 'left') {
      clipX = photoBoxX;
    } else if (frame.alignment === 'right') {
      clipX = photoBoxX + (photoBoxW - fittedW);
    } else {
      clipX = photoBoxX + (photoBoxW - fittedW) / 2;
    }
    clipY = photoBoxY + (photoBoxH - fittedH) / 2 + (newBox?.opticalLiftY ?? 0);
    clipW = fittedW;
    clipH = fittedH;
  }

  const editedCameraName = state.metadata.fields.find((f) => f.key === 'camera')?.customValue;
  const resolvedBrand = resolveEffectiveBrandId(
    frame.brandLogoId,
    frame.brandBadge,
    exif,
    editedCameraName
  );

  if (NEW_LAYOUT_MODES.has(frame.layout)) {
    renderNewLayoutUnderlay({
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
      padT,
      padR,
      padB,
      padL,
      isExport,
    });
  }

  if (frame.photoShadow) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
    ctx.shadowBlur = 32 * unit;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 10 * unit;
    ctx.fillStyle = isTransparentExport ? 'rgba(0,0,0,1)' : effectiveBgHex;
    drawRoundedRectPath(ctx, clipX, clipY, clipW, clipH, frame.borderRadius * unit);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  drawRoundedRectPath(ctx, clipX, clipY, clipW, clipH, frame.borderRadius * unit);
  ctx.clip();

  // Fill Background mode: blurred image behind contained sharp image
  if (photo.fitMode === 'fill-background') {
    ctx.save();
    const bgScale = Math.max(clipW / image.naturalWidth, clipH / image.naturalHeight) * 1.1;
    const bgW = image.naturalWidth * bgScale;
    const bgH = image.naturalHeight * bgScale;
    if ('filter' in ctx) {
      ctx.filter = `blur(${Math.round(clipW * 0.035)}px) brightness(0.75)`;
    }
    ctx.drawImage(image, clipX + (clipW - bgW) / 2, clipY + (clipH - bgH) / 2, bgW, bgH);
    ctx.restore();
  }

  const centerX = clipX + clipW / 2 + photo.offsetX * (clipW * 0.5);
  const centerY = clipY + clipH / 2 + photo.offsetY * (clipH * 0.5);

  ctx.translate(centerX, centerY);
  ctx.rotate((photo.rotation * Math.PI) / 180);
  ctx.scale(photo.flipH ? -1 : 1, photo.flipV ? -1 : 1);
  ctx.drawImage(image, -drawnW / 2, -drawnH / 2, drawnW, drawnH);
  ctx.restore();

  if (frame.borderThickness > 0 && !isOverlay) {
    ctx.save();
    ctx.strokeStyle = frame.borderColor;
    ctx.lineWidth = frame.borderThickness * unit;
    drawRoundedRectPath(ctx, clipX, clipY, clipW, clipH, frame.borderRadius * unit);
    ctx.stroke();
    ctx.restore();
  }

  if (isFilmStrip) {
    drawFilmSprockets(ctx, width, height, padT, padB, unit);
  }

  const logoSizePx = 22 * (frame.logoSize ?? 1) * unit;
  const brandDisplayMode = frame.brandDisplayMode ?? 'logo';

  if (isOverlay) {
    ctx.save();
    const grad = ctx.createLinearGradient(0, clipY + clipH * 0.65, 0, clipY + clipH);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(clipX, clipY + clipH * 0.65, clipW, clipH * 0.35);
    ctx.restore();

    if (resolvedBrand) {
      const bx =
        frame.logoAlignment === 'left'
          ? clipX + 64 * unit
          : frame.logoAlignment === 'right'
          ? clipX + clipW - 64 * unit
          : width / 2;
      drawResolvedBrand(
        ctx,
        resolvedBrand,
        brandLogoImage,
        brandDisplayMode,
        bx,
        clipY + 42 * unit,
        logoSizePx,
        '#FFFFFF',
        unit
      );
    }
  }

  // 4. Metadata Layout Rendering
  const fontFamily = resolveFontFamily(metadata.fontFamily);
  const fontPx = metadata.fontSize * unit;
  const footerTop = clipY + clipH;
  const footerH = Math.max(60 * unit, height - footerTop);
  const footerCenterY = footerTop + footerH / 2;

  const cameraCfg = state.metadata.fields.find((f) => f.key === 'camera');
  const cameraHidden = cameraCfg?.visible === false;
  const cameraStr = cameraHidden
    ? null
    : getFieldVal('camera', exif, state) ?? formatCameraDisplay(exif);
  const lensStr = getFieldVal('lens', exif, state);
  const dateStr = getFieldVal('dateTaken', exif, state);
  const exposureStr = buildExposureString(exif, state);
  const locationStr = metadata.locationLabel.trim();
  const showCredit = metadata.showPhotographerCredit !== false;
  const rawSig = showCredit ? metadata.photographerName.trim() : '';
  const secondarySig = showCredit ? (metadata.secondaryCredit ?? '').trim() : '';
  const signatureStr = [rawSig, secondarySig].filter(Boolean).join('  ·  ');

  const sigFontFamily = resolveFontFamily(metadata.signatureFontFamily ?? metadata.fontFamily);
  const sigFontPx = (metadata.signatureFontSize ?? metadata.fontSize) * unit;
  const sigWeight =
    metadata.signatureFontWeight === 'semibold'
      ? 600
      : metadata.signatureFontWeight === 'normal'
      ? 400
      : 500;
  const sigColor = semantic.signatureText;
  const primaryInk = semantic.primaryText;
  const secondaryInk = semantic.secondaryText;
  const dividerInk = semantic.dividerColor;

  ctx.save();
  ctx.globalAlpha = Math.max(0.1, Math.min(1, metadata.textOpacity ?? 1));

  const handledNewLayout = NEW_LAYOUT_MODES.has(frame.layout)
    ? renderNewTemplateLayout({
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
        padT,
        padR,
        padB,
        padL,
        isExport,
      })
    : false;

  if (handledNewLayout) {
    // Metadata rendered by unified 25-template engine
  } else if (frame.layout === 'classic-footer') {
    // 01 — SIGNATURE EDITION: 3 independent non-overlapping regions (Left | Reserved Logo | Right)
    ctx.save();
    const mx = Math.max(32 * unit, padL || 32 * unit);
    const innerW = Math.max(200, width - 2 * mx);
    const topY = footerCenterY - 14 * unit;
    const botY = footerCenterY + 15 * unit;

    const sideMaxW = innerW * 0.34;
    const logoMaxW = innerW * 0.22;
    const logoMaxH = footerH * 0.44;

    if (signatureStr) {
      drawFittedText(ctx, signatureStr, mx, topY, sideMaxW, sigFontPx * 1.05, sigWeight, sigFontFamily, sigColor, 'left', unit);
    }
    const leftSub = [locationStr, dateStr].filter(Boolean).join('  ·  ');
    if (leftSub) {
      drawFittedText(ctx, leftSub, mx, signatureStr ? botY : footerCenterY, sideMaxW, fontPx * 0.88, 400, fontFamily, secondaryInk, 'left', unit);
    }

    const logoX =
      frame.logoAlignment === 'left'
        ? mx + innerW * 0.38
        : frame.logoAlignment === 'right'
        ? mx + innerW * 0.62
        : width / 2;
    drawResolvedBrand(
      ctx,
      resolvedBrand,
      brandLogoImage,
      brandDisplayMode,
      logoX,
      footerCenterY,
      logoSizePx,
      primaryInk,
      unit,
      logoMaxW,
      logoMaxH
    );

    if (cameraStr) {
      drawFittedText(ctx, cameraStr, width - mx, topY, sideMaxW, fontPx * 1.05, 600, fontFamily, primaryInk, 'right', unit);
    }
    const rightSub = [lensStr, exposureStr].filter(Boolean).join('  ·  ');
    if (rightSub) {
      drawFittedText(ctx, rightSub, width - mx, cameraStr ? botY : footerCenterY, sideMaxW, fontPx * 0.88, 400, fontFamily, secondaryInk, 'right', unit);
    }
    ctx.restore();
  } else if (frame.layout === 'minimal-editorial') {
    // 02 — QUIET GALLERY
    ctx.save();
    const mx = Math.max(36 * unit, padL || 36 * unit);
    const innerW = Math.max(200, width - 2 * mx);
    const sigY = footerTop + footerH * 0.38;
    const metaY = footerTop + footerH * 0.68;

    const anchorX =
      metadata.alignment === 'left'
        ? mx
        : metadata.alignment === 'right'
        ? width - mx
        : width / 2;

    if (signatureStr) {
      const sigAlign = metadata.signatureAlignment && metadata.signatureAlignment !== 'auto'
        ? metadata.signatureAlignment
        : metadata.alignment;
      const sigX =
        sigAlign === 'left' ? mx : sigAlign === 'right' ? width - mx : width / 2;
      drawFittedText(ctx, signatureStr, sigX, sigY, innerW, sigFontPx * 1.15, sigWeight, sigFontFamily, sigColor, sigAlign, unit, true);
    }

    const parts = [cameraStr, exposureStr, locationStr, dateStr].filter(Boolean).join('   ·   ');
    if (parts) {
      drawFittedText(ctx, parts, anchorX, signatureStr ? metaY : footerCenterY, innerW, fontPx * 0.88, 400, fontFamily, secondaryInk, metadata.alignment, unit);
    }
    ctx.restore();
  } else if (frame.layout === 'technical-strip') {
    // 04 — EXPOSURE LEDGER: Reserved left logo box + 2-row responsive technical strip on right
    ctx.save();
    const mx = Math.max(28 * unit, padL || 28 * unit);
    const innerW = Math.max(200, width - 2 * mx);
    const logoBoxW = resolvedBrand ? innerW * 0.16 : 0;
    const logoBoxH = footerH * 0.44;
    const textMaxW = resolvedBrand ? innerW - logoBoxW - 24 * unit : innerW;

    if (resolvedBrand) {
      drawResolvedBrand(
        ctx,
        resolvedBrand,
        brandLogoImage,
        brandDisplayMode,
        mx + logoBoxW / 2,
        footerCenterY,
        logoSizePx * 0.9,
        primaryInk,
        unit,
        logoBoxW,
        logoBoxH
      );
    }

    const line1 = [cameraStr, lensStr, exposureStr].filter(Boolean).join('   |   ');
    const line2 = [dateStr, signatureStr].filter(Boolean).join('   ·   ');

    if (line1 && line2) {
      drawFittedText(ctx, line1, width - mx, footerCenterY - 12 * unit, textMaxW, fontPx * 0.92, 500, '"JetBrains Mono", monospace', primaryInk, resolvedBrand ? 'right' : 'center', unit);
      drawFittedText(ctx, line2, width - mx, footerCenterY + 13 * unit, textMaxW, fontPx * 0.82, 400, '"JetBrains Mono", monospace', secondaryInk, resolvedBrand ? 'right' : 'center', unit);
    } else if (line1 || line2) {
      drawFittedText(ctx, line1 || line2, resolvedBrand ? width - mx : width / 2, footerCenterY + 2 * unit, textMaxW, fontPx * 0.92, 500, '"JetBrains Mono", monospace', primaryInk, resolvedBrand ? 'right' : 'center', unit);
    }
    ctx.restore();
  } else if (frame.layout === 'side-panel') {
    // Style D: Vertical editorial side information panel on right
    ctx.save();
    const colX = photoBoxX + photoBoxW + gap;
    const colW = width - colX - Math.max(24 * unit, padR);
    let curY = padT + 26 * unit;
    const step = fontPx * metadata.lineSpacing * 1.65;

    if (resolvedBrand) {
      drawResolvedBrand(
        ctx,
        resolvedBrand,
        brandLogoImage,
        brandDisplayMode,
        colX + colW * 0.28,
        curY,
        logoSizePx * 0.9,
        primaryInk,
        unit
      );
      curY += step * 1.4;
    }

    const rows: { label: string; value: string | null }[] = [
      { label: 'Photographer', value: signatureStr || null },
      { label: 'Camera', value: cameraStr },
      { label: 'Lens', value: lensStr },
      { label: 'Focal', value: getFieldVal('focalLength', exif, state) },
      { label: 'Aperture', value: getFieldVal('aperture', exif, state) },
      { label: 'Shutter', value: getFieldVal('shutterSpeed', exif, state) },
      { label: 'ISO', value: getFieldVal('iso', exif, state) },
      { label: 'Location', value: locationStr || null },
      { label: 'Date', value: dateStr },
    ];

    for (const r of rows) {
      if (!r.value) continue;
      if (metadata.showLabels) {
        ctx.font = `500 ${fontPx * 0.78}px ${fontFamily}`;
        ctx.fillStyle = secondaryInk;
        ctx.textAlign = 'left';
        ctx.fillText(r.label.toUpperCase(), colX, curY);
        curY += fontPx * 1.1;
      }
      ctx.font = `500 ${fontPx}px ${fontFamily}`;
      ctx.fillStyle = primaryInk;
      ctx.textAlign = 'left';
      ctx.fillText(r.value, colX, curY);
      curY += step;
    }
    ctx.restore();
  } else if (frame.layout === 'brand-centered-pipes') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const hasBadge = resolvedBrand !== null;
    const badgeY = footerTop + footerH * 0.28;
    if (hasBadge) {
      const bx =
        frame.logoAlignment === 'left'
          ? width * 0.25
          : frame.logoAlignment === 'right'
          ? width * 0.75
          : width / 2;
      drawResolvedBrand(
        ctx,
        resolvedBrand,
        brandLogoImage,
        brandDisplayMode,
        bx,
        badgeY,
        logoSizePx,
        primaryInk,
        unit
      );
    }

    const line1Y = hasBadge ? footerTop + footerH * 0.58 : footerTop + footerH * 0.42;
    const line2Y = hasBadge ? footerTop + footerH * 0.8 : footerTop + footerH * 0.68;

    const pipeSegments: string[] = [];
    if (cameraStr) pipeSegments.push(cameraStr);
    if (exposureStr) pipeSegments.push(exposureStr);
    if (locationStr) pipeSegments.push(locationStr);
    if (dateStr && !locationStr) pipeSegments.push(dateStr);

    if (pipeSegments.length > 0) {
      ctx.font = `500 ${fontPx}px ${fontFamily}`;
      ctx.fillStyle = primaryInk;
      ctx.fillText(pipeSegments.join('   |   '), width / 2, line1Y);
    }

    const subLine = [signatureStr, locationStr && dateStr ? dateStr : '']
      .filter(Boolean)
      .join('   ·   ');
    if (subLine) {
      ctx.font = `400 ${fontPx * 0.92}px ${fontFamily}`;
      ctx.fillStyle = secondaryInk;
      ctx.fillText(subLine, width / 2, line2Y);
    }
    ctx.restore();
  } else if (frame.layout === 'alpha-center-split') {
    ctx.save();
    const mx = 36 * unit;
    const innerW = Math.max(200, width - 2 * mx);
    const topY = footerCenterY - 14 * unit;
    const botY = footerCenterY + 16 * unit;
    const leftMaxW = innerW * 0.34;
    const rightMaxW = innerW * 0.38;

    if (cameraStr) {
      drawFittedText(ctx, cameraStr, mx, topY, leftMaxW, fontPx * 1.05, 700, fontFamily, primaryInk, 'left', unit);
    }
    if (dateStr) {
      drawFittedText(ctx, dateStr, mx, botY, leftMaxW, fontPx * 0.88, 400, fontFamily, secondaryInk, 'left', unit);
    }

    drawResolvedBrand(
      ctx,
      resolvedBrand,
      brandLogoImage,
      brandDisplayMode,
      mx + innerW * 0.44,
      footerCenterY,
      logoSizePx,
      primaryInk,
      unit,
      innerW * 0.14,
      footerH * 0.42
    );
    ctx.strokeStyle = dividerInk;
    ctx.lineWidth = 1.5 * unit;
    ctx.beginPath();
    ctx.moveTo(mx + innerW * 0.53, footerCenterY - 22 * unit);
    ctx.lineTo(mx + innerW * 0.53, footerCenterY + 22 * unit);
    ctx.stroke();

    const rightX = mx + innerW * 0.56;
    if (exposureStr) {
      drawFittedText(ctx, exposureStr, rightX, topY, rightMaxW, fontPx * 1.0, 700, fontFamily, primaryInk, 'left', unit);
    }
    const rightSub = [locationStr, signatureStr].filter(Boolean).join('  ·  ');
    if (rightSub) {
      drawFittedText(ctx, rightSub, rightX, botY, rightMaxW, fontPx * 0.88, 400, fontFamily, secondaryInk, 'left', unit);
    }
    ctx.restore();
  } else if (frame.layout === 'nikon-dual-strip') {
    // 14 — ATLAS JOURNAL: Location/GPS/Date left | Center Logo + Divider | Camera/Exposure right
    ctx.save();
    const mx = 32 * unit;
    const innerW = Math.max(200, width - 2 * mx);
    const topY = footerCenterY - 14 * unit;
    const botY = footerCenterY + 15 * unit;
    const leftMaxW = innerW * 0.40;
    const rightMaxW = innerW * 0.34;

    if (signatureStr) {
      drawFittedText(ctx, signatureStr, mx, topY, leftMaxW, sigFontPx * 1.02, sigWeight, sigFontFamily, sigColor, 'left', unit);
    }
    const gpsVal = getFieldVal('location', exif, state);
    const locDate = [locationStr, gpsVal, dateStr].filter(Boolean).join('  ·  ');
    if (locDate) {
      drawFittedText(ctx, locDate, mx, signatureStr ? botY : footerCenterY, leftMaxW, fontPx * 0.88, 400, fontFamily, secondaryInk, 'left', unit);
    }

    drawResolvedBrand(
      ctx,
      resolvedBrand,
      brandLogoImage,
      brandDisplayMode,
      mx + innerW * 0.50,
      footerCenterY,
      logoSizePx,
      primaryInk,
      unit,
      innerW * 0.14,
      footerH * 0.42
    );
    ctx.strokeStyle = dividerInk;
    ctx.lineWidth = 1.5 * unit;
    ctx.beginPath();
    ctx.moveTo(mx + innerW * 0.59, footerCenterY - 22 * unit);
    ctx.lineTo(mx + innerW * 0.59, footerCenterY + 22 * unit);
    ctx.stroke();

    if (cameraStr) {
      drawFittedText(ctx, cameraStr.toUpperCase(), width - mx, topY, rightMaxW, fontPx * 1.02, 500, fontFamily, primaryInk, 'right', unit);
    }
    if (exposureStr) {
      drawFittedText(ctx, exposureStr, width - mx, botY, rightMaxW, fontPx * 1.02, 700, fontFamily, primaryInk, 'right', unit);
    }
    ctx.restore();
  } else if (frame.layout === 'leica-red-bar') {
    // 13 — CRIMSON MARKER: Subtle red accent marker (only Leica logo if camera EXIF is actually Leica)
    ctx.save();
    const mx = 34 * unit;
    const innerW = Math.max(200, width - 2 * mx);
    const topY = footerCenterY - 14 * unit;
    const botY = footerCenterY + 15 * unit;

    const isActualLeica = resolvedBrand === 'leica';
    if (isActualLeica && brandLogoImage) {
      drawResolvedBrand(
        ctx,
        'leica',
        brandLogoImage,
        brandDisplayMode,
        mx + 24 * unit,
        footerCenterY,
        logoSizePx,
        primaryInk,
        unit,
        48 * unit,
        footerH * 0.46
      );
    } else {
      // Restrained crimson geometric accent dot
      ctx.fillStyle = '#D92323';
      ctx.beginPath();
      ctx.arc(mx + 10 * unit, footerCenterY, 7 * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    const leftTextX = mx + (isActualLeica ? 62 : 30) * unit;
    const midMaxW = innerW * 0.44;
    const rightMaxW = innerW * 0.34;

    if (cameraStr) {
      drawFittedText(ctx, cameraStr, leftTextX, topY, midMaxW, fontPx * 1.02, 600, fontFamily, primaryInk, 'left', unit);
    }
    if (exposureStr) {
      drawFittedText(ctx, exposureStr, leftTextX, botY, midMaxW, fontPx * 0.9, 400, fontFamily, secondaryInk, 'left', unit);
    }

    if (signatureStr) {
      drawFittedText(ctx, signatureStr, width - mx, topY, rightMaxW, sigFontPx * 1.02, sigWeight, sigFontFamily, sigColor, 'right', unit);
    }
    if (dateStr) {
      drawFittedText(ctx, dateStr, width - mx, botY, rightMaxW, fontPx * 0.9, 400, fontFamily, secondaryInk, 'right', unit);
    }
    ctx.restore();
  } else if (frame.layout === 'alpha-left-badge') {
    ctx.save();
    const mx = 30 * unit;
    const innerW = Math.max(200, width - 2 * mx);
    const topY = footerCenterY - 14 * unit;
    const botY = footerCenterY + 15 * unit;
    const logoBoxW = resolvedBrand ? innerW * 0.14 : 0;

    if (resolvedBrand) {
      drawResolvedBrand(
        ctx,
        resolvedBrand,
        brandLogoImage,
        brandDisplayMode,
        mx + logoBoxW / 2,
        footerCenterY,
        logoSizePx,
        primaryInk,
        unit,
        logoBoxW,
        footerH * 0.44
      );
    }

    const textLeft = mx + (resolvedBrand ? logoBoxW + 18 * unit : 0);
    const midMaxW = innerW * 0.44;
    const rightMaxW = innerW * 0.32;

    if (cameraStr) {
      drawFittedText(ctx, cameraStr, textLeft, topY, midMaxW, fontPx * 1.02, 700, fontFamily, primaryInk, 'left', unit);
    }
    if (exposureStr) {
      drawFittedText(ctx, exposureStr, textLeft, botY, midMaxW, fontPx * 0.94, 400, fontFamily, primaryInk, 'left', unit);
    }

    const rightTop = locationStr || signatureStr;
    if (rightTop) {
      drawFittedText(ctx, rightTop, width - mx, topY, rightMaxW, fontPx * 1.0, 600, fontFamily, primaryInk, 'right', unit);
    }
    if (dateStr) {
      drawFittedText(ctx, dateStr, width - mx, botY, rightMaxW, fontPx * 0.9, 400, fontFamily, secondaryInk, 'right', unit);
    }
    ctx.restore();
  } else if (frame.layout === 'editorial-side-table') {
    ctx.save();
    const colX = photoBoxX + photoBoxW + gap;
    const colW = width - colX - 28 * unit;
    const labelX = colX + colW * 0.34;
    const valX = labelX + 16 * unit;

    const rows: { label: string; value: string | null; dividerAfter?: boolean }[] = [
      { label: 'TakenAt', value: dateStr },
      { label: 'Location', value: locationStr || null, dividerAfter: true },
      { label: 'Focal', value: getFieldVal('focalLength', exif, state) },
      { label: 'Aperture', value: getFieldVal('aperture', exif, state) },
      { label: 'Shutter', value: getFieldVal('shutterSpeed', exif, state) },
      { label: 'ISO', value: getFieldVal('iso', exif, state)?.replace(/^ISO\s*/i, '') ?? null, dividerAfter: true },
      { label: 'PhotoBy', value: signatureStr || null, dividerAfter: true },
      { label: 'ShotOn', value: cameraStr, dividerAfter: true },
    ];

    const activeRows = rows.filter((r) => Boolean(r.value));
    const rowStep = fontPx * 2.15;
    const brandSpace = resolvedBrand ? 56 * unit : 12 * unit;
    let curY = height - padB - brandSpace - activeRows.length * rowStep;
    curY = Math.max(padT + 20 * unit, curY);

    for (const r of activeRows) {
      ctx.font = `400 ${fontPx * 0.95}px ${fontFamily}`;
      ctx.textAlign = 'right';
      ctx.fillStyle = secondaryInk;
      ctx.fillText(r.label, labelX, curY);

      ctx.textAlign = 'left';
      ctx.fillStyle = primaryInk;
      ctx.fillText(r.value!, valX, curY);

      if (r.dividerAfter) {
        const divY = curY + rowStep * 0.52;
        ctx.strokeStyle = dividerInk;
        ctx.lineWidth = 1 * unit;
        ctx.beginPath();
        ctx.moveTo(colX + 8 * unit, divY);
        ctx.lineTo(colX + colW, divY);
        ctx.stroke();
      }
      curY += rowStep;
    }

    if (resolvedBrand) {
      drawResolvedBrand(
        ctx,
        resolvedBrand,
        brandLogoImage,
        brandDisplayMode,
        colX + colW * 0.52,
        height - padB - 20 * unit,
        logoSizePx * 0.85,
        primaryInk,
        unit
      );
    }
    ctx.restore();
  } else if (isOverlay) {
    // Style E: Cinematic Caption / Overlay
    ctx.save();
    ctx.textAlign = 'center';
    const baseOverlayY = clipY + clipH - 26 * unit;
    const caption = signatureStr || locationStr;
    if (caption) {
      ctx.font = `italic 400 ${fontPx * 0.9}px ${fontFamily}`;
      ctx.fillStyle = secondaryInk;
      ctx.fillText(caption, width / 2, baseOverlayY - 26 * unit);
    }
    const bottomDetails = [cameraStr, exposureStr].filter(Boolean).join('   ·   ');
    if (bottomDetails) {
      ctx.font = `italic 700 ${fontPx * 1.02}px ${fontFamily}`;
      ctx.fillStyle = primaryInk;
      ctx.fillText(bottomDetails, width / 2, baseOverlayY);
    }
    ctx.restore();
  } else {
    const visibleItems = metadata.fields
      .filter((f) => f.visible)
      .map((f) => ({
        key: f.key,
        label: f.label,
        value: getMetadataFieldValue(f.key, exif, f, metadata.includeLocation),
      }))
      .filter((item): item is { key: typeof item.key; label: string; value: string } =>
        Boolean(item.value)
      );

    if (visibleItems.length > 0) {
      ctx.save();
      ctx.font = `500 ${fontPx}px ${fontFamily}`;
      if ('letterSpacing' in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${metadata.letterSpacing * unit}px`;
      }

      if (isSideColumn) {
        const colX = photoBoxX + photoBoxW + gap;
        let curY = padT + 8 * unit;
        const lineStep = fontPx * metadata.lineSpacing * 1.45;

        for (const item of visibleItems) {
          if (metadata.showLabels) {
            ctx.fillStyle = secondaryInk;
            ctx.font = `500 ${Math.max(9, fontPx * 0.8)}px ${fontFamily}`;
            ctx.fillText(item.label.toUpperCase(), colX, curY);
            curY += fontPx * 1.15;
          }
          ctx.fillStyle = primaryInk;
          ctx.font = `500 ${fontPx}px ${fontFamily}`;
          ctx.fillText(item.value, colX, curY);
          curY += lineStep;
        }
      } else {
        const metaY = isFilmStrip
          ? height - Math.max(16 * unit, padB * 0.26)
          : Math.min(height - 16 * unit, clipY + clipH + Math.max(24 * unit, padB * 0.52));

        const formattedParts = visibleItems.map((item) =>
          metadata.showLabels ? `${item.label}: ${item.value}` : item.value
        );
        if (signatureStr) {
          formattedParts.push(signatureStr);
        }

        const joined = formattedParts.join('   ·   ');
        const maxFooterW = Math.max(100, width - padL - padR);
        const measuredW = ctx.measureText(joined).width;
        if (measuredW > maxFooterW) {
          const fittedPx = Math.max(8 * unit, fontPx * (maxFooterW / measuredW));
          ctx.font = `500 ${fittedPx}px ${fontFamily}`;
        }
        ctx.fillStyle = primaryInk;
        if (metadata.alignment === 'left') {
          ctx.textAlign = 'left';
          ctx.fillText(joined, padL, metaY);
        } else if (metadata.alignment === 'right') {
          ctx.textAlign = 'right';
          ctx.fillText(joined, width - padR, metaY);
        } else {
          ctx.textAlign = 'center';
          ctx.fillText(joined, width / 2, metaY);
        }
      }

      ctx.restore();
    }
  }

  ctx.restore(); // End textOpacity scope

  // 5. Watermark, Template-Scoped Typography & Optional Universal Text Studio Layers
  drawWatermark(ctx, width, height, state, logoImage, unit, semantic.isDarkSurface);
  drawTextLayers(ctx, width, height, unit, state.templateTextLayers);
  if (state.showUniversalTextLayers !== false) {
    drawTextLayers(ctx, width, height, unit, state.textLayers);
  }

  return { width, height };
}

export function getExpectedExportDimensions(
  naturalWidth: number,
  naturalHeight: number,
  state: EditorState
): { width: number; height: number } {
  return computeOutputDimensions(naturalWidth, naturalHeight, state, 1800, true);
}

function encodeCanvasToBlob(
  canvas: HTMLCanvasElement,
  format: 'image/png' | 'image/jpeg',
  quality: number
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Failed to encode exported image.'));
      },
      format,
      format === 'image/jpeg' ? quality : undefined
    );
  });
}

function initWideGamutContextIfSupported(canvas: HTMLCanvasElement): CanvasOutputColorSpace {
  try {
    const ctx = canvas.getContext('2d', {
      colorSpace: 'display-p3',
    } as CanvasRenderingContext2DSettings);
    const attrs = ctx?.getContextAttributes?.() as { colorSpace?: string } | undefined;
    if (attrs?.colorSpace === 'display-p3') {
      return 'display-p3';
    }
  } catch {
    // Fallback gracefully to sRGB
  }
  return 'srgb';
}

export interface ExportCompositionResult {
  blob: Blob;
  width: number;
  height: number;
  previewUrl: string;
  exifPreserved: boolean;
  iccPreserved: boolean;
  colorSpace: CanvasOutputColorSpace;
}

export interface ExportCompositionOptions {
  previewOnly?: boolean;
  sourceMimeType?: string;
}

export async function exportCompositionToBlob(
  image: HTMLImageElement,
  exif: ExifMetadata,
  state: EditorState,
  logoImage: HTMLImageElement | null = null,
  brandLogoImage: HTMLImageElement | null = null,
  sourcePhotoBlob: Blob | null = null,
  options?: ExportCompositionOptions
): Promise<ExportCompositionResult> {
  await ensureTextLayerFontsLoaded([
    ...(state.templateTextLayers ?? []),
    ...(state.textLayers ?? []),
  ]);
  const offscreen = document.createElement('canvas');
  const colorSpace = initWideGamutContextIfSupported(offscreen);
  const previewOnly = Boolean(options?.previewOnly);

  const { width, height } = renderComposition({
    canvas: offscreen,
    image,
    logoImage,
    brandLogoImage,
    exif,
    state,
    targetBaseWidth: previewOnly ? 900 : 1800,
    isExport: !previewOnly,
  });

  const targetDims = previewOnly
    ? getExpectedExportDimensions(image.naturalWidth || width, image.naturalHeight || height, state)
    : { width, height };

  let blob = await encodeCanvasToBlob(
    offscreen,
    previewOnly && !state.exportSettings.transparentBackground
      ? 'image/jpeg'
      : state.exportSettings.format,
    previewOnly ? 0.85 : state.exportSettings.quality
  );

  let exifPreserved = false;
  let iccPreserved = false;
  const sourceLooksJpeg =
    Boolean(sourcePhotoBlob) &&
    (isJpegMimeType(options?.sourceMimeType) ||
      isJpegMimeType(sourcePhotoBlob?.type) ||
      sourcePhotoBlob?.type === '');

  if (
    !previewOnly &&
    state.exportSettings.format === 'image/jpeg' &&
    state.exportSettings.preserveExif !== false &&
    sourcePhotoBlob &&
    sourceLooksJpeg
  ) {
    const preserved = await preserveJpegExifOnExportWithDetails(
      sourcePhotoBlob,
      blob,
      colorSpace,
      { stripGps: state.exportSettings.preserveGps !== true }
    );
    blob = preserved.blob;
    exifPreserved = preserved.exifPreserved;
    iccPreserved = preserved.iccPreserved;
  }

  const previewUrl = URL.createObjectURL(blob);
  offscreen.width = 0;
  offscreen.height = 0;

  return {
    blob,
    width: targetDims.width,
    height: targetDims.height,
    previewUrl,
    exifPreserved,
    iccPreserved,
    colorSpace,
  };
}

export async function exportCarouselSlidesToBlobs(
  image: HTMLImageElement,
  exif: ExifMetadata,
  state: EditorState,
  logoImage: HTMLImageElement | null = null,
  brandLogoImage: HTMLImageElement | null = null,
  sourcePhotoBlob: Blob | null = null,
  sourceMimeType?: string
): Promise<Array<{ blob: Blob; width: number; height: number; previewUrl: string }>> {
  await ensureTextLayerFontsLoaded([
    ...(state.templateTextLayers ?? []),
    ...(state.textLayers ?? []),
  ]);
  const master = document.createElement('canvas');
  const colorSpace = initWideGamutContextIfSupported(master);
  const { width, height } = renderComposition({
    canvas: master,
    image,
    logoImage,
    brandLogoImage,
    exif,
    state: {
      ...state,
      frame: { ...state.frame, carouselMode: true },
    },
    targetBaseWidth: 2160,
    isExport: true,
  });

  const slideW = Math.floor(width / 2);
  const slides: Array<{ blob: Blob; width: number; height: number; previewUrl: string }> = [];
  const sourceLooksJpeg =
    Boolean(sourcePhotoBlob) &&
    (isJpegMimeType(sourceMimeType) ||
      isJpegMimeType(sourcePhotoBlob?.type) ||
      sourcePhotoBlob?.type === '');

  for (let i = 0; i < 2; i++) {
    const tile = document.createElement('canvas');
    tile.width = slideW;
    tile.height = height;
    const tCtx = tile.getContext('2d');
    if (tCtx) {
      tCtx.drawImage(master, i * slideW, 0, slideW, height, 0, 0, slideW, height);
    }
    let blob = await encodeCanvasToBlob(
      tile,
      state.exportSettings.format,
      state.exportSettings.quality
    );
    if (
      state.exportSettings.format === 'image/jpeg' &&
      state.exportSettings.preserveExif !== false &&
      sourcePhotoBlob &&
      sourceLooksJpeg
    ) {
      const preserved = await preserveJpegExifOnExportWithDetails(
        sourcePhotoBlob,
        blob,
        colorSpace,
        { stripGps: state.exportSettings.preserveGps !== true }
      );
      blob = preserved.blob;
    }
    slides.push({
      blob,
      width: slideW,
      height,
      previewUrl: URL.createObjectURL(blob),
    });
    tile.width = 0;
    tile.height = 0;
  }

  master.width = 0;
  master.height = 0;
  return slides;
}
