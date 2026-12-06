import React, { useRef, useState } from 'react';
import { Upload, Check, Trash2, Save, ArrowRight } from 'lucide-react';
import { CanvasPreview } from '../../components/editor/CanvasPreview';
import type {
  EditorState,
  FontFamilyOption,
  LoadedPhoto,
  WatermarkPosition,
  WatermarkSettings,
} from '../../types';

interface WatermarkPageProps {
  photo: LoadedPhoto | null;
  state: EditorState;
  logoImage: HTMLImageElement | null;
  onUpdateWatermark: (patch: Partial<WatermarkSettings>) => void;
  onSavePresetLocally: () => void;
  onBackToEditor: () => void;
}

const PRESETS: { name: string; patch: Partial<WatermarkSettings> }[] = [
  {
    name: 'Minimal Signature',
    patch: {
      enabled: true,
      mode: 'text',
      text: 'Shot by Studio',
      fontFamily: 'serif',
      fontSize: 20,
      opacity: 0.8,
      letterSpacing: 1,
      rotation: 0,
      repeatPattern: false,
      position: 'bottom-right',
    },
  },
  {
    name: 'Photographer Name',
    patch: {
      enabled: true,
      mode: 'text',
      text: 'ALEXANDER VANCE',
      fontFamily: 'sans',
      fontSize: 14,
      opacity: 0.75,
      letterSpacing: 3,
      rotation: 0,
      repeatPattern: false,
      position: 'bottom-center',
    },
  },
  {
    name: 'Studio Branding',
    patch: {
      enabled: true,
      mode: 'text',
      text: 'ARCHIVE // 2026',
      fontFamily: 'mono',
      fontSize: 13,
      opacity: 0.85,
      letterSpacing: 2,
      rotation: 0,
      repeatPattern: false,
      position: 'top-left',
    },
  },
  {
    name: 'Copyright Mark',
    patch: {
      enabled: true,
      mode: 'text',
      text: '© ALL RIGHTS RESERVED',
      fontFamily: 'mono',
      fontSize: 12,
      opacity: 0.35,
      letterSpacing: 2.4,
      rotation: -22,
      repeatPattern: true,
      patternGap: 180,
    },
  },
];

const POSITIONS: { id: WatermarkPosition; label: string }[] = [
  { id: 'top-left', label: 'TL' },
  { id: 'top-center', label: 'TC' },
  { id: 'top-right', label: 'TR' },
  { id: 'center', label: 'C' },
  { id: 'bottom-left', label: 'BL' },
  { id: 'bottom-center', label: 'BC' },
  { id: 'bottom-right', label: 'BR' },
  { id: 'custom', label: 'Custom' },
];

