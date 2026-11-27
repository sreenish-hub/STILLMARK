import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, LayoutGrid, Sliders, Palette, ChevronDown } from 'lucide-react';
import { CanvasPreview } from '../../components/editor/CanvasPreview';
import { LeftEditorPanel } from '../../components/editor/LeftEditorPanel';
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
  onResetTemplate: () => void;
  onSelectTemplate: (template: TemplateConfig) => void;
  onToggleFavorite: (id: string) => void;
  onUpdateFrame: (patch: Partial<FrameSettings>) => void;
  onUpdatePhoto: (patch: Partial<PhotoAdjustments>) => void;
  onUpdateMetadata: (patch: Partial<MetadataTypographySettings>) => void;
  onUpdateWatermark: (patch: Partial<WatermarkSettings>) => void;
  onUpdateExportSettings: (patch: Partial<ExportSettings>) => void;
  onSaveCustomTemplate: (name: string) => void;
  onOpenWatermarkStudio: () => void;
}

type MobileEditorTab = 'photo' | 'template' | 'details' | 'style' | null;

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
  onResetTemplate,
  onSelectTemplate,
  onToggleFavorite,
  onUpdateFrame,
  onUpdatePhoto,
  onUpdateMetadata,
  onUpdateWatermark,
  onUpdateExportSettings,
  onSaveCustomTemplate,
  onOpenWatermarkStudio,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileEditorTab>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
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
    <div className="flex-1 flex flex-col min-h-0 h-[calc(100dvh-3.5rem)] lg:h-[calc(100vh-3.5rem)]">
      {/* Main Studio Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden relative">
        {/* Desktop (>= 1380px) Persistent Template Browser */}
        <div className="hidden min-[1380px]:block min-[1380px]:h-full">
          <LeftEditorPanel
            state={state}
            photo={photo}
            templates={templates}
            favoriteIds={favoriteIds}
            onSelectTemplate={onSelectTemplate}
            onToggleFavorite={onToggleFavorite}
          />
        </div>

        {/* Laptop (1024px–1379px) Slide-Over Template Drawer */}
        {drawerOpen && (
          <div className="hidden lg:flex min-[1380px]:hidden fixed inset-0 z-40">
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

        {/* Persistent Live Preview Area (Always visible above controls on mobile!) */}
        <div
          className={`flex flex-col min-h-0 transition-[height] duration-150 ${
            mobileTab
              ? 'h-[39dvh] min-h-[190px] max-h-[45dvh] shrink-0 lg:h-auto lg:max-h-none lg:flex-1'
              : 'flex-1'
          }`}
        >
          <CanvasPreview
            photo={photo}
            exif={photo.exif}
            state={state}
            logoImage={logoImage}
            onOpenTemplatesDrawer={() => setDrawerOpen(true)}
            compactMobilePreview={Boolean(mobileTab)}
            onCollapseMobilePanel={() => setMobileTab(null)}
          />
        </div>

        {/* Mobile / Tablet (< lg) Scrollable Editing Workspace beneath Persistent Live Preview */}
        {mobileTab && (
          <div
            role="region"
            aria-label={`${mobileTab} editor panel`}
            className="lg:hidden flex-1 min-h-0 flex flex-col bg-white border-t border-[#E6E3DC] overflow-hidden"
          >
            <div className="px-4 py-2 border-b border-[#E6E3DC] bg-[#FAF9F6] flex items-center justify-between shrink-0">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#202020]">
                {mobileTab}
              </span>
              <button
                type="button"
                onClick={() => setMobileTab(null)}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020]"
              >
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Hide</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 overscroll-contain">
              {mobileTab === 'photo' && (
                <PhotoControlsPanel
                  state={state}
                  onUpdateFrame={onUpdateFrame}
                  onUpdatePhoto={onUpdatePhoto}
                />
              )}

              {mobileTab === 'template' && (
                <LeftEditorPanel
                  state={state}
                  photo={photo}
                  templates={templates}
                  favoriteIds={favoriteIds}
                  onSelectTemplate={onSelectTemplate}
                  onToggleFavorite={onToggleFavorite}
                  embeddedInMobile
                />
              )}

              {mobileTab === 'details' && (
                <DetailsControlsPanel
                  state={state}
                  exif={photo.exif}
                  onUpdateMetadata={onUpdateMetadata}
                />
              )}

              {mobileTab === 'style' && (
                <div className="space-y-6">
                  <StyleControlsPanel
                    state={state}
                    onUpdateFrame={onUpdateFrame}
                    onUpdateMetadata={onUpdateMetadata}
                  />
                  <div className="pt-4 border-t border-[#E6E3DC]">
                    <BrandControlsPanel
                      state={state}
                      exif={photo.exif}
                      onUpdateFrame={onUpdateFrame}
                      onUpdateMetadata={onUpdateMetadata}
                      onUpdateWatermark={onUpdateWatermark}
                      onOpenWatermarkStudio={onOpenWatermarkStudio}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Desktop (>= lg) Right Customization Panel */}
        <div className="hidden lg:flex lg:h-full flex-col">
          <RightEditorPanel
            state={state}
            exif={photo.exif}
            onUpdateFrame={onUpdateFrame}
            onUpdatePhoto={onUpdatePhoto}
            onUpdateMetadata={onUpdateMetadata}
            onUpdateWatermark={onUpdateWatermark}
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
              onClick={() => {
                const name = window.prompt('Custom template name:', 'My Studio Frame');
                if (name && name.trim()) onSaveCustomTemplate(name.trim());
              }}
              className="text-xs font-medium text-[#8C9C7B] hover:text-[#6f7e5f]"
            >
              + Save Custom Template
            </button>
          </div>
        </div>
      </div>

      {/* Mobile / Tablet (< lg) 4-Tab Bottom Editing Toolbar */}
      <div
        role="toolbar"
        aria-label="Mobile editing tools"
        className="lg:hidden bg-white border-t border-[#E6E3DC] grid grid-cols-4 shrink-0 z-30"
      >
        {(
          [
            { id: 'photo', label: 'Photo', icon: ImageIcon },
            { id: 'template', label: 'Template', icon: LayoutGrid },
            { id: 'details', label: 'Details', icon: Sliders },
            { id: 'style', label: 'Style', icon: Palette },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = mobileTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setMobileTab((cur) => (cur === id ? null : id))}
              className={`min-h-[52px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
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
      />
    </div>
  );
};
