import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Aperture,
  ArrowDown,
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  FlipHorizontal,
  FlipVertical,
  Info,
  MapPin,
  Maximize,
  Minimize,
  RotateCcw,
  RotateCw,
  Sliders,
  Sparkles,
  Stamp,
  Type,
  User,
} from 'lucide-react';
import {
  CAMERA_BRANDS,
  detectCameraBrand,
  type CameraBrandId,
} from '../../data/brands/cameraBrands';
import { getMetadataFieldValue } from '../../services/exif/exifService';
import {
  TEXT_FONT_MAP,
  TEXT_STUDIO_FONTS,
  type TextFontCategory,
} from '../../data/fonts/textStudioFonts';
import type {
  EditorState,
  ExifMetadata,
  FontFamilyOption,
  FrameSettings,
  MetadataFieldKey,
  MetadataTypographySettings,
  PhotoAdjustments,
  TextLayer,
  WatermarkSettings,
} from '../../types';
import {
  ASPECT_RATIO_PRESETS,
  CUSTOM_RATIO_MAX,
  CUSTOM_RATIO_MIN,
  DEFAULT_CUSTOM_HEIGHT,
  DEFAULT_CUSTOM_WIDTH,
  validateCustomRatioDimensions,
} from '../../utils/aspectRatio';

export interface EditorPanelProps {
  state: EditorState;
  exif: ExifMetadata;
  onUpdateFrame: (patch: Partial<FrameSettings>) => void;
  onUpdatePhoto: (patch: Partial<PhotoAdjustments>) => void;
  onUpdateMetadata: (patch: Partial<MetadataTypographySettings>) => void;
  onUpdateWatermark: (patch: Partial<WatermarkSettings>) => void;
  onUpdateTemplateTextLayers?: (layers: TextLayer[]) => void;
  onOpenWatermarkStudio: () => void;
}

const BG_SWATCHES = [
  '#FFFFFF',
  '#FAF9F6',
  '#F5F3EE',
  '#E6E3DC',
  '#252622',
  '#000000',
  '#B91C1C',
  '#1D4ED8',
];

interface CollapsibleSectionProps {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  icon: Icon,
  defaultOpen = false,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-[#E6E3DC] rounded-md bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between bg-[#FAF9F6] hover:bg-[#F5F3EE] transition-colors text-left"
      >
        <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#202020]">
          <Icon className="w-4 h-4 text-[#8C9C7B]" />
          {title}
        </span>
        {open ? (
          <ChevronDown className="w-4 h-4 text-[#777772]" />
        ) : (
          <ChevronRight className="w-4 h-4 text-[#777772]" />
        )}
      </button>
      {open && <div className="p-3.5 space-y-3 border-t border-[#E6E3DC]">{children}</div>}
    </div>
  );
};

/* ============================================================================
 * 1. PHOTO CONTROLS (Aspect Ratio, Placement, Crop, Zoom, Pan, Rotate, Flip)
 * ========================================================================== */
export const PhotoControlsPanel: React.FC<
  Pick<EditorPanelProps, 'state' | 'onUpdateFrame' | 'onUpdatePhoto'>
