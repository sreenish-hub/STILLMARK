import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Copy,
  Eye,
  EyeOff,
  Layers,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { TEXT_FONT_MAP } from '../../data/fonts/textStudioFonts';
import {
  TEXT_STUDIO_PRESETS,
  instantiatePresetLayers,
} from '../../data/fonts/textStudioPresets';
import type { TextLayer, TextStudioPreset } from '../../types';

interface TextStudioLeftPanelProps {
  layers: TextLayer[];
  showLayers?: boolean;
  selectedLayerId: string | null;
  customPresets: TextStudioPreset[];
  externalSectionTab?: 'presets' | 'layers';
  embeddedMobile?: boolean;
  onToggleShowLayers?: () => void;
  onSelectLayer: (id: string) => void;
  onAddLayer: (layer?: TextLayer) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onReorderLayer: (id: string, direction: 'up' | 'down') => void;
  onApplyPreset: (layers: TextLayer[]) => void;
  onSaveCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (id: string) => void;
}

export const TextStudioLeftPanel: React.FC<TextStudioLeftPanelProps> = ({
  layers,
  showLayers = true,
  selectedLayerId,
  customPresets,
  externalSectionTab,
  embeddedMobile = false,
  onToggleShowLayers,
  onSelectLayer,
  onAddLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onReorderLayer,
  onApplyPreset,
  onSaveCustomPreset,
  onDeleteCustomPreset,
}) => {
  const [sectionTab, setSectionTab] = useState<'layers' | 'presets'>('presets');
  const activeTab = externalSectionTab ?? sectionTab;
  const [presetName, setPresetName] = useState('');
  const [showSaveInput, setShowSaveInput] = useState(false);

  const allPresets = [...customPresets, ...TEXT_STUDIO_PRESETS];

  const handleAddBlankLayer = () => {
    const newLayer: TextLayer = {
      id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `Text Layer ${layers.length + 1}`,
      text: 'New editorial text',
      fontId: 'cormorant-garamond',
      fontWeight: 400,
      italic: true,
      fontSize: 44,
      color: '#F5F4F0',
      opacity: 0.95,
      letterSpacing: 0.4,
      lineHeight: 1.25,
      alignment: 'center',
      rotation: 0,
      x: 50,
      y: 50,
      maxWidth: 72,
      shadow: { enabled: true, blur: 10, opacity: 0.3, offsetY: 2 },
    };
    onAddLayer(newLayer);
    setSectionTab('layers');
  };

  return (
    <div
      className={
        embeddedMobile
          ? 'w-full bg-white flex flex-col'
          : 'w-full xl:w-[348px] 2xl:w-[380px] bg-white border-r border-[#E6E3DC] flex flex-col shrink-0 h-full overflow-hidden'
      }
    >
      <div
        className={
          embeddedMobile
            ? 'pb-2.5 space-y-2 shrink-0'
            : 'p-3.5 border-b border-[#E6E3DC] bg-[#FAF9F6] space-y-2.5 shrink-0'
        }
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#202020] tracking-tight">
              TEXT STUDIO
            </h2>
            <p className="text-[11px] text-[#6E6E68]">
              {layers.length} {layers.length === 1 ? 'layer' : 'layers'} · {allPresets.length} presets
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {onToggleShowLayers && layers.length > 0 && (
              <button
                type="button"
                onClick={onToggleShowLayers}
                title={showLayers ? 'Hide universal text layers' : 'Show universal text layers'}
                aria-label={showLayers ? 'Hide universal text layers' : 'Show universal text layers'}
                className={`min-h-[36px] xl:min-h-0 h-9 xl:h-8 px-2.5 rounded border inline-flex items-center gap-1 text-xs font-medium transition-colors ${
                  showLayers
                    ? 'border-[#E6E3DC] bg-white text-[#202020] hover:bg-[#F5F3EE]'
                    : 'border-[#8C9C7B] bg-[#FAF9F6] text-[#6E6E68]'
                }`}
              >
                {showLayers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{showLayers ? 'Shown' : 'Hidden'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleAddBlankLayer}
              className="min-h-[36px] xl:min-h-0 h-9 xl:h-8 px-2.5 rounded bg-[#252622] text-white hover:bg-[#202020] inline-flex items-center gap-1 text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Text</span>
            </button>
          </div>
        </div>

        {!externalSectionTab && (
          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-md border border-[#E6E3DC] bg-white">
            <button
              type="button"
              onClick={() => setSectionTab('presets')}
              className={`h-8 xl:h-7 rounded text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                activeTab === 'presets'
                  ? 'bg-[#252622] text-white'
                  : 'text-[#6E6E68] hover:text-[#202020]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Presets</span>
            </button>
            <button
              type="button"
              onClick={() => setSectionTab('layers')}
              className={`h-8 xl:h-7 rounded text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                activeTab === 'layers'
                  ? 'bg-[#252622] text-white'
                  : 'text-[#6E6E68] hover:text-[#202020]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Layers ({layers.length})</span>
            </button>
          </div>
        )}
      </div>

      <div
        className={
          embeddedMobile
            ? 'space-y-2.5'
            : 'flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-2.5'
        }
      >
        {activeTab === 'layers' ? (
          layers.length === 0 ? (
            <div className="p-6 rounded-md border border-dashed border-[#E6E3DC] text-center space-y-2">
              <p className="text-xs font-medium text-[#202020]">No text layers yet</p>
              <p className="text-[11px] text-[#6E6E68]">
                Add a layer or apply a curated typography preset.
              </p>
              <button
                type="button"
                onClick={() => setSectionTab('presets')}
                className="h-8 px-3 rounded border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#FAF9F6]"
              >
                Browse Presets
              </button>
            </div>
          ) : (
            layers.map((layer, index) => {
              const isSelected = layer.id === selectedLayerId;
              const fontDef = TEXT_FONT_MAP.get(layer.fontId);
              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectLayer(layer.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectLayer(layer.id);
                    }
                  }}
                  className={`p-2.5 rounded-md border cursor-pointer transition-colors space-y-2 ${
                    isSelected
                      ? 'border-[#8C9C7B] bg-[#FAF9F6] ring-1 ring-[#8C9C7B]'
                      : 'border-[#E6E3DC] bg-white hover:border-[#C5C0B5]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className="text-sm text-[#202020] truncate"
                        style={{
                          fontFamily: fontDef?.cssFamily,
                          fontStyle: layer.italic && fontDef?.hasItalic ? 'italic' : 'normal',
                        }}
                      >
                        {layer.text || '(Empty layer)'}
                      </p>
                      <p className="text-[10px] font-mono text-[#6E6E68] mt-0.5">
                        {fontDef?.name ?? layer.fontId} · {layer.fontSize}px
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-1 pt-1 border-t border-[#E6E3DC]">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReorderLayer(layer.id, 'up');
                      }}
                      disabled={index === 0}
                      aria-label="Move layer up"
                      className="w-7 h-7 inline-flex items-center justify-center rounded text-[#6E6E68] hover:text-[#202020] disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReorderLayer(layer.id, 'down');
                      }}
                      disabled={index === layers.length - 1}
                      aria-label="Move layer down"
                      className="w-7 h-7 inline-flex items-center justify-center rounded text-[#6E6E68] hover:text-[#202020] disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateLayer(layer.id);
                      }}
                      aria-label="Duplicate layer"
                      className="w-7 h-7 inline-flex items-center justify-center rounded text-[#6E6E68] hover:text-[#202020]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteLayer(layer.id);
                      }}
                      aria-label="Delete layer"
                      className="w-7 h-7 inline-flex items-center justify-center rounded text-[#6E6E68] hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )
        ) : (
          <div className="space-y-2.5">
            {layers.length > 0 && (
              <div className="p-2.5 rounded-md border border-[#E6E3DC] bg-[#FAF9F6] space-y-2">
                {!showSaveInput ? (
                  <button
                    type="button"
                    onClick={() => setShowSaveInput(true)}
                    className="w-full h-8 rounded border border-[#E6E3DC] bg-white hover:bg-[#F5F3EE] inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#202020]"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>Save Current Layers as Preset</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      placeholder="Preset name..."
                      className="flex-1 h-8 px-2.5 text-xs border border-[#E6E3DC] rounded bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (presetName.trim()) {
                          onSaveCustomPreset(presetName.trim());
                          setPresetName('');
                          setShowSaveInput(false);
                        }
                      }}
                      className="h-8 px-2.5 rounded bg-[#252622] text-white text-xs font-medium"
                    >
                      Save
                    </button>
                  </div>
                )}
              </div>
            )}

            {allPresets.map((preset) => {
              const headLayer = preset.layers[0];
              const subLayer = preset.layers[1];
              const headFont = headLayer ? TEXT_FONT_MAP.get(headLayer.fontId) : null;
              const subFont = subLayer ? TEXT_FONT_MAP.get(subLayer.fontId) : null;

              return (
                <div
                  key={preset.id}
                  onClick={() => onApplyPreset(instantiatePresetLayers(preset))}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onApplyPreset(instantiatePresetLayers(preset));
                    }
                  }}
                  className="rounded-md border border-[#E6E3DC] bg-white hover:border-[#8C9C7B] overflow-hidden cursor-pointer transition-colors"
                >
                  {/* Live Actual-Font Visual Preview Card */}
                  <div
                    className="px-3.5 py-4 bg-[#181917] flex flex-col justify-center min-h-[82px]"
                    style={{
                      textAlign: headLayer?.alignment ?? 'center',
                    }}
                  >
                    {headLayer && (
                      <div
                        className="leading-tight truncate"
                        style={{
                          fontFamily: headFont?.cssFamily,
                          fontStyle:
                            headLayer.italic && headFont?.hasItalic ? 'italic' : 'normal',
                          fontWeight: headLayer.fontWeight,
                          fontSize: `${Math.max(15, Math.min(26, headLayer.fontSize * 0.34))}px`,
                          color: headLayer.color,
                          letterSpacing: `${Math.min(3, headLayer.letterSpacing * 0.4)}px`,
                        }}
                      >
                        {headLayer.text}
                      </div>
                    )}
                    {subLayer && (
                      <div
                        className="mt-1 truncate opacity-85"
                        style={{
                          fontFamily: subFont?.cssFamily,
                          fontStyle:
                            subLayer.italic && subFont?.hasItalic ? 'italic' : 'normal',
                          fontWeight: subLayer.fontWeight,
                          fontSize: `${Math.max(9.5, Math.min(13, subLayer.fontSize * 0.65))}px`,
                          color: subLayer.color,
                          letterSpacing: `${Math.min(2, subLayer.letterSpacing * 0.5)}px`,
                        }}
                      >
                        {subLayer.text}
                      </div>
                    )}
                  </div>

                  <div className="p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#202020] truncate">
                        {preset.number ? (
                          <span className="font-mono text-[#6E6E68] mr-1.5">
                            {preset.number}
                          </span>
                        ) : null}
                        {preset.name}
                      </p>
                      <p className="text-[10px] text-[#6E6E68] truncate">
                        {preset.subtitle}
                      </p>
                    </div>
                    {preset.isCustom && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCustomPreset(preset.id);
                        }}
                        aria-label="Delete custom preset"
                        className="w-7 h-7 inline-flex items-center justify-center rounded text-[#6E6E68] hover:text-red-500 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
