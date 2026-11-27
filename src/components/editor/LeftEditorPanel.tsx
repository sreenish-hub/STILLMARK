import React, { useState } from 'react';
import { Heart, Search, X } from 'lucide-react';
import { TemplatePreviewCanvas } from '../templates/TemplatePreviewCanvas';
import type {
  EditorState,
  LoadedPhoto,
  TemplateConfig,
} from '../../types';

interface LeftEditorPanelProps {
  state: EditorState;
  photo: LoadedPhoto;
  templates: TemplateConfig[];
  favoriteIds: string[];
  onSelectTemplate: (template: TemplateConfig) => void;
  onToggleFavorite: (id: string) => void;
  onCloseDrawer?: () => void;
  embeddedInMobile?: boolean;
}

export const LeftEditorPanel: React.FC<LeftEditorPanelProps> = ({
  state,
  photo,
  templates,
  favoriteIds,
  onSelectTemplate,
  onToggleFavorite,
  onCloseDrawer,
  embeddedInMobile = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const q = searchQuery.trim().toLowerCase();
  const filteredTemplates = templates.filter((t) => {
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className={`w-full ${
        embeddedInMobile ? 'bg-white' : 'min-[1380px]:w-76 bg-white border-r border-[#E6E3DC] flex flex-col shrink-0 h-full overflow-hidden'
      }`}
    >
      <div
        className={`${
          embeddedInMobile ? 'pb-3 space-y-2' : 'p-4 border-b border-[#E6E3DC] bg-[#FAF9F6] space-y-3'
        }`}
      >
        {!embeddedInMobile && (
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#202020]">Templates</h2>
              <p className="text-xs text-[#6E6E68]">{filteredTemplates.length} templates</p>
            </div>
            {onCloseDrawer && (
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label="Close templates"
                className="w-10 h-10 inline-flex items-center justify-center rounded-md text-[#6E6E68] hover:text-[#202020] hover:bg-[#E6E3DC]/50"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        <div className="relative">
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

      <div
        className={`${
          embeddedInMobile
            ? 'grid grid-cols-2 sm:grid-cols-3 gap-2.5'
            : 'flex-1 overflow-y-auto p-3.5 grid grid-cols-2 sm:grid-cols-3 min-[1380px]:grid-cols-1 gap-2.5 min-[1380px]:gap-3.5 content-start'
        }`}
      >
        {filteredTemplates.length === 0 ? (
          <p className="col-span-full text-sm text-[#6E6E68] text-center py-8">
            No matching templates found.
          </p>
        ) : (
          filteredTemplates.map((tpl) => {
            const isSelected = state.templateId === tpl.id;
            const isFav = favoriteIds.includes(tpl.id);

            return (
              <div
                key={tpl.id}
                onClick={() => {
                  onSelectTemplate(tpl);
                  onCloseDrawer?.();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectTemplate(tpl);
                    onCloseDrawer?.();
                  }
                }}
                className={`w-full text-left rounded-md border overflow-hidden cursor-pointer transition-colors flex flex-col ${
                  isSelected
                    ? 'border-[#8C9C7B] bg-[#FAF9F6] ring-2 ring-[#8C9C7B]'
                    : 'border-[#E6E3DC] bg-white hover:border-[#C5C0B5]'
                }`}
              >
                <div className="aspect-[4/3] w-full bg-[#DFDBD2] p-2 flex items-center justify-center border-b border-[#E6E3DC]">
                  <TemplatePreviewCanvas template={tpl} currentPhoto={photo} />
                </div>
                <div className="p-2 min-[1380px]:p-3 flex items-start justify-between gap-1">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs min-[1380px]:text-[13px] font-semibold text-[#202020] leading-snug line-clamp-2">
                      {tpl.name}
                    </h3>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#F5F3EE] text-[#6E6E68]">
                        {tpl.frame.aspectRatio}
                      </span>
                      {isSelected && (
                        <span className="text-[10px] font-semibold text-[#8C9C7B]">
                          Selected
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(tpl.id);
                    }}
                    aria-label={isFav ? 'Remove favorite' : 'Favorite template'}
                    className={`w-7 h-7 inline-flex items-center justify-center rounded hover:bg-[#F5F3EE] shrink-0 ${
                      isFav ? 'text-red-500' : 'text-[#6E6E68]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
