import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import {
  Maximize2,
  Minimize2,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  LayoutGrid,
  Type,
} from 'lucide-react';
import { getBrandSvgImage } from '../../data/brands/cameraBrands';
import { ensureTextLayerFontsLoaded } from '../../data/fonts/textStudioFonts';
import {
  isDarkHex,
  renderComposition,
  resolveEffectiveBrandId,
} from '../../services/canvas/canvasRenderer';
import type { EditorState, ExifMetadata, LoadedPhoto, TextLayer } from '../../types';

interface CanvasPreviewProps {
  photo: LoadedPhoto;
  exif: ExifMetadata;
  state: EditorState;
  logoImage: HTMLImageElement | null;
  onOpenTemplatesDrawer?: () => void;
  compactMobilePreview?: boolean;
  onCollapseMobilePanel?: () => void;
  textStudioActive?: boolean;
  selectedTextLayerId?: string | null;
  onToggleTextStudio?: () => void;
  onSelectTextLayer?: (id: string) => void;
  onUpdateTextLayer?: (id: string, patch: Partial<TextLayer>) => void;
  onBeginHistoryBatch?: () => void;
  onEndHistoryBatch?: () => void;
}

export function computeStageFitDimensions(
  stageWidth: number,
  stageHeight: number,
  contentWidth: number,
  contentHeight: number
): { width: number; height: number } | null {
  if (stageWidth <= 0 || stageHeight <= 0 || contentWidth <= 0 || contentHeight <= 0) {
    return null;
  }
  const scale = Math.min(stageWidth / contentWidth, stageHeight / contentHeight);
  return {
    width: Math.max(1, Math.floor(contentWidth * scale)),
    height: Math.max(1, Math.floor(contentHeight * scale)),
  };
}

