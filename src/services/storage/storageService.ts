import { BRAND } from '../../config/brand.ts';
import {
  DEFAULT_CUSTOM_HEIGHT,
  DEFAULT_CUSTOM_WIDTH,
  sanitizeAspectRatioPreset,
  validateCustomRatioDimensions,
} from '../../utils/aspectRatio.ts';
import {
  STARTER_TEMPLATES,
  resolveTemplateId,
} from '../../data/templates/starterTemplates.ts';
import type {
  AppPage,
  AppSettings,
  EditorState,
  ExifMetadata,
  LoadedPhoto,
  PhotographerIdentityPreset,
  SavedProject,
  TemplateConfig,
  TextStudioPreset,
  WatermarkSettings,
} from '../../types';

const DB_NAME = 'exifly-studio-db';
const DB_VERSION = 3;
const PROJECTS_STORE = 'projects';
const ACTIVE_SESSION_STORE = 'active_session';
const WATERMARK_ASSETS_STORE = 'watermark_assets';
const ACTIVE_SESSION_KEY = 'current';
const DEFAULT_LOGO_KEY = 'default_logo';
export const IDB_LOGO_SENTINEL = '__idb__';

type StorageErrorListener = (message: string) => void;
const storageErrorListeners = new Set<StorageErrorListener>();

export function subscribeStorageErrors(listener: StorageErrorListener): () => void {
  storageErrorListeners.add(listener);
  return () => storageErrorListeners.delete(listener);
}

function reportStorageError(err: unknown, context: string) {
  const isQuota =
    err instanceof DOMException &&
    (err.name === 'QuotaExceededError' || err.code === 22);
  const msg = isQuota
    ? `Browser storage limit reached while saving ${context}. Older cached assets may not persist across reload.`
    : `Unable to persist ${context} in browser storage.`;
  for (const listener of storageErrorListeners) {
    listener(msg);
  }
}

const SETTINGS_KEY = 'exifly_app_settings_v1';
const CUSTOM_TEMPLATES_KEY = 'exifly_custom_templates_v1';
const FAVORITE_TEMPLATES_KEY = 'exifly_favorite_templates_v1';
const WATERMARK_PRESET_KEY = 'exifly_saved_watermark_v1';
const ACTIVE_PAGE_KEY = 'stillmark_active_page_v1';
const CUSTOM_TEXT_PRESETS_KEY = 'stillmark_custom_text_presets_v1';
const EDITOR_STATE_KEY = 'stillmark_editor_state_v1';
const SIDEBAR_COLLAPSED_KEY = 'stillmark_sidebar_collapsed_v1';
const IDENTITY_PRESET_KEY = 'stillmark_identity_preset_v1';

const VALID_PAGES = new Set<AppPage>([
  'home',
  'editor',
  'templates',
  'inspector',
  'watermark',
  'projects',
  'settings',
  'whats-new',
]);

const DEFAULT_TEMPLATE_ID = 'tpl-01-wetzlar-mat';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'matte-black',
  defaultExportFormat: 'image/jpeg',
  defaultJpegQuality: 0.92,
  defaultExportScale: 1,
  autoExtractExif: true,
  defaultTemplateId: DEFAULT_TEMPLATE_ID,
  defaultPhotographerName: BRAND.defaultPhotographerName,
};

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECTS_STORE)) {
        const store = db.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(ACTIVE_SESSION_STORE)) {
        db.createObjectStore(ACTIVE_SESSION_STORE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(WATERMARK_ASSETS_STORE)) {
        db.createObjectStore(WATERMARK_ASSETS_STORE, { keyPath: 'key' });
      }
    };
    request.onblocked = () => {
      reject(new Error('Local database upgrade blocked by another open tab.'));
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open local project database.'));
  });
}

export async function saveWatermarkLogoToIndexedDB(dataUrl: string | null): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(WATERMARK_ASSETS_STORE, 'readwrite');
      const store = tx.objectStore(WATERMARK_ASSETS_STORE);
      const req = dataUrl
        ? store.put({ key: DEFAULT_LOGO_KEY, dataUrl, updatedAt: Date.now() })
        : store.delete(DEFAULT_LOGO_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to save watermark logo.'));
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
      tx.onabort = () => db.close();
    });
  } catch (err) {
    reportStorageError(err, 'watermark logo');
  }
}