export const WatermarkPage: React.FC<WatermarkPageProps> = ({
  photo,
  state,
  logoImage,
  onUpdateWatermark,
  onSavePresetLocally,
  onBackToEditor,
}) => {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [savedToast, setSavedToast] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  const handleLogoUpload = (file: File | undefined) => {
    if (!file) return;
    setLogoError(null);
    const allowed = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']);
    if (!allowed.has(file.type)) {
      setLogoError('Logo must be PNG, JPEG, WebP, or SVG.');
      return;
    }
    if (file.size === 0 || file.size > 5 * 1024 * 1024) {
      setLogoError('Logo file must be under 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateWatermark({
          enabled: true,
          logoDataUrl: reader.result,
          mode: state.watermark.text.trim() ? 'both' : 'logo',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    onSavePresetLocally();
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
  };

  const wm = state.watermark;

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
      {/* Controls Column (below preview on mobile, left sidebar on desktop) */}
      <div className="order-2 lg:order-1 flex-1 min-h-0 overflow-y-auto overscroll-contain lg:flex-none lg:w-96 bg-white border-t lg:border-t-0 lg:border-r border-[#E6E3DC] p-4 sm:p-5 pb-20 lg:pb-5 space-y-5 shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-serif text-2xl text-[#202020]">Watermark Studio</h1>
            <p className="text-xs text-[#777772]">Design your signature or studio mark</p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={wm.enabled}
              onChange={(e) => onUpdateWatermark({ enabled: e.target.checked })}
              className="accent-[#8C9C7B] w-4 h-4"
            />
            <span>Active</span>
          </label>
        </div>

        {/* Presets */}
        <div>
          <label className="block text-[11px] font-medium uppercase tracking-wider text-[#777772] mb-2">
            Tasteful Presets
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => onUpdateWatermark(p.patch)}
                className="min-h-[40px] px-2.5 py-2 rounded border border-[#E6E3DC] bg-[#FAF9F6] hover:border-[#8C9C7B] text-left text-xs font-medium text-[#202020] transition-colors"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* Mode & Text */}
        <div className="space-y-3 pt-2 border-t border-[#E6E3DC]">
          <div className="grid grid-cols-3 gap-1.5">
            {(['text', 'logo', 'both'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onUpdateWatermark({ mode: m, enabled: true })}
                className={`min-h-[40px] py-1.5 rounded border text-xs capitalize ${
                  wm.mode === m
                    ? 'bg-[#252622] text-white border-[#252622]'
                    : 'bg-white text-[#202020] border-[#E6E3DC]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {(wm.mode === 'text' || wm.mode === 'both') && (
            <div>
              <label className="block text-xs font-medium text-[#202020] mb-1">
                Watermark Text
              </label>
              <input
                type="text"
                value={wm.text}
                onChange={(e) => onUpdateWatermark({ text: e.target.value, enabled: true })}
                placeholder="© Your Name"
                className="w-full px-3 py-1.5 text-xs border border-[#E6E3DC] rounded bg-white focus:outline-none focus:border-[#8C9C7B]"
              />
            </div>
          )}

          {(wm.mode === 'logo' || wm.mode === 'both') && (
            <div>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/svg+xml,image/webp,image/jpeg"
                className="hidden"
                onChange={(e) => handleLogoUpload(e.target.files?.[0])}
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded border border-[#E6E3DC] bg-[#FAF9F6] hover:bg-[#F5F3EE] text-xs font-medium"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {wm.logoDataUrl ? 'Replace Logo' : 'Upload Logo (PNG/SVG)'}
                </button>
                {wm.logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => onUpdateWatermark({ logoDataUrl: null })}
                    className="p-2 rounded border border-[#E6E3DC] text-[#777772] hover:text-red-600"
                    title="Remove logo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {logoError && (
                <p className="text-xs text-red-600 mt-1">{logoError}</p>
              )}
            </div>
          )}
        </div>

        {/* Position */}
        <div className="space-y-2.5 pt-2 border-t border-[#E6E3DC]">
          <label className="block text-[11px] font-medium uppercase tracking-wider text-[#777772]">
            Placement
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {POSITIONS.map((pos) => (
              <button
                key={pos.id}
                type="button"
                onClick={() => onUpdateWatermark({ position: pos.id, repeatPattern: false })}
                className={`py-1.5 rounded border text-[11px] font-mono ${
                  !wm.repeatPattern && wm.position === pos.id
                    ? 'bg-[#252622] text-white border-[#252622]'
                    : 'bg-white text-[#202020] border-[#E6E3DC]'
                }`}
              >
                {pos.label}
              </button>
            ))}
          </div>

          {wm.position === 'custom' && !wm.repeatPattern && (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <span className="text-[11px] text-[#777772]">X ({wm.customX}%)</span>
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={wm.customX}
                  onChange={(e) => onUpdateWatermark({ customX: Number(e.target.value) })}
                  className="w-full accent-[#8C9C7B]"
                />
              </div>
              <div>
                <span className="text-[11px] text-[#777772]">Y ({wm.customY}%)</span>
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={wm.customY}
                  onChange={(e) => onUpdateWatermark({ customY: Number(e.target.value) })}
                  className="w-full accent-[#8C9C7B]"
                />
              </div>
              {logoError && (
                <p className="text-xs text-red-600 mt-1">{logoError}</p>
              )}
            </div>
          )}

          <label className="flex items-center justify-between pt-1 text-xs">
            <span>Repeat Tile Pattern</span>
            <input
              type="checkbox"
              checked={wm.repeatPattern}
              onChange={(e) => onUpdateWatermark({ repeatPattern: e.target.checked })}
              className="accent-[#8C9C7B] w-4 h-4"
            />
          </label>
        </div>

        {/* Typography & Appearance */}
        <div className="space-y-3 pt-2 border-t border-[#E6E3DC]">
          <div className="grid grid-cols-3 gap-1.5">
            {(['sans', 'serif', 'mono'] as FontFamilyOption[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => onUpdateWatermark({ fontFamily: f })}
                className={`py-1.5 rounded border text-xs capitalize ${
                  wm.fontFamily === f
                    ? 'bg-[#252622] text-white border-[#252622]'
                    : 'bg-white text-[#202020] border-[#E6E3DC]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span>Opacity</span>
              <span className="font-mono text-[#777772]">{Math.round(wm.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={wm.opacity}
              onChange={(e) => onUpdateWatermark({ opacity: Number(e.target.value) })}
              className="w-full accent-[#8C9C7B]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span>Scale</span>
              <span className="font-mono text-[#777772]">{wm.scale.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.2}
              step={0.1}
              value={wm.scale}
              onChange={(e) => onUpdateWatermark({ scale: Number(e.target.value) })}
              className="w-full accent-[#8C9C7B]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span>Rotation</span>
              <span className="font-mono text-[#777772]">{wm.rotation}°</span>
            </div>
            <input
              type="range"
              min={-45}
              max={45}
              value={wm.rotation}
              onChange={(e) => onUpdateWatermark({ rotation: Number(e.target.value) })}
              className="w-full accent-[#8C9C7B]"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-medium block">Auto Contrast</span>
              <span className="text-[10px] text-[#777772]">Adapt ink for light &amp; dark frames</span>
            </div>
            <input
              type="checkbox"
              checked={wm.autoContrast !== false}
              onChange={(e) => onUpdateWatermark({ autoContrast: e.target.checked })}
              className="accent-[#8C9C7B] w-5 h-5"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs">Watermark Color</span>
            <input
              type="color"
              value={wm.color}
              onChange={(e) =>
                onUpdateWatermark({ color: e.target.value, autoContrast: false })
              }
              className="w-8 h-8 rounded border border-[#E6E3DC] cursor-pointer"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#E6E3DC] flex flex-col gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2 rounded border border-[#E6E3DC] bg-white hover:bg-[#F5F3EE] text-xs font-medium"
          >
            {savedToast ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#8C9C7B]" />
                Saved as Default Signature
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 text-[#8C9C7B]" />
                Save Signature Locally
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onBackToEditor}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#8C9C7B] text-white hover:bg-[#7A8A6A] text-xs font-medium"
          >
            <span>Apply in Photo Editor</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live Preview (sticky at top on mobile, side-by-side on desktop) */}
      <div className="order-1 lg:order-2 sticky top-0 z-20 lg:static h-[34dvh] min-h-[200px] shrink-0 lg:flex-1 lg:h-auto lg:min-h-[360px] flex flex-col overflow-hidden border-b border-[#E6E3DC] lg:border-b-0">
        {photo ? (
          <CanvasPreview
            photo={photo}
            exif={photo.exif}
            state={state}
            logoImage={logoImage}
          />
        ) : (
          <div className="flex-1 stillmark-stage-bg flex items-center justify-center p-8 text-center">
            <div className="max-w-sm bg-white border border-[#E6E3DC] rounded-lg p-6">
              <p className="text-sm font-medium text-[#202020]">No photograph loaded</p>
              <p className="text-xs text-[#777772] mt-1">
                Upload a photograph from Studio or Photo Editor to preview your watermark live on canvas.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
