import React, { useEffect, useState } from 'react';
import { Download, X, CheckCircle2, Info, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { BRAND } from '../../config/brand';
import { getBrandSvgImage } from '../../data/brands/cameraBrands';
import {
  exportCompositionToBlob,
  isDarkHex,
  resolveEffectiveBrandId,
} from '../../services/canvas/canvasRenderer';
import { formatFileSize } from '../../services/image/imageLoader';
import type { EditorState, ExifMetadata, ExportSettings, LoadedPhoto } from '../../types';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  photo: LoadedPhoto;
  exif: ExifMetadata;
  state: EditorState;
  logoImage: HTMLImageElement | null;
  onUpdateExportSettings: (patch: Partial<ExportSettings>) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  photo,
  exif,
  state,
  logoImage,
  onUpdateExportSettings,
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [blobResult, setBlobResult] = useState<Blob | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

        const res = await exportCompositionToBlob(img, exif, state, logoImage, brandLogoImage);
        createdUrl = res.previewUrl;
        if (cancelled) {
          URL.revokeObjectURL(res.previewUrl);
          return;
        }
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return res.previewUrl;
        });
        setBlobResult(res.blob);
        setDimensions({ width: res.width, height: res.height });
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Export rendering failed.');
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
    exif,
    state,
    logoImage,
  ]);

  const handleDownload = () => {
    if (!blobResult) return;
    const ext = state.exportSettings.format === 'image/png' ? 'png' : 'jpg';
    const baseName = photo.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9-_]+/g, '-');
    const prefix = state.exportSettings.filenamePrefix.trim() || 'stillmark';
    const fileName = `${prefix}-${baseName}.${ext}`;

    const url = URL.createObjectURL(blobResult);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloaded(true);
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
                className="p-1.5 rounded text-[#777772] hover:text-[#202020] hover:bg-[#F5F3EE]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 overflow-y-auto flex-1 min-h-0">
              {/* Preview */}
              <div className="bg-[#F5F3EE] border border-[#E6E3DC] rounded-md p-4 flex flex-col items-center justify-center min-h-[240px]">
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
                    className="max-h-56 w-auto object-contain border border-[#D8D4CB]"
                  />
                ) : null}

                {dimensions && blobResult && !isGenerating && (
                  <div className="mt-3 text-[11px] font-mono text-[#777772] flex items-center gap-3">
                    <span>{dimensions.width} × {dimensions.height} px</span>
                    <span>·</span>
                    <span>{formatFileSize(blobResult.size)}</span>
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
                        className={`py-2 px-3 rounded border text-xs font-medium transition-colors ${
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
                        { id: 1, label: '1× (Std)' },
                        { id: 2, label: '2× (High)' },
                        { id: 'original', label: 'Original' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={String(s.id)}
                        type="button"
                        onClick={() =>
                          onUpdateExportSettings({ scale: s.id, useCustomDimensions: false })
                        }
                        className={`py-2 px-2 rounded border text-xs font-medium transition-colors ${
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

                <div className="p-2.5 rounded bg-[#F5F3EE] border border-[#E6E3DC] flex items-start gap-2 text-[11px] text-[#777772]">
                  <Info className="w-3.5 h-3.5 text-[#8C9C7B] shrink-0 mt-0.5" />
                  <span>
                    Canvas export generates a newly rendered image file and does not embed original EXIF tags. Your original file remains untouched.
                  </span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#FAF9F6] border-t border-[#E6E3DC] flex items-center justify-between">
              <div className="text-xs">
                {downloaded && (
                  <span className="inline-flex items-center gap-1.5 text-[#8C9C7B] font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    Export downloaded
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isGenerating || !blobResult}
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#252622] text-white text-xs font-medium hover:bg-[#202020] disabled:opacity-50 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download {state.exportSettings.format === 'image/png' ? 'PNG' : 'JPEG'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
