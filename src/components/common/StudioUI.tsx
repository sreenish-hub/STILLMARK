import React from 'react';

interface StudioPageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export const StudioPageHeader: React.FC<StudioPageHeaderProps> = ({
  eyebrow,
  title,
  description,
  actions,
}) => (
  <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E6E3DC]">
    <div className="space-y-1 min-w-0">
      {eyebrow && (
        <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8C9C7B]">
          {eyebrow}
        </p>
      )}
      <h1 className="font-serif text-3xl sm:text-4xl text-[#202020] leading-[1.08] tracking-tight">
        {title}
      </h1>
      {description && (
        <p className="text-xs sm:text-sm text-[#6E6E68] leading-relaxed max-w-2xl">
          {description}
        </p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </header>
);

interface StudioEmptyStateProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const StudioEmptyState: React.FC<StudioEmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  action,
}) => (
  <div className="bg-white border border-[#E6E3DC] rounded-lg p-10 sm:p-12 text-center">
    <div className="w-11 h-11 rounded-full bg-[#F5F3EE] border border-[#E6E3DC] flex items-center justify-center mx-auto mb-3.5">
      <Icon className="w-5 h-5 text-[#6E6E68]" />
    </div>
    <p className="text-sm font-medium text-[#202020]">{title}</p>
    <p className="text-xs text-[#6E6E68] mt-1.5 max-w-sm mx-auto leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
