import React, { useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Download,
  FolderOpen,
  Home,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Redo2,
  Save,
  Settings,
  Sliders,
  Stamp,
  Undo2,
  Upload,
} from 'lucide-react';
import { BRAND } from '../../config/brand';
import { formatFileSize } from '../../services/image/imageLoader';
import { loadSidebarCollapsed, saveSidebarCollapsed } from '../../services/storage/storageService';
import type { AppPage, LoadedPhoto } from '../../types';

interface EditorHeaderActions {
  canUndo: boolean;
  canRedo: boolean;
  isSaving: boolean;
  saveFeedback: string | null;
  onUndo: () => void;
  onRedo: () => void;
  onSaveProject: () => void;
  onOpenExport: () => void;
}

interface AppShellProps {
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  currentPhoto: LoadedPhoto | null;
  onQuickUpload: () => void;
  editorActions?: EditorHeaderActions | null;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: AppPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Studio', icon: Home },
  { id: 'editor', label: 'Editor', icon: Sliders },
  { id: 'templates', label: 'Templates', icon: LayoutGrid },
  { id: 'inspector', label: 'EXIF', icon: Camera },
  { id: 'watermark', label: 'Watermark', icon: Stamp },
  { id: 'projects', label: 'Projects', icon: FolderOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({
  activePage,
  onNavigate,
  currentPhoto,
  onQuickUpload,
  editorActions,
  children,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() =>
    loadSidebarCollapsed()
  );
  const isMobileEditorActive = activePage === 'editor' && Boolean(currentPhoto);
  const isMobileFixedViewport = isMobileEditorActive || activePage === 'watermark';

  return (
    <div
      className={`${
        isMobileFixedViewport ? 'h-dvh overflow-hidden' : 'min-h-dvh md:h-dvh md:overflow-hidden'
      } flex flex-col bg-[#F5F3EE] text-[#202020]`}
    >
      {/* Unified Top Studio Bar */}
      <header className="h-14 bg-white border-b border-[#E6E3DC] px-2.5 sm:px-5 flex items-center justify-between gap-2 shrink-0 sticky top-0 z-30">
        {/* Left: Brand & Back/Sidebar Toggle */}
        <div className="flex items-center gap-2 min-w-0">
          {isMobileEditorActive && (
            <button
              type="button"
              onClick={() => onNavigate('home')}
              aria-label="Back to Studio"
              className="lg:hidden inline-flex items-center justify-center w-[44px] h-[44px] rounded-md text-[#202020] hover:bg-[#F5F3EE]"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              setSidebarCollapsed((c) => {
                const next = !c;
                saveSidebarCollapsed(next);
                return next;
              })
            }
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`hidden ${
              isMobileEditorActive ? 'lg:inline-flex' : 'md:inline-flex'
            } items-center justify-center w-8 h-8 rounded-md text-[#6E6E68] hover:text-[#202020] hover:bg-[#F5F3EE] transition-colors`}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-[18px] h-[18px]" />
            ) : (
              <PanelLeftClose className="w-[18px] h-[18px]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`${
              isMobileEditorActive ? 'hidden lg:flex' : 'flex'
            } items-center gap-2.5 text-left min-h-[40px]`}
          >
            <svg
              viewBox="0 0 32 32"
              className="w-[28px] h-[28px] shrink-0"
              aria-hidden="true"
            >
              <rect width="32" height="32" rx="6" fill="#252622" />
              <path
                d="M9 13V9h4M19 9h4v4M23 19v4h-4M13 23H9v-4"
                fill="none"
                stroke="#F5F3EE"
                strokeWidth="2"
                strokeLinecap="square"
              />
              <circle cx="16" cy="16" r="2.2" fill="#8C9C7B" />
            </svg>
            <div className="hidden sm:block">
              <span className="font-semibold tracking-[0.12em] text-sm text-[#202020] block leading-none">
                {BRAND.name}
              </span>
              <span className="text-[11px] text-[#6E6E68] block mt-1 leading-none">
                {BRAND.subtitle}
              </span>
            </div>
          </button>
        </div>

        {/* Center: Active Photo / Project Info */}
        <div className="hidden lg:flex items-center justify-center min-w-0">
          {currentPhoto ? (
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-md bg-[#FAF9F6] border border-[#E6E3DC] text-xs">
              <span className="w-2 h-2 rounded-full bg-[#8C9C7B] shrink-0" />
              <span className="font-medium text-[#202020] truncate max-w-[200px]">
                {currentPhoto.name}
              </span>
              <span className="text-[#6E6E68] font-mono">
                {currentPhoto.naturalWidth} × {currentPhoto.naturalHeight}
              </span>
              <span className="text-[#D5D0C6]">·</span>
              <span className="text-[#6E6E68] font-mono">
                {formatFileSize(currentPhoto.size)}
              </span>
            </div>
          ) : (
            <span className="text-xs text-[#6E6E68] font-serif italic">
              {BRAND.tagline}
            </span>
          )}
        </div>

        {/* Right: Contextual Editor Actions + Upload */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {activePage === 'editor' && editorActions && (
            <>
              {editorActions.saveFeedback && (
                <span className="hidden xl:inline text-xs font-medium text-[#8C9C7B] mr-1">
                  {editorActions.saveFeedback}
                </span>
              )}

              <button
                type="button"
                disabled={!editorActions.canUndo}
                onClick={editorActions.onUndo}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="inline-flex items-center justify-center h-[40px] lg:h-8 min-w-[36px] min-[360px]:min-w-[40px] lg:min-w-0 px-1.5 min-[360px]:px-2 lg:px-2.5 rounded-md border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE] disabled:opacity-35 transition-colors"
              >
                <Undo2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={!editorActions.canRedo}
                onClick={editorActions.onRedo}
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
                className="inline-flex items-center justify-center h-[40px] lg:h-8 min-w-[36px] min-[360px]:min-w-[40px] lg:min-w-0 px-1.5 min-[360px]:px-2 lg:px-2.5 rounded-md border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE] disabled:opacity-35 transition-colors"
              >
                <Redo2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={editorActions.isSaving}
                onClick={editorActions.onSaveProject}
                aria-label="Save Project"
                className="inline-flex items-center justify-center gap-1.5 h-[40px] lg:h-8 min-w-[36px] min-[360px]:min-w-[40px] lg:min-w-0 px-2 sm:px-3 rounded-md border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE] disabled:opacity-50 whitespace-nowrap transition-colors"
              >
                <Save className="w-3.5 h-3.5 text-[#8C9C7B]" />
                <span className="hidden sm:inline">
                  {editorActions.isSaving ? 'Saving...' : 'Save'}
                </span>
              </button>

              <button
                type="button"
                onClick={editorActions.onOpenExport}
                className="inline-flex items-center justify-center gap-1.5 h-[40px] lg:h-8 px-2.5 sm:px-3.5 rounded-md bg-[#252622] text-white text-xs font-medium hover:bg-[#202020] whitespace-nowrap transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Studio Settings"
            title="Studio Settings"
            className={`lg:hidden inline-flex items-center justify-center w-[40px] h-[44px] md:w-9 md:h-9 rounded-md border transition-colors ${
              activePage === 'settings'
                ? 'bg-[#F5F3EE] border-[#8C9C7B] text-[#202020]'
                : 'bg-white border-[#E6E3DC] text-[#6E6E68]'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onQuickUpload}
            aria-label={currentPhoto ? 'Upload New Photo' : 'Upload Photo'}
            title={currentPhoto ? 'Upload New Photo' : 'Upload Photo'}
            className={`inline-flex items-center justify-center gap-1.5 h-[44px] md:h-9 min-w-[40px] px-2 sm:px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              activePage === 'editor' && editorActions
                ? 'border border-[#E6E3DC] bg-white text-[#202020] hover:bg-[#F5F3EE]'
                : 'bg-[#252622] text-white hover:bg-[#202020]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {currentPhoto ? 'New Photo' : 'Upload Photo'}
            </span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop Collapsible Sidebar */}
        <aside
          className={`hidden ${
            isMobileEditorActive ? 'lg:flex' : 'md:flex'
          } bg-white border-r border-[#E6E3DC] flex-col justify-between py-4 px-2.5 shrink-0 transition-[width] duration-150 ${
            sidebarCollapsed ? 'w-16' : 'w-52'
          }`}
        >
          <nav className="space-y-1" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    sidebarCollapsed ? 'justify-center px-0' : 'justify-start px-3'
                  } gap-3 h-10 rounded-md text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-[#F5F3EE] text-[#202020] border border-[#E6E3DC] border-l-2 border-l-[#8C9C7B]'
                      : 'text-[#6E6E68] hover:text-[#202020] hover:bg-[#FAF9F6] border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      isActive ? 'text-[#8C9C7B]' : 'text-[#6E6E68]'
                    }`}
                  />
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {!sidebarCollapsed && (
            <div className="px-3 pt-4 border-t border-[#E6E3DC]">
              <p className="text-xs text-[#6E6E68] leading-relaxed">
                Local-first studio. Your photos never leave your device.
              </p>
            </div>
          )}
        </aside>

        {/* Main Content */}
        <main
          className={`flex-1 min-w-0 min-h-0 ${
            isMobileEditorActive
              ? 'pb-0 overflow-hidden'
              : activePage === 'watermark'
              ? 'pb-16 overflow-hidden md:pb-0'
              : 'pb-16 overflow-y-auto md:pb-0 md:overflow-hidden'
          } flex flex-col`}
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (hidden inside active mobile editor where 4-tab editor toolbar is shown) */}
      {!isMobileEditorActive && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-[#E6E3DC] grid grid-cols-6 px-0.5 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] z-30"
        >
          {NAV_ITEMS.slice(0, 6).map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] py-1 rounded text-[10px] font-medium truncate ${
                  isActive ? 'text-[#202020]' : 'text-[#6E6E68]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#8C9C7B]' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};