export async function loadWatermarkLogoFromIndexedDB(): Promise<string | null> {
  try {
    const db = await openDatabase();
    return await new Promise<string | null>((resolve) => {
      const tx = db.transaction(WATERMARK_ASSETS_STORE, 'readonly');
      const store = tx.objectStore(WATERMARK_ASSETS_STORE);
      const req = store.get(DEFAULT_LOGO_KEY);
      req.onsuccess = () => {
        const rec = req.result as { dataUrl?: string } | undefined;
        resolve(typeof rec?.dataUrl === 'string' ? rec.dataUrl : null);
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
      tx.onerror = () => db.close();
      tx.onabort = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function getAllProjects(): Promise<SavedProject[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, 'readonly');
    const store = tx.objectStore(PROJECTS_STORE);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = (req.result as SavedProject[]) || [];
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(items);
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to read saved projects.'));
    tx.oncomplete = () => db.close();
  });
}

export function resolveProjectSaveTarget(options: {
  activeProjectId: string | null;
  existingProjects: Pick<SavedProject, 'id' | 'name' | 'createdAt'>[];
  currentPhotoName: string | null;
  saveAs?: boolean;
  now?: number;
  generateId?: () => string;
}): {
  id: string;
  createdAt: number;
  defaultName: string;
} {
  const now = options.now ?? Date.now();
  const active = options.activeProjectId
    ? options.existingProjects.find((p) => p.id === options.activeProjectId) ?? null
    : null;
  const fallbackPhotoName = options.currentPhotoName
    ? options.currentPhotoName.replace(/\.[^/.]+$/, '')
    : 'Untitled Project';

  if (options.saveAs || !active) {
    const newId = options.generateId
      ? options.generateId()
      : typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `proj-${now}`;
    return {
      id: newId,
      createdAt: now,
      defaultName: active ? active.name : fallbackPhotoName,
    };
  }

  return {
    id: active.id,
    createdAt: active.createdAt,
    defaultName: active.name,
  };
}

export async function saveProject(project: SavedProject): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, 'readwrite');
    const store = tx.objectStore(PROJECTS_STORE);
    const req = store.put(project);
    req.onsuccess = () => resolve();
    req.onerror = () => {
      const err = req.error;
      if (err && err.name === 'QuotaExceededError') {
        reject(new Error('Local browser storage is full. Please delete older projects to free space.'));
      } else {
        reject(err ?? new Error('Failed to save project locally.'));
      }
    };
    tx.oncomplete = () => db.close();
  });
}

export async function deleteProject(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, 'readwrite');
    const store = tx.objectStore(PROJECTS_STORE);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Failed to delete project.'));
    tx.oncomplete = () => db.close();
  });
}

export async function clearAllProjects(): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PROJECTS_STORE, 'readwrite');
    const store = tx.objectStore(PROJECTS_STORE);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error('Failed to clear projects.'));
    tx.oncomplete = () => db.close();
  });
}

interface PersistedPhotoSession {
  key: string;
  id: string;
  file: Blob;
  name: string;
  size: number;
  mimeType: string;
  naturalWidth: number;
  naturalHeight: number;
  exif: ExifMetadata;
  activeProjectId: string | null;
}

export async function saveActiveSessionPhoto(
  photo: LoadedPhoto,
  activeProjectId: string | null
): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(ACTIVE_SESSION_STORE, 'readwrite');
      const store = tx.objectStore(ACTIVE_SESSION_STORE);
      const record: PersistedPhotoSession = {
        key: ACTIVE_SESSION_KEY,
        id: photo.id,
        file: photo.file,
        name: photo.name,
        size: photo.size,
        mimeType: photo.mimeType,
        naturalWidth: photo.naturalWidth,
        naturalHeight: photo.naturalHeight,
        exif: photo.exif,
        activeProjectId,
      };
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    // Ignore IndexedDB quota/availability errors for ephemeral session backup
  }
}

