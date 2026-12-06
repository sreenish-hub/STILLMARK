import React, { useMemo, useState } from 'react';
import { Heart, Search, Sparkles, X } from 'lucide-react';
import { TemplatePreviewCanvas } from '../templates/TemplatePreviewCanvas';
import { useSmartShuffle } from '../../hooks/useSmartShuffle';
import type {
  EditorState,
  LoadedPhoto,
  TemplateConfig,
  TemplatePersonality,
} from '../../types';

const SIDEBAR_FILTERS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All Studio Templates' },
  { id: 'Typography & Editorial', label: 'Typography & Editorial' },
  { id: 'Classic Archive', label: 'Original Archive' },
  { id: 'flagship', label: 'Top 10 Flagships' },
  { id: 'Ultra-Minimal', label: 'Ultra-Minimal' },
  { id: 'Luxury Editorial', label: 'Luxury Editorial' },
  { id: 'Analog Film', label: 'Analog Film' },
  { id: 'Street Photography', label: 'Street Photography' },
  { id: 'Cinematic', label: 'Cinematic' },
  { id: 'Contemporary', label: 'Contemporary' },
  { id: 'Vintage', label: 'Vintage' },
  { id: 'Brutalist', label: 'Brutalist' },
  { id: 'Japanese-Inspired Minimalism', label: 'Japanese Ma' },
  { id: 'Technical Camera Aesthetics', label: 'Technical Camera' },
  { id: 'Experimental Typography', label: 'Experimental Type' },
];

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
  const [personalityFilter, setPersonalityFilter] = useState<string>('all');
  const { recommendations, pickNextShuffle } = useSmartShuffle(
    templates,
    photo,
    state.templateId
  );

  const recommendedIds = useMemo(
    () => new Set(recommendations.slice(0, 4).map((r) => r.template.id)),
    [recommendations]
  );

  const q = searchQuery.trim().toLowerCase();
  const filteredTemplates = templates.filter((t) => {
    const matchesCategory =
      personalityFilter === 'all'
        ? true
        : personalityFilter === 'collection-25'
        ? t.tier !== 'classic'
        : personalityFilter === 'flagship'
        ? t.tier === 'flagship'
        : t.personality === (personalityFilter as TemplatePersonality);

    if (!matchesCategory) return false;
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      (t.personality?.toLowerCase().includes(q) ?? false) ||
      (t.templateNumber?.includes(q) ?? false)
    );
  });

  return (
    <div
      className={`w-full ${
        embeddedInMobile
          ? 'bg-white'
          : 'xl:w-[348px] 2xl:w-[400px] bg-white border-r border-[#E6E3DC] flex flex-col shrink-0 h-full overflow-hidden'
      }`}
    >
      <div
        className={`${
          embeddedInMobile ? 'pb-3 space-y-2' : 'p-4 border-b border-[#E6E3DC] bg-[#FAF9F6] space-y-2.5'
        }`}
      >
        {!embeddedInMobile && (
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#202020]">Templates</h2>
              <p className="text-xs text-[#6E6E68]">{filteredTemplates.length} templates</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const rec = pickNextShuffle();
                  if (rec) {
                    onSelectTemplate(rec.template);
                    onCloseDrawer?.();
                  }
                }}
                className="h-8 px-2.5 rounded border border-[#E6E3DC] bg-white hover:bg-[#F5F3EE] inline-flex items-center gap-1 text-[11px] font-medium text-[#202020]"
                title="Smart Shuffle: suggest optimal frame for photo"
              >
                <Sparkles className="w-3 h-3 text-[#C83228]" />
                <span>Shuffle</span>
              </button>
              {onCloseDrawer && (
                <button
                  type="button"
                  onClick={onCloseDrawer}
                  aria-label="Close templates"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#6E6E68] hover:text-[#202020] hover:bg-[#E6E3DC]/50"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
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
            className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-[#E6E3DC] rounded-md focus:outline-none focus:border-[#8C9C7B]"
          />
        </div>

        <select
          value={personalityFilter}
          onChange={(e) => setPersonalityFilter(e.target.value)}
          aria-label="Filter templates by visual style"
          className="w-full h-9 px-2.5 text-xs bg-white border border-[#E6E3DC] rounded-md text-[#202020] focus:outline-none focus:border-[#8C9C7B]"
        >
          {SIDEBAR_FILTERS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      <div className={embeddedInMobile ? '' : 'flex-1 min-h-0 overflow-y-auto overscroll-contain p-3'}>
        <div
          className={`${
            embeddedInMobile
              ? 'grid grid-cols-2 sm:grid-cols-3 gap-2.5'
              : 'grid grid-cols-2 gap-2.5 items-start'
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
                className={`w-full text-left rounded-md border overflow-hidden cursor-pointer transition-colors flex flex-col shrink-0 ${
                  isSelected
                    ? 'border-[#8C9C7B] bg-[#FAF9F6] ring-2 ring-[#8C9C7B]'
                    : 'border-[#E6E3DC] bg-white hover:border-[#C5C0B5]'
                }`}
              >
                <div className="relative w-full aspect-[4/3] min-h-[88px] shrink-0 stillmark-stage-bg border-b border-[#E6E3DC] overflow-hidden">
                  <div className="absolute inset-2 flex items-center justify-center">
                    <TemplatePreviewCanvas template={tpl} currentPhoto={photo} />
                  </div>
                </div>
                <div className="p-2 flex items-start justify-between gap-1 shrink-0">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[11px] font-semibold text-[#202020] leading-snug line-clamp-2">
                      {tpl.templateNumber ? (
                        <span className="font-mono text-[#6E6E68] mr-1">{tpl.templateNumber}</span>
                      ) : null}
                      {tpl.name}
                    </h3>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#F5F3EE] text-[#6E6E68]">
                        {tpl.frame.aspectRatio}
                      </span>
                      {recommendedIds.has(tpl.id) && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#FAF3F2] text-[#9E1F18]">
                          Best Match
                        </span>
                      )}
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
    </div>
  );
};
