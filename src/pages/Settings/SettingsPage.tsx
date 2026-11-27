import React from 'react';
import { Trash2, ShieldCheck } from 'lucide-react';
import { BRAND } from '../../config/brand';
import type { AppSettings, TemplateConfig } from '../../types';

interface SettingsPageProps {
  settings: AppSettings;
  templates: TemplateConfig[];
  projectCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearAllProjects: () => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  templates,
  projectCount,
  onUpdateSettings,
  onClearAllProjects,
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="font-serif text-3xl text-[#202020]">Studio Settings</h1>
          <p className="text-xs text-[#777772] mt-1">
            Configure default export preferences and local browser storage.
          </p>
        </div>

        <div className="bg-white border border-[#E6E3DC] rounded-lg divide-y divide-[#E6E3DC]">
          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#202020]">Default Photographer Name</p>
              <p className="text-[11px] text-[#777772]">
                Automatically applied to newly opened photographs and templates.
              </p>
            </div>
            <input
              type="text"
              value={settings.defaultPhotographerName ?? BRAND.defaultPhotographerName}
              onChange={(e) =>
                onUpdateSettings({ defaultPhotographerName: e.target.value })
              }
              placeholder={BRAND.defaultPhotographerName}
              className="px-3 py-1.5 rounded border border-[#E6E3DC] text-xs bg-white w-44"
            />
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#202020]">Default Export Format</p>
              <p className="text-[11px] text-[#777772]">
                Choose JPEG for smaller files or PNG for lossless frames.
              </p>
            </div>
            <select
              value={settings.defaultExportFormat}
              onChange={(e) =>
                onUpdateSettings({
                  defaultExportFormat: e.target.value as 'image/png' | 'image/jpeg',
                })
              }
              className="px-3 py-1.5 rounded border border-[#E6E3DC] text-xs bg-white"
            >
              <option value="image/jpeg">JPEG (.jpg)</option>
              <option value="image/png">PNG (.png)</option>
            </select>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#202020]">Default Export Resolution</p>
              <p className="text-[11px] text-[#777772]">
                2× resolution exports sharper typography for large displays.
              </p>
            </div>
            <select
              value={settings.defaultExportScale}
              onChange={(e) =>
                onUpdateSettings({ defaultExportScale: Number(e.target.value) as 1 | 2 })
              }
              className="px-3 py-1.5 rounded border border-[#E6E3DC] text-xs bg-white"
            >
              <option value={1}>Standard (1×)</option>
              <option value={2}>High Res (2×)</option>
            </select>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#202020]">Default Starter Template</p>
              <p className="text-[11px] text-[#777772]">
                Applied automatically when opening a new photograph.
              </p>
            </div>
            <select
              value={settings.defaultTemplateId}
              onChange={(e) => onUpdateSettings({ defaultTemplateId: e.target.value })}
              className="px-3 py-1.5 rounded border border-[#E6E3DC] text-xs bg-white max-w-[180px]"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#202020]">Auto-Extract EXIF Metadata</p>
              <p className="text-[11px] text-[#777772]">
                Parse camera and exposure tags locally upon upload.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoExtractExif}
              onChange={(e) => onUpdateSettings({ autoExtractExif: e.target.checked })}
              className="accent-[#8C9C7B] w-4 h-4"
            />
          </div>
        </div>

        <div className="bg-white border border-[#E6E3DC] rounded-lg p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#202020]">
              Local Project Storage ({projectCount} saved)
            </p>
            <p className="text-[11px] text-[#777772]">
              Remove all locally stored projects and image blobs from IndexedDB.
            </p>
          </div>
          <button
            type="button"
            disabled={projectCount === 0}
            onClick={() => {
              if (window.confirm('Delete all locally saved projects? This cannot be undone.')) {
                onClearAllProjects();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All
          </button>
        </div>

        <div className="p-4 rounded-lg bg-white border border-[#E6E3DC] flex items-start gap-2.5 text-xs text-[#777772]">
          <ShieldCheck className="w-4 h-4 text-[#8C9C7B] shrink-0 mt-0.5" />
          <span>
            {BRAND.name} — {BRAND.tagline} All image processing runs 100% locally in your browser. No photographs, EXIF metadata, or GPS coordinates are ever transmitted to any server.
          </span>
        </div>
      </div>
    </div>
  );
};