export async function loadActiveSessionPhoto(): Promise<{
  photo: LoadedPhoto;
  activeProjectId: string | null;
} | null> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(ACTIVE_SESSION_STORE, 'readonly');
      const store = tx.objectStore(ACTIVE_SESSION_STORE);
      const req = store.get(ACTIVE_SESSION_KEY);
      req.onsuccess = () => {
        const rec = req.result as PersistedPhotoSession | undefined;
        if (!rec || !(rec.file instanceof Blob)) {
          resolve(null);
          return;
        }
        const objectUrl = URL.createObjectURL(rec.file);
        resolve({
          photo: {
            id: rec.id,
            file: rec.file,
            name: rec.name,
            size: rec.size,
            mimeType: rec.mimeType,
            objectUrl,
            naturalWidth: rec.naturalWidth,
            naturalHeight: rec.naturalHeight,
            exif: rec.exif,
          },
          activeProjectId: rec.activeProjectId ?? null,
        });
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function clearActiveSessionPhoto(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(ACTIVE_SESSION_STORE, 'readwrite');
      const store = tx.objectStore(ACTIVE_SESSION_STORE);
      const req = store.delete(ACTIVE_SESSION_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      tx.oncomplete = () => db.close();
    });
  } catch {
    // Ignore
  }
}

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return DEFAULT_APP_SETTINGS;

    const merged: AppSettings = {
      theme: parsed.theme === 'light' ? 'light' : 'matte-black',
      defaultExportFormat:
        parsed.defaultExportFormat === 'image/png' || parsed.defaultExportFormat === 'image/jpeg'
          ? parsed.defaultExportFormat
          : DEFAULT_APP_SETTINGS.defaultExportFormat,
      defaultJpegQuality:
        typeof parsed.defaultJpegQuality === 'number' &&
        parsed.defaultJpegQuality >= 0.5 &&
        parsed.defaultJpegQuality <= 1
          ? parsed.defaultJpegQuality
          : DEFAULT_APP_SETTINGS.defaultJpegQuality,
      defaultExportScale:
        parsed.defaultExportScale === 1 || parsed.defaultExportScale === 2
          ? parsed.defaultExportScale
          : DEFAULT_APP_SETTINGS.defaultExportScale,
      autoExtractExif:
        typeof parsed.autoExtractExif === 'boolean'
          ? parsed.autoExtractExif
          : DEFAULT_APP_SETTINGS.autoExtractExif,
      defaultTemplateId:
        typeof parsed.defaultTemplateId === 'string' && parsed.defaultTemplateId.trim()
          ? resolveTemplateId(parsed.defaultTemplateId)
          : DEFAULT_APP_SETTINGS.defaultTemplateId,
      defaultPhotographerName:
        typeof parsed.defaultPhotographerName === 'string'
          ? parsed.defaultPhotographerName
          : DEFAULT_APP_SETTINGS.defaultPhotographerName,
    };

    return merged;
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors for lightweight preferences
  }
}

export function applyAppTheme(theme: 'light' | 'matte-black' = 'matte-black'): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'matte-black') {
    root.classList.add('theme-matte-black');
    root.dataset.theme = 'matte-black';
  } else {
    root.classList.remove('theme-matte-black');
    root.dataset.theme = 'light';
  }
}

export function loadActivePage(): AppPage {
  try {
    const raw = localStorage.getItem(ACTIVE_PAGE_KEY);
    if (raw && VALID_PAGES.has(raw as AppPage)) {
      return raw as AppPage;
    }
    return 'home';
  } catch {
    return 'home';
  }
}

export function saveActivePage(page: AppPage): void {
  try {
    localStorage.setItem(ACTIVE_PAGE_KEY, page);
  } catch {
    // Ignore
  }
}

export function loadSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? 'true' : 'false');
  } catch {
    // Ignore
  }
}

