import React from 'react';
import { FolderOpen, Copy, Trash2, Edit3, ExternalLink } from 'lucide-react';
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
  const handleRename = async (proj: SavedProject) => {
    const next = window.prompt('Rename project:', proj.name);
    if (!next || !next.trim() || next.trim() === proj.name) return;
    await onRenameProject(proj.id, next.trim());
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="font-serif text-3xl text-[#202020]">Saved Projects</h1>
          <p className="text-xs text-[#777772] mt-1">
            Projects are stored locally in IndexedDB on this device. Clearing browser site data will remove them.
          </p>
        </div>

        {isLoading ? (
          <div className="bg-white border border-[#E6E3DC] rounded-lg p-10 text-center text-xs text-[#777772]">
            Loading local projects...
          </div>
        ) : projects.length === 0 ? (
          <div className="bg-white border border-[#E6E3DC] rounded-lg p-12 text-center">
            <div className="w-11 h-11 rounded-full bg-[#F5F3EE] border border-[#E6E3DC] flex items-center justify-center mx-auto mb-3">
              <FolderOpen className="w-5 h-5 text-[#777772]" />
            </div>
            <p className="text-sm font-medium text-[#202020]">Your studio archive is empty</p>
            <p className="text-xs text-[#777772] mt-1 max-w-sm mx-auto">
              Save any composition from the Photo Editor to reopen, duplicate, or refine it later.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="bg-white border border-[#E6E3DC] rounded-lg overflow-hidden flex flex-col"
              >
                <div
                  onClick={() => onOpenProject(proj)}
                  className="aspect-[4/3] bg-[#F5F3EE] border-b border-[#E6E3DC] cursor-pointer overflow-hidden"
                >
                  {proj.thumbnailDataUrl ? (
                    <img
                      src={proj.thumbnailDataUrl}
                      alt={proj.name}
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                    />
                  ) : null}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#202020] truncate">{proj.name}</h3>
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
                        onClick={() => handleRename(proj)}
                        title="Rename project"
                        className="p-1.5 rounded text-[#777772] hover:text-[#202020] hover:bg-[#F5F3EE]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateProject(proj)}
                        title="Duplicate project"
                        className="p-1.5 rounded text-[#777772] hover:text-[#202020] hover:bg-[#F5F3EE]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${proj.name}"?`)) {
                            onDeleteProject(proj.id);
                          }
                        }}
                        title="Delete project"
                        className="p-1.5 rounded text-[#777772] hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenProject(proj)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#252622] text-white text-xs font-medium hover:bg-[#202020]"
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
    </div>
  );
};
