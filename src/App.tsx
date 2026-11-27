import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from './components/navigation/AppShell';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { HomePage } from './pages/Home/HomePage';
import { EditorPage } from './pages/Editor/EditorPage';
import { TemplatesPage } from './pages/Templates/TemplatesPage';
import { InspectorPage } from './pages/Inspector/InspectorPage';
import { WatermarkPage } from './pages/Watermark/WatermarkPage';
import { ProjectsPage } from './pages/Projects/ProjectsPage';
import { SettingsPage } from './pages/Settings/SettingsPage';
import {
  STARTER_TEMPLATES,
  createEditorStateFromTemplate,
} from './data/templates/starterTemplates';
import { useHistoryState } from './hooks/useHistoryState';
import {
  createThumbnailDataUrl,
  processUploadedPhoto,
} from './services/image/imageLoader';
import {
  clearAllProjects,
  deleteProject,
  getAllProjects,
  loadAppSettings,
  loadCustomTemplates,
  loadFavoriteTemplateIds,
  loadSavedWatermark,
  saveAppSettings,
  saveCustomTemplates,
  saveFavoriteTemplateIds,
  saveProject,
  saveWatermarkPreset,
} from './services/storage/storageService';
import type {
  AppPage,
  AppSettings,
  EditorState,
  LoadedPhoto,
  SavedProject,
  TemplateConfig,
} from './types';

export function App() {
  const [activePage, setActivePage] = useState<AppPage>('home');
  const [appSettings, setAppSettings] = useState<AppSettings>(() => loadAppSettings());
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
    undo,
    redo,
    resetHistory,
    canUndo,
    canRedo,
  } = useHistoryState<EditorState>(
    createEditorStateFromTemplate(initialTemplate, appSettings, loadSavedWatermark())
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

  const quickUploadRef = useRef<HTMLInputElement>(null);

  // Load saved projects from IndexedDB on mount
  useEffect(() => {
    let active = true;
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

        const activeTpl =
          allTemplates.find((t) => t.id === editorState.templateId) ??
          allTemplates.find((t) => t.id === appSettings.defaultTemplateId) ??
          STARTER_TEMPLATES[0];
        resetHistory(
          createEditorStateFromTemplate(
            activeTpl,
            appSettings,
            loadSavedWatermark(),
            editorState.watermark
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
      editorState.templateId,
      editorState.watermark,
      resetHistory,
    ]
  );

  const handleSelectTemplate = useCallback(
    (template: TemplateConfig) => {
      setEditorState((prev) => ({
        ...createEditorStateFromTemplate(template, appSettings, null, prev.watermark),
        exportSettings: prev.exportSettings,
      }));
    },
    [appSettings, setEditorState]
  );

  const handleResetTemplate = useCallback(() => {
    const tpl =
      allTemplates.find((t) => t.id === editorState.templateId) ?? STARTER_TEMPLATES[0];
    setEditorState((prev) => ({
      ...createEditorStateFromTemplate(tpl, appSettings, null, prev.watermark),
      exportSettings: prev.exportSettings,
    }));
  }, [allTemplates, appSettings, editorState.templateId, setEditorState]);

  const handleSaveProject = useCallback(
    async (name: string) => {
      if (!currentPhoto) return;
      const id =
        activeProjectId ??
        (crypto.randomUUID ? crypto.randomUUID() : `proj-${Date.now()}`);
      const now = Date.now();
      const thumbnailDataUrl = await createThumbnailDataUrl(currentPhoto.file);
      const existing = projects.find((p) => p.id === id);

      const project: SavedProject = {
        id,
        name,
        createdAt: existing?.createdAt ?? now,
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
      const updated = await getAllProjects();
      setProjects(updated);
    },
    [activeProjectId, currentPhoto, editorState, projects]
  );

  const handleOpenProject = useCallback(
    (project: SavedProject) => {
      const objectUrl = URL.createObjectURL(project.imageBlob);
      setCurrentPhoto((prev) => {
        if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
        return {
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
      });
      setActiveProjectId(project.id);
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
    setProjects([]);
  }, []);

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

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setAppSettings((prev) => {
      const next = { ...prev, ...patch };
      saveAppSettings(next);
      return next;
    });
  }, []);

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
                onSaveProject: async () => {
                  const defaultName = currentPhoto.name.replace(/\.[^/.]+$/, '');
                  const name = window.prompt('Project name:', defaultName);
                  if (!name || !name.trim()) return;
                  setIsSavingProject(true);
                  try {
                    await handleSaveProject(name.trim());
                    setSaveFeedback('Saved');
                    setTimeout(() => setSaveFeedback(null), 2500);
                  } catch (err) {
                    alert(err instanceof Error ? err.message : 'Failed to save project.');
                  } finally {
                    setIsSavingProject(false);
                  }
                },
                onOpenExport: () => setIsExportOpen(true),
              }
            : null
        }
      >
        {activePage === 'home' && (
          <HomePage
            currentPhoto={currentPhoto}
            recentProjects={projects}
            isProcessingUpload={isProcessingUpload}
            uploadError={uploadError}
            onFileSelected={(f) => handleFileSelected(f)}
            onNavigate={setActivePage}
            onOpenProject={handleOpenProject}
          />
        )}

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
            onResetTemplate={handleResetTemplate}
            onSelectTemplate={handleSelectTemplate}
            onToggleFavorite={handleToggleFavorite}
            onUpdateFrame={(patch) =>
              setEditorState((prev) => ({ ...prev, frame: { ...prev.frame, ...patch } }))
            }
            onUpdatePhoto={(patch) =>
              setEditorState((prev) => ({ ...prev, photo: { ...prev.photo, ...patch } }))
            }
            onUpdateMetadata={(patch) => {
              if (patch.photographerName !== undefined) {
                handleUpdateSettings({ defaultPhotographerName: patch.photographerName });
              }
              setEditorState((prev) => ({
                ...prev,
                metadata: { ...prev.metadata, ...patch },
              }));
            }}
            onUpdateWatermark={(patch) =>
              setEditorState((prev) => ({
                ...prev,
                watermark: { ...prev.watermark, ...patch },
              }))
            }
            onUpdateExportSettings={(patch) =>
              setEditorState((prev) => ({
                ...prev,
                exportSettings: { ...prev.exportSettings, ...patch },
              }))
            }
            onSaveCustomTemplate={handleSaveCustomTemplate}
            onOpenWatermarkStudio={() => setActivePage('watermark')}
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
            onUpdateWatermark={(patch) =>
              setEditorState((prev) => ({
                ...prev,
                watermark: { ...prev.watermark, ...patch },
              }))
            }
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
          />
        )}
      </AppShell>
    </ErrorBoundary>
  );
}

export default App;
