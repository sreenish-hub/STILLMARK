import React, { useState } from 'react';
import { Heart, Copy, Trash2, Check, Search } from 'lucide-react';
import { TemplatePreviewCanvas } from '../../components/templates/TemplatePreviewCanvas';
import type { LoadedPhoto, TemplateConfig } from '../../types';

interface TemplatesPageProps {
  templates: TemplateConfig[];
  activeTemplateId: string;
  favoriteIds: string[];
  currentPhoto: LoadedPhoto | null;
  onApplyTemplate: (template: TemplateConfig) => void;
  onToggleFavorite: (id: string) => void;
  onDuplicateTemplate: (template: TemplateConfig) => void;
  onDeleteCustomTemplate: (id: string) => void;
}

export const TemplatesPage: React.FC<TemplatesPageProps> = ({
  templates,
  activeTemplateId,
  favoriteIds,
  currentPhoto,
  onApplyTemplate,
  onToggleFavorite,
  onDuplicateTemplate,
  onDeleteCustomTemplate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = templates.filter((t) => {
    if (!normalizedQuery) return true;
    return (
      t.name.toLowerCase().includes(normalizedQuery) ||
      t.description.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <div className="flex-1 overflow-y-auto p-3.5 sm:p-8 lg:p-10">
      <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="font-serif text-2xl sm:text-4xl text-[#202020]">
              Template Library
            </h1>
            <p className="text-xs sm:text-sm text-[#6E6E68] mt-1">
              {filtered.length} studio compositions.{' '}
              {currentPhoto
                ? 'Previewing with your uploaded photograph.'
                : 'Showing studio sample photograph.'}
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#6E6E68] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search templates..."
              aria-label="Search templates"
              className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#E6E3DC] rounded-md focus:outline-none focus:border-[#8C9C7B]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white border border-[#E6E3DC] rounded-md p-10 text-center">
            <p className="text-sm font-medium text-[#202020]">No matching templates</p>
            <p className="text-xs text-[#6E6E68] mt-1">
              Try clearing your search query.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-6">
            {filtered.map((tpl) => {
              const isFav = favoriteIds.includes(tpl.id);
              const isActive = tpl.id === activeTemplateId;

              return (
                <div
                  key={tpl.id}
                  className={`bg-white border rounded-md overflow-hidden flex flex-col transition-colors ${
                    isActive ? 'border-[#8C9C7B] ring-2 ring-[#8C9C7B]' : 'border-[#E6E3DC]'
                  }`}
                >
                  <div
                    onClick={() => onApplyTemplate(tpl)}
                    className="aspect-[4/3] sm:h-64 p-2.5 sm:p-5 flex items-center justify-center border-b border-[#E6E3DC] bg-[#DFDBD2] cursor-pointer hover:bg-[#D8D3C9] transition-colors"
                  >
                    <TemplatePreviewCanvas template={tpl} currentPhoto={currentPhoto} />
                  </div>

                  <div className="p-2.5 sm:p-5 flex-1 flex flex-col justify-between space-y-2.5 sm:space-y-4">
                    <div>
                      <div className="flex items-start justify-between gap-1.5">
                        <h3 className="text-xs sm:text-[15px] font-semibold text-[#202020] leading-snug line-clamp-2">
                          {tpl.name}
                        </h3>
                        <span className="text-[10px] sm:text-[11px] font-mono uppercase px-1.5 sm:px-2 py-0.5 rounded bg-[#F5F3EE] text-[#6E6E68] shrink-0">
                          {tpl.frame.aspectRatio}
                        </span>
                      </div>
                      <p className="hidden sm:block text-[13px] text-[#6E6E68] mt-1.5 leading-relaxed line-clamp-2">
                        {tpl.description}
                      </p>
                    </div>

                    <div className="pt-2 sm:pt-3 border-t border-[#E6E3DC] flex items-center justify-between gap-1">
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(tpl.id)}
                          aria-label={isFav ? 'Remove favorite' : 'Favorite template'}
                          title={isFav ? 'Remove favorite' : 'Favorite template'}
                          className={`w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-md hover:bg-[#F5F3EE] ${
                            isFav ? 'text-red-500' : 'text-[#6E6E68]'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateTemplate(tpl)}
                          aria-label="Duplicate template"
                          title="Duplicate template"
                          className="hidden sm:inline-flex w-9 h-9 items-center justify-center rounded-md text-[#6E6E68] hover:text-[#202020] hover:bg-[#F5F3EE]"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        {tpl.isCustom && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomTemplate(tpl.id)}
                            aria-label="Delete custom template"
                            title="Delete custom template"
                            className="w-8 h-8 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-md text-[#6E6E68] hover:text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onApplyTemplate(tpl)}
                        className={`inline-flex items-center gap-1 h-8 sm:h-10 px-2.5 sm:px-4 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-[#8C9C7B] text-white'
                            : 'bg-[#252622] text-white hover:bg-[#202020]'
                        }`}
                      >
                        {isActive && <Check className="w-3.5 h-3.5" />}
                        <span>{isActive ? 'Applied' : 'Use'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
