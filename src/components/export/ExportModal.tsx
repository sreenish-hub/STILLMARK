import React, { useEffect, useState } from 'react';
import { Download, X, CheckCircle2, Info, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { BRAND } from '../../config/brand';
import { getBrandSvgImage } from '../../data/brands/cameraBrands';
import {
  exportCarouselSlidesToBlobs,
  exportCompositionToBlob,
  isDarkHex,
  resolveEffectiveBrandId,
} from '../../services/canvas/canvasRenderer';
import { formatFileSize } from '../../services/image/imageLoader';
import { formatAspectRatioSummary } from '../../utils/aspectRatio';
import type { EditorState, ExifMetadata, ExportSettings, LoadedPhoto } from '../../types';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  photo: LoadedPhoto;
  exif: ExifMetadata;
  state: EditorState;
  logoImage: HTMLImageElement | null;
  onUpdateExportSettings: (patch: Partial<ExportSettings>) => void;
  onExportSuccess?: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  photo,
  exif,
  state,
  logoImage,
  onUpdateExportSettings,
  onExportSuccess,
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [exportedFileSize, setExportedFileSize] = useState<number | null>(null);
  const [exportStatusNote, setExportStatusNote] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isExportingCarousel, setIsExportingCarousel] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    let createdUrl: string | null = null;

    const generate = async () => {
      setIsGenerating(true);
      setError(null);
      setDownloaded(false);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Failed to load source image for export.'));
          el.src = photo.objectUrl;
        });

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

        const res = await exportCompositionToBlob(
          img,
          exif,
          state,
          logoImage,
          brandLogoImage,
          photo.file,
          { previewOnly: true, sourceMimeType: photo.mimeType }
        );
        createdUrl = res.previewUrl;
        if (cancelled) {
          URL.revokeObjectURL(res.previewUrl);
          return;
        }
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return res.previewUrl;
        });
        setExportedFileSize(null);
        setExportStatusNote(null);
        setDimensions({ width: res.width, height: res.height });
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Export preview rendering failed.');
        }
      } finally {
        if (!cancelled) setIsGenerating(false);
      }
    };

    generate();

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [
    isOpen,
    photo.objectUrl,
    photo.mimeType,
    exif,
    state,
    logoImage,
  ]);

  const handleDownload = async () => {
    setIsExporting(true);
    setError(null);
    setDownloaded(false);
    try {
      // Yield one frame so the progress indicator paints before full-resolution encoding
      await new Promise((resolve) => setTimeout(resolve, 16));

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to load source image for export.'));
        el.src = photo.objectUrl;
      });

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

      const res = await exportCompositionToBlob(
        img,
        exif,
        state,
        logoImage,
        brandLogoImage,
        photo.file,
        { previewOnly: false, sourceMimeType: photo.mimeType }
      );

      const ext = state.exportSettings.format === 'image/png' ? 'png' : 'jpg';
      const baseName = photo.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9-_]+/g, '-');
      const prefix = state.exportSettings.filenamePrefix.trim() || 'stillmark';
      const fileName = `${prefix}-${baseName}.${ext}`;

      const a = document.createElement('a');
      a.href = res.previewUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(res.previewUrl), 1500);

      setDimensions({ width: res.width, height: res.height });
      setExportedFileSize(res.blob.size);
      if (state.exportSettings.format === 'image/jpeg' && state.exportSettings.preserveExif !== false) {
        const gpsNote = state.exportSettings.preserveGps === true ? 'with GPS' : 'GPS stripped';
        if (res.exifPreserved && res.iccPreserved) {
          setExportStatusNote(`EXIF + compatible ICC preserved (${gpsNote})`);
        } else if (res.exifPreserved) {
          setExportStatusNote(`EXIF preserved (${res.colorSpace.toUpperCase()}, ${gpsNote})`);
        } else {
          setExportStatusNote('No source EXIF segments found');
        }
      } else {
        setExportStatusNote(null);
      }
      setDownloaded(true);
      onExportSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  const isCarouselTemplate =
    state.frame.layout === 'circular-aperture-seal' && Boolean(state.frame.carouselMode);

  const handleDownloadCarouselSlides = async () => {
    setIsExportingCarousel(true);
    setError(null);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to load source image for carousel export.'));
        el.src = photo.objectUrl;
      });
      const resolvedBrand = resolveEffectiveBrandId(
        state.frame.brandLogoId,
        state.frame.brandBadge,
        exif,
        state.metadata.fields.find((f) => f.key === 'camera')?.customValue
      );
      const isDark = isDarkHex(state.frame.backgroundColor);
      const brandLogoImage = resolvedBrand ? await getBrandSvgImage(resolvedBrand, isDark) : null;
      const slides = await exportCarouselSlidesToBlobs(
        img,
        exif,
        state,
        logoImage,
        brandLogoImage,
        photo.file,
        photo.mimeType
      );
      const ext = state.exportSettings.format === 'image/png' ? 'png' : 'jpg';
      const baseName = photo.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9-_]+/g, '-');
      const prefix = state.exportSettings.filenamePrefix.trim() || 'stillmark';

      slides.forEach((slide, idx) => {
        const a = document.createElement('a');
        a.href = slide.previewUrl;
        a.download = `${prefix}-${baseName}-slide-${idx + 1}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(slide.previewUrl), 1500);
      });
      setDownloaded(true);
      onExportSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Carousel slide export failed.');
    } finally {
      setIsExportingCarousel(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202020]/50 backdrop-blur-[1px]">
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Export Photograph"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16 }}
            className="w-full max-w-2xl max-h-[90dvh] bg-white border border-[#E6E3DC] rounded-lg overflow-hidden shadow-lg flex flex-col"
          >
            <div className="px-5 py-3.5 border-b border-[#E6E3DC] flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-sm font-semibold text-[#202020]">Export Photograph</h2>
                <p className="text-xs text-[#777772]">
                  Preview final composition and download high-resolution file
                </p>
              </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close export modal"
                  className="w-[40px] h-[40px] inline-flex items-center justify-center rounded text-[#777772] hover:text-[#202020] hover:bg-[#F5F3EE]"
                >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 overflow-y-auto flex-1 min-h-0">
              {/* Preview */}
              <div className="stillmark-stage-bg border border-[#E6E3DC] rounded-md p-4 flex flex-col items-center justify-center min-h-[240px]">
                {isGenerating ? (
                  <div className="flex flex-col items-center gap-2 text-xs text-[#777772]">
                    <RefreshCw className="w-5 h-5 animate-spin text-[#8C9C7B]" />
                    <span>Composing final canvas...</span>
                  </div>
                ) : error ? (
                  <p className="text-xs text-red-600 text-center">{error}</p>
                ) : previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Final export preview"
                    className="max-h-56 w-auto object-contain stillmark-frame-shadow"
                  />
                ) : null}

                {dimensions && !isGenerating && (
                  <div className="mt-3 text-[11px] font-mono text-[#777772] flex items-center gap-3">
                    <span>
                      {exportedFileSize !== null ? 'Exported:' : 'Export target:'}{' '}
                      {dimensions.width} × {dimensions.height} px
                    </span>
                    {exportedFileSize !== null && (
                      <>
                        <span>·</span>
                        <span>{formatFileSize(exportedFileSize)}</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Options */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#202020] mb-1.5">
                    File Format
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['image/jpeg', 'image/png'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => onUpdateExportSettings({ format: fmt })}
                        className={`min-h-[40px] py-2 px-3 rounded border text-xs font-medium transition-colors ${
                          state.exportSettings.format === fmt
                            ? 'bg-[#252622] text-white border-[#252622]'
                            : 'bg-white text-[#202020] border-[#E6E3DC] hover:bg-[#F5F3EE]'
                        }`}
                      >
                        {fmt === 'image/jpeg' ? 'JPEG (.jpg)' : 'PNG (.png)'}
                      </button>
                    ))}
                  </div>
                </div>

                {state.exportSettings.format === 'image/jpeg' && (
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-[#202020]">JPEG Quality</span>
                      <span className="font-mono text-[#777772]">
                        {Math.round(state.exportSettings.quality * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1}
                      step={0.02}
                      value={state.exportSettings.quality}
                      onChange={(e) =>
                        onUpdateExportSettings({ quality: parseFloat(e.target.value) })
                      }
                      className="w-full accent-[#8C9C7B]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#202020] mb-1.5">
                    Resolution Scale
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 1, label: '1× (1800px)' },
                        { id: 2, label: '2× (3600px)' },
                        { id: 'original', label: 'Native' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={String(s.id)}
                        type="button"
                        onClick={() =>
                          onUpdateExportSettings({ scale: s.id, useCustomDimensions: false })
                        }
                        className={`min-h-[40px] py-2 px-2 rounded border text-xs font-medium transition-colors ${
                          !state.exportSettings.useCustomDimensions &&
                          state.exportSettings.scale === s.id
                            ? 'bg-[#252622] text-white border-[#252622]'
                            : 'bg-white text-[#202020] border-[#E6E3DC] hover:bg-[#F5F3EE]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-[#777772] mt-1.5">
                    Aspect ratio: <span className="font-mono text-[#202020]">{formatAspectRatioSummary(state.frame.aspectRatio, state.frame.customWidth, state.frame.customHeight)}</span>. Native exports at framed source proportions (4096 px max).
                  </p>
                </div>

                {state.exportSettings.format === 'image/png' && (
                  <label className="flex items-center justify-between text-xs pt-1">
                    <span className="text-[#202020]">Transparent Background</span>
                    <input
                      type="checkbox"
                      checked={state.exportSettings.transparentBackground}
                      onChange={(e) =>
                        onUpdateExportSettings({ transparentBackground: e.target.checked })
                      }
                      className="accent-[#8C9C7B] w-4 h-4"
                    />
                  </label>
                )}

                <div className="space-y-1.5">
                  <label className="flex items-center justify-between text-xs">
                    <span className="text-[#202020]">Custom Dimensions</span>
                    <input
                      type="checkbox"
                      checked={state.exportSettings.useCustomDimensions}
                      onChange={(e) =>
                        onUpdateExportSettings({ useCustomDimensions: e.target.checked })
                      }
                      className="accent-[#8C9C7B] w-4 h-4"
                    />
                  </label>
                  {state.exportSettings.useCustomDimensions && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={200}
                        max={4096}
                        value={state.exportSettings.customWidth}
                        onChange={(e) =>
                          onUpdateExportSettings({
                            customWidth: Math.max(200, Number(e.target.value)),
                          })
                        }
                        placeholder="Width"
                        className="px-2.5 py-1 text-xs font-mono border border-[#E6E3DC] rounded bg-white"
                      />
                      <input
                        type="number"
                        min={200}
                        max={4096}
                        value={state.exportSettings.customHeight}
                        onChange={(e) =>
                          onUpdateExportSettings({
                            customHeight: Math.max(200, Number(e.target.value)),
                          })
                        }
                        placeholder="Height"
                        className="px-2.5 py-1 text-xs font-mono border border-[#E6E3DC] rounded bg-white"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#202020] mb-1">
                    Filename Prefix
                  </label>
                  <input
                    type="text"
                    value={state.exportSettings.filenamePrefix}
                    onChange={(e) =>
                      onUpdateExportSettings({ filenamePrefix: e.target.value })
                    }
                    placeholder={BRAND.defaultExportPrefix}
                    className="w-full px-3 py-1.5 text-xs border border-[#E6E3DC] rounded bg-white focus:outline-none focus:border-[#8C9C7B]"
                  />
                </div>

                {state.exportSettings.format === 'image/jpeg' && photo.mimeType === 'image/jpeg' && (
                  <div className="space-y-2 pt-1">
                    <label className="flex items-center justify-between text-xs">
                      <span className="text-[#202020]">Preserve Original EXIF &amp; Color Profile</span>
                      <input
                        type="checkbox"
                        checked={state.exportSettings.preserveExif !== false}
                        onChange={(e) =>
                          onUpdateExportSettings({ preserveExif: e.target.checked })
                        }
                        className="accent-[#8C9C7B] w-4 h-4"
                      />
                    </label>
                    {state.exportSettings.preserveExif !== false && (
                      <label className="flex items-center justify-between text-xs pl-3 border-l border-[#E6E3DC]">
                        <span className="text-[#6E6E68]">Include GPS Coordinates in EXIF (opt-in)</span>
                        <input
                          type="checkbox"
                          checked={state.exportSettings.preserveGps === true}
                          onChange={(e) =>
                            onUpdateExportSettings({ preserveGps: e.target.checked })
                          }
                          className="accent-[#8C9C7B] w-4 h-4"
                        />
                      </label>
                    )}
                  </div>
                )}

                <div className="p-2.5 rounded bg-[#F5F3EE] border border-[#E6E3DC] flex items-start gap-2 text-[11px] text-[#777772]">
                  <Info className="w-3.5 h-3.5 text-[#8C9C7B] shrink-0 mt-0.5" />
                  <span>
                    {state.exportSettings.format === 'image/jpeg' &&
                    photo.mimeType === 'image/jpeg' &&
                    state.exportSettings.preserveExif !== false
                      ? state.exportSettings.preserveGps === true
                        ? 'Original JPEG EXIF metadata and source GPS coordinates will be preserved in the exported JPEG.'
                        : 'Original JPEG EXIF metadata is preserved with GPS coordinates stripped by default for privacy. Compatible ICC profiles matching the output color space are retained.'
                      : 'Canvas export generates a newly rendered image file. Your original file remains untouched.'}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#FAF9F6] border-t border-[#E6E3DC] flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs">
                {downloaded && (
                  <span className="inline-flex items-center gap-1.5 text-[#8C9C7B] font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    {exportStatusNote ? `Export downloaded · ${exportStatusNote}` : 'Export downloaded'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] px-3.5 py-2 rounded border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE]"
                >
                  Cancel
                </button>
                {isCarouselTemplate && (
                  <button
                    type="button"
                    disabled={isGenerating || isExporting || isExportingCarousel}
                    onClick={handleDownloadCarouselSlides}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-[#252622] bg-white text-[#202020] text-xs font-medium hover:bg-[#F5F3EE] disabled:opacity-50 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {isExportingCarousel ? 'Slicing...' : 'Export 2 Carousel Slides'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={isGenerating || isExporting || !previewUrl}
                  onClick={handleDownload}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#8C9C7B] text-white text-xs font-medium hover:bg-[#7A8A6A] disabled:opacity-50 transition-colors"
                >
                  {isExporting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Rendering {dimensions ? `${dimensions.width}×${dimensions.height}` : ''}...
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      Download {state.exportSettings.format === 'image/png' ? 'PNG' : 'JPEG'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