export function hydrateEditorState(rawJson: string | null, fallback: EditorState): EditorState {
  if (!rawJson) return fallback;
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isPlainObject(parsed)) return fallback;

    const templateId =
      typeof parsed.templateId === 'string' && parsed.templateId.trim()
        ? resolveTemplateId(parsed.templateId)
        : fallback.templateId;

    const photo = isPlainObject(parsed.photo)
      ? { ...fallback.photo, ...parsed.photo }
      : fallback.photo;

    const rawFrame = isPlainObject(parsed.frame)
      ? { ...fallback.frame, ...parsed.frame }
      : fallback.frame;
    const checkedCustom = validateCustomRatioDimensions(
      rawFrame.customWidth,
      rawFrame.customHeight
    );
    const frame = {
      ...rawFrame,
      aspectRatio: sanitizeAspectRatioPreset(rawFrame.aspectRatio),
      customWidth: checkedCustom.valid ? checkedCustom.width : DEFAULT_CUSTOM_WIDTH,
      customHeight: checkedCustom.valid ? checkedCustom.height : DEFAULT_CUSTOM_HEIGHT,
    };

    const metadata = isPlainObject(parsed.metadata)
      ? {
          ...fallback.metadata,
          ...parsed.metadata,
          editorialOverlay: isPlainObject(parsed.metadata.editorialOverlay)
            ? {
                ...(fallback.metadata.editorialOverlay ?? {
                  heading: 'A moment in stillness',
                  paragraph: 'Some moments deserve to be remembered.',
                  position: 'auto' as const,
                  alignment: 'left' as const,
                  headingSize: 48,
                  paragraphSize: 14,
                }),
                ...parsed.metadata.editorialOverlay,
              }
            : fallback.metadata.editorialOverlay,
          fields: Array.isArray(parsed.metadata.fields) && parsed.metadata.fields.length > 0
            ? (parsed.metadata.fields as EditorState['metadata']['fields'])
            : fallback.metadata.fields,
        }
      : fallback.metadata;

    const rawWatermark = isPlainObject(parsed.watermark)
      ? { ...fallback.watermark, ...parsed.watermark }
      : fallback.watermark;
    const watermark =
      rawWatermark.logoDataUrl === IDB_LOGO_SENTINEL
        ? { ...rawWatermark, logoDataUrl: null }
        : rawWatermark;

    const exportSettings = isPlainObject(parsed.exportSettings)
      ? { ...fallback.exportSettings, ...parsed.exportSettings }
      : fallback.exportSettings;

    const textLayers = Array.isArray(parsed.textLayers)
      ? (parsed.textLayers as EditorState['textLayers'])
      : fallback.textLayers;

    const templateTextLayers = Array.isArray(parsed.templateTextLayers)
      ? (parsed.templateTextLayers as EditorState['templateTextLayers'])
      : fallback.templateTextLayers;

    const templateTypographyCache = isPlainObject(parsed.templateTypographyCache)
      ? (parsed.templateTypographyCache as EditorState['templateTypographyCache'])
      : fallback.templateTypographyCache;

    const showUniversalTextLayers =
      typeof parsed.showUniversalTextLayers === 'boolean'
        ? parsed.showUniversalTextLayers
        : fallback.showUniversalTextLayers ?? true;

    return {
      templateId,
      photo,
      frame,
      metadata,
      watermark,
      exportSettings,
      templateTextLayers,
      templateTypographyCache,
      textLayers,
      showUniversalTextLayers,
    };
  } catch {
    return fallback;
  }
}

export function loadEditorState(fallback: EditorState): EditorState {
  try {
    const raw = localStorage.getItem(EDITOR_STATE_KEY);
    return hydrateEditorState(raw, fallback);
  } catch {
    return fallback;
  }
}

export function saveEditorState(state: EditorState): void {
  try {
    const rawLogo = state.watermark.logoDataUrl;
    const isInlineDataUrl = typeof rawLogo === 'string' && rawLogo.startsWith('data:');
    const compactState: EditorState = isInlineDataUrl
      ? {
          ...state,
          watermark: { ...state.watermark, logoDataUrl: IDB_LOGO_SENTINEL },
        }
      : state;
    localStorage.setItem(EDITOR_STATE_KEY, JSON.stringify(compactState));
  } catch (err) {
    reportStorageError(err, 'editor state');
  }
}