export const CanvasPreview: React.FC<CanvasPreviewProps> = ({
  photo,
  exif,
  state,
  logoImage,
  onOpenTemplatesDrawer,
  compactMobilePreview = false,
  onCollapseMobilePanel,
  textStudioActive = false,
  selectedTextLayerId = null,
  onToggleTextStudio,
  onSelectTextLayer,
  onUpdateTextLayer,
  onBeginHistoryBatch,
  onEndHistoryBatch,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageViewportRef = useRef<HTMLDivElement>(null);
  const canvasControls = useAnimationControls();
  const prefersReducedMotion = useReducedMotion();
  const prevTemplateIdRef = useRef<string>(state.templateId);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [showOriginal, setShowOriginal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [outputDims, setOutputDims] = useState<{ width: number; height: number }>({
    width: photo.naturalWidth,
    height: photo.naturalHeight,
  });

  useEffect(() => {
    const el = stageViewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setStageSize((prev) => {
        const w = Math.floor(rect.width);
        const h = Math.floor(rect.height);
        return prev.width === w && prev.height === h ? prev : { width: w, height: h };
      });
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fittedOriginal = computeStageFitDimensions(
    stageSize.width,
    stageSize.height,
    photo.naturalWidth,
    photo.naturalHeight
  );
  const fittedCanvas = computeStageFitDimensions(
    stageSize.width,
    stageSize.height,
    outputDims.width,
    outputDims.height
  );

  useEffect(() => {
    let active = true;
    setLoadedImg(null);
    const img = new Image();
    img.onload = () => {
      if (active) setLoadedImg(img);
    };
    img.src = photo.objectUrl;
    return () => {
      active = false;
    };
  }, [photo.objectUrl]);

  useEffect(() => {
    if (!loadedImg || !canvasRef.current || showOriginal) return;
    let cancelled = false;

    const run = async () => {
      const resolvedBrand = resolveEffectiveBrandId(
        state.frame.brandLogoId,
        state.frame.brandBadge,
        exif,
        state.metadata.fields.find((f) => f.key === 'camera')?.customValue
      );
      const isDark =
        state.frame.layout === 'editorial-overlay' ||
        state.frame.layout === 'cinematic-caption' ||
        state.frame.backgroundTexture === 'blur-backdrop' ||
        isDarkHex(state.frame.backgroundColor);

      const brandLogoImage = resolvedBrand
        ? await getBrandSvgImage(resolvedBrand, isDark)
        : null;

      await ensureTextLayerFontsLoaded([
        ...(state.templateTextLayers ?? []),
        ...(state.textLayers ?? []),
      ]);
      if (cancelled || !canvasRef.current) return;
      const dims = renderComposition({
        canvas: canvasRef.current,
        image: loadedImg,
        logoImage,
        brandLogoImage,
        exif,
        state,
        targetBaseWidth: 1100,
      });
      setOutputDims(dims);
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [loadedImg, state, exif, logoImage, showOriginal]);

  // Subtle GPU-composited crossfade when switching templates (never unmounts or flashes)
  useEffect(() => {
    if (prevTemplateIdRef.current === state.templateId) return;
    prevTemplateIdRef.current = state.templateId;
    if (prefersReducedMotion || showOriginal) return;

    canvasControls.set({ opacity: 0.86 });
    void canvasControls.start({
      opacity: 1,
      transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
    });
  }, [state.templateId, prefersReducedMotion, showOriginal, canvasControls]);

  return (
    <div className="flex-1 flex flex-col min-h-0 stillmark-stage-bg relative">
      {/* Canvas Control Bar */}
      <div className="min-h-11 lg:min-h-10 py-1 px-2.5 sm:px-4 border-b border-[#E6E3DC] bg-white flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          {onOpenTemplatesDrawer && (
            <button
              type="button"
              onClick={onOpenTemplatesDrawer}
              className="hidden lg:inline-flex xl:hidden items-center gap-1.5 h-7 px-2.5 rounded border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE]"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#8C9C7B]" />
              <span>Templates</span>
            </button>
          )}
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-mono text-[#6E6E68]">
            <span>
              {outputDims.width}×{outputDims.height}
            </span>
            <span className="hidden sm:inline text-[#D5D0C6]">·</span>
            <span className="hidden sm:inline uppercase">{state.frame.aspectRatio}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onToggleTextStudio && (
            <button
              type="button"
              onClick={onToggleTextStudio}
              className={`inline-flex items-center gap-1 h-[40px] lg:h-7 px-2.5 rounded text-xs font-medium border transition-colors ${
                textStudioActive
                  ? 'bg-[#8C9C7B] text-white border-[#8C9C7B]'
                  : 'bg-white text-[#202020] border-[#E6E3DC] hover:bg-[#F5F3EE]'
              }`}
              title="Open Text Studio"
            >
              <Type className="w-3.5 h-3.5" />
              <span>Text Studio</span>
            </button>
          )}

          <button
            type="button"
            onMouseDown={() => setShowOriginal(true)}
            onMouseUp={() => setShowOriginal(false)}
            onMouseLeave={() => setShowOriginal(false)}
            onClick={() => setShowOriginal((v) => !v)}
            className={`inline-flex items-center gap-1 h-[40px] lg:h-7 min-w-[40px] lg:min-w-0 justify-center px-2.5 rounded text-xs font-medium border transition-colors ${
              showOriginal
                ? 'bg-[#8C9C7B] text-white border-[#8C9C7B]'
                : 'bg-white text-[#202020] border-[#E6E3DC] hover:bg-[#F5F3EE]'
            }`}
            title="Toggle Before / After preview"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {showOriginal ? 'Original' : 'Before / After'}
            </span>
          </button>

          <div className="hidden sm:flex items-center h-7 border border-[#E6E3DC] rounded bg-white">
            <button
              type="button"
              onClick={() => setPreviewZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
              className="px-2 h-full text-[#6E6E68] hover:text-[#202020]"
              title="Zoom out preview"
              aria-label="Zoom out preview"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPreviewZoom(1)}
              className="px-2 h-full text-xs font-mono text-[#202020] hover:bg-[#F5F3EE]"
              title="Reset preview zoom"
            >
              {Math.round(previewZoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setPreviewZoom((z) => Math.min(2, +(z + 0.25).toFixed(2)))}
              className="px-2 h-full text-[#6E6E68] hover:text-[#202020]"
              title="Zoom in preview"
              aria-label="Zoom in preview"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {compactMobilePreview && onCollapseMobilePanel && (
            <button
              type="button"
              onClick={onCollapseMobilePanel}
              className="lg:hidden inline-flex items-center gap-1 h-[40px] px-2.5 rounded border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020]"
              title="Expand preview"
              aria-label="Expand preview"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Expand</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="inline-flex items-center justify-center w-[40px] h-[40px] lg:w-7 lg:h-7 rounded border border-[#E6E3DC] bg-white text-[#202020] hover:bg-[#F5F3EE]"
            title="Fullscreen preview"
            aria-label="Fullscreen preview"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Centered Studio Canvas Viewport */}
      <div
        className={`flex-1 min-h-0 overflow-hidden flex items-center justify-center ${
          compactMobilePreview
            ? 'p-2 sm:p-3 [@media(max-height:520px)]:p-1.5'
            : 'p-2.5 sm:p-5 lg:p-8 [@media(max-height:520px)]:p-1.5'
        }`}
      >
        <div
          ref={stageViewportRef}
          className="flex items-center justify-center w-full h-full min-w-0 min-h-0"
        >
          {showOriginal ? (
            <img
              src={photo.objectUrl}
              alt="Original unframed photograph"
              style={{
                ...(fittedOriginal
                  ? { width: `${fittedOriginal.width}px`, height: `${fittedOriginal.height}px` }
                  : {}),
                transform: `scale(${previewZoom})`,
                transformOrigin: 'center',
              }}
              className="max-w-full max-h-full object-contain stillmark-frame-shadow transition-transform duration-150"
            />
          ) : (
            <div
              className="relative inline-flex items-center justify-center max-w-full max-h-full"
              style={{
                ...(fittedCanvas
                  ? { width: `${fittedCanvas.width}px`, height: `${fittedCanvas.height}px` }
                  : {}),
                transform: `scale(${previewZoom})`,
                transformOrigin: 'center',
              }}
            >
              <motion.canvas
                ref={canvasRef}
                animate={canvasControls}
                style={{
                  willChange: 'opacity',
                  ...(fittedCanvas
                    ? { width: `${fittedCanvas.width}px`, height: `${fittedCanvas.height}px` }
                    : {}),
                }}
                className="max-w-full max-h-full object-contain stillmark-frame-shadow transition-transform duration-150"
              />
              {textStudioActive &&
                state.showUniversalTextLayers !== false &&
                state.textLayers &&
                state.textLayers.length > 0 &&
                onSelectTextLayer &&
                onUpdateTextLayer && (
                  <div className="absolute inset-0 pointer-events-none">
                    {state.textLayers.map((layer) => {
                      const isSel = layer.id === selectedTextLayerId;
                      return (
                        <button
                          key={layer.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTextLayer(layer.id);
                          }}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            onSelectTextLayer(layer.id);
                            onBeginHistoryBatch?.();
                            const targetEl = e.currentTarget;
                            const parent = targetEl.parentElement;
                            if (!parent) {
                              onEndHistoryBatch?.();
                              return;
                            }
                            try {
                              targetEl.setPointerCapture(e.pointerId);
                            } catch {
                              // Fallback when pointer capture unavailable
                            }
                            const rect = parent.getBoundingClientRect();
                            const startX = e.clientX;
                            const startY = e.clientY;
                            const origX = layer.x;
                            const origY = layer.y;

                            const handleMove = (ev: PointerEvent) => {
                              const dxPct = ((ev.clientX - startX) / Math.max(1, rect.width)) * 100;
                              const dyPct = ((ev.clientY - startY) / Math.max(1, rect.height)) * 100;
                              onUpdateTextLayer(layer.id, {
                                x: Math.max(2, Math.min(98, Math.round((origX + dxPct) * 10) / 10)),
                                y: Math.max(2, Math.min(98, Math.round((origY + dyPct) * 10) / 10)),
                              });
                            };
                            const cleanup = (ev?: PointerEvent) => {
                              if (ev) {
                                try {
                                  if (targetEl.hasPointerCapture(ev.pointerId)) {
                                    targetEl.releasePointerCapture(ev.pointerId);
                                  }
                                } catch {
                                  // Ignore
                                }
                              }
                              window.removeEventListener('pointermove', handleMove);
                              window.removeEventListener('pointerup', cleanup);
                              window.removeEventListener('pointercancel', cleanup);
                              onEndHistoryBatch?.();
                            };
                            window.addEventListener('pointermove', handleMove);
                            window.addEventListener('pointerup', cleanup);
                            window.addEventListener('pointercancel', cleanup);
                          }}
                          style={{
                            left: `${layer.x}%`,
                            top: `${layer.y}%`,
                            transform:
                              layer.x < 24
                                ? 'translate(0%, -100%)'
                                : layer.x > 76
                                ? 'translate(-100%, -100%)'
                                : 'translate(-50%, -100%)',
                          }}
                          aria-label={`Drag ${layer.name}`}
                          className={`pointer-events-auto touch-none absolute -mt-2 px-2 py-1 rounded text-[10px] font-mono transition-colors cursor-move select-none inline-flex items-center gap-1 ${
                            isSel
                              ? 'bg-[#8C9C7B]/95 text-white ring-1 ring-white/80 shadow'
                              : 'bg-black/55 text-white/85 hover:bg-[#8C9C7B]/80'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-white/90 shrink-0" />
                          <span>{layer.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
            </div>
          )}
        </div>
      </div>

      {/* Smooth Fullscreen Preview Overlay */}
      <AnimatePresence>
        {isFullscreen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 bg-[#1B1C19]/95 flex flex-col"
          >
            <div className="h-14 px-5 flex items-center justify-between text-white border-b border-white/10 shrink-0">
              <span className="text-xs font-mono text-white/75 truncate max-w-[60%]">
                {photo.name}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewZoom(1)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded text-xs bg-white/10 hover:bg-white/20"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded text-xs bg-white text-[#202020] font-medium"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  Close
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-6 flex items-center justify-center">
              {showOriginal ? (
                <img
                  src={photo.objectUrl}
                  alt="Original unframed photograph fullscreen"
                  style={{
                    transform: `scale(${previewZoom})`,
                    transformOrigin: 'center',
                  }}
                  className="max-w-full max-h-full object-contain shadow-[0_8px_32px_rgba(0,0,0,0.35)] transition-transform duration-150"
                />
              ) : (
                <img
                  src={canvasRef.current?.toDataURL('image/png') ?? photo.objectUrl}
                  alt="Framed photograph fullscreen"
                  style={{
                    transform: `scale(${previewZoom})`,
                    transformOrigin: 'center',
                  }}
                  className="max-w-full max-h-full object-contain shadow-[0_8px_32px_rgba(0,0,0,0.35)] transition-transform duration-150"
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
