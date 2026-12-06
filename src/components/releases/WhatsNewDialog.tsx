import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { BRAND } from '../../config/brand';
import type { ReleaseNoteEntry } from '../../types';

interface WhatsNewDialogProps {
  isOpen: boolean;
  isFirstLaunch: boolean;
  release: ReleaseNoteEntry | null;
  missedReleaseCount: number;
  onExploreReleaseNotes: () => void;
  onDismiss: () => void;
}

export const WhatsNewDialog: React.FC<WhatsNewDialogProps> = ({
  isOpen,
  isFirstLaunch,
  release,
  missedReleaseCount,
  onExploreReleaseNotes,
  onDismiss,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const exploreBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      exploreBtnRef.current?.focus();
    }, 20);
    return () => {
      window.clearTimeout(timer);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onDismiss();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onDismiss]);

  if (!release) return null;

  const highlights = [
    ...release.features.slice(0, 2),
    ...release.improvements.slice(0, 2),
  ].slice(0, 3);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-4 bg-black/60 backdrop-blur-[2px]"
          onClick={onDismiss}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="whats-new-dialog-title"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.99 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.14 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white border border-[#E6E3DC] rounded-lg shadow-xl"
          >
            <div className="px-5 py-4 border-b border-[#E6E3DC] flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-[0.14em] text-[#8C9C7B]">
                    <Sparkles className="w-3 h-3" />
                    {isFirstLaunch ? `WELCOME TO ${BRAND.name}` : "WHAT'S NEW"}
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#FAF9F6] border border-[#E6E3DC] text-[#6E6E68]">
                    v{release.version}
                  </span>
                </div>
                <h2
                  id="whats-new-dialog-title"
                  className="font-serif text-2xl text-[#202020] leading-snug"
                >
                  {release.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss release announcement"
                className="w-[40px] h-[40px] inline-flex items-center justify-center rounded-md text-[#6E6E68] hover:text-[#202020] hover:bg-[#F5F3EE] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs sm:text-sm text-[#6E6E68] leading-relaxed">
                {release.introduction}
              </p>

              {missedReleaseCount > 1 && (
                <p className="text-[11px] font-mono text-[#8C9C7B]">
                  {missedReleaseCount} releases since your last visit — showing the latest release first.
                </p>
              )}

              <div className="rounded-lg border border-[#E6E3DC] bg-[#FAF9F6] divide-y divide-[#E6E3DC]">
                {highlights.map((item) => (
                  <div key={item.title} className="p-3.5 space-y-0.5">
                    <p className="text-xs font-medium text-[#202020]">{item.title}</p>
                    <p className="text-[11px] text-[#6E6E68] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>

              <div className="pt-1 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-[#777772]">
                  Released {release.releaseDate}
                </span>
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-md border border-[#E6E3DC] bg-white text-xs font-medium text-[#202020] hover:bg-[#F5F3EE]"
                  >
                    Dismiss
                  </button>
                  <button
                    ref={exploreBtnRef}
                    type="button"
                    onClick={onExploreReleaseNotes}
                    className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-[#252622] text-white text-xs font-medium hover:bg-[#202020]"
                  >
                    <span>Explore Release Notes</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
