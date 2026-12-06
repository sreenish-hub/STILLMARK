import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Sparkles, Wrench } from 'lucide-react';
import { StudioPageHeader } from '../../components/common/StudioUI';
import { BRAND } from '../../config/brand';
import { APP_VERSION } from '../../config/version';
import { RELEASE_NOTES } from '../../data/releases/releaseNotes';
import { compareSemver } from '../../services/releases/releaseService';
import type { ReleaseNoteEntry, ReleaseNoteItem } from '../../types';

interface WhatsNewPageProps {
  onBackToSettings: () => void;
  onBackToStudio: () => void;
}

const ReleaseSection: React.FC<{
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: ReleaseNoteItem[];
}> = ({ label, icon: Icon, items }) => {
  if (items.length === 0) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 text-[#8C9C7B]" />
        <h3 className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#6E6E68]">
          {label}
        </h3>
      </div>
      <div className="bg-white border border-[#E6E3DC] rounded-lg divide-y divide-[#E6E3DC]">
        {items.map((item) => (
          <div key={item.title} className="p-4 sm:p-5 space-y-1">
            <h4 className="text-sm font-medium text-[#202020]">{item.title}</h4>
            <p className="text-xs sm:text-[13px] text-[#6E6E68] leading-relaxed">
              {item.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};

export const WhatsNewPage: React.FC<WhatsNewPageProps> = ({
  onBackToSettings,
  onBackToStudio,
}) => {
  const sortedReleases = useMemo(
    () => [...RELEASE_NOTES].sort((a, b) => compareSemver(b.version, a.version)),
    []
  );
  const [selectedVersion, setSelectedVersion] = useState<string>(
    sortedReleases[0]?.version ?? APP_VERSION
  );

  const activeRelease: ReleaseNoteEntry | undefined =
    sortedReleases.find((r) => r.version === selectedVersion) ?? sortedReleases[0];

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToSettings}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Settings</span>
          </button>
          <button
            type="button"
            onClick={onBackToStudio}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#252622] text-white text-xs font-medium hover:bg-[#202020]"
          >
            <span>Open Studio</span>
          </button>
        </div>

        <StudioPageHeader
          eyebrow={`${BRAND.name} · RELEASE NOTES`}
          title="What’s New"
          description={`${BRAND.tagline} Verified capabilities and refinements shipped in STILLMARK v${APP_VERSION}.`}
        />

        {sortedReleases.length > 1 && (
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Release versions">
            {sortedReleases.map((entry) => {
              const active = entry.version === activeRelease?.version;
              return (
                <button
                  key={entry.version}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedVersion(entry.version)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-md border text-xs font-mono transition-colors ${
                    active
                      ? 'bg-[#252622] text-white border-[#252622]'
                      : 'bg-white text-[#6E6E68] border-[#E6E3DC] hover:text-[#202020]'
                  }`}
                >
                  v{entry.version}
                </button>
              );
            })}
          </div>
        )}

        {activeRelease && (
          <article className="space-y-8">
            <header className="bg-white border border-[#E6E3DC] rounded-lg p-5 sm:p-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded bg-[#FAF9F6] border border-[#E6E3DC] text-xs font-mono text-[#202020]">
                    v{activeRelease.version}
                  </span>
                  {activeRelease.version === APP_VERSION && (
                    <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#8C9C7B]">
                      Installed
                    </span>
                  )}
                </div>
                <time
                  dateTime={activeRelease.releaseDate}
                  className="text-xs font-mono text-[#777772]"
                >
                  {activeRelease.releaseDate}
                </time>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#202020] leading-tight">
                {activeRelease.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#6E6E68] leading-relaxed">
                {activeRelease.introduction}
              </p>
            </header>

            <ReleaseSection
              label="New Features"
              icon={Sparkles}
              items={activeRelease.features}
            />
            <ReleaseSection
              label="Improvements"
              icon={CheckCircle2}
              items={activeRelease.improvements}
            />
            <ReleaseSection
              label="Fixes & Reliability"
              icon={Wrench}
              items={activeRelease.fixes}
            />
          </article>
        )}
      </div>
    </div>
  );
};
