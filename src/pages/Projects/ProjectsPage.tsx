import React, { useState } from 'react';
import { FolderOpen, Copy, Trash2, Edit3, ExternalLink, ImageOff } from 'lucide-react';
import { StudioDialog } from '../../components/common/StudioDialog';
import { StudioEmptyState, StudioPageHeader } from '../../components/common/StudioUI';
import { formatFileSize } from '../../services/image/imageLoader';
import type { SavedProject } from '../../types';

interface ProjectsPageProps {
  projects: SavedProject[];
  isLoading: boolean;
  onOpenProject: (project: SavedProject) => void;
  onRenameProject: (id: string, newName: string) => Promise<void>;
  onDuplicateProject: (project: SavedProject) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
}

export const ProjectsPage: React.FC<ProjectsPageProps> = ({
  projects,
  isLoading,
  onOpenProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
}) => {
  const [renameTarget, setRenameTarget] = useState<SavedProject | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedProject | null>(null);
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <StudioPageHeader
          eyebrow="LOCAL ARCHIVE"
          title="Saved Projects"
          description="Projects are stored locally in IndexedDB on this device. Clearing browser site data removes them."
        />

        {isLoading ? (
          <div className="bg-white border border-[#E6E3DC] rounded-lg p-10 text-center text-xs text-[#777772]">
            Loading local projects...
          </div>
        ) : projects.length === 0 ? (
          <StudioEmptyState
            icon={FolderOpen}
            title="Your studio archive is empty"
            description="Save any composition from the Photo Editor to reopen, duplicate, or refine it later."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="bg-white border border-[#E6E3DC] rounded-lg overflow-hidden flex flex-col"
              >
                <div
                  onClick={() => onOpenProject(proj)}
                  className="aspect-[4/3] stillmark-stage-bg border-b border-[#E6E3DC] cursor-pointer overflow-hidden flex items-center justify-center p-2"
                >
                  {proj.thumbnailDataUrl && !failedThumbIds[proj.id] ? (
                    <img
                      src={proj.thumbnailDataUrl}
                      alt={proj.name}
                      onError={() =>
                        setFailedThumbIds((prev) => ({ ...prev, [proj.id]: true }))
                      }
                      className="max-w-full max-h-full object-contain hover:scale-[1.02] transition-transform duration-200"
                    />
                  ) : (
                    <ImageOff className="w-6 h-6 text-[#6E6E68]" />
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div
                    onClick={() => onOpenProject(proj)}
                    className="cursor-pointer group"
                  >
                    <h3 className="text-sm font-semibold text-[#202020] truncate group-hover:text-[#8C9C7B] transition-colors">
                      {proj.name}
                    </h3>
                    <p className="text-[11px] font-mono text-[#777772] mt-1">
                      {proj.naturalWidth}×{proj.naturalHeight} · {formatFileSize(proj.fileSize)}
                    </p>
                    <p className="text-[11px] text-[#777772] mt-0.5">
                      Updated {new Date(proj.updatedAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#E6E3DC] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setRenameTarget(proj)}
                        title="Rename project"
                        aria-label={`Rename ${proj.name}`}
                        className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded text-[#777772] hover:text-[#202020] hover:bg-[#F5F3EE]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateProject(proj)}
                        title="Duplicate project"
                        aria-label={`Duplicate ${proj.name}`}
                        className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded text-[#777772] hover:text-[#202020] hover:bg-[#F5F3EE]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(proj)}
                        title="Delete project"
                        aria-label={`Delete ${proj.name}`}
                        className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded text-[#777772] hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenProject(proj)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#252622] text-white text-xs font-medium hover:bg-[#202020]"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <StudioDialog
        isOpen={Boolean(renameTarget)}
        mode="prompt"
        title="Rename Project"
        description="Update the display name for this locally saved project."
        initialValue={renameTarget?.name ?? ''}
        inputPlaceholder="Project name"
        confirmLabel="Save Name"
        onConfirm={async (nextName) => {
          if (renameTarget && nextName) {
            await onRenameProject(renameTarget.id, nextName);
          }
          setRenameTarget(null);
        }}
        onClose={() => setRenameTarget(null)}
      />

      <StudioDialog
        isOpen={Boolean(deleteTarget)}
        mode="confirm"
        title="Delete Saved Project?"
        description={
          deleteTarget
            ? `Permanently remove "${deleteTarget.name}" from local IndexedDB storage?`
            : undefined
        }
        confirmLabel="Delete Project"
        destructive
        onConfirm={async () => {
          if (deleteTarget) {
            await onDeleteProject(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};
