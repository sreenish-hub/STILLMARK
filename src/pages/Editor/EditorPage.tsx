import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, LayoutGrid, Sliders, Stamp, ChevronDown, Type } from 'lucide-react';
import { StudioDialog } from '../../components/common/StudioDialog';
import { CanvasPreview } from '../../components/editor/CanvasPreview';
import { LeftEditorPanel } from '../../components/editor/LeftEditorPanel';
import { TemplateCarousel } from '../../components/editor/TemplateCarousel';
import { TextStudioLeftPanel } from '../../components/editor/TextStudioLeftPanel';
import { TextStudioRightPanel } from '../../components/editor/TextStudioRightPanel';
import {
  loadCustomTextPresets,
  saveCustomTextPresets,
} from '../../services/storage/storageService';
import {
  BrandControlsPanel,
  DetailsControlsPanel,
  PhotoControlsPanel,
  RightEditorPanel,
  StyleControlsPanel,
} from '../../components/editor/RightEditorPanel';
import { ExportModal } from '../../components/export/ExportModal';
import { PhotoUploadZone } from '../../components/upload/PhotoUploadZone';
import type {
  EditorState,
  ExportSettings,
  FrameSettings,
  LoadedPhoto,
  MetadataTypographySettings,
  PhotoAdjustments,
  TemplateConfig,
  TextLayer,
  TextStudioPreset,
  WatermarkSettings,
} from '../../types';

