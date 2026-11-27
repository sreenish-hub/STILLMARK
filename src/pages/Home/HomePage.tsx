import React from 'react';
import {
  ArrowRight,
  Camera,
  LayoutGrid,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { PhotoUploadZone } from '../../components/upload/PhotoUploadZone';
import type { AppPage, LoadedPhoto, SavedProject } from '../../types';

interface HomePageProps {
  currentPhoto: LoadedPhoto | null;
  recentProjects: SavedProject[];
  isProcessingUpload: boolean;
  uploadError: string | null;
  onFileSelected: (file: File) => void;
  onNavigate: (page: AppPage) => void;
  onOpenProject: (project: SavedProject) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  currentPhoto,
  recentProjects,
  isProcessingUpload,
  uploadError,
  onFileSelected,
  onNavigate,
  onOpenProject,
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 lg:p-10">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Focused Workspace Upload Section */}
        <motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="space-y-5"
        >
          <div className="space-y-2">
            <h1 className="font-serif text-3xl sm:text-4xl text-[#202020] leading-[1.1] tracking-tight">
              Make every frame tell a story.
            </h1>
            <p className="text-sm text-[#6E6E68] leading-relaxed">
              Beautiful photography frames, camera details and creative tools. All in one place.
            </p>
          </div>

          <PhotoUploadZone
            currentPhoto={currentPhoto}
            isProcessing={isProcessingUpload}
            error={uploadError}
            onFileSelected={onFileSelected}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            {currentPhoto && (
              <button
                type="button"
                onClick={() => onNavigate('editor')}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-md bg-[#8C9C7B] text-white text-sm font-medium hover:bg-[#7b8b6a] transition-colors"
              >
                <span>Continue Editing</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('templates')}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-md bg-white border border-[#E6E3DC] text-sm font-medium text-[#202020] hover:bg-[#FAF9F6] transition-colors"
            >
              <LayoutGrid className="w-4 h-4 text-[#8C9C7B]" />
              <span>Browse Templates</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('inspector')}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-md bg-white border border-[#E6E3DC] text-sm font-medium text-[#202020] hover:bg-[#FAF9F6] transition-colors"
            >
              <Camera className="w-4 h-4 text-[#8C9C7B]" />
              <span>EXIF Tools</span>
            </button>
          </div>
        </motion.section>

        {/* Recent Projects (Rendered ONLY when actual saved projects exist) */}
        {recentProjects.length > 0 && (
          <section className="space-y-3.5 pt-4 border-t border-[#E6E3DC]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#202020]">Recent Projects</h2>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="text-xs font-medium text-[#6E6E68] hover:text-[#202020] inline-flex items-center gap-1"
              >
                <span>View all</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              {recentProjects.slice(0, 4).map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onOpenProject(proj)}
                  className="text-left bg-white border border-[#E6E3DC] rounded-md overflow-hidden hover:border-[#8C9C7B] transition-colors group"
                >
                  <div className="aspect-[4/3] bg-[#F5F3EE] overflow-hidden border-b border-[#E6E3DC]">
                    {proj.thumbnailDataUrl ? (
                      <img
                        src={proj.thumbnailDataUrl}
                        alt={proj.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                      />
                    ) : null}
                  </div>
                  <div className="p-2.5 sm:p-3">
                    <p className="text-xs font-medium text-[#202020] truncate">{proj.name}</p>
                    <p className="text-[11px] font-mono text-[#6E6E68] mt-0.5">
                      {new Date(proj.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
