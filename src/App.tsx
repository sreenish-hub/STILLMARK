import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { AppShell } from './components/navigation/AppShell';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { StudioDialog } from './components/common/StudioDialog';
import { FeedbackDialog } from './components/feedback/FeedbackDialog';
import { FeedbackInvitationBanner } from './components/feedback/FeedbackInvitationBanner';
import { WhatsNewDialog } from './components/releases/WhatsNewDialog';
import { APP_VERSION } from './config/version';
import { HomePage } from './pages/Home/HomePage';
import { getBrandSvgImage } from './data/brands/cameraBrands';
import {
  clearPendingFeedbackInvite,
  dismissFeedbackInvitation,
  getFeedbackDiagnostics,
  loadFeedbackTriggerState,
  recordSuccessfulExport,
  shouldShowFeedbackInvitation,
} from './services/feedback/feedbackService';
import {
  acknowledgeReleaseVersion,
  dismissReleaseAnnouncement,
  evaluateReleaseAnnouncement,
} from './services/releases/releaseService';
import {
  isDarkHex,
  renderComposition,
  resolveEffectiveBrandId,
} from './services/canvas/canvasRenderer';

const EditorPage = lazy(() =>
  import('./pages/Editor/EditorPage').then((m) => ({ default: m.EditorPage }))
);
const TemplatesPage = lazy(() =>
  import('./pages/Templates/TemplatesPage').then((m) => ({ default: m.TemplatesPage }))
);
const InspectorPage = lazy(() =>
  import('./pages/Inspector/InspectorPage').then((m) => ({ default: m.InspectorPage }))
);
const WatermarkPage = lazy(() =>
  import('./pages/Watermark/WatermarkPage').then((m) => ({ default: m.WatermarkPage }))
);
const ProjectsPage = lazy(() =>
  import('./pages/Projects/ProjectsPage').then((m) => ({ default: m.ProjectsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/Settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const WhatsNewPage = lazy(() =>
  import('./pages/Settings/WhatsNewPage').then((m) => ({ default: m.WhatsNewPage }))
);
import {
  STARTER_TEMPLATES,
  createEditorStateForNewPhoto,
  createEditorStateFromTemplate,
  resetActiveTemplateState,
  resolveTemplateId,
} from './data/templates/starterTemplates';
import { useHistoryState } from './hooks/useHistoryState';
import {
  createThumbnailDataUrl,
  processUploadedPhoto,
} from './services/image/imageLoader';
import {
  applyAppTheme,
  clearActiveSessionPhoto,
  clearAllProjects,
  deleteProject,
  getAllProjects,
  loadActivePage,
  loadActiveSessionPhoto,
  loadAppSettings,
  loadCustomTemplates,
  loadEditorState,
  loadFavoriteTemplateIds,
  loadPhotographerIdentity,
  loadSavedWatermark,
  loadWatermarkLogoFromIndexedDB,
  resolveProjectSaveTarget,
  saveActivePage,
  saveActiveSessionPhoto,
  saveAppSettings,
  saveCustomTemplates,
  saveEditorState,
  saveFavoriteTemplateIds,
  savePhotographerIdentity,
  saveProject,
  saveWatermarkLogoToIndexedDB,
  saveWatermarkPreset,
  subscribeStorageErrors,
} from './services/storage/storageService';
import type {
  AppPage,
  AppSettings,
  EditorState,
  LoadedPhoto,
  PhotographerIdentityPreset,
  SavedProject,
  TemplateConfig,
} from './types';

export function App() {
  const [activePage, setActivePage] = useState<AppPage>(() => loadActivePage());
  const [appSettings, setAppSettings] = useState<AppSettings>(() => loadAppSettings());

  useEffect(() => {
    applyAppTheme(appSettings.theme ?? 'matte-black');
  }, [appSettings.theme]);
  const [photographerIdentity, setPhotographerIdentity] = useState<PhotographerIdentityPreset>(() =>
    loadPhotographerIdentity()
  );
  const [customTemplates, setCustomTemplates] = useState<TemplateConfig[]>(() =>
    loadCustomTemplates()
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    loadFavoriteTemplateIds()
  );

  const allTemplates = useMemo(
    () => [...STARTER_TEMPLATES, ...customTemplates],
    [customTemplates]
  );

  const initialTemplate = useMemo(() => {
    return (
      allTemplates.find((t) => t.id === appSettings.defaultTemplateId) ??
      STARTER_TEMPLATES[0]
    );
  }, [allTemplates, appSettings.defaultTemplateId]);

  const {
    state: editorState,
    setState: setEditorState,
    beginBatch,
    endBatch,
    undo,
    redo,
    resetHistory,
    canUndo,
    canRedo,
  } = useHistoryState<EditorState>(
    loadEditorState(
      createEditorStateFromTemplate(initialTemplate, appSettings, loadSavedWatermark())
    )
  );

  const [currentPhoto, setCurrentPhoto] = useState<LoadedPhoto | null>(null);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [isProcessingUpload, setIsProcessingUpload] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [saveDialogError, setSaveDialogError] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackOpenedFromInvite, setFeedbackOpenedFromInvite] = useState(false);
  const [isFeedbackInviteOpen, setIsFeedbackInviteOpen] = useState(false);
  const [pendingFeedbackInvite, setPendingFeedbackInvite] = useState(false);

  const [whatsNewEvaluation] = useState(() => evaluateReleaseAnnouncement(APP_VERSION));
  const [isWhatsNewModalOpen, setIsWhatsNewModalOpen] = useState(false);
  const [whatsNewHandled, setWhatsNewHandled] = useState(false);

  const quickUploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return subscribeStorageErrors((msg) => setStorageWarning(msg));
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV || typeof window === 'undefined') return;
    (
      window as unknown as {
        __STILLMARK_REVIEW_DIAGNOSTICS__?: () => ReturnType<typeof getFeedbackDiagnostics>;
      }
    ).__STILLMARK_REVIEW_DIAGNOSTICS__ = () => {
      const report = getFeedbackDiagnostics();
      console.info('[STILLMARK Review Diagnostics]', report);
      return report;
    };
  }, []);

  // Present What's New once on first launch or version upgrade without interrupting active editing
  useEffect(() => {
    if (whatsNewHandled || !whatsNewEvaluation.shouldShow) return;
    if (isLoadingProjects) return;
    const isActivelyEditing = activePage === 'editor' && currentPhoto !== null;
    if (isActivelyEditing || isExportOpen || saveDialogOpen || isFeedbackOpen) return;
    setIsWhatsNewModalOpen(true);
    setWhatsNewHandled(true);
  }, [
    whatsNewHandled,
    whatsNewEvaluation.shouldShow,
    isLoadingProjects,
    activePage,
    currentPhoto,
    isExportOpen,
    saveDialogOpen,
    isFeedbackOpen,
  ]);

  // Show non-intrusive feedback invitation after ExportModal closes (3rd+ export, never on startup/active editing)
  useEffect(() => {
    if (!pendingFeedbackInvite || isExportOpen) return;
    if (isFeedbackOpen || isWhatsNewModalOpen || saveDialogOpen) return;

    const tryPresentInvite = () => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return false;
      if (!shouldShowFeedbackInvitation(loadFeedbackTriggerState())) {
        setPendingFeedbackInvite(false);
        clearPendingFeedbackInvite();
        return true;
      }
      setPendingFeedbackInvite(false);
      clearPendingFeedbackInvite();
      setIsFeedbackInviteOpen(true);
      return true;
    };

    if (tryPresentInvite()) return;
    const onFocusOut = () => {
      tryPresentInvite();
    };
    window.addEventListener('focusout', onFocusOut);
    return () => window.removeEventListener('focusout', onFocusOut);
  }, [
    pendingFeedbackInvite,
    isExportOpen,
    isFeedbackOpen,
    isWhatsNewModalOpen,
    saveDialogOpen,
  ]);

  // Migrate any legacy inline localStorage watermark logo to IndexedDB and hydrate on mount
  useEffect(() => {
    let active = true;
    const inlineLogo = editorState.watermark.logoDataUrl;
    if (inlineLogo && inlineLogo.startsWith('data:')) {
      void saveWatermarkLogoToIndexedDB(inlineLogo);
      return;
    }
    loadWatermarkLogoFromIndexedDB().then((storedLogo) => {
      if (!active || !storedLogo) return;
      setEditorState(
        (prev) =>
          prev.watermark.logoDataUrl
            ? prev
            : { ...prev, watermark: { ...prev.watermark, logoDataUrl: storedLogo } },
        false
      );
    });
    return () => {
      active = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Persist activePage to localStorage
  useEffect(() => {
    saveActivePage(activePage);
  }, [activePage]);

  // Persist editorState to localStorage
  useEffect(() => {
    saveEditorState(editorState);
  }, [editorState]);

  // Restore active photo session and saved projects from IndexedDB on mount
  useEffect(() => {
    let active = true;
    loadActiveSessionPhoto().then((session) => {
      if (!active || !session) return;
      setCurrentPhoto((prev) => {
        if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
        return session.photo;
      });
      setActiveProjectId(session.activeProjectId);
    });

    getAllProjects()
      .then((list) => {
        if (active) setProjects(list);
      })
      .catch(() => {
        // IndexedDB might be unavailable in restricted contexts
      })
      .finally(() => {
        if (active) setIsLoadingProjects(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Preload watermark logo image when logoDataUrl changes
  useEffect(() => {
    const url = editorState.watermark.logoDataUrl;
    if (!url) {
      setLogoImage(null);
      return;
    }
    const img = new Image();
    img.onload = () => setLogoImage(img);
    img.onerror = () => setLogoImage(null);
    img.src = url;
  }, [editorState.watermark.logoDataUrl]);

  // Revoke object URL on unmount
  useEffect(() => {
    return () => {
      if (currentPhoto?.objectUrl) {
        URL.revokeObjectURL(currentPhoto.objectUrl);
      }
    };
  }, [currentPhoto]);

  const handleFileSelected = useCallback(
    async (file: File, stayOnCurrentPage = false) => {
      setIsProcessingUpload(true);
      setUploadError(null);
      try {
        const loaded = await processUploadedPhoto(file, appSettings.autoExtractExif);
        setCurrentPhoto((prev) => {
          if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
          return loaded;
        });
        setActiveProjectId(null);
        void saveActiveSessionPhoto(loaded, null);

        const starterId = resolveTemplateId(appSettings.defaultTemplateId);
        const activeTpl =
          allTemplates.find((t) => t.id === starterId) ?? STARTER_TEMPLATES[0];
        resetHistory(
          createEditorStateForNewPhoto(
            editorState,
            activeTpl,
            appSettings,
            loadSavedWatermark(),
            photographerIdentity
          )
        );

        if (!stayOnCurrentPage && activePage !== 'inspector' && activePage !== 'watermark') {
          setActivePage('editor');
        }
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'Failed to load photograph.');
      } finally {
        setIsProcessingUpload(false);
      }
    },
    [
      activePage,
      allTemplates,
      appSettings,
      editorState,
      photographerIdentity,
      resetHistory,
    ]
  );

  const handleSelectTemplate = useCallback(
    (template: TemplateConfig) => {
      setEditorState((prev) => {
        const nextCache = { ...(prev.templateTypographyCache ?? {}) };
        if (prev.templateTextLayers && prev.templateTextLayers.length > 0) {
          nextCache[prev.templateId] = prev.templateTextLayers;
        }
        return {
          ...createEditorStateFromTemplate(
            template,
            appSettings,
            null,
            prev.watermark,
            photographerIdentity,
            prev.metadata.fields,
            prev.textLayers,
            nextCache,
            prev.showUniversalTextLayers
          ),
          exportSettings: {
            ...prev.exportSettings,
            seamlessCarouselSlides:
              template.frame.layout === 'circular-aperture-seal' &&
              Boolean(template.frame.carouselMode),
          },
        };
      });
    },
    [appSettings, photographerIdentity, setEditorState]
  );

  const handleResetTemplate = useCallback(() => {
    const tpl =
      allTemplates.find((t) => t.id === editorState.templateId) ?? STARTER_TEMPLATES[0];
    setEditorState((prev) =>
      resetActiveTemplateState(prev, tpl, appSettings, photographerIdentity)
    );
  }, [allTemplates, appSettings, editorState.templateId, photographerIdentity, setEditorState]);

  const activeProject = useMemo(
    () => (activeProjectId ? projects.find((p) => p.id === activeProjectId) ?? null : null),
    [activeProjectId, projects]
  );

  const handleSaveProject = useCallback(
    async (name: string, options?: { saveAs?: boolean }) => {
      if (!currentPhoto) return;
      const now = Date.now();
      const target = resolveProjectSaveTarget({
        activeProjectId,
        existingProjects: projects,
        currentPhotoName: currentPhoto.name,
        saveAs: options?.saveAs,
        now,
      });
      const id = target.id;
      let thumbnailDataUrl = '';
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Image load failed'));
          el.src = currentPhoto.objectUrl;
        });
        const resolvedBrand = resolveEffectiveBrandId(
          editorState.frame.brandLogoId,
          editorState.frame.brandBadge,
          currentPhoto.exif,
          editorState.metadata.fields.find((f) => f.key === 'camera')?.customValue
        );
        const isDark =
          editorState.frame.layout === 'editorial-overlay' ||
          editorState.frame.layout === 'cinematic-caption' ||
          editorState.frame.backgroundTexture === 'blur-backdrop' ||
          isDarkHex(editorState.frame.backgroundColor);
        const brandLogoImg = resolvedBrand ? await getBrandSvgImage(resolvedBrand, isDark) : null;
        const thumbCanvas = document.createElement('canvas');
        renderComposition({
          canvas: thumbCanvas,
          image: img,
          logoImage,
          brandLogoImage: brandLogoImg,
          exif: currentPhoto.exif,
          state: editorState,
          targetBaseWidth: 480,
        });
        thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.84);
        thumbCanvas.width = 0;
        thumbCanvas.height = 0;
      } catch {
        thumbnailDataUrl = await createThumbnailDataUrl(currentPhoto.file);
      }

      const project: SavedProject = {
        id,
        name,
        createdAt: target.createdAt,
        updatedAt: now,
        imageBlob: currentPhoto.file,
        thumbnailDataUrl,
        fileName: currentPhoto.name,
        fileSize: currentPhoto.size,
        mimeType: currentPhoto.mimeType,
        naturalWidth: currentPhoto.naturalWidth,
        naturalHeight: currentPhoto.naturalHeight,
        exif: currentPhoto.exif,
        editorState,
      };

      await saveProject(project);
      setActiveProjectId(id);
      if (currentPhoto) {
        void saveActiveSessionPhoto(currentPhoto, id);
      }
      const updated = await getAllProjects();
      setProjects(updated);
    },
    [activeProjectId, currentPhoto, editorState, logoImage, projects]
  );

  const handleOpenProject = useCallback(
    (project: SavedProject) => {
      const objectUrl = URL.createObjectURL(project.imageBlob);
      const loadedPhoto: LoadedPhoto = {
        id: project.id,
        file: project.imageBlob,
        name: project.fileName,
        size: project.fileSize,
        mimeType: project.mimeType,
        objectUrl,
        naturalWidth: project.naturalWidth,
        naturalHeight: project.naturalHeight,
        exif: project.exif,
      };
      setCurrentPhoto((prev) => {
        if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
        return loadedPhoto;
      });
      setActiveProjectId(project.id);
      void saveActiveSessionPhoto(loadedPhoto, project.id);
      resetHistory(project.editorState);
      setActivePage('editor');
    },
    [resetHistory]
  );

  const handleRenameProject = useCallback(
    async (id: string, newName: string) => {
      const target = projects.find((p) => p.id === id);
      if (!target) return;
      const updatedProj: SavedProject = { ...target, name: newName, updatedAt: Date.now() };
      await saveProject(updatedProj);
      setProjects(await getAllProjects());
    },
    [projects]
  );

  const handleDuplicateProject = useCallback(async (proj: SavedProject) => {
    const now = Date.now();
    const copy: SavedProject = {
      ...proj,
      id: crypto.randomUUID ? crypto.randomUUID() : `proj-${now}`,
      name: `${proj.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    await saveProject(copy);
    setProjects(await getAllProjects());
  }, []);

  const handleDeleteProject = useCallback(
    async (id: string) => {
      await deleteProject(id);
      if (activeProjectId === id) setActiveProjectId(null);
      setProjects(await getAllProjects());
    },
    [activeProjectId]
  );

  const handleClearAllProjects = useCallback(async () => {
    await clearAllProjects();
    setActiveProjectId(null);
    if (currentPhoto) {
      void saveActiveSessionPhoto(currentPhoto, null);
    } else {
      void clearActiveSessionPhoto();
    }
    setProjects([]);
  }, [currentPhoto]);

  const handleSaveCustomTemplate = useCallback(
    (name: string) => {
      const newTpl: TemplateConfig = {
        id: `custom-${Date.now()}`,
        name,
        description: 'Custom saved studio template.',
        category: 'creative-frames',
        isCustom: true,
        photoFitMode: editorState.photo.fitMode,
        frame: { ...editorState.frame },
        metadata: {
          fontFamily: editorState.metadata.fontFamily,
          fontSize: editorState.metadata.fontSize,
          textColor: editorState.metadata.textColor,
          secondaryTextColor: editorState.metadata.secondaryTextColor,
          alignment: editorState.metadata.alignment,
          letterSpacing: editorState.metadata.letterSpacing,
          lineSpacing: editorState.metadata.lineSpacing,
          showLabels: editorState.metadata.showLabels,
          showCameraBadge: editorState.metadata.showCameraBadge,
          includeLocation: editorState.metadata.includeLocation,
          photographerName: editorState.metadata.photographerName,
          locationLabel: editorState.metadata.locationLabel,
          visibleKeys: editorState.metadata.fields
            .filter((f) => f.visible)
            .map((f) => f.key),
        },
      };
      const next = [...customTemplates, newTpl];
      setCustomTemplates(next);
      saveCustomTemplates(next);
    },
    [customTemplates, editorState]
  );

  const handleDuplicateTemplate = useCallback(
    (tpl: TemplateConfig) => {
      const copy: TemplateConfig = {
        ...tpl,
        id: `custom-${Date.now()}`,
        name: `${tpl.name} (Copy)`,
        isCustom: true,
        frame: { ...tpl.frame },
        metadata: { ...tpl.metadata, visibleKeys: [...tpl.metadata.visibleKeys] },
      };
      const next = [...customTemplates, copy];
      setCustomTemplates(next);
      saveCustomTemplates(next);
    },
    [customTemplates]
  );

  const handleDeleteCustomTemplate = useCallback(
    (id: string) => {
      const next = customTemplates.filter((t) => t.id !== id);
      setCustomTemplates(next);
      saveCustomTemplates(next);
    },
    [customTemplates]
  );

  const handleToggleFavorite = useCallback(
    (id: string) => {
      const next = favoriteIds.includes(id)
        ? favoriteIds.filter((f) => f !== id)
        : [...favoriteIds, id];
      setFavoriteIds(next);
      saveFavoriteTemplateIds(next);
    },
    [favoriteIds]
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setAppSettings((prev) => {
        const next = { ...prev, ...patch };
        saveAppSettings(next);
        return next;
      });
      if (patch.defaultPhotographerName !== undefined) {
        const nextName = patch.defaultPhotographerName;
        setPhotographerIdentity((prevId) => {
          const nextId = { ...prevId, photographerName: nextName };
          savePhotographerIdentity(nextId);
          return nextId;
        });
        setEditorState((prev) => ({
          ...prev,
          metadata: { ...prev.metadata, photographerName: nextName },
        }));
      }
    },
    [setEditorState]
  );

  return (
    <ErrorBoundary>
      <input
        ref={quickUploadRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelected(file);
          e.target.value = '';
        }}
      />

      <AppShell
        activePage={activePage}
        onNavigate={setActivePage}
        currentPhoto={currentPhoto}
        onQuickUpload={() => quickUploadRef.current?.click()}
        editorActions={
          currentPhoto
            ? {
                canUndo,
                canRedo,
                isSaving: isSavingProject,
                saveFeedback,
                onUndo: undo,
                onRedo: redo,
                onSaveProject: () => {
                  setSaveDialogError(null);
                  setSaveDialogOpen(true);
                },
                onOpenExport: () => setIsExportOpen(true),
              }
            : null
        }
      >
        {storageWarning && (
          <div
            role="alert"
            className="px-4 py-2 bg-[#FAF3F2] border-b border-[#E6E3DC] text-xs text-[#9E1F18] flex items-center justify-between gap-3 shrink-0"
          >
            <span>{storageWarning}</span>
            <button
              type="button"
              onClick={() => setStorageWarning(null)}
              className="px-2 py-0.5 rounded border border-current text-[11px] font-medium shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {activePage === 'home' && (
          <HomePage
            currentPhoto={currentPhoto}
            recentProjects={projects}
            templates={allTemplates}
            favoriteIds={favoriteIds}
            isProcessingUpload={isProcessingUpload}
            uploadError={uploadError}
            onFileSelected={(f) => handleFileSelected(f)}
            onNavigate={setActivePage}
            onOpenProject={handleOpenProject}
            onApplyTemplate={(tpl) => {
              handleSelectTemplate(tpl);
              setActivePage('editor');
            }}
          />
        )}

        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center p-8 text-xs text-[#6E6E68]">
              Loading workspace...
            </div>
          }
        >
        {activePage === 'editor' && (
          <EditorPage
            photo={currentPhoto}
            state={editorState}
            templates={allTemplates}
            favoriteIds={favoriteIds}
            logoImage={logoImage}
            isExportOpen={isExportOpen}
            onSetExportOpen={setIsExportOpen}
            canUndo={canUndo}
            canRedo={canRedo}
            isProcessingUpload={isProcessingUpload}
            uploadError={uploadError}
            onFileSelected={(f) => handleFileSelected(f)}
            onUndo={undo}
            onRedo={redo}
            onBeginHistoryBatch={beginBatch}
            onEndHistoryBatch={endBatch}
            onResetTemplate={handleResetTemplate}
            onSelectTemplate={handleSelectTemplate}
            onToggleFavorite={handleToggleFavorite}
            onUpdateFrame={(patch) => {
              if (patch.darkModeSafeMatte !== undefined) {
                setPhotographerIdentity((prevId) => {
                  const next = { ...prevId, darkModeSafeMatte: Boolean(patch.darkModeSafeMatte) };
                  savePhotographerIdentity(next);
                  return next;
                });
              }
              setEditorState((prev) => ({ ...prev, frame: { ...prev.frame, ...patch } }));
            }}
            onUpdatePhoto={(patch) =>
              setEditorState((prev) => ({ ...prev, photo: { ...prev.photo, ...patch } }))
            }
            onUpdateMetadata={(patch) => {
              if (patch.photographerName !== undefined) {
                handleUpdateSettings({ defaultPhotographerName: patch.photographerName });
              }
              if (
                patch.photographerName !== undefined ||
                patch.secondaryCredit !== undefined ||
                patch.monogram !== undefined ||
                patch.hankoText !== undefined ||
                patch.filmStock !== undefined ||
                patch.locationLabel !== undefined ||
                patch.focalLengthMode !== undefined
              ) {
                setPhotographerIdentity((prevId) => {
                  const next: PhotographerIdentityPreset = {
                    ...prevId,
                    ...(patch.photographerName !== undefined && { photographerName: patch.photographerName }),
                    ...(patch.secondaryCredit !== undefined && { secondaryCredit: patch.secondaryCredit }),
                    ...(patch.monogram !== undefined && { monogram: patch.monogram }),
                    ...(patch.hankoText !== undefined && { hankoText: patch.hankoText }),
                    ...(patch.filmStock !== undefined && { filmStock: patch.filmStock }),
                    ...(patch.locationLabel !== undefined && { locationLabel: patch.locationLabel }),
                    ...(patch.focalLengthMode !== undefined && { focalLengthMode: patch.focalLengthMode }),
                  };
                  savePhotographerIdentity(next);
                  return next;
                });
              }
              setEditorState((prev) => ({
                ...prev,
                metadata: { ...prev.metadata, ...patch },
              }));
            }}
            onUpdateWatermark={(patch) => {
              if (patch.logoDataUrl !== undefined) {
                void saveWatermarkLogoToIndexedDB(patch.logoDataUrl);
              }
              setEditorState((prev) => ({
                ...prev,
                watermark: { ...prev.watermark, ...patch },
              }));
            }}
            onUpdateExportSettings={(patch) =>
              setEditorState((prev) => ({
                ...prev,
                exportSettings: { ...prev.exportSettings, ...patch },
              }))
            }
            onSaveCustomTemplate={handleSaveCustomTemplate}
            onUpdateTextLayers={(textLayers) =>
              setEditorState((prev) => ({ ...prev, textLayers }))
            }
            onUpdateTemplateTextLayers={(templateTextLayers) =>
              setEditorState((prev) => ({
                ...prev,
                templateTextLayers,
                templateTypographyCache: {
                  ...(prev.templateTypographyCache ?? {}),
                  [prev.templateId]: templateTextLayers,
                },
              }))
            }
            onToggleUniversalTextLayers={() =>
              setEditorState((prev) => ({
                ...prev,
                showUniversalTextLayers: prev.showUniversalTextLayers === false,
              }))
            }
            onOpenWatermarkStudio={() => setActivePage('watermark')}
            onOpenTemplateLibrary={() => setActivePage('templates')}
            onOpenSettings={() => setActivePage('settings')}
            onExportSuccess={() => {
              const nextState = recordSuccessfulExport();
              if (shouldShowFeedbackInvitation(nextState)) {
                setPendingFeedbackInvite(true);
              }
            }}
          />
        )}

        {activePage === 'templates' && (
          <TemplatesPage
            templates={allTemplates}
            activeTemplateId={editorState.templateId}
            favoriteIds={favoriteIds}
            currentPhoto={currentPhoto}
            onApplyTemplate={(tpl) => {
              handleSelectTemplate(tpl);
              setActivePage('editor');
            }}
            onToggleFavorite={handleToggleFavorite}
            onDuplicateTemplate={handleDuplicateTemplate}
            onDeleteCustomTemplate={handleDeleteCustomTemplate}
          />
        )}

        {activePage === 'inspector' && (
          <InspectorPage
            photo={currentPhoto}
            isProcessingUpload={isProcessingUpload}
            uploadError={uploadError}
            onFileSelected={(f) => handleFileSelected(f, true)}
            onOpenInEditor={() => setActivePage('editor')}
          />
        )}

        {activePage === 'watermark' && (
          <WatermarkPage
            photo={currentPhoto}
            state={editorState}
            logoImage={logoImage}
            onUpdateWatermark={(patch) => {
              if (patch.logoDataUrl !== undefined) {
                void saveWatermarkLogoToIndexedDB(patch.logoDataUrl);
              }
              setEditorState((prev) => ({
                ...prev,
                watermark: { ...prev.watermark, ...patch },
              }));
            }}
            onSavePresetLocally={() => saveWatermarkPreset(editorState.watermark)}
            onBackToEditor={() => setActivePage('editor')}
          />
        )}

        {activePage === 'projects' && (
          <ProjectsPage
            projects={projects}
            isLoading={isLoadingProjects}
            onOpenProject={handleOpenProject}
            onRenameProject={handleRenameProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
          />
        )}

        {activePage === 'settings' && (
          <SettingsPage
            settings={appSettings}
            templates={allTemplates}
            projectCount={projects.length}
            onUpdateSettings={handleUpdateSettings}
            onClearAllProjects={handleClearAllProjects}
            onOpenWhatsNew={() => {
              acknowledgeReleaseVersion(APP_VERSION);
              setWhatsNewHandled(true);
              setIsWhatsNewModalOpen(false);
              setActivePage('whats-new');
            }}
            onOpenFeedback={() => {
              setIsFeedbackInviteOpen(false);
              setFeedbackOpenedFromInvite(false);
              setIsFeedbackOpen(true);
            }}
          />
        )}

        {activePage === 'whats-new' && (
          <WhatsNewPage
            onBackToSettings={() => setActivePage('settings')}
            onBackToStudio={() => setActivePage('home')}
          />
        )}
        </Suspense>
      </AppShell>

      <FeedbackInvitationBanner
        isOpen={isFeedbackInviteOpen && !isFeedbackOpen && !isWhatsNewModalOpen && !isExportOpen}
        onOpenFeedback={() => {
          setIsFeedbackInviteOpen(false);
          setFeedbackOpenedFromInvite(true);
          setIsFeedbackOpen(true);
        }}
        onDismiss={() => {
          dismissFeedbackInvitation();
          setIsFeedbackInviteOpen(false);
        }}
      />

      <FeedbackDialog
        isOpen={isFeedbackOpen}
        onClose={() => {
          setIsFeedbackOpen(false);
          setFeedbackOpenedFromInvite(false);
        }}
        onDismissInvitation={
          feedbackOpenedFromInvite ? () => dismissFeedbackInvitation() : undefined
        }
        onSubmitted={() => {
          setIsFeedbackInviteOpen(false);
          setPendingFeedbackInvite(false);
        }}
      />

      <WhatsNewDialog
        isOpen={isWhatsNewModalOpen}
        isFirstLaunch={whatsNewEvaluation.isFirstLaunch}
        release={whatsNewEvaluation.latestRelease}
        missedReleaseCount={whatsNewEvaluation.unseenReleases.length}
        onExploreReleaseNotes={() => {
          acknowledgeReleaseVersion(APP_VERSION);
          setIsWhatsNewModalOpen(false);
          setActivePage('whats-new');
        }}
        onDismiss={() => {
          dismissReleaseAnnouncement(APP_VERSION);
          setIsWhatsNewModalOpen(false);
        }}
      />

      <StudioDialog
        isOpen={saveDialogOpen}
        mode="prompt"
        title={activeProject ? 'Update Project' : 'Save Project'}
        description={
          activeProject
            ? 'Update the active project in place, or save a separate copy under a new name.'
            : 'Save this photograph, frame, typography, and EXIF configuration to your local studio archive.'
        }
        initialValue={
          activeProject
            ? activeProject.name
            : currentPhoto
            ? currentPhoto.name.replace(/\.[^/.]+$/, '')
            : 'Untitled Project'
        }
        inputPlaceholder="Project name"
        confirmLabel={activeProject ? 'Update Project' : 'Save Project'}
        secondaryConfirmLabel={activeProject ? 'Save As New' : undefined}
        isSubmitting={isSavingProject}
        errorMessage={saveDialogError}
        onConfirm={async (name) => {
          if (!name) return;
          setIsSavingProject(true);
          setSaveDialogError(null);
          try {
            await handleSaveProject(name);
            setSaveDialogOpen(false);
            setSaveFeedback('Saved');
            setTimeout(() => setSaveFeedback(null), 2500);
          } catch (err) {
            setSaveDialogError(
              err instanceof Error ? err.message : 'Failed to save project.'
            );
          } finally {
            setIsSavingProject(false);
          }
        }}
        onSecondaryConfirm={
          activeProject
            ? async (name) => {
                if (!name) return;
                setIsSavingProject(true);
                setSaveDialogError(null);
                try {
                  const nextName =
                    name === activeProject.name ? `${name} (Copy)` : name;
                  await handleSaveProject(nextName, { saveAs: true });
                  setSaveDialogOpen(false);
                  setSaveFeedback('Saved Copy');
                  setTimeout(() => setSaveFeedback(null), 2500);
                } catch (err) {
                  setSaveDialogError(
                    err instanceof Error ? err.message : 'Failed to save project copy.'
                  );
                } finally {
                  setIsSavingProject(false);
                }
              }
            : undefined
        }
        onClose={() => setSaveDialogOpen(false)}
      />
      {import.meta.env.PROD && (
        <Analytics
          route={activePage === 'home' ? '/' : `/${activePage}`}
          path={activePage === 'home' ? '/' : `/${activePage}`}
        />
      )}
    </ErrorBoundary>
  );
}

export default App;
