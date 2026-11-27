import React, { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  LayoutGrid,
} from 'lucide-react';
import { getBrandSvgImage } from '../../data/brands/cameraBrands';
import {
  isDarkHex,
  renderComposition,
  resolveEffectiveBrandId,
} from '../../services/canvas/canvasRenderer';
import type { EditorState, ExifMetadata, LoadedPhoto } from '../../types';

interface CanvasPreviewProps {
  photo: LoadedPhoto;
  exif: ExifMetadata;
  state: EditorState;
  logoImage: HTMLImageElement | null;
  onOpenTemplatesDrawer?: () => void;
  compactMobilePreview?: boolean;
  onCollapseMobilePanel?: () => void;
}

export const CanvasPreview: React.FC<CanvasPreviewProps> = ({
  photo,
  exif,
  state,
  logoImage,
  onOpenTemplatesDrawer,
  compactMobilePreview = false,
  onCollapseMobilePanel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [showOriginal, setShowOriginal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [outputDims, setOutputDims] = useState<{ width: number; height: number }>({
    width: photo.naturalWidth,
    height: photo.naturalHeight,
  });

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
        exif
      );
      const isDark =
        state.frame.layout === 'editorial-overlay' ||
        state.frame.layout === 'cinematic-caption' ||
        state.frame.backgroundTexture === 'blur-backdrop' ||
        isDarkHex(state.frame.backgroundColor);

      const brandLogoImage = resolvedBrand
        ? await getBrandSvgImage(resolvedBrand, isDark)
        : null;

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

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#E8E4DB] relative">
      {/* Canvas Control Bar */}
      <div className="h-10 px-3 sm:px-4 border-b border-[#E6E3DC] bg-white/95 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          {onOpenTemplatesDrawer && (
            <button
              type="button"
              onClick={onOpenTemplatesDrawer}
              className="hidden lg:inline-flex min-[1380px]:hidden items-center gap-1.5 h-7 px-2.5 rounded border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE]"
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
          <button
            type="button"
            onMouseDown={() => setShowOriginal(true)}
            onMouseUp={() => setShowOriginal(false)}
            onMouseLeave={() => setShowOriginal(false)}
            onClick={() => setShowOriginal((v) => !v)}
            className={`inline-flex items-center gap-1 h-7 px-2 rounded text-xs font-medium border transition-colors ${
              showOriginal
                ? 'bg-[#252622] text-white border-[#252622]'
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
              className="lg:hidden inline-flex items-center gap-1 h-7 px-2 rounded border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020]"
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
            className="inline-flex items-center justify-center w-7 h-7 rounded border border-[#E6E3DC] bg-white text-[#202020] hover:bg-[#F5F3EE]"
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
        className={`${
          isFullscreen
            ? 'fixed inset-0 z-50 bg-[#1B1C19]/95 flex flex-col'
            : `flex-1 min-h-0 overflow-hidden flex items-center justify-center ${
                compactMobilePreview ? 'p-3' : 'p-4 lg:p-10'
              }`
        }`}
      >
        {isFullscreen && (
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
        )}

        <div
          className={`flex items-center justify-center w-full h-full ${
            isFullscreen ? 'flex-1 overflow-auto p-6' : ''
          }`}
        >
          {showOriginal ? (
            <img
              src={photo.objectUrl}
              alt="Original unframed photograph"
              style={{
                transform: `scale(${previewZoom})`,
                transformOrigin: 'center',
              }}
              className="max-w-full max-h-full object-contain shadow-[0_4px_20px_rgba(0,0,0,0.12)] transition-transform duration-150"
            />
          ) : (
            <canvas
              ref={canvasRef}
              style={{
                transform: `scale(${previewZoom})`,
                transformOrigin: 'center',
              }}
              className="max-w-full max-h-full w-auto h-auto object-contain shadow-[0_4px_20px_rgba(0,0,0,0.12)] transition-transform duration-150"
            />
          )}
        </div>
      </div>
    </div>
  );
};
