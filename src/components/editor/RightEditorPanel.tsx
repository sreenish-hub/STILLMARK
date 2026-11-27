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
  User,
} from 'lucide-react';
import {
  CAMERA_BRANDS,
  detectCameraBrand,
  type CameraBrandId,
} from '../../data/brands/cameraBrands';
import { getMetadataFieldValue } from '../../services/exif/exifService';
import type {
  AspectRatioPreset,
  EditorState,
  ExifMetadata,
  FontFamilyOption,
  FrameSettings,
  MetadataFieldKey,
  MetadataTypographySettings,
  PhotoAdjustments,
  WatermarkSettings,
} from '../../types';

export interface EditorPanelProps {
  state: EditorState;
  exif: ExifMetadata;
  onUpdateFrame: (patch: Partial<FrameSettings>) => void;
  onUpdatePhoto: (patch: Partial<PhotoAdjustments>) => void;
  onUpdateMetadata: (patch: Partial<MetadataTypographySettings>) => void;
  onUpdateWatermark: (patch: Partial<WatermarkSettings>) => void;
  onOpenWatermarkStudio: () => void;
}

const ASPECT_RATIOS: { id: AspectRatioPreset; label: string }[] = [
  { id: 'original', label: 'Original' },
  { id: '1:1', label: '1:1' },
  { id: '3:2', label: '3:2' },
  { id: '4:3', label: '4:3' },
  { id: '4:5', label: '4:5' },
  { id: '5:4', label: '5:4' },
  { id: '9:16', label: '9:16' },
  { id: '16:9', label: '16:9' },
  { id: 'custom', label: 'Custom' },
];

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
  return (
    <div className="space-y-5">
      <div>
        <label className="block text-[11px] font-medium uppercase tracking-wider text-[#6E6E68] mb-2">
          Canvas Aspect Ratio
        </label>
        <div className="grid grid-cols-3 gap-2">
          {ASPECT_RATIOS.map((ar) => (
            <button
              key={ar.id}
              type="button"
              onClick={() => onUpdateFrame({ aspectRatio: ar.id })}
              className={`min-h-[40px] rounded-md border text-xs font-mono transition-colors ${
                state.frame.aspectRatio === ar.id
                  ? 'bg-[#252622] text-white border-[#252622]'
                  : 'bg-white text-[#202020] border-[#E6E3DC] hover:bg-[#F5F3EE]'
              }`}
            >
              {ar.label}
            </button>
          ))}
        </div>
        {state.frame.aspectRatio === 'custom' && (
          <div className="grid grid-cols-2 gap-2 mt-2.5">
            <input
              type="number"
              min={200}
              max={4096}
              value={state.frame.customWidth}
              onChange={(e) =>
                onUpdateFrame({ customWidth: Math.max(200, Number(e.target.value)) })
              }
              aria-label="Custom canvas width"
              placeholder="Width"
              className="h-10 px-3 text-xs font-mono border border-[#E6E3DC] rounded-md"
            />
            <input
              type="number"
              min={200}
              max={4096}
              value={state.frame.customHeight}
              onChange={(e) =>
                onUpdateFrame({ customHeight: Math.max(200, Number(e.target.value)) })
              }
              aria-label="Custom canvas height"
              placeholder="Height"
              className="h-10 px-3 text-xs font-mono border border-[#E6E3DC] rounded-md"
            />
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
  Pick<EditorPanelProps, 'state' | 'exif' | 'onUpdateMetadata'>
> = ({ state, exif, onUpdateMetadata }) => {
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

  const updateFieldCustomValue = (key: MetadataFieldKey, customValue: string) => {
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
          <input
            type="text"
            value={field.customValue ?? ''}
            onChange={(e) => updateFieldCustomValue(field.key, e.target.value)}
            placeholder={exifVal ? `EXIF: ${exifVal}` : 'Unavailable'}
            className="mt-1.5 w-full h-9 px-2.5 text-xs font-mono border border-[#E6E3DC] rounded-md bg-[#FAF9F6] focus:bg-white focus:outline-none focus:border-[#8C9C7B]"
          />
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
        {renderFieldRow('focalLength')}
        {renderFieldRow('aperture')}
      </CollapsibleSection>

      <CollapsibleSection title="4. Exposure" icon={Sliders}>
        {renderFieldRow('shutterSpeed')}
        {renderFieldRow('iso')}
        {renderFieldRow('exposureCompensation')}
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
                    onUpdateFrame({ backgroundColor: val });
                  }
                }}
                aria-label="Custom Background HEX"
                placeholder="#FFFFFF"
                className="flex-1 h-10 px-3 text-xs font-mono border border-[#E6E3DC] rounded-md bg-white"
              />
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
          <div>
            <label className="block text-xs text-[#6E6E68] mb-1">Watermark Text</label>
            <input
              type="text"
              value={state.watermark.text}
              onChange={(e) => onUpdateWatermark({ text: e.target.value })}
              className="w-full h-10 px-3 text-sm border border-[#E6E3DC] rounded-md bg-white"
            />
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
    <div className="w-full lg:w-[340px] bg-white border-t lg:border-t-0 lg:border-l border-[#E6E3DC] flex flex-col shrink-0 lg:h-full overflow-hidden">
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

      <div className="flex-1 overflow-y-auto p-5 text-[13px]">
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
