import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Type,
  Upload,
} from 'lucide-react';
import {
  TEXT_FONT_MAP,
  TEXT_STUDIO_FONTS,
  isFontAvailable,
  loadLicensedFontFile,
  type TextFontCategory,
} from '../../data/fonts/textStudioFonts';
import type { TextLayer } from '../../types';

interface TextStudioRightPanelProps {
  layer: TextLayer | null;
  onUpdateLayer: (id: string, patch: Partial<TextLayer>) => void;
}

const QUICK_COLORS = [
  '#F5F4F0',
  '#FFFFFF',
  '#E6DFCF',
  '#202020',
  '#183A27',
  '#C87532',
];

const CATEGORY_LABELS: Record<TextFontCategory, string> = {
  calligraphy: 'Calligraphy',
  serif: 'Editorial Serif',
  sans: 'Modern Sans',
  mono: 'Technical / Mono',
};

export const TextStudioRightPanel: React.FC<TextStudioRightPanelProps> = ({
  layer,
  onUpdateLayer,
}) => {
  const [fontUploadStatus, setFontUploadStatus] = useState<string | null>(null);

  if (!layer) {
    return (
      <aside className="w-full lg:w-[320px] xl:w-[340px] bg-white border-l border-[#E6E3DC] flex flex-col shrink-0 h-full overflow-y-auto p-5 items-center justify-center text-center">
        <Type className="w-6 h-6 text-[#6E6E68] mb-2" />
        <p className="text-xs font-medium text-[#202020]">No Text Layer Selected</p>
        <p className="text-[11px] text-[#6E6E68] mt-1">
          Select a text layer on the canvas or apply a preset from the left panel.
        </p>
      </aside>
    );
  }

  const fontDef = TEXT_FONT_MAP.get(layer.fontId);
  const commercialMissing = Boolean(fontDef?.isCommercial && !isFontAvailable(fontDef.id));

  const updateOpenType = (key: keyof NonNullable<TextLayer['openType']>, val: boolean) => {
    onUpdateLayer(layer.id, {
      openType: { ...(layer.openType ?? {}), [key]: val },
    });
  };

  const hasAnyOpenType = Boolean(
    fontDef &&
      (fontDef.openType.ligatures ||
        fontDef.openType.swash ||
        fontDef.openType.stylisticAlternates ||
        fontDef.openType.smallCaps ||
        fontDef.openType.decorativeInitial)
  );

  return (
    <aside className="w-full lg:w-[320px] xl:w-[340px] bg-white border-l border-[#E6E3DC] flex flex-col shrink-0 h-full overflow-hidden">
      <div className="p-3.5 border-b border-[#E6E3DC] bg-[#FAF9F6] shrink-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#202020]">
          Typography Controls
        </p>
        <p className="text-[11px] text-[#6E6E68] truncate">{layer.name}</p>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        <div>
          <label className="block text-xs text-[#6E6E68] mb-1">Text Content</label>
          <textarea
            rows={2}
            value={layer.text}
            onChange={(e) => onUpdateLayer(layer.id, { text: e.target.value })}
            placeholder="Enter text..."
            className="w-full px-3 py-2 text-sm border border-[#E6E3DC] rounded-md bg-white resize-y"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs text-[#6E6E68]">Font Family</label>
          <select
            value={layer.fontId}
            onChange={(e) => {
              const nextDef = TEXT_FONT_MAP.get(e.target.value);
              onUpdateLayer(layer.id, {
                fontId: e.target.value,
                fontWeight: nextDef?.weights[0] ?? 400,
                italic: nextDef?.hasItalic ? layer.italic : false,
              });
              setFontUploadStatus(null);
            }}
            aria-label="Font Family"
            className="w-full h-9 px-2.5 text-xs border border-[#E6E3DC] rounded-md bg-white text-[#202020]"
          >
            {(['calligraphy', 'serif', 'sans', 'mono'] as TextFontCategory[]).map((cat) => (
              <optgroup key={cat} label={CATEGORY_LABELS[cat]}>
                {TEXT_STUDIO_FONTS.filter((f) => f.category === cat).map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          {commercialMissing && fontDef && (
            <div className="p-2.5 rounded-md border border-[#E6E3DC] bg-[#FAF9F6] space-y-2">
              <p className="text-[11px] text-[#6E6E68]">{fontDef.licenseNote}</p>
              <label className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded border border-[#E6E3DC] bg-white hover:bg-[#F5F3EE] text-xs font-medium text-[#202020] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Load Licensed Font File</span>
                <input
                  type="file"
                  accept=".woff,.woff2,.otf,.ttf"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const res = await loadLicensedFontFile(fontDef.id, file);
                    setFontUploadStatus(
                      res.ok
                        ? `Loaded ${file.name}`
                        : res.error ?? 'Failed to load font.'
                    );
                    if (res.ok) {
                      onUpdateLayer(layer.id, { fontId: fontDef.id });
                    }
                  }}
                />
              </label>
              {fontUploadStatus && (
                <p className="text-[11px] text-[#202020]">{fontUploadStatus}</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-[#6E6E68] mb-1">Weight</label>
              <select
                value={layer.fontWeight}
                onChange={(e) =>
                  onUpdateLayer(layer.id, { fontWeight: Number(e.target.value) })
                }
                aria-label="Font Weight"
                className="w-full h-8 px-2 text-xs border border-[#E6E3DC] rounded bg-white"
              >
                {(fontDef?.weights ?? [400]).map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6E6E68] mb-1">Style</label>
              <button
                type="button"
                disabled={!fontDef?.hasItalic}
                onClick={() => onUpdateLayer(layer.id, { italic: !layer.italic })}
                className={`w-full h-8 rounded border text-xs font-medium italic transition-colors disabled:opacity-40 ${
                  layer.italic && fontDef?.hasItalic
                    ? 'bg-[#252622] text-white border-[#252622]'
                    : 'bg-white text-[#202020] border-[#E6E3DC]'
                }`}
              >
                Italic
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[#E6E3DC]">
          <div>
            <div className="flex justify-between text-[11px] text-[#6E6E68] mb-1">
              <span>Font Size</span>
              <span className="font-mono">{layer.fontSize}px</span>
            </div>
            <input
              type="range"
              min={10}
              max={150}
              value={layer.fontSize}
              onChange={(e) =>
                onUpdateLayer(layer.id, { fontSize: Number(e.target.value) })
              }
              className="w-full accent-[#8C9C7B]"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#6E6E68] mb-1">Text Color</label>
            <div className="flex items-center gap-1.5 flex-wrap">
              <input
                type="color"
                value={layer.color}
                onChange={(e) => onUpdateLayer(layer.id, { color: e.target.value })}
                aria-label="Text Color"
                className="w-8 h-8 rounded border border-[#E6E3DC] cursor-pointer p-0.5 bg-white"
              />
              {QUICK_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onUpdateLayer(layer.id, { color: hex })}
                  aria-label={`Color ${hex}`}
                  className="w-6 h-6 rounded-full border border-[#E6E3DC]"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-[#6E6E68] mb-1">
              <span>Opacity</span>
              <span className="font-mono">{Math.round(layer.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.02}
              value={layer.opacity}
              onChange={(e) =>
                onUpdateLayer(layer.id, { opacity: Number(e.target.value) })
              }
              className="w-full accent-[#8C9C7B]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between text-[11px] text-[#6E6E68] mb-1">
                <span>Tracking</span>
                <span className="font-mono">{layer.letterSpacing}</span>
              </div>
              <input
                type="range"
                min={-3}
                max={14}
                step={0.5}
                value={layer.letterSpacing}
                onChange={(e) =>
                  onUpdateLayer(layer.id, { letterSpacing: Number(e.target.value) })
                }
                className="w-full accent-[#8C9C7B]"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-[#6E6E68] mb-1">
                <span>Line Height</span>
                <span className="font-mono">{layer.lineHeight.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.9}
                max={2.2}
                step={0.05}
                value={layer.lineHeight}
                onChange={(e) =>
                  onUpdateLayer(layer.id, { lineHeight: Number(e.target.value) })
                }
                className="w-full accent-[#8C9C7B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[#6E6E68] mb-1">Alignment</label>
            <div className="grid grid-cols-3 gap-1.5">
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
                  onClick={() => onUpdateLayer(layer.id, { alignment: id })}
                  aria-label={`Align ${id}`}
                  className={`h-8 rounded border flex items-center justify-center ${
                    layer.alignment === id
                      ? 'bg-[#252622] text-white border-[#252622]'
                      : 'bg-white text-[#202020] border-[#E6E3DC]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[#E6E3DC]">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between text-[11px] text-[#6E6E68] mb-1">
                <span>Pos X</span>
                <span className="font-mono">{Math.round(layer.x)}%</span>
              </div>
              <input
                type="range"
                min={2}
                max={98}
                value={layer.x}
                onChange={(e) => onUpdateLayer(layer.id, { x: Number(e.target.value) })}
                className="w-full accent-[#8C9C7B]"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-[#6E6E68] mb-1">
                <span>Pos Y</span>
                <span className="font-mono">{Math.round(layer.y)}%</span>
              </div>
              <input
                type="range"
                min={2}
                max={98}
                value={layer.y}
                onChange={(e) => onUpdateLayer(layer.id, { y: Number(e.target.value) })}
                className="w-full accent-[#8C9C7B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between text-[11px] text-[#6E6E68] mb-1">
                <span>Width</span>
                <span className="font-mono">{layer.maxWidth}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={95}
                value={layer.maxWidth}
                onChange={(e) =>
                  onUpdateLayer(layer.id, { maxWidth: Number(e.target.value) })
                }
                className="w-full accent-[#8C9C7B]"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-[#6E6E68] mb-1">
                <span>Rotation</span>
                <span className="font-mono">{layer.rotation}°</span>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                value={layer.rotation}
                onChange={(e) =>
                  onUpdateLayer(layer.id, { rotation: Number(e.target.value) })
                }
                className="w-full accent-[#8C9C7B]"
              />
            </div>
          </div>

          <label className="flex items-center justify-between min-h-[32px]">
            <span className="text-xs text-[#202020]">Subtle Drop Shadow</span>
            <input
              type="checkbox"
              checked={layer.shadow.enabled}
              onChange={(e) =>
                onUpdateLayer(layer.id, {
                  shadow: { ...layer.shadow, enabled: e.target.checked },
                })
              }
              className="accent-[#8C9C7B] w-4 h-4"
            />
          </label>
        </div>

        {hasAnyOpenType && fontDef && (
          <div className="space-y-1.5 pt-2 border-t border-[#E6E3DC]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E68]">
              OpenType Features
            </p>
            {fontDef.openType.ligatures && (
              <label className="flex items-center justify-between text-xs text-[#202020]">
                <span>Ligatures</span>
                <input
                  type="checkbox"
                  checked={Boolean(layer.openType?.ligatures)}
                  onChange={(e) => updateOpenType('ligatures', e.target.checked)}
                  className="accent-[#8C9C7B] w-4 h-4"
                />
              </label>
            )}
            {fontDef.openType.swash && (
              <label className="flex items-center justify-between text-xs text-[#202020]">
                <span>Swash Alternates</span>
                <input
                  type="checkbox"
                  checked={Boolean(layer.openType?.swash)}
                  onChange={(e) => updateOpenType('swash', e.target.checked)}
                  className="accent-[#8C9C7B] w-4 h-4"
                />
              </label>
            )}
            {fontDef.openType.stylisticAlternates && (
              <label className="flex items-center justify-between text-xs text-[#202020]">
                <span>Stylistic Alternates</span>
                <input
                  type="checkbox"
                  checked={Boolean(layer.openType?.stylisticAlternates)}
                  onChange={(e) => updateOpenType('stylisticAlternates', e.target.checked)}
                  className="accent-[#8C9C7B] w-4 h-4"
                />
              </label>
            )}
            {fontDef.openType.decorativeInitial && (
              <label className="flex items-center justify-between text-xs text-[#202020]">
                <span>Decorative Initial</span>
                <input
                  type="checkbox"
                  checked={Boolean(layer.openType?.decorativeInitial)}
                  onChange={(e) => updateOpenType('decorativeInitial', e.target.checked)}
                  className="accent-[#8C9C7B] w-4 h-4"
                />
              </label>
            )}
            {fontDef.openType.smallCaps && (
              <label className="flex items-center justify-between text-xs text-[#202020]">
                <span>Small Caps</span>
                <input
                  type="checkbox"
                  checked={Boolean(layer.openType?.smallCaps)}
                  onChange={(e) => updateOpenType('smallCaps', e.target.checked)}
                  className="accent-[#8C9C7B] w-4 h-4"
                />
              </label>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