> = ({ state, onUpdateFrame, onUpdatePhoto }) => {
  const [customWidthDraft, setCustomWidthDraft] = useState(
    String(state.frame.customWidth || DEFAULT_CUSTOM_WIDTH)
  );
  const [customHeightDraft, setCustomHeightDraft] = useState(
    String(state.frame.customHeight || DEFAULT_CUSTOM_HEIGHT)
  );
  const [customRatioError, setCustomRatioError] = useState<string | null>(null);

  const handleCustomRatioChange = (nextW: string, nextH: string) => {
    setCustomWidthDraft(nextW);
    setCustomHeightDraft(nextH);
    const check = validateCustomRatioDimensions(nextW, nextH);
    if (!check.valid) {
      setCustomRatioError(check.error);
      return;
    }
    setCustomRatioError(null);
    onUpdateFrame({
      aspectRatio: 'custom',
      customWidth: check.width,
      customHeight: check.height,
    });
  };

  const handleResetCustomRatio = () => {
    setCustomWidthDraft(String(DEFAULT_CUSTOM_WIDTH));
    setCustomHeightDraft(String(DEFAULT_CUSTOM_HEIGHT));
    setCustomRatioError(null);
    onUpdateFrame({
      aspectRatio: 'original',
      customWidth: DEFAULT_CUSTOM_WIDTH,
      customHeight: DEFAULT_CUSTOM_HEIGHT,
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68]">
            Canvas Aspect Ratio
          </label>
          <span className="text-[10px] text-[#777772]">Shape · Resolution on Export</span>
        </div>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Canvas aspect ratio">
          {ASPECT_RATIO_PRESETS.map((ar) => {
            const active = state.frame.aspectRatio === ar.id;
            return (
              <button
                key={ar.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setCustomRatioError(null);
                  onUpdateFrame({ aspectRatio: ar.id });
                }}
                className={`min-h-[46px] px-2.5 py-2 rounded-md border text-left flex items-center gap-2.5 transition-colors ${
                  active
                    ? 'bg-[#252622] text-white border-[#252622]'
                    : 'bg-white text-[#202020] border-[#E6E3DC] hover:bg-[#F5F3EE]'
                }`}
              >
                <span className="w-6 h-6 flex items-center justify-center shrink-0">
                  <span
                    aria-hidden="true"
                    style={{ width: `${ar.previewW}px`, height: `${ar.previewH}px` }}
                    className={`rounded-[2px] border-[1.5px] ${
                      active ? 'border-[#8C9C7B] bg-white/10' : 'border-current opacity-65'
                    }`}
                  />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-mono leading-tight">{ar.code}</span>
                  <span
                    className={`block text-[10px] leading-tight truncate ${
                      active ? 'text-[#D5D0C6]' : 'text-[#777772]'
                    }`}
                  >
                    {ar.label}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        {state.frame.aspectRatio === 'custom' && (
          <div className="mt-2.5 p-2.5 rounded-md border border-[#E6E3DC] bg-[#FAF9F6] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#202020]">
                Custom Ratio (W : H)
              </span>
              <button
                type="button"
                onClick={handleResetCustomRatio}
                className="text-[11px] font-medium text-[#8C9C7B] hover:underline min-h-[28px] px-1.5"
              >
                Reset
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="custom-ratio-w" className="block text-[10px] text-[#6E6E68] mb-1">
                  Width
                </label>
                <input
                  id="custom-ratio-w"
                  type="number"
                  min={CUSTOM_RATIO_MIN}
                  max={CUSTOM_RATIO_MAX}
                  value={customWidthDraft}
                  onChange={(e) => handleCustomRatioChange(e.target.value, customHeightDraft)}
                  aria-label="Custom ratio width"
                  placeholder="16"
                  className="w-full h-10 px-2.5 text-xs font-mono border border-[#E6E3DC] rounded-md bg-white"
                />
              </div>
              <div>
                <label htmlFor="custom-ratio-h" className="block text-[10px] text-[#6E6E68] mb-1">
                  Height
                </label>
                <input
                  id="custom-ratio-h"
                  type="number"
                  min={CUSTOM_RATIO_MIN}
                  max={CUSTOM_RATIO_MAX}
                  value={customHeightDraft}
                  onChange={(e) => handleCustomRatioChange(customWidthDraft, e.target.value)}
                  aria-label="Custom ratio height"
                  placeholder="9"
                  className="w-full h-10 px-2.5 text-xs font-mono border border-[#E6E3DC] rounded-md bg-white"
                />
              </div>
            </div>
            {customRatioError && (
              <p role="alert" className="text-[11px] text-[#9E1F18]">
                {customRatioError}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-[#E6E3DC]">
        <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68] mb-2">
          Image Placement
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'contain', label: 'Contain', icon: Minimize },
              { id: 'cover', label: 'Cover', icon: Maximize },
              { id: 'fill-background', label: 'Fill Blur', icon: Sparkles },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() =>
                onUpdatePhoto({ fitMode: id, zoom: 1, offsetX: 0, offsetY: 0 })
              }
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 py-2 rounded-md border text-xs font-medium ${
                state.photo.fitMode === id
                  ? 'bg-[#252622] text-white border-[#252622]'
                  : 'bg-white text-[#202020] border-[#E6E3DC] hover:bg-[#F5F3EE]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="space-y-3.5 mt-4">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span>Zoom</span>
              <span className="font-mono text-[#6E6E68]">{state.photo.zoom.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.5}
              step={0.05}
              value={state.photo.zoom}
              onChange={(e) => onUpdatePhoto({ zoom: Number(e.target.value) })}
              className="w-full h-2 accent-[#8C9C7B]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="block text-xs text-[#6E6E68] mb-1">Pan X</span>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.02}
                value={state.photo.offsetX}
                onChange={(e) => onUpdatePhoto({ offsetX: Number(e.target.value) })}
                className="w-full h-2 accent-[#8C9C7B]"
              />
            </div>
            <div>
              <span className="block text-xs text-[#6E6E68] mb-1">Pan Y</span>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.02}
                value={state.photo.offsetY}
                onChange={(e) => onUpdatePhoto({ offsetY: Number(e.target.value) })}
                className="w-full h-2 accent-[#8C9C7B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                onUpdatePhoto({
                  rotation: ((state.photo.rotation + 270) % 360) as 0 | 90 | 180 | 270,
                })
              }
              className="min-h-[44px] flex items-center justify-center rounded-md border border-[#E6E3DC] hover:bg-[#F5F3EE]"
              title="Rotate Left 90°"
              aria-label="Rotate Left 90 degrees"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdatePhoto({
                  rotation: ((state.photo.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                })
              }
              className="min-h-[44px] flex items-center justify-center rounded-md border border-[#E6E3DC] hover:bg-[#F5F3EE]"
              title="Rotate Right 90°"
              aria-label="Rotate Right 90 degrees"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onUpdatePhoto({ flipH: !state.photo.flipH })}
              className={`min-h-[44px] flex items-center justify-center rounded-md border ${
                state.photo.flipH ? 'bg-[#252622] text-white border-[#252622]' : 'border-[#E6E3DC]'
              }`}
              title="Flip Horizontal"
              aria-label="Flip Horizontal"
            >
              <FlipHorizontal className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onUpdatePhoto({ flipV: !state.photo.flipV })}
              className={`min-h-[44px] flex items-center justify-center rounded-md border ${
                state.photo.flipV ? 'bg-[#252622] text-white border-[#252622]' : 'border-[#E6E3DC]'
              }`}
              title="Flip Vertical"
              aria-label="Flip Vertical"
            >
              <FlipVertical className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdatePhoto({
                  zoom: 1,
                  offsetX: 0,
                  offsetY: 0,
                  rotation: 0,
                  flipH: false,
                  flipV: false,
                })
              }
              className="min-h-[44px] flex items-center justify-center rounded-md border border-[#E6E3DC] text-xs font-medium text-[#6E6E68] hover:text-[#202020]"
              title="Reset Photo"
              aria-label="Reset Photo Adjustments"
            >
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. DETAILS CONTROLS (Identity, Camera, Lens, Exposure, Additional Info)
 * ========================================================================== */
export const DetailsControlsPanel: React.FC<
  Pick<EditorPanelProps, 'state' | 'exif' | 'onUpdateMetadata' | 'onUpdateTemplateTextLayers'>
> = ({ state, exif, onUpdateMetadata, onUpdateTemplateTextLayers }) => {
  const detectedBrand = detectCameraBrand(exif.cameraMake, exif.cameraModel);

  const toggleField = (key: MetadataFieldKey) => {
    const next = state.metadata.fields.map((f) =>
      f.key === key ? { ...f, visible: !f.visible } : f
    );
    onUpdateMetadata({ fields: next });
  };

  const moveField = (key: MetadataFieldKey, direction: -1 | 1) => {
    const idx = state.metadata.fields.findIndex((f) => f.key === key);
    if (idx === -1) return;
    const target = idx + direction;
    if (target < 0 || target >= state.metadata.fields.length) return;
    const copy = [...state.metadata.fields];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onUpdateMetadata({ fields: copy });
  };

  const updateFieldCustomValue = (
    key: MetadataFieldKey,
    customValue: string | undefined
  ) => {
    const next = state.metadata.fields.map((f) =>
      f.key === key ? { ...f, customValue } : f
    );
    onUpdateMetadata({ fields: next });
  };

  const renderFieldRow = (key: MetadataFieldKey) => {
    const field = state.metadata.fields.find((f) => f.key === key);
    if (!field) return null;
    const idx = state.metadata.fields.indexOf(field);
    const exifVal = getMetadataFieldValue(
      field.key,
      exif,
      { ...field, customValue: undefined },
      state.metadata.includeLocation
    );

    return (
      <div
        key={field.key}
        className={`p-2.5 rounded-md border text-xs ${
          field.visible ? 'border-[#E6E3DC] bg-white' : 'border-[#E6E3DC]/60 bg-[#FAF9F6] opacity-70'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => toggleField(field.key)}
            className="min-h-[36px] inline-flex items-center gap-2 font-medium text-[#202020]"
          >
            {field.visible ? (
              <Eye className="w-4 h-4 text-[#8C9C7B]" />
            ) : (
              <EyeOff className="w-4 h-4 text-[#6E6E68]" />
            )}
            <span>{field.label}</span>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => moveField(field.key, -1)}
              disabled={idx === 0}
              className="w-8 h-8 inline-flex items-center justify-center rounded text-[#6E6E68] hover:text-[#202020] disabled:opacity-30"
              title="Move up"
              aria-label={`Move ${field.label} up`}
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => moveField(field.key, 1)}
              disabled={idx === state.metadata.fields.length - 1}
              className="w-8 h-8 inline-flex items-center justify-center rounded text-[#6E6E68] hover:text-[#202020] disabled:opacity-30"
              title="Move down"
              aria-label={`Move ${field.label} down`}
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {field.visible && (
          <div className="mt-1.5 space-y-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-[#6E6E68]">
                {field.customValue !== undefined
                  ? 'Manual override'
                  : exifVal
                  ? 'Extracted from EXIF'
                  : 'No EXIF data'}
              </span>
              {field.customValue !== undefined && (
                <button
                  type="button"
                  onClick={() => updateFieldCustomValue(field.key, undefined)}
                  className="text-[#8C9C7B] hover:underline font-medium"
                >
                  Reset
                </button>
              )}
            </div>
            <input
              type="text"
              value={field.customValue ?? exifVal ?? ''}
              onChange={(e) => updateFieldCustomValue(field.key, e.target.value)}
              placeholder="Unavailable — enter custom value"
              className="w-full h-9 px-2.5 text-xs font-mono border border-[#E6E3DC] rounded-md bg-[#FAF9F6] focus:bg-white focus:outline-none focus:border-[#8C9C7B]"
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {!exif.hasExif && (
        <div className="p-3 rounded-md bg-[#F5F3EE] border border-[#E6E3DC] text-xs text-[#6E6E68]">
          No EXIF camera metadata found. Missing fields show as Unavailable; enter custom values in any section below.
        </div>
      )}

      {state.templateTextLayers &&
        state.templateTextLayers.length > 0 &&
        onUpdateTemplateTextLayers && (
          <CollapsibleSection title="Template Typography" icon={Type} defaultOpen>
            <div className="space-y-3">
              {state.templateTextLayers.map((tl) => {
                const fontDef = TEXT_FONT_MAP.get(tl.fontId);
                const updateLayer = (patch: Partial<TextLayer>) => {
                  onUpdateTemplateTextLayers(
                    state.templateTextLayers!.map((item) =>
                      item.id === tl.id ? { ...item, ...patch } : item
                    )
                  );
                };
                return (
                  <div
                    key={tl.id}
                    className="p-2.5 rounded-md border border-[#E6E3DC] bg-[#FAF9F6] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#202020]">
                        {tl.name}
                      </span>
                      {tl.text && (
                        <button
                          type="button"
                          onClick={() => updateLayer({ text: '' })}
                          className="text-[11px] text-[#6E6E68] hover:text-[#202020] underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      value={tl.text}
                      onChange={(e) => updateLayer({ text: e.target.value })}
                      placeholder={`Enter ${tl.name.toLowerCase()}...`}
                      className="w-full h-9 px-2.5 text-xs border border-[#E6E3DC] rounded bg-white"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-[#6E6E68] mb-0.5">
                          Font
                        </label>
                        <select
                          value={tl.fontId}
                          onChange={(e) => {
                            const nextDef = TEXT_FONT_MAP.get(e.target.value);
                            updateLayer({
                              fontId: e.target.value,
                              fontWeight: nextDef?.weights[0] ?? 400,
                              italic: nextDef?.hasItalic ? tl.italic : false,
                            });
                          }}
                          className="w-full h-8 px-2 text-[11px] border border-[#E6E3DC] rounded bg-white text-[#202020]"
                        >
                          {(['calligraphy', 'serif', 'sans', 'mono'] as TextFontCategory[]).map(
                            (cat) => (
                              <optgroup key={cat} label={cat.toUpperCase()}>
                                {TEXT_STUDIO_FONTS.filter((f) => f.category === cat).map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.name}
                                  </option>
                                ))}
                              </optgroup>
                            )
                          )}
                        </select>
                      </div>
                      <div className="flex items-end gap-1.5">
                        <input
                          type="color"
                          value={tl.color}
                          onChange={(e) => updateLayer({ color: e.target.value })}
                          aria-label={`${tl.name} color`}
                          className="w-8 h-8 rounded border border-[#E6E3DC] bg-white p-0.5 cursor-pointer shrink-0"
                        />
                        <div className="grid grid-cols-3 gap-0.5 flex-1">
                          {(['left', 'center', 'right'] as const).map((al) => (
                            <button
                              key={al}
                              type="button"
                              onClick={() => updateLayer({ alignment: al })}
                              className={`h-8 rounded border text-[10px] uppercase ${
                                tl.alignment === al
                                  ? 'bg-[#252622] text-white border-[#252622]'
                                  : 'bg-white text-[#202020] border-[#E6E3DC]'
                              }`}
                            >
                              {al[0]}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="flex justify-between text-[10px] text-[#6E6E68]">
                          <span>Size</span>
                          <span className="font-mono">{tl.fontSize}px</span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={120}
                          value={tl.fontSize}
                          onChange={(e) => updateLayer({ fontSize: Number(e.target.value) })}
                          className="w-full accent-[#8C9C7B]"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-[#6E6E68]">
                          <span>Tracking</span>
                          <span className="font-mono">{tl.letterSpacing}</span>
                        </div>
                        <input
                          type="range"
                          min={-2}
                          max={12}
                          step={0.5}
                          value={tl.letterSpacing}
                          onChange={(e) =>
                            updateLayer({ letterSpacing: Number(e.target.value) })
                          }
                          className="w-full accent-[#8C9C7B]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="flex justify-between text-[10px] text-[#6E6E68]">
                          <span>Pos X</span>
                          <span className="font-mono">{Math.round(tl.x)}%</span>
                        </div>
                        <input
                          type="range"
                          min={4}
                          max={96}
                          value={tl.x}
                          onChange={(e) => updateLayer({ x: Number(e.target.value) })}
                          className="w-full accent-[#8C9C7B]"
                        />
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-[#6E6E68]">
                          <span>Pos Y</span>
                          <span className="font-mono">{Math.round(tl.y)}%</span>
                        </div>
                        <input
                          type="range"
                          min={4}
                          max={96}
                          value={tl.y}
                          onChange={(e) => updateLayer({ y: Number(e.target.value) })}
                          className="w-full accent-[#8C9C7B]"
                        />
                      </div>
                    </div>

                    {fontDef?.hasItalic && (
                      <label className="flex items-center justify-between text-[11px] text-[#6E6E68]">
                        <span>Italic</span>
                        <input
                          type="checkbox"
                          checked={tl.italic}
                          onChange={(e) => updateLayer({ italic: e.target.checked })}
                          className="accent-[#8C9C7B] w-3.5 h-3.5"
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </CollapsibleSection>
        )}

      {state.frame.layout === 'quiet-kind-of-green' &&
        !(state.templateTextLayers && state.templateTextLayers.length > 0) && (() => {
        const eo = state.metadata.editorialOverlay ?? {
          heading: 'A moment in stillness',
          paragraph: 'Some moments deserve to be remembered.',
          position: 'auto' as const,
          alignment: 'left' as const,
          headingSize: 48,
          paragraphSize: 14,
        };
        const updateEditorialOverlay = (
          patch: Partial<NonNullable<typeof state.metadata.editorialOverlay>>
        ) => {
          onUpdateMetadata({
            editorialOverlay: { ...eo, ...patch },
          });
        };
        return (
          <CollapsibleSection title="Editorial Heading & Paragraph" icon={Type} defaultOpen>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-[#6E6E68]">Heading</label>
                {eo.heading && (
                  <button
                    type="button"
                    onClick={() => updateEditorialOverlay({ heading: '' })}
                    className="text-[11px] text-[#6E6E68] hover:text-[#202020] underline"
                  >
                    Clear
                  </button>
                )}
              </div>
              <input
                type="text"
                value={eo.heading}
                onChange={(e) => updateEditorialOverlay({ heading: e.target.value })}
                placeholder="A moment in stillness"
                className="w-full h-9 px-3 text-sm border border-[#E6E3DC] rounded-md bg-white"
              />
              <div className="mt-2">
                <div className="flex justify-between text-[11px] text-[#6E6E68] mb-1">
                  <span>Heading Size</span>
                  <span className="font-mono">{eo.headingSize}px</span>
                </div>
                <input
                  type="range"
                  min={24}
                  max={72}
                  value={eo.headingSize}
                  onChange={(e) =>
                    updateEditorialOverlay({ headingSize: Number(e.target.value) })
                  }
                  className="w-full accent-[#8C9C7B]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-[#6E6E68]">Supporting Paragraph</label>
                {eo.paragraph && (
                  <button
                    type="button"
                    onClick={() => updateEditorialOverlay({ paragraph: '' })}
                    className="text-[11px] text-[#6E6E68] hover:text-[#202020] underline"
                  >
                    Clear
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                value={eo.paragraph}
                onChange={(e) => updateEditorialOverlay({ paragraph: e.target.value })}
                placeholder="Some moments deserve to be remembered."
                className="w-full px-3 py-2 text-xs border border-[#E6E3DC] rounded-md bg-white resize-none"
              />
              <div className="mt-2">
                <div className="flex justify-between text-[11px] text-[#6E6E68] mb-1">
                  <span>Paragraph Size</span>
                  <span className="font-mono">{eo.paragraphSize}px</span>
                </div>
                <input
                  type="range"
                  min={11}
                  max={26}
                  value={eo.paragraphSize}
                  onChange={(e) =>
                    updateEditorialOverlay({ paragraphSize: Number(e.target.value) })
                  }
                  className="w-full accent-[#8C9C7B]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#6E6E68] mb-1.5">Position</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'top-left', label: 'Top left' },
                    { id: 'top-center', label: 'Top center' },
                    { id: 'upper-right', label: 'Upper right' },
                    { id: 'center', label: 'Center' },
                    { id: 'lower-left', label: 'Lower left' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateEditorialOverlay({ position: opt.id })}
                    className={`h-8 px-2 rounded text-[11px] font-medium border transition-colors ${
                      eo.position === opt.id
                        ? 'bg-[#252622] text-white border-[#252622]'
                        : 'bg-white text-[#202020] border-[#E6E3DC] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#6E6E68] mb-1.5">Alignment</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['left', 'center', 'right'] as const).map((al) => (
                  <button
                    key={al}
                    type="button"
                    onClick={() => updateEditorialOverlay({ alignment: al })}
                    className={`h-8 px-2 rounded text-xs font-medium capitalize border transition-colors ${
                      eo.alignment === al
                        ? 'bg-[#252622] text-white border-[#252622]'
                        : 'bg-white text-[#202020] border-[#E6E3DC] hover:bg-[#FAF9F6]'
                    }`}
                  >
                    {al}
                  </button>
                ))}
              </div>
            </div>
          </CollapsibleSection>
        );
      })()}

      <CollapsibleSection title="1. Identity" icon={User} defaultOpen>
        <label className="flex items-center justify-between min-h-[36px]">
          <span className="text-xs font-medium text-[#202020]">Show Photographer Credit</span>
          <input
            type="checkbox"
            checked={state.metadata.showPhotographerCredit !== false}
            onChange={(e) =>
              onUpdateMetadata({ showPhotographerCredit: e.target.checked })
            }
            className="accent-[#8C9C7B] w-5 h-5"
          />
        </label>
        <div>
          <label className="block text-xs text-[#6E6E68] mb-1">
            Photographer / Signature
          </label>
          <input
            type="text"
            value={state.metadata.photographerName}
            onChange={(e) => onUpdateMetadata({ photographerName: e.target.value })}
            placeholder="Shot by STILLMARK"
            className="w-full h-10 px-3 text-sm border border-[#E6E3DC] rounded-md bg-white"
          />
        </div>
        <div>
          <label className="block text-xs text-[#6E6E68] mb-1">
            Secondary Credit / Handle (Optional)
          </label>
          <input
            type="text"
            value={state.metadata.secondaryCredit ?? ''}
            onChange={(e) => onUpdateMetadata({ secondaryCredit: e.target.value })}
            placeholder="e.g. @stillmark"
            className="w-full h-10 px-3 text-sm border border-[#E6E3DC] rounded-md bg-white"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs text-[#6E6E68] mb-1">Seal Monogram</label>
            <input
              type="text"
              maxLength={4}
              value={state.metadata.monogram ?? 'SM'}
              onChange={(e) => onUpdateMetadata({ monogram: e.target.value })}
              placeholder="SM"
              className="w-full h-9 px-2.5 text-xs font-mono border border-[#E6E3DC] rounded-md bg-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#6E6E68] mb-1">Hanko Chop</label>
            <input
              type="text"
              maxLength={4}
              value={state.metadata.hankoText ?? '静印'}
              onChange={(e) => onUpdateMetadata({ hankoText: e.target.value })}
              placeholder="静印"
              className="w-full h-9 px-2.5 text-xs border border-[#E6E3DC] rounded-md bg-white"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs text-[#6E6E68] mb-1">Location</label>
          <input
            type="text"
            value={state.metadata.locationLabel}
            onChange={(e) => onUpdateMetadata({ locationLabel: e.target.value })}
            placeholder="e.g. Tokyo, Japan"
            className="w-full h-10 px-3 text-sm border border-[#E6E3DC] rounded-md bg-white"
          />
        </div>
        {renderFieldRow('dateTaken')}
      </CollapsibleSection>

      <CollapsibleSection title="2. Camera" icon={Camera} defaultOpen>
        <div className="flex items-center justify-between text-xs text-[#6E6E68] pb-1">
          <span>Detected Manufacturer</span>
          <span className="font-mono text-[#202020]">
            {exif.cameraMake ?? CAMERA_BRANDS[detectedBrand].shortLabel}
          </span>
        </div>
        {renderFieldRow('camera')}
      </CollapsibleSection>

      <CollapsibleSection title="3. Lens" icon={Aperture}>
        {renderFieldRow('lens')}
        <div className="space-y-1">
          <span className="block text-[11px] text-[#6E6E68]">Focal Length Mode</span>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'physical', label: 'Physical (mm)' },
                { id: 'equivalent35mm', label: '35mm Eq.' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateMetadata({ focalLengthMode: opt.id })}
                className={`h-8 rounded border text-[11px] font-medium ${
                  (state.metadata.focalLengthMode ?? 'physical') === opt.id
                    ? 'bg-[#252622] text-white border-[#252622]'
                    : 'bg-white text-[#202020] border-[#E6E3DC]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        {renderFieldRow('focalLength')}
        {renderFieldRow('aperture')}
      </CollapsibleSection>

      <CollapsibleSection title="4. Exposure & Film" icon={Sliders}>
        {renderFieldRow('shutterSpeed')}
        {renderFieldRow('iso')}
        {renderFieldRow('exposureCompensation')}
        <div>
          <label className="block text-xs text-[#6E6E68] mb-1">
            Film Stock / Recipe
          </label>
          <input
            type="text"
            value={state.metadata.filmStock ?? ''}
            onChange={(e) => onUpdateMetadata({ filmStock: e.target.value })}
            placeholder="e.g. Portra 400, CLASSIC CHROME"
            className="w-full h-9 px-2.5 text-xs font-mono border border-[#E6E3DC] rounded-md bg-white"
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="5. Additional Information" icon={Info}>
        {renderFieldRow('dimensions')}
        {renderFieldRow('customNote')}
        {exif.gps ? (
          <div className="p-2.5 rounded-md bg-[#F5F3EE] border border-[#E6E3DC] space-y-1.5">
            <label className="flex items-center justify-between min-h-[36px]">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#202020]">
                <MapPin className="w-4 h-4 text-[#8C9C7B]" />
                Include GPS
              </span>
              <input
                type="checkbox"
                checked={state.metadata.includeLocation}
                onChange={(e) => onUpdateMetadata({ includeLocation: e.target.checked })}
                className="accent-[#8C9C7B] w-5 h-5"
              />
            </label>
            <p className="text-[11px] text-[#6E6E68]">Hidden by default for privacy.</p>
          </div>
        ) : (
          <p className="text-xs text-[#6E6E68]">GPS Location: Unavailable</p>
        )}
      </CollapsibleSection>
    </div>
  );
};

/* ============================================================================
 * 3. STYLE CONTROLS (Background, Contrast, Typography, Borders, Spacing)
 * ========================================================================== */
export const StyleControlsPanel: React.FC<
  Pick<EditorPanelProps, 'state' | 'onUpdateFrame' | 'onUpdateMetadata'>
> = ({ state, onUpdateFrame, onUpdateMetadata }) => {
  return (
    <div className="space-y-5">
      <div>
        <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68] mb-2">
          Typography & Contrast
        </label>
        <div className="grid grid-cols-3 gap-2 mb-2.5">
          {(
            [
              { id: 'sans', label: 'Sans' },
              { id: 'serif', label: 'Serif' },
              { id: 'mono', label: 'Mono' },
            ] as { id: FontFamilyOption; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onUpdateMetadata({ fontFamily: f.id })}
              className={`min-h-[40px] rounded-md border text-xs font-medium ${
                state.metadata.fontFamily === f.id
                  ? 'bg-[#252622] text-white border-[#252622]'
                  : 'bg-white text-[#202020] border-[#E6E3DC]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2 mb-3">
          {(
            [
              { id: 'left', icon: AlignLeft },
              { id: 'center', icon: AlignCenter },
              { id: 'right', icon: AlignRight },
            ] as const
          ).map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onUpdateMetadata({ alignment: id })}
              aria-label={`Align ${id}`}
              className={`min-h-[40px] rounded-md border flex items-center justify-center ${
                state.metadata.alignment === id
                  ? 'bg-[#252622] text-white border-[#252622]'
                  : 'bg-white text-[#202020] border-[#E6E3DC]'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span>Text Size</span>
              <span className="font-mono text-[#6E6E68]">{state.metadata.fontSize}px</span>
            </div>
            <input
              type="range"
              min={9}
              max={28}
              value={state.metadata.fontSize}
              onChange={(e) => onUpdateMetadata({ fontSize: Number(e.target.value) })}
              className="w-full h-2 accent-[#8C9C7B]"
            />
          </div>

          <div className="flex items-center justify-between min-h-[40px]">
            <span className="text-xs font-medium text-[#202020]">Auto Contrast Text</span>
            <div className="flex items-center gap-2.5">
              {state.metadata.autoContrast === false && (
                <button
                  type="button"
                  onClick={() => onUpdateMetadata({ autoContrast: true })}
                  className="text-xs text-[#8C9C7B] hover:underline font-medium"
                >
                  Reset to Auto
                </button>
              )}
              <input
                type="checkbox"
                checked={state.metadata.autoContrast !== false}
                onChange={(e) => onUpdateMetadata({ autoContrast: e.target.checked })}
                className="accent-[#8C9C7B] w-5 h-5"
                aria-label="Automatic Contrast"
              />
            </div>
          </div>

          <div className="flex items-center justify-between min-h-[40px]">
            <span className="text-xs">
              {state.metadata.autoContrast !== false ? 'Override Text Color' : 'Manual Text Color'}
            </span>
            <input
              type="color"
              value={state.metadata.textColor}
              onChange={(e) =>
                onUpdateMetadata({
                  textColor: e.target.value,
                  secondaryTextColor: e.target.value,
                  autoContrast: false,
                })
              }
              aria-label="Manual Text Color"
              className="w-9 h-9 rounded cursor-pointer border border-[#E6E3DC]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span>Text Opacity</span>
              <span className="font-mono text-[#6E6E68]">
                {Math.round((state.metadata.textOpacity ?? 1) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={state.metadata.textOpacity ?? 1}
              onChange={(e) => onUpdateMetadata({ textOpacity: Number(e.target.value) })}
              className="w-full h-2 accent-[#8C9C7B]"
            />
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-[#E6E3DC] space-y-3">
        <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68]">
          Background & Spacing
        </label>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'solid', label: 'Solid' },
              { id: 'gradient', label: 'Gradient' },
              { id: 'blur', label: 'Blur Photo' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() =>
                onUpdateFrame({
                  backgroundType: mode.id,
                  backgroundTexture: mode.id === 'blur' ? 'blur-backdrop' : 'none',
                })
              }
              className={`min-h-[40px] rounded-md border text-xs font-medium ${
                (state.frame.backgroundType ?? 'solid') === mode.id
                  ? 'bg-[#252622] text-white border-[#252622]'
                  : 'bg-white text-[#202020] border-[#E6E3DC]'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {(state.frame.backgroundType ?? 'solid') === 'solid' && (
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              {BG_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onUpdateFrame({ backgroundColor: hex })}
                  aria-label={`Set background ${hex}`}
                  style={{ backgroundColor: hex }}
                  className={`w-8 h-8 rounded-full border ${
                    state.frame.backgroundColor.toLowerCase() === hex.toLowerCase()
                      ? 'ring-2 ring-[#8C9C7B] ring-offset-1 border-[#202020]'
                      : 'border-[#D8D4CB]'
                  }`}
                />
              ))}
              <input
                type="color"
                value={state.frame.backgroundColor}
                onChange={(e) => onUpdateFrame({ backgroundColor: e.target.value })}
                aria-label="Custom Background Color Picker"
                className="w-8 h-8 rounded cursor-pointer border border-[#E6E3DC]"
              />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#6E6E68]">HEX</span>
              <input
                type="text"
                value={state.frame.backgroundColor}
                onChange={(e) => {
                  const val = e.target.value;
                  if (/^#[0-9a-fA-F]{0,6}$/.test(val)) {
                    onUpdateFrame({ backgroundColor: val, matteSource: 'preset' });
                  }
                }}
                aria-label="Custom Background HEX"
                placeholder="#FFFFFF"
                className="flex-1 h-10 px-3 text-xs font-mono border border-[#E6E3DC] rounded-md bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#202020]">
                <input
                  type="checkbox"
                  checked={Boolean(state.frame.darkModeSafeMatte)}
                  onChange={(e) => onUpdateFrame({ darkModeSafeMatte: e.target.checked })}
                  className="accent-[#8C9C7B] w-4 h-4"
                />
                <span>Dark-Mode Soft Matte (#EAEAEA)</span>
              </label>

              <button
                type="button"
                onClick={() =>
                  onUpdateFrame({
                    matteSource:
                      state.frame.matteSource === 'photo-muted' ? 'preset' : 'photo-muted',
                  })
                }
                className={`px-2.5 py-1 rounded border text-[11px] font-medium ${
                  state.frame.matteSource === 'photo-muted'
                    ? 'bg-[#252622] text-white border-[#252622]'
                    : 'bg-white text-[#202020] border-[#E6E3DC]'
                }`}
              >
                {state.frame.matteSource === 'photo-muted' ? 'Photo Matte On' : 'Sample Photo Matte'}
              </button>
            </div>
          </div>
        )}

        {state.frame.layout === 'quartz-94-imprint' && (
          <div className="pt-2 border-t border-[#E6E3DC] space-y-2">
            <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68]">
              Quartz LED Date Mode
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { hex: '#FFB43C', label: 'Amber' },
                  { hex: '#FF4230', label: 'Red' },
                  { hex: '#F0AE3C', label: 'Yellow' },
                  { hex: '#FFFFFF', label: 'White' },
                ] as const
              ).map((q) => (
                <button
                  key={q.hex}
                  type="button"
                  onClick={() => onUpdateFrame({ quartzColor: q.hex, accentColor: q.hex })}
                  className={`h-8 rounded border text-[11px] font-medium flex items-center justify-center gap-1 ${
                    (state.frame.quartzColor ?? '#FFB43C').toUpperCase() === q.hex
                      ? 'bg-[#252622] text-white border-[#252622]'
                      : 'bg-white text-[#202020] border-[#E6E3DC]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/15"
                    style={{ backgroundColor: q.hex }}
                  />
                  <span>{q.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {state.frame.layout === 'rebate-35mm-dx' && (
          <div className="pt-2 border-t border-[#E6E3DC] space-y-1.5">
            <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68]">
              35mm Strip Format
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'single', label: 'Full Frame' },
                  { id: 'diptych', label: 'Half-Frame Split' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateFrame({ filmStripMode: m.id })}
                  className={`h-9 rounded border text-xs font-medium ${
                    (state.frame.filmStripMode ?? 'single') === m.id
                      ? 'bg-[#252622] text-white border-[#252622]'
                      : 'bg-white text-[#202020] border-[#E6E3DC]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {state.frame.layout === 'lightbox-slide-mount' && (
          <div className="pt-2 border-t border-[#E6E3DC] space-y-1.5">
            <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68]">
              Slide Mount Material
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'ivory', label: 'Cardboard Ivory', bg: '#EFECE6' },
                  { id: 'charcoal', label: 'Dark Plastic', bg: '#1B1B1D' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdateFrame({ slideMountTone: t.id, backgroundColor: t.bg })}
                  className={`h-9 rounded border text-xs font-medium ${
                    (state.frame.slideMountTone ?? 'ivory') === t.id
                      ? 'bg-[#252622] text-white border-[#252622]'
                      : 'bg-white text-[#202020] border-[#E6E3DC]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {state.frame.layout === 'circular-aperture-seal' && (
          <div className="pt-2 border-t border-[#E6E3DC]">
            <label className="flex items-center justify-between min-h-[38px] text-xs">
              <span className="font-medium text-[#202020]">2-Slide Seamless Carousel (2160×1440)</span>
              <input
                type="checkbox"
                checked={Boolean(state.frame.carouselMode)}
                onChange={(e) => onUpdateFrame({ carouselMode: e.target.checked })}
                className="accent-[#8C9C7B] w-4 h-4"
              />
            </label>
          </div>
        )}

        {state.frame.layout === 'apartamento-zine' && (
          <div className="pt-2 border-t border-[#E6E3DC] space-y-1.5">
            <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68]">
              Zine Credit Ink
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { hex: '#C83E2B', label: 'Vermilion Ink' },
                  { hex: '#1E4D8C', label: 'Cobalt Ink' },
                ] as const
              ).map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => onUpdateFrame({ accentColor: c.hex })}
                  className={`h-9 rounded border text-xs font-medium flex items-center justify-center gap-1.5 ${
                    (state.frame.accentColor ?? '#C83E2B').toUpperCase() === c.hex
                      ? 'bg-[#252622] text-white border-[#252622]'
                      : 'bg-white text-[#202020] border-[#E6E3DC]'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.hex }} />
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {state.frame.layout === 'steidl-diary' && (
          <div className="pt-2 border-t border-[#E6E3DC] space-y-1.5">
            <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68]">
              Diary Board Polarity
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { bg: '#9E9B95', label: 'Grey Board' },
                  { bg: '#1B1B1B', label: 'Dark Slipcase' },
                ] as const
              ).map((p) => (
                <button
                  key={p.bg}
                  type="button"
                  onClick={() => onUpdateFrame({ backgroundColor: p.bg })}
                  className={`h-9 rounded border text-xs font-medium ${
                    state.frame.backgroundColor.toUpperCase() === p.bg
                      ? 'bg-[#252622] text-white border-[#252622]'
                      : 'bg-white text-[#202020] border-[#E6E3DC]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {state.frame.backgroundType === 'gradient' && (
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-between h-10 px-3 border border-[#E6E3DC] rounded-md text-xs">
                <span>Start</span>
                <input
                  type="color"
                  value={state.frame.gradientColor1 ?? '#F5F3EE'}
                  onChange={(e) => onUpdateFrame({ gradientColor1: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer border-0"
                />
              </label>
              <label className="flex items-center justify-between h-10 px-3 border border-[#E6E3DC] rounded-md text-xs">
                <span>End</span>
                <input
                  type="color"
                  value={state.frame.gradientColor2 ?? '#D6B99A'}
                  onChange={(e) => onUpdateFrame({ gradientColor2: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer border-0"
                />
              </label>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>Angle</span>
                <span className="font-mono text-[#6E6E68]">
                  {state.frame.gradientAngle ?? 135}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={state.frame.gradientAngle ?? 135}
                onChange={(e) => onUpdateFrame({ gradientAngle: Number(e.target.value) })}
                className="w-full h-2 accent-[#8C9C7B]"
              />
            </div>
          </div>
        )}

        <div className="space-y-3 pt-1">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span>Padding</span>
              <span className="font-mono text-[#6E6E68]">{state.frame.paddingTop}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={state.frame.paddingTop}
              onChange={(e) => {
                const v = Number(e.target.value);
                onUpdateFrame({ paddingTop: v, paddingLeft: v, paddingRight: v });
              }}
              className="w-full h-2 accent-[#8C9C7B]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span>Bottom Chin</span>
              <span className="font-mono text-[#6E6E68]">{state.frame.paddingBottom}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={210}
              value={state.frame.paddingBottom}
              onChange={(e) => onUpdateFrame({ paddingBottom: Number(e.target.value) })}
              className="w-full h-2 accent-[#8C9C7B]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span>Corner Radius</span>
              <span className="font-mono text-[#6E6E68]">{state.frame.borderRadius}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={32}
              value={state.frame.borderRadius}
              onChange={(e) => onUpdateFrame({ borderRadius: Number(e.target.value) })}
              className="w-full h-2 accent-[#8C9C7B]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span>Border Thickness</span>
              <span className="font-mono text-[#6E6E68]">{state.frame.borderThickness}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              value={state.frame.borderThickness}
              onChange={(e) => onUpdateFrame({ borderThickness: Number(e.target.value) })}
              className="w-full h-2 accent-[#8C9C7B]"
            />
          </div>

          <label className="flex items-center justify-between min-h-[40px] text-xs">
            <span>Photo Drop Shadow</span>
            <input
              type="checkbox"
              checked={state.frame.photoShadow}
              onChange={(e) => onUpdateFrame({ photoShadow: e.target.checked })}
              className="accent-[#8C9C7B] w-5 h-5"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. BRAND & SIGNATURE CONTROLS (Logo, Signature Style, Watermark)
 * ========================================================================== */
export const BrandControlsPanel: React.FC<
  Pick<
    EditorPanelProps,
    'state' | 'exif' | 'onUpdateFrame' | 'onUpdateMetadata' | 'onUpdateWatermark' | 'onOpenWatermarkStudio'
  >
> = ({ state, exif, onUpdateFrame, onUpdateMetadata, onUpdateWatermark, onOpenWatermarkStudio }) => {
  const detectedBrand = detectCameraBrand(exif.cameraMake, exif.cameraModel);

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68] mb-1.5">
          Camera Brand Logo
        </label>
        <select
          value={state.frame.brandLogoId}
          onChange={(e) => onUpdateFrame({ brandLogoId: e.target.value as CameraBrandId })}
          className="w-full h-10 px-3 text-xs border border-[#E6E3DC] rounded-md bg-white"
        >
          <option value="auto">
            Auto-Detect ({CAMERA_BRANDS[detectedBrand].shortLabel})
          </option>
          <option value="none">Hide Camera Logo</option>
          <optgroup label="Cameras & Optics">
            {Object.values(CAMERA_BRANDS)
              .filter((b) => b.category === 'camera')
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
          </optgroup>
          <optgroup label="Smartphones">
            {Object.values(CAMERA_BRANDS)
              .filter((b) => b.category === 'smartphone')
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
          </optgroup>
          <option value="generic">Generic Camera</option>
        </select>
      </div>

      <div>
        <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68] mb-1.5">
          Brand Display Mode
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'logo', label: 'Logo' },
              { id: 'text', label: 'Text Only' },
              { id: 'both', label: 'Both' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onUpdateFrame({ brandDisplayMode: m.id })}
              className={`min-h-[40px] rounded-md border text-xs ${
                state.frame.brandDisplayMode === m.id
                  ? 'bg-[#252622] text-white border-[#252622]'
                  : 'bg-white text-[#202020] border-[#E6E3DC]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="flex justify-between text-xs mb-1">
          <span>Logo Size</span>
          <span className="font-mono text-[#6E6E68]">{state.frame.logoSize.toFixed(1)}×</span>
        </div>
        <input
          type="range"
          min={0.6}
          max={1.8}
          step={0.1}
          value={state.frame.logoSize}
          onChange={(e) => onUpdateFrame({ logoSize: Number(e.target.value) })}
          className="w-full h-2 accent-[#8C9C7B]"
        />
      </div>

      <div>
        <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68] mb-1.5">
          Logo Alignment
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(['left', 'center', 'right'] as const).map((al) => (
            <button
              key={al}
              type="button"
              onClick={() => onUpdateFrame({ logoAlignment: al })}
              className={`min-h-[40px] rounded-md border text-xs capitalize ${
                state.frame.logoAlignment === al
                  ? 'bg-[#252622] text-white border-[#252622]'
                  : 'bg-white text-[#202020] border-[#E6E3DC]'
              }`}
            >
              {al}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-[#E6E3DC] space-y-3">
        <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68]">
          Photographer Signature Style
        </label>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'sans', label: 'Sans' },
              { id: 'serif', label: 'Serif' },
              { id: 'mono', label: 'Mono' },
            ] as { id: FontFamilyOption; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onUpdateMetadata({ signatureFontFamily: f.id })}
              className={`min-h-[40px] rounded-md border text-xs ${
                (state.metadata.signatureFontFamily ?? state.metadata.fontFamily) === f.id
                  ? 'bg-[#252622] text-white border-[#252622]'
                  : 'bg-white text-[#202020] border-[#E6E3DC]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(['normal', 'medium', 'semibold'] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => onUpdateMetadata({ signatureFontWeight: w })}
              className={`min-h-[40px] rounded-md border text-xs capitalize ${
                (state.metadata.signatureFontWeight ?? 'medium') === w
                  ? 'bg-[#252622] text-white border-[#252622]'
                  : 'bg-white text-[#202020] border-[#E6E3DC]'
              }`}
            >
              {w}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {(['auto', 'left', 'center', 'right'] as const).map((al) => (
            <button
              key={al}
              type="button"
              onClick={() => onUpdateMetadata({ signatureAlignment: al })}
              className={`min-h-[38px] rounded-md border text-xs capitalize ${
                (state.metadata.signatureAlignment ?? 'auto') === al
                  ? 'bg-[#252622] text-white border-[#252622]'
                  : 'bg-white text-[#202020] border-[#E6E3DC]'
              }`}
            >
              {al}
            </button>
          ))}
        </div>

        <div>
          <div className="flex justify-between text-xs mb-1">
            <span>Signature Size</span>
            <span className="font-mono text-[#6E6E68]">
              {state.metadata.signatureFontSize ?? state.metadata.fontSize}px
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={28}
            value={state.metadata.signatureFontSize ?? state.metadata.fontSize}
            onChange={(e) => onUpdateMetadata({ signatureFontSize: Number(e.target.value) })}
            className="w-full h-2 accent-[#8C9C7B]"
          />
        </div>
      </div>

      <div className="pt-3 border-t border-[#E6E3DC] space-y-3">
        <label className="flex items-center justify-between min-h-[40px]">
          <span className="text-xs font-medium text-[#202020]">Enable Watermark</span>
          <input
            type="checkbox"
            checked={state.watermark.enabled}
            onChange={(e) => onUpdateWatermark({ enabled: e.target.checked })}
            className="accent-[#8C9C7B] w-5 h-5"
          />
        </label>

        {state.watermark.enabled && (
          <div className="space-y-2.5">
            <div>
              <label className="block text-xs text-[#6E6E68] mb-1">Watermark Text</label>
              <input
                type="text"
                value={state.watermark.text}
                onChange={(e) => onUpdateWatermark({ text: e.target.value })}
                className="w-full h-10 px-3 text-sm border border-[#E6E3DC] rounded-md bg-white"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs text-[#202020] cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.watermark.autoContrast !== false}
                  onChange={(e) => onUpdateWatermark({ autoContrast: e.target.checked })}
                  className="accent-[#8C9C7B] w-4 h-4"
                />
                <span>Auto Contrast</span>
              </label>
              <input
                type="color"
                aria-label="Watermark Color"
                value={state.watermark.color}
                onChange={(e) =>
                  onUpdateWatermark({ color: e.target.value, autoContrast: false })
                }
                className="w-8 h-8 rounded border border-[#E6E3DC] cursor-pointer"
              />
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onOpenWatermarkStudio}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-md border border-[#E6E3DC] bg-[#F5F3EE] hover:bg-[#ECE9E1] text-xs font-medium text-[#202020] transition-colors"
        >
          <Stamp className="w-4 h-4 text-[#8C9C7B]" />
          Open Watermark Studio
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
 * DESKTOP RIGHT PANEL (4 Tabs: Photo | Details | Style | Brand)
 * ========================================================================== */
export const RightEditorPanel: React.FC<EditorPanelProps> = (props) => {
  const [tab, setTab] = useState<'photo' | 'details' | 'style' | 'brand'>('photo');

  return (
    <div className="w-full lg:w-[340px] bg-white border-t lg:border-t-0 lg:border-l border-[#E6E3DC] flex flex-col shrink-0 flex-1 min-h-0 overflow-hidden">
      <div className="grid grid-cols-4 border-b border-[#E6E3DC] bg-[#FAF9F6] shrink-0">
        {(
          [
            { id: 'photo', label: 'Photo' },
            { id: 'details', label: 'Details' },
            { id: 'style', label: 'Style' },
            { id: 'brand', label: 'Brand' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`py-3 text-[13px] font-medium border-b-2 transition-colors ${
              tab === t.id
                ? 'border-[#8C9C7B] text-[#202020] bg-white'
                : 'border-transparent text-[#6E6E68] hover:text-[#202020]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 text-[13px]">
        {tab === 'photo' && (
          <PhotoControlsPanel
            state={props.state}
            onUpdateFrame={props.onUpdateFrame}
            onUpdatePhoto={props.onUpdatePhoto}
          />
        )}
        {tab === 'details' && (
          <DetailsControlsPanel
            state={props.state}
            exif={props.exif}
            onUpdateMetadata={props.onUpdateMetadata}
            onUpdateTemplateTextLayers={props.onUpdateTemplateTextLayers}
          />
        )}
        {tab === 'style' && (
          <StyleControlsPanel
            state={props.state}
            onUpdateFrame={props.onUpdateFrame}
            onUpdateMetadata={props.onUpdateMetadata}
          />
        )}
        {tab === 'brand' && (
          <BrandControlsPanel
            state={props.state}
            exif={props.exif}
            onUpdateFrame={props.onUpdateFrame}
            onUpdateMetadata={props.onUpdateMetadata}
            onUpdateWatermark={props.onUpdateWatermark}
            onOpenWatermarkStudio={props.onOpenWatermarkStudio}
          />
        )}
      </div>
    </div>
  );
};