export function loadCustomTemplates(): TemplateConfig[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TemplateConfig[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomTemplates(templates: TemplateConfig[]): void {
  try {
    localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(templates));
  } catch (err) {
    reportStorageError(err, 'custom templates');
  }
}

export function loadFavoriteTemplateIds(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITE_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const activeStarterIds = new Set(STARTER_TEMPLATES.map((t) => t.id));
    const customIds = new Set(loadCustomTemplates().map((t) => t.id));
    return parsed.filter(
      (id): id is string =>
        typeof id === 'string' && (activeStarterIds.has(id) || customIds.has(id))
    );
  } catch {
    return [];
  }
}

export function saveFavoriteTemplateIds(ids: string[]): void {
  try {
    localStorage.setItem(FAVORITE_TEMPLATES_KEY, JSON.stringify(ids));
  } catch (err) {
    reportStorageError(err, 'favorite templates');
  }
}

export function loadSavedWatermark(): WatermarkSettings | null {
  try {
    const raw = localStorage.getItem(WATERMARK_PRESET_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;
    const wm = parsed as unknown as WatermarkSettings;
    if (wm.logoDataUrl === IDB_LOGO_SENTINEL) {
      return { ...wm, logoDataUrl: null };
    }
    return wm;
  } catch {
    return null;
  }
}

export function saveWatermarkPreset(watermark: WatermarkSettings): void {
  try {
    const rawLogo = watermark.logoDataUrl;
    const isInlineDataUrl = typeof rawLogo === 'string' && rawLogo.startsWith('data:');
    if (isInlineDataUrl) {
      void saveWatermarkLogoToIndexedDB(rawLogo);
    } else if (rawLogo === null) {
      void saveWatermarkLogoToIndexedDB(null);
    }
    const compact: WatermarkSettings = isInlineDataUrl
      ? { ...watermark, logoDataUrl: IDB_LOGO_SENTINEL }
      : watermark;
    localStorage.setItem(WATERMARK_PRESET_KEY, JSON.stringify(compact));
  } catch (err) {
    reportStorageError(err, 'watermark preset');
  }
}

export function loadCustomTextPresets(): TextStudioPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TEXT_PRESETS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TextStudioPreset[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomTextPresets(presets: TextStudioPreset[]): void {
  try {
    localStorage.setItem(CUSTOM_TEXT_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignore
  }
}

export const DEFAULT_IDENTITY_PRESET: PhotographerIdentityPreset = {
  photographerName: BRAND.defaultPhotographerName,
  secondaryCredit: '',
  monogram: 'SM',
  hankoText: '静印',
  filmStock: '',
  locationLabel: '',
  focalLengthMode: 'physical',
  darkModeSafeMatte: false,
};

export function loadPhotographerIdentity(): PhotographerIdentityPreset {
  try {
    const raw = localStorage.getItem(IDENTITY_PRESET_KEY);
    if (!raw) return DEFAULT_IDENTITY_PRESET;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return DEFAULT_IDENTITY_PRESET;
    return {
      photographerName:
        typeof parsed.photographerName === 'string' && parsed.photographerName.trim()
          ? parsed.photographerName
          : DEFAULT_IDENTITY_PRESET.photographerName,
      secondaryCredit:
        typeof parsed.secondaryCredit === 'string' ? parsed.secondaryCredit : '',
      monogram:
        typeof parsed.monogram === 'string' && parsed.monogram.trim()
          ? parsed.monogram.slice(0, 4)
          : DEFAULT_IDENTITY_PRESET.monogram,
      hankoText:
        typeof parsed.hankoText === 'string' && parsed.hankoText.trim()
          ? parsed.hankoText.slice(0, 4)
          : DEFAULT_IDENTITY_PRESET.hankoText,
      filmStock: typeof parsed.filmStock === 'string' ? parsed.filmStock : '',
      locationLabel: typeof parsed.locationLabel === 'string' ? parsed.locationLabel : '',
      focalLengthMode:
        parsed.focalLengthMode === 'equivalent35mm' ? 'equivalent35mm' : 'physical',
      darkModeSafeMatte: Boolean(parsed.darkModeSafeMatte),
    };
  } catch {
    return DEFAULT_IDENTITY_PRESET;
  }
}

export function savePhotographerIdentity(identity: PhotographerIdentityPreset): void {
  try {
    localStorage.setItem(IDENTITY_PRESET_KEY, JSON.stringify(identity));
  } catch {
    // Ignore
  }
}
