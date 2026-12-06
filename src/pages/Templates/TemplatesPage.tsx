import React, { useMemo, useState } from 'react';
import { Heart, Copy, Trash2, Check, Search, Sparkles } from 'lucide-react';
import { StudioEmptyState, StudioPageHeader } from '../../components/common/StudioUI';
import { TemplatePreviewCanvas } from '../../components/templates/TemplatePreviewCanvas';
import { useSmartShuffle } from '../../hooks/useSmartShuffle';
import type { LoadedPhoto, TemplateConfig, TemplatePersonality } from '../../types';

const PERSONALITY_FILTERS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All Studio' },
  { id: 'Typography & Editorial', label: 'Typography & Editorial' },
  { id: 'Classic Archive', label: 'Original Archive' },
  { id: 'flagship', label: 'Flagships' },
  { id: 'Ultra-Minimal', label: 'Ultra-Minimal' },
  { id: 'Luxury Editorial', label: 'Luxury Editorial' },
  { id: 'Analog Film', label: 'Analog Film' },
  { id: 'Street Photography', label: 'Street' },
  { id: 'Cinematic', label: 'Cinematic' },
  { id: 'Contemporary', label: 'Contemporary' },
  { id: 'Vintage', label: 'Vintage' },
  { id: 'Brutalist', label: 'Brutalist' },
  { id: 'Japanese-Inspired Minimalism', label: 'Japanese Ma' },
  { id: 'Technical Camera Aesthetics', label: 'Technical' },
  { id: 'Experimental Typography', label: 'Experimental' },
];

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
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [shuffleMatch, setShuffleMatch] = useState<{
    template: TemplateConfig;
    reason: string;
  } | null>(null);
  const { recommendations, pickNextShuffle } = useSmartShuffle(
    templates,
    currentPhoto,
    activeTemplateId
  );

  const recommendedIds = useMemo(
    () => new Set(recommendations.slice(0, 4).map((r) => r.template.id)),
    [recommendations]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = templates.filter((t) => {
    const matchesFilter =
      selectedFilter === 'all'
        ? true
        : selectedFilter === 'collection-25'
        ? t.tier !== 'classic'
        : selectedFilter === 'flagship'
        ? t.tier === 'flagship'
        : t.personality === (selectedFilter as TemplatePersonality);

    if (!matchesFilter) return false;
    if (!normalizedQuery) return true;
    return (
      t.name.toLowerCase().includes(normalizedQuery) ||
      t.description.toLowerCase().includes(normalizedQuery) ||
      (t.personality?.toLowerCase().includes(normalizedQuery) ?? false) ||
      (t.templateNumber?.includes(normalizedQuery) ?? false)
    );
  });

  return (
    <div className="flex-1 overflow-y-auto p-3.5 sm:p-8 lg:p-10">
      <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6">
        <StudioPageHeader
          eyebrow="EXHIBITION ARCHIVE"
          title="Template Library"
          description={`${filtered.length} studio compositions. ${
            currentPhoto
              ? 'Previewing live with your uploaded photograph.'
              : 'Showing studio sample photograph.'
          }`}
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const rec = pickNextShuffle();
                  if (rec) {
                    setShuffleMatch({ template: rec.template, reason: rec.reason });
                  }
                }}
                className="min-h-[40px] h-10 px-3.5 rounded-md border border-[#E6E3DC] bg-white hover:bg-[#FAF9F6] inline-flex items-center gap-1.5 text-xs font-medium text-[#202020] transition-colors shrink-0"
                title="Suggest an optimal frame based on aspect ratio, tone, and EXIF"
              >
                <Sparkles className="w-4 h-4 text-[#C83228]" />
                <span>Smart Shuffle</span>
              </button>

              <div className="relative w-full sm:w-64">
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
          }
        />

        {shuffleMatch && (
          <div className="px-3.5 py-2.5 rounded-md bg-white border border-[#8C9C7B] text-xs text-[#202020] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[#C83228] shrink-0" />
              <span>
                <strong>{shuffleMatch.template.name}:</strong> {shuffleMatch.reason}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onApplyTemplate(shuffleMatch.template)}
              className="min-h-[36px] px-3 rounded bg-[#8C9C7B] text-white text-xs font-medium hover:bg-[#7A8A6A] shrink-0"
            >
              Apply in Editor
            </button>
          </div>
        )}

        <div
          className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible pb-1"
          style={{ scrollbarWidth: 'none' }}
        >
          {PERSONALITY_FILTERS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedFilter(cat.id)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                selectedFilter === cat.id
                  ? 'bg-[#8C9C7B] text-white border-[#8C9C7B]'
                  : 'bg-white text-[#6E6E68] border-[#E6E3DC] hover:text-[#202020]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <StudioEmptyState
            icon={Search}
            title="No matching templates"
            description="Try clearing your search query or switching to All Studio."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filtered.map((tpl) => {
              const isFav = favoriteIds.includes(tpl.id);
              const isActive = tpl.id === activeTemplateId;

              return (
                <div
                  key={tpl.id}
                  className={`min-w-0 bg-white border rounded-md overflow-hidden flex flex-col transition-colors ${
                    isActive ? 'border-[#8C9C7B] ring-2 ring-[#8C9C7B]' : 'border-[#E6E3DC]'
                  }`}
                >
                  <div
                    onClick={() => onApplyTemplate(tpl)}
                    className="aspect-[4/3] sm:h-64 p-2.5 sm:p-5 flex items-center justify-center border-b border-[#E6E3DC] stillmark-stage-bg overflow-hidden cursor-pointer hover:opacity-95 transition-opacity"
                  >
                    <TemplatePreviewCanvas template={tpl} currentPhoto={currentPhoto} />
                  </div>

                  <div className="p-2.5 sm:p-5 flex-1 flex flex-col justify-between space-y-2.5 sm:space-y-4">
                    <div>
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-[15px] font-semibold text-[#202020] leading-snug line-clamp-2">
                            {tpl.templateNumber ? (
                              <span className="font-mono text-[#6E6E68] mr-1.5">{tpl.templateNumber}</span>
                            ) : null}
                            {tpl.name}
                          </h3>
                          {tpl.personality && (
                            <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-medium text-[#6E6E68]">
                                {tpl.personality}
                              </span>
                              {recommendedIds.has(tpl.id) && (
                                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#FAF3F2] text-[#9E1F18]">
                                  Smart Match
                                </span>
                              )}
                            </div>
                          )}
                        </div>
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
