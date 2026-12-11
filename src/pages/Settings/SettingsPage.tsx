import React, { useState } from 'react';
import { Trash2, ShieldCheck, Sun, Moon, Sparkles, MessageSquare } from 'lucide-react';
import { resolveTemplateId } from '../../data/templates/starterTemplates';
import { StudioDialog } from '../../components/common/StudioDialog';
import { StudioPageHeader } from '../../components/common/StudioUI';
import { BRAND } from '../../config/brand';
import { APP_VERSION } from '../../config/version';
import { getFeedbackDiagnostics } from '../../services/feedback/feedbackService';
import type { AppSettings, TemplateConfig } from '../../types';

interface SettingsPageProps {
  settings: AppSettings;
  templates: TemplateConfig[];
  projectCount: number;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearAllProjects: () => Promise<void>;
  onOpenWhatsNew: () => void;
  onOpenFeedback: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  templates,
  projectCount,
  onUpdateSettings,
  onClearAllProjects,
  onOpenWhatsNew,
  onOpenFeedback,
}) => {
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const diagnostics = import.meta.env.DEV && showDiagnostics ? getFeedbackDiagnostics() : null;
  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <StudioPageHeader
          eyebrow="PREFERENCES"
          title="Studio Settings"
          description="Configure studio theme, default typography, export format, and local browser storage."
        />

        <div className="bg-white border border-[#E6E3DC] rounded-lg divide-y divide-[#E6E3DC]">
          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#202020]">Studio Theme</p>
              <p className="text-[11px] text-[#777772]">
                Switch interface between Matte Black (default) and Light without affecting exported frames.
              </p>
            </div>
            <div className="inline-flex rounded-md border border-[#E6E3DC] bg-[#FAF9F6] p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'matte-black' })}
                aria-pressed={(settings.theme ?? 'matte-black') === 'matte-black'}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                  (settings.theme ?? 'matte-black') === 'matte-black'
                    ? 'bg-[#8C9C7B] text-white border border-[#8C9C7B]'
                    : 'text-[#6E6E68] hover:text-[#202020] border border-transparent'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Matte Black</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                aria-pressed={settings.theme === 'light'}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                  settings.theme === 'light'
                    ? 'bg-[#8C9C7B] text-white border border-[#8C9C7B]'
                    : 'text-[#6E6E68] hover:text-[#202020] border border-transparent'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
            </div>
          </div>

          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
              className="min-h-[40px] px-3 py-1.5 rounded border border-[#E6E3DC] text-xs bg-white w-full sm:w-48"
            />
          </div>

          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
              className="min-h-[40px] px-3 py-1.5 rounded border border-[#E6E3DC] text-xs bg-white w-full sm:w-auto"
            >
              <option value="image/jpeg">JPEG (.jpg)</option>
              <option value="image/png">PNG (.png)</option>
            </select>
          </div>

          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
              className="min-h-[40px] px-3 py-1.5 rounded border border-[#E6E3DC] text-xs bg-white w-full sm:w-auto"
            >
              <option value={1}>Standard (1×)</option>
              <option value={2}>High Res (2×)</option>
            </select>
          </div>

          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#202020]">Default Starter Template</p>
              <p className="text-[11px] text-[#777772]">
                Applied automatically when opening a new photograph.
              </p>
            </div>
            <select
              value={resolveTemplateId(settings.defaultTemplateId)}
              onChange={(e) => onUpdateSettings({ defaultTemplateId: e.target.value })}
              className="min-h-[40px] px-3 py-1.5 rounded border border-[#E6E3DC] text-xs bg-white w-full sm:w-auto sm:max-w-[220px]"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.templateNumber ? `${t.templateNumber} — ` : ''}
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

        <div className="bg-white border border-[#E6E3DC] rounded-lg divide-y divide-[#E6E3DC]">
          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#202020]">
                What’s New (v{APP_VERSION})
              </p>
              <p className="text-[11px] text-[#777772]">
                Review release notes, new capabilities, and verified studio refinements.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenWhatsNew}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE] shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#8C9C7B]" />
              <span>What’s New</span>
            </button>
          </div>

          <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[#202020]">Leave a Review</p>
              <p className="text-[11px] text-[#777772]">
                Rate your STILLMARK experience or share a quick written review.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenFeedback}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE] shrink-0"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#8C9C7B]" />
              <span>Leave a Review</span>
            </button>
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
            onClick={() => setConfirmClearOpen(true)}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All
          </button>
        </div>

        <div className="p-4 rounded-lg bg-white border border-[#E6E3DC] flex items-start gap-2.5 text-xs text-[#777772]">
          <ShieldCheck className="w-4 h-4 text-[#8C9C7B] shrink-0 mt-0.5" />
          <span>
            {BRAND.name} — {BRAND.tagline} All image processing runs 100% locally in your browser. No photographs, EXIF metadata, or GPS coordinates are ever transmitted to any server. Production builds use cookieless Vercel Web Analytics for anonymous page-view counts.
          </span>
        </div>

        {import.meta.env.DEV && (
          <div className="bg-white border border-[#E6E3DC] rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#202020]">
                  Review Trigger Diagnostics (Dev Only)
                </p>
                <p className="text-[11px] text-[#777772]">
                  Inspects local trigger state and eligibility without private review content.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDiagnostics((v) => !v)}
                className="min-h-[36px] px-3 py-1.5 rounded-md border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE]"
              >
                {showDiagnostics ? 'Hide' : 'Inspect'}
              </button>
            </div>
            {diagnostics && (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono bg-[#FAF9F6] border border-[#E6E3DC] rounded-md p-3">
                <div>App Version: v{diagnostics.appVersion}</div>
                <div>Exports: {diagnostics.successfulExports} / {diagnostics.exportThreshold}</div>
                <div>Pending Invite: {String(diagnostics.pendingInvite)}</div>
                <div>Eligible Now: {String(diagnostics.isEligible)}</div>
                <div>Dismissed Until: {diagnostics.dismissedUntil ?? 'none'}</div>
                <div>Submitted Until: {diagnostics.submittedUntil ?? 'none'}</div>
                <div className="sm:col-span-2 text-[#6E6E68]">
                  Reason ({diagnostics.ineligibleReason}): {diagnostics.reasonDetail}
                </div>
              </dl>
            )}
          </div>
        )}
      </div>

      <StudioDialog
        isOpen={confirmClearOpen}
        mode="confirm"
        title="Clear All Saved Projects?"
        description={`This will permanently remove all ${projectCount} locally stored projects and image blobs from IndexedDB.`}
        confirmLabel="Clear All Projects"
        destructive
        onConfirm={async () => {
          await onClearAllProjects();
          setConfirmClearOpen(false);
        }}
        onClose={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
