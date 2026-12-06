import React, { useMemo } from 'react';
import {
  ArrowRight,
  Camera,
  Heart,
  LayoutGrid,
  Stamp,
} from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { StudioPageHeader } from '../../components/common/StudioUI';
import { TemplatePreviewCanvas } from '../../components/templates/TemplatePreviewCanvas';
import { PhotoUploadZone } from '../../components/upload/PhotoUploadZone';
import type { AppPage, LoadedPhoto, SavedProject, TemplateConfig } from '../../types';

interface HomePageProps {
  currentPhoto: LoadedPhoto | null;
  recentProjects: SavedProject[];
  templates?: TemplateConfig[];
  favoriteIds?: string[];
  isProcessingUpload: boolean;
  uploadError: string | null;
  onFileSelected: (file: File) => void;
  onNavigate: (page: AppPage) => void;
  onOpenProject: (project: SavedProject) => void;
  onApplyTemplate?: (template: TemplateConfig) => void;
}

const FEATURED_TEMPLATE_NUMBERS = new Set(['016', '017', '041', '042']);

export const HomePage: React.FC<HomePageProps> = ({
  currentPhoto,
  recentProjects,
  templates = [],
  favoriteIds = [],
  isProcessingUpload,
  uploadError,
  onFileSelected,
  onNavigate,
  onOpenProject,
  onApplyTemplate,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const { spotlightTemplates, isShowingFavorites } = useMemo(() => {
    if (templates.length === 0) {
      return { spotlightTemplates: [] as TemplateConfig[], isShowingFavorites: false };
    }
    const favSet = new Set(favoriteIds);
    const favs = templates.filter((t) => favSet.has(t.id));
    if (favs.length > 0) {
      return { spotlightTemplates: favs.slice(0, 4), isShowingFavorites: true };
    }
    const featured = templates.filter(
      (t) => t.templateNumber && FEATURED_TEMPLATE_NUMBERS.has(t.templateNumber)
    );
    if (featured.length >= 4) {
      return { spotlightTemplates: featured.slice(0, 4), isShowingFavorites: false };
    }
    const flagships = templates.filter((t) => t.tier === 'flagship');
    return {
      spotlightTemplates: (flagships.length >= 4 ? flagships : templates).slice(0, 4),
      isShowingFavorites: false,
    };
  }, [templates, favoriteIds]);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 lg:p-10">
      <div className="max-w-5xl mx-auto space-y-8">
        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="space-y-5"
        >
          <StudioPageHeader
            eyebrow={
              currentPhoto
                ? `ACTIVE SESSION · ${currentPhoto.name}`
                : 'STILLMARK STUDIO · EMPTY WORKSPACE'
            }
            title="Frame every photograph like an exhibition print."
            description={
              currentPhoto
                ? 'Your current photograph is loaded in the Editor. Continue refining it or drop a new file below.'
                : 'Upload a photograph below to open the darkroom editor with authentic camera hallmarks, EXIF typography, and print-ready export.'
            }
          />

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
                className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-[#8C9C7B] text-white text-xs sm:text-sm font-medium hover:bg-[#7A8A6A] transition-colors"
              >
                <span>Continue Editing</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('templates')}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-white border border-[#E6E3DC] text-xs sm:text-sm font-medium text-[#202020] hover:bg-[#FAF9F6] transition-colors"
            >
              <LayoutGrid className="w-4 h-4 text-[#8C9C7B]" />
              <span>
                Browse {templates.length > 0 ? `${templates.length} Templates` : 'Templates'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('inspector')}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-white border border-[#E6E3DC] text-xs sm:text-sm font-medium text-[#202020] hover:bg-[#FAF9F6] transition-colors"
            >
              <Camera className="w-4 h-4 text-[#8C9C7B]" />
              <span>EXIF Inspector</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('watermark')}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-md bg-white border border-[#E6E3DC] text-xs sm:text-sm font-medium text-[#202020] hover:bg-[#FAF9F6] transition-colors"
            >
              <Stamp className="w-4 h-4 text-[#8C9C7B]" />
              <span>Watermark Studio</span>
            </button>
          </div>
        </motion.section>

        {/* Favorite / Flagship Quick-Launch Strip */}
        {spotlightTemplates.length > 0 && (
          <section className="space-y-3.5 pt-5 border-t border-[#E6E3DC]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isShowingFavorites && <Heart className="w-3.5 h-3.5 text-[#8C9C7B] fill-[#8C9C7B]" />}
                <h2 className="text-sm font-semibold text-[#202020]">
                  {isShowingFavorites ? 'Favorite Templates' : 'Studio Signatures'}
                </h2>
                <span className="text-[11px] text-[#6E6E68] hidden sm:inline">
                  {currentPhoto
                    ? '— click any frame to apply to your photograph'
                    : '— previewed on studio sample frame'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('templates')}
                className="text-xs font-medium text-[#6E6E68] hover:text-[#202020] inline-flex items-center gap-1 shrink-0"
              >
                <span>All Templates</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              {spotlightTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() =>
                    onApplyTemplate ? onApplyTemplate(tpl) : onNavigate('templates')
                  }
                  className="text-left bg-white border border-[#E6E3DC] rounded-lg overflow-hidden hover:border-[#8C9C7B] transition-colors group"
                >
                  <div className="aspect-[4/3] stillmark-stage-bg p-2.5 flex items-center justify-center border-b border-[#E6E3DC] overflow-hidden">
                    <TemplatePreviewCanvas
                      template={tpl}
                      currentPhoto={currentPhoto}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="p-2.5 sm:p-3">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="text-xs font-medium text-[#202020] truncate">
                        {tpl.name}
                      </p>
                      {tpl.templateNumber && (
                        <span className="text-[10px] font-mono text-[#6E6E68] shrink-0">
                          {tpl.templateNumber}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#6E6E68] truncate mt-0.5">
                      {tpl.personality ?? tpl.category}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Recent Projects (Rendered ONLY when actual saved projects exist) */}
        {recentProjects.length > 0 && (
          <section className="space-y-3.5 pt-5 border-t border-[#E6E3DC]">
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
                  className="text-left bg-white border border-[#E6E3DC] rounded-lg overflow-hidden hover:border-[#8C9C7B] transition-colors group"
                >
                  <div className="aspect-[4/3] stillmark-stage-bg overflow-hidden border-b border-[#E6E3DC]">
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
