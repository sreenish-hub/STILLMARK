import { BRAND } from '../../config/brand';
import type { AppSettings, SavedProject, TemplateConfig, WatermarkSettings } from '../../types';

const DB_NAME = 'exifly-studio-db';
const DB_VERSION = 1;
const PROJECTS_STORE = 'projects';

const SETTINGS_KEY = 'exifly_app_settings_v1';
const CUSTOM_TEMPLATES_KEY = 'exifly_custom_templates_v1';
const FAVORITE_TEMPLATES_KEY = 'exifly_favorite_templates_v1';
const WATERMARK_PRESET_KEY = 'exifly_saved_watermark_v1';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultExportFormat: 'image/jpeg',
  defaultJpegQuality: 0.92,
  defaultExportScale: 1,
  autoExtractExif: true,
  defaultTemplateId: 'style-classic-footer',
  defaultPhotographerName: BRAND.defaultPhotographerName,
};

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
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open local project database.'));
  });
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

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const merged = { ...DEFAULT_APP_SETTINGS, ...JSON.parse(raw) };
    // Migrate older default names to 'Shot by STILLMARK' while preserving custom user names
    if (
      merged.defaultPhotographerName === 'Sreenish T' ||
      merged.defaultPhotographerName === 'STILLMARK'
    ) {
      merged.defaultPhotographerName = BRAND.defaultPhotographerName;
    }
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

export function loadCustomTemplates(): TemplateConfig[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomTemplates(templates: TemplateConfig[]): void {
  try {
    localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(templates));
  } catch {
    // Ignore
  }
}

export function loadFavoriteTemplateIds(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITE_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFavoriteTemplateIds(ids: string[]): void {
  try {
    localStorage.setItem(FAVORITE_TEMPLATES_KEY, JSON.stringify(ids));
  } catch {
    // Ignore
  }
}

export function loadSavedWatermark(): WatermarkSettings | null {
  try {
    const raw = localStorage.getItem(WATERMARK_PRESET_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WatermarkSettings;
  } catch {
    return null;
  }
}

export function saveWatermarkPreset(watermark: WatermarkSettings): void {
  try {
    localStorage.setItem(WATERMARK_PRESET_KEY, JSON.stringify(watermark));
  } catch {
    // Ignore
  }
}