interface EditorPageProps {
  photo: LoadedPhoto | null;
  state: EditorState;
  templates: TemplateConfig[];
  favoriteIds: string[];
  logoImage: HTMLImageElement | null;
  isExportOpen: boolean;
  onSetExportOpen: (open: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  isProcessingUpload: boolean;
  uploadError: string | null;
  onFileSelected: (file: File) => void;
  onUndo: () => void;
  onRedo: () => void;
  onBeginHistoryBatch?: () => void;
  onEndHistoryBatch?: () => void;
  onResetTemplate: () => void;
  onSelectTemplate: (template: TemplateConfig) => void;
  onToggleFavorite: (id: string) => void;
  onUpdateFrame: (patch: Partial<FrameSettings>) => void;
  onUpdatePhoto: (patch: Partial<PhotoAdjustments>) => void;
  onUpdateMetadata: (patch: Partial<MetadataTypographySettings>) => void;
  onUpdateWatermark: (patch: Partial<WatermarkSettings>) => void;
  onUpdateExportSettings: (patch: Partial<ExportSettings>) => void;
  onSaveCustomTemplate: (name: string) => void;
  onUpdateTextLayers: (layers: TextLayer[]) => void;
  onUpdateTemplateTextLayers: (layers: TextLayer[]) => void;
  onToggleUniversalTextLayers: () => void;
  onOpenWatermarkStudio: () => void;
  onOpenTemplateLibrary: () => void;
  onOpenSettings?: () => void;
  onExportSuccess?: () => void;
}

type MobileEditorTab = 'photo' | 'templates' | 'text' | 'adjustments' | 'branding' | null;

export const EditorPage: React.FC<EditorPageProps> = ({
  photo,
  state,
  templates,
  favoriteIds,
  logoImage,
  isExportOpen,
  onSetExportOpen,
  canUndo,
  canRedo,
  isProcessingUpload,
  uploadError,
  onFileSelected,
  onUndo,
  onRedo,
  onBeginHistoryBatch,
  onEndHistoryBatch,
  onResetTemplate,
  onSelectTemplate,
  onToggleFavorite,
  onUpdateFrame,
  onUpdatePhoto,
  onUpdateMetadata,
  onUpdateWatermark,
  onUpdateExportSettings,
  onSaveCustomTemplate,
  onUpdateTextLayers,
  onUpdateTemplateTextLayers,
  onToggleUniversalTextLayers,
  onOpenWatermarkStudio,
  onOpenTemplateLibrary,
  onOpenSettings,
  onExportSuccess,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileEditorTab>('templates');
  const [adjustmentSubTab, setAdjustmentSubTab] = useState<'style' | 'details'>('style');
  const [textSubTab, setTextSubTab] = useState<'presets' | 'layers' | 'style'>('presets');
  const [textStudioActive, setTextStudioActive] = useState(false);
  const [customTplDialogOpen, setCustomTplDialogOpen] = useState(false);

  const handleRangePointerDownCapture = (e: React.PointerEvent) => {
    const target = e.target;
    if (target instanceof HTMLInputElement && target.type === 'range' && onBeginHistoryBatch) {
      onBeginHistoryBatch();
      const finish = () => {
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        onEndHistoryBatch?.();
      };
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
    }
  };
  const [selectedTextLayerId, setSelectedTextLayerId] = useState<string | null>(
    () => state.textLayers?.[0]?.id ?? null
  );
  const [customTextPresets, setCustomTextPresets] = useState<TextStudioPreset[]>(() =>
    loadCustomTextPresets()
  );

  const activeTextLayers = state.textLayers ?? [];
  const selectedTextLayer =
    activeTextLayers.find((l) => l.id === selectedTextLayerId) ?? activeTextLayers[0] ?? null;

  useEffect(() => {
    if (activeTextLayers.length > 0 && !activeTextLayers.some((l) => l.id === selectedTextLayerId)) {
      setSelectedTextLayerId(activeTextLayers[0].id);
    }
  }, [activeTextLayers, selectedTextLayerId]);

  const handleAddTextLayer = (layer?: TextLayer) => {
    if (!layer) return;
    onUpdateTextLayers([...activeTextLayers, layer]);
    setSelectedTextLayerId(layer.id);
  };

  const handleUpdateTextLayer = (id: string, patch: Partial<TextLayer>) => {
    onUpdateTextLayers(
      activeTextLayers.map((l) => (l.id === id ? { ...l, ...patch } : l))
    );
  };

  const handleDuplicateTextLayer = (id: string) => {
    const src = activeTextLayers.find((l) => l.id === id);
    if (!src) return;
    const copy: TextLayer = {
      ...src,
      shadow: { ...src.shadow },
      openType: src.openType ? { ...src.openType } : undefined,
      id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${src.name} Copy`,
      y: Math.min(95, src.y + 6),
    };
    onUpdateTextLayers([...activeTextLayers, copy]);
    setSelectedTextLayerId(copy.id);
  };

  const handleDeleteTextLayer = (id: string) => {
    const next = activeTextLayers.filter((l) => l.id !== id);
    onUpdateTextLayers(next);
    if (selectedTextLayerId === id) {
      setSelectedTextLayerId(next[0]?.id ?? null);
    }
  };

  const handleReorderTextLayer = (id: string, direction: 'up' | 'down') => {
    const idx = activeTextLayers.findIndex((l) => l.id === id);
    if (idx < 0) return;
    const target = direction === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= activeTextLayers.length) return;
    const copy = [...activeTextLayers];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onUpdateTextLayers(copy);
  };

  const handleApplyTextPreset = (layers: TextLayer[]) => {
    onUpdateTextLayers(layers);
    setSelectedTextLayerId(layers[0]?.id ?? null);
    if (state.showUniversalTextLayers === false) {
      onToggleUniversalTextLayers();
    }
  };

  const handleSaveCustomTextPreset = (name: string) => {
    if (activeTextLayers.length === 0) return;
    const preset: TextStudioPreset = {
      id: `custom-tp-${Date.now()}`,
      name,
      subtitle: `${activeTextLayers.length} custom ${activeTextLayers.length === 1 ? 'layer' : 'layers'}`,
      isCustom: true,
      layers: activeTextLayers.map(({ id: _id, ...rest }) => ({
        ...rest,
        shadow: { ...rest.shadow },
        openType: rest.openType ? { ...rest.openType } : undefined,
      })),
    };
    const next = [preset, ...customTextPresets];
    setCustomTextPresets(next);
    saveCustomTextPresets(next);
  };

  const handleDeleteCustomTextPreset = (id: string) => {
    const next = customTextPresets.filter((p) => p.id !== id);
    setCustomTextPresets(next);
    saveCustomTextPresets(next);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        const inputType =
          tag === 'INPUT' ? ((target as HTMLInputElement).type || 'text').toLowerCase() : '';
        const isEditableInput =
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable ||
          (tag === 'INPUT' &&
            !['range', 'checkbox', 'radio', 'button', 'submit', 'color'].includes(inputType));
        if (isEditableInput) {
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          if (canRedo) onRedo();
        } else {
          e.preventDefault();
          if (canUndo) onUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        if (canRedo) onRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canUndo, canRedo, onUndo, onRedo]);

  if (!photo) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full space-y-5">
          <div className="text-center">
            <h2 className="font-serif text-3xl sm:text-4xl text-[#202020]">Open a photograph</h2>
            <p className="text-sm text-[#6E6E68] mt-1.5">
              Upload a JPG, PNG, or WebP image to start composing your frame.
            </p>
          </div>
          <PhotoUploadZone
            currentPhoto={null}
            isProcessing={isProcessingUpload}
            error={uploadError}
            onFileSelected={onFileSelected}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Main Studio Workspace */}
      <div className="flex-1 flex flex-col [@media(max-height:520px)]:flex-row lg:flex-row min-h-0 overflow-hidden relative">
        {/* Desktop (>= 1280px) Persistent Left Browser (Templates or Text Studio) */}
        <div className="hidden xl:flex xl:h-full min-h-0 overflow-hidden">
          {textStudioActive ? (
            <TextStudioLeftPanel
              layers={activeTextLayers}
              showLayers={state.showUniversalTextLayers !== false}
              selectedLayerId={selectedTextLayer?.id ?? null}
              customPresets={customTextPresets}
              onToggleShowLayers={onToggleUniversalTextLayers}
              onSelectLayer={setSelectedTextLayerId}
              onAddLayer={handleAddTextLayer}
              onDuplicateLayer={handleDuplicateTextLayer}
              onDeleteLayer={handleDeleteTextLayer}
              onReorderLayer={handleReorderTextLayer}
              onApplyPreset={handleApplyTextPreset}
              onSaveCustomPreset={handleSaveCustomTextPreset}
              onDeleteCustomPreset={handleDeleteCustomTextPreset}
            />
          ) : (
            <LeftEditorPanel
              state={state}
              photo={photo}
              templates={templates}
              favoriteIds={favoriteIds}
              onSelectTemplate={onSelectTemplate}
              onToggleFavorite={onToggleFavorite}
            />
          )}
        </div>

        {/* Laptop (1024px–1279px) Slide-Over Template Drawer */}
        {drawerOpen && (
          <div className="hidden lg:flex xl:hidden fixed inset-0 z-40">
            <div
              className="fixed inset-0 bg-[#202020]/40"
              onClick={() => setDrawerOpen(false)}
            />
            <div className="relative z-50 w-80 max-w-[85vw] h-full bg-white shadow-xl">
              <LeftEditorPanel
                state={state}
                photo={photo}
                templates={templates}
                favoriteIds={favoriteIds}
                onSelectTemplate={onSelectTemplate}
                onToggleFavorite={onToggleFavorite}
                onCloseDrawer={() => setDrawerOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Hero Photograph Live Preview (Maximized on Mobile!) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          <CanvasPreview
            photo={photo}
            exif={photo.exif}
            state={state}
            logoImage={logoImage}
            onOpenTemplatesDrawer={() => setDrawerOpen(true)}
            compactMobilePreview={mobileTab !== null && mobileTab !== 'templates'}
            onCollapseMobilePanel={() => setMobileTab(null)}
            textStudioActive={textStudioActive}
            selectedTextLayerId={selectedTextLayer?.id ?? null}
            onToggleTextStudio={() => {
              setTextStudioActive((prev) => {
                const next = !prev;
                if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                  setMobileTab(next ? 'text' : null);
                }
                return next;
              });
            }}
            onSelectTextLayer={setSelectedTextLayerId}
            onUpdateTextLayer={handleUpdateTextLayer}
            onBeginHistoryBatch={onBeginHistoryBatch}
            onEndHistoryBatch={onEndHistoryBatch}
          />
        </div>

        {/* Mobile / Tablet (< lg) Horizontal Template Carousel */}
        {mobileTab === 'templates' && (
          <div className="lg:hidden shrink-0 [@media(max-height:520px)]:w-64 [@media(max-height:520px)]:h-full [@media(max-height:520px)]:overflow-y-auto [@media(max-height:520px)]:border-l [@media(max-height:520px)]:border-[#E6E3DC]">
            <TemplateCarousel
              templates={templates}
              activeTemplateId={state.templateId}
              photo={photo}
              onSelectTemplate={onSelectTemplate}
              onSeeAll={onOpenTemplateLibrary}
            />
          </div>
        )}

        {/* Mobile / Tablet (< lg) Contextual Editing Panel (Photo / Text / Adjustments / Branding) */}
        {mobileTab && mobileTab !== 'templates' && (
          <div
            role="region"
            aria-label={`${mobileTab} editor panel`}
            onPointerDownCapture={handleRangePointerDownCapture}
            className="lg:hidden h-[36dvh] min-h-[210px] max-h-[42dvh] [@media(max-height:520px)]:h-full [@media(max-height:520px)]:min-h-0 [@media(max-height:520px)]:max-h-full [@media(max-height:520px)]:w-72 [@media(max-height:520px)]:border-t-0 [@media(max-height:520px)]:border-l shrink-0 flex flex-col bg-white border-t border-[#E6E3DC] overflow-hidden"
          >
            <div className="px-3.5 py-2 border-b border-[#E6E3DC] bg-[#FAF9F6] flex items-center justify-between gap-2 shrink-0">
              {mobileTab === 'adjustments' ? (
                <div className="inline-flex rounded-md border border-[#E6E3DC] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setAdjustmentSubTab('style')}
                    className={`min-h-[34px] px-3 py-1 rounded text-xs font-medium transition-colors ${
                      adjustmentSubTab === 'style'
                        ? 'bg-[#252622] text-white'
                        : 'text-[#6E6E68]'
                    }`}
                  >
                    Style
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustmentSubTab('details')}
                    className={`min-h-[34px] px-3 py-1 rounded text-xs font-medium transition-colors ${
                      adjustmentSubTab === 'details'
                        ? 'bg-[#252622] text-white'
                        : 'text-[#6E6E68]'
                    }`}
                  >
                    Details
                  </button>
                </div>
              ) : mobileTab === 'text' ? (
                <div className="inline-flex rounded-md border border-[#E6E3DC] bg-white p-0.5">
                  {(
                    [
                      { id: 'presets', label: 'Presets' },
                      { id: 'layers', label: `Layers (${activeTextLayers.length})` },
                      { id: 'style', label: 'Style' },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setTextSubTab(sub.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                        textSubTab === sub.id
                          ? 'bg-[#252622] text-white'
                          : 'text-[#6E6E68]'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="text-xs font-semibold uppercase tracking-wider text-[#202020]">
                  {mobileTab}
                </span>
              )}

              <button
                type="button"
                onClick={() => {
                  setMobileTab(null);
                  setTextStudioActive(false);
                }}
                className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020]"
              >
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Hide</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 pb-12 space-y-4 overscroll-contain">
              {mobileTab === 'photo' && (
                <>
                  <PhotoUploadZone
                    compact
                    currentPhoto={photo}
                    isProcessing={isProcessingUpload}
                    error={uploadError}
                    onFileSelected={onFileSelected}
                  />
                  <PhotoControlsPanel
                    state={state}
                    onUpdateFrame={onUpdateFrame}
                    onUpdatePhoto={onUpdatePhoto}
                  />
                  {onOpenSettings && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="w-full min-h-[44px] rounded-md border border-[#E6E3DC] bg-[#FAF9F6] text-xs font-medium text-[#202020] hover:bg-[#F5F3EE]"
                    >
                      Open Studio Settings
                    </button>
                  )}
                </>
              )}

              {mobileTab === 'text' && (
                <div className="space-y-3">
                  {textSubTab === 'style' ? (
                    <TextStudioRightPanel
                      layer={selectedTextLayer}
                      onUpdateLayer={handleUpdateTextLayer}
                    />
                  ) : (
                    <TextStudioLeftPanel
                      layers={activeTextLayers}
                      showLayers={state.showUniversalTextLayers !== false}
                      selectedLayerId={selectedTextLayer?.id ?? null}
                      customPresets={customTextPresets}
                      externalSectionTab={textSubTab}
                      embeddedMobile
                      onToggleShowLayers={onToggleUniversalTextLayers}
                      onSelectLayer={(id) => {
                        setSelectedTextLayerId(id);
                      }}
                      onAddLayer={(layer) => {
                        handleAddTextLayer(layer);
                        setTextSubTab('style');
                      }}
                      onDuplicateLayer={handleDuplicateTextLayer}
                      onDeleteLayer={handleDeleteTextLayer}
                      onReorderLayer={handleReorderTextLayer}
                      onApplyPreset={(layers) => {
                        handleApplyTextPreset(layers);
                        setTextSubTab('style');
                      }}
                      onSaveCustomPreset={handleSaveCustomTextPreset}
                      onDeleteCustomPreset={handleDeleteCustomTextPreset}
                    />
                  )}
                </div>
              )}

              {mobileTab === 'adjustments' &&
                (adjustmentSubTab === 'style' ? (
                  <StyleControlsPanel
                    state={state}
                    onUpdateFrame={onUpdateFrame}
                    onUpdateMetadata={onUpdateMetadata}
                  />
                ) : (
                  <DetailsControlsPanel
                    state={state}
                    exif={photo.exif}
                    onUpdateMetadata={onUpdateMetadata}
                    onUpdateTemplateTextLayers={onUpdateTemplateTextLayers}
                  />
                ))}

              {mobileTab === 'branding' && (
                <BrandControlsPanel
                  state={state}
                  exif={photo.exif}
                  onUpdateFrame={onUpdateFrame}
                  onUpdateMetadata={onUpdateMetadata}
                  onUpdateWatermark={onUpdateWatermark}
                  onOpenWatermarkStudio={() => {
                    setMobileTab(null);
                    onOpenWatermarkStudio();
                  }}
                />
              )}
            </div>
          </div>
        )}

        {/* Desktop (>= lg) Right Customization Panel (Templates/Photo or Text Studio) */}
        <div
          onPointerDownCapture={handleRangePointerDownCapture}
          className="hidden lg:flex lg:h-full min-h-0 overflow-hidden flex-col"
        >
          {textStudioActive ? (
            <TextStudioRightPanel
              layer={selectedTextLayer}
              onUpdateLayer={handleUpdateTextLayer}
            />
          ) : (
            <>
              <RightEditorPanel
                state={state}
                exif={photo.exif}
                onUpdateFrame={onUpdateFrame}
                onUpdatePhoto={onUpdatePhoto}
                onUpdateMetadata={onUpdateMetadata}
                onUpdateWatermark={onUpdateWatermark}
                onUpdateTemplateTextLayers={onUpdateTemplateTextLayers}
                onOpenWatermarkStudio={onOpenWatermarkStudio}
              />
              <div className="px-5 py-2.5 bg-[#FAF9F6] border-t border-l border-[#E6E3DC] flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onResetTemplate}
                  className="text-xs font-medium text-[#6E6E68] hover:text-[#202020]"
                >
                  Reset Template
                </button>
                <button
                  type="button"
                  onClick={() => setCustomTplDialogOpen(true)}
                  className="text-xs font-medium text-[#8C9C7B] hover:text-[#6f7e5f]"
                >
                  + Save Custom Template
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Mobile / Tablet (< lg) Compact 5-Tab Bottom Toolbar */}
      <div
        role="toolbar"
        aria-label="Mobile editing tools"
        className="lg:hidden bg-white border-t border-[#E6E3DC] grid grid-cols-5 shrink-0 z-30 pb-[env(safe-area-inset-bottom)]"
      >
        {(
          [
            { id: 'photo', label: 'Photo', icon: ImageIcon },
            { id: 'templates', label: 'Templates', icon: LayoutGrid },
            { id: 'text', label: 'Text', icon: Type },
            { id: 'adjustments', label: 'Adjustments', icon: Sliders },
            { id: 'branding', label: 'Branding', icon: Stamp },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = mobileTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() =>
                setMobileTab((cur) => {
                  const next = cur === id ? null : id;
                  setTextStudioActive(next === 'text');
                  return next;
                })
              }
              className={`min-h-[52px] [@media(max-height:520px)]:min-h-[42px] flex flex-col items-center justify-center gap-1 [@media(max-height:520px)]:gap-0.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-[#202020] bg-[#FAF9F6] border-t-2 border-[#8C9C7B]'
                  : 'text-[#6E6E68] hover:text-[#202020]'
              }`}
            >
              <Icon className={`w-[18px] h-[18px] ${active ? 'text-[#8C9C7B]' : ''}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <ExportModal
        isOpen={isExportOpen}
        onClose={() => onSetExportOpen(false)}
        photo={photo}
        exif={photo.exif}
        state={state}
        logoImage={logoImage}
        onUpdateExportSettings={onUpdateExportSettings}
        onExportSuccess={onExportSuccess}
      />

      <StudioDialog
        isOpen={customTplDialogOpen}
        mode="prompt"
        title="Save Custom Template"
        description="Save the current frame, typography, and EXIF layout as a reusable custom template."
        initialValue="My Studio Frame"
        inputPlaceholder="Template name"
        confirmLabel="Save Template"
        onConfirm={(name) => {
          if (name) onSaveCustomTemplate(name);
          setCustomTplDialogOpen(false);
        }}
        onClose={() => setCustomTplDialogOpen(false)}
      />
    </div>
  );
};
