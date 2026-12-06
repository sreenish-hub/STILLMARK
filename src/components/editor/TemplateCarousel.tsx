import React, { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import { TemplatePreviewCanvas } from '../templates/TemplatePreviewCanvas';
import { useSmartShuffle } from '../../hooks/useSmartShuffle';
import type { LoadedPhoto, TemplateConfig } from '../../types';

interface TemplateCarouselProps {
  templates: TemplateConfig[];
  activeTemplateId: string;
  photo: LoadedPhoto;
  onSelectTemplate: (template: TemplateConfig) => void;
  onSeeAll: () => void;
}

const EASE_APPLE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const TemplateCarousel: React.FC<TemplateCarouselProps> = ({
  templates,
  activeTemplateId,
  photo,
  onSelectTemplate,
  onSeeAll,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const { pickNextShuffle } = useSmartShuffle(templates, photo, activeTemplateId);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const scrollRafRef = useRef<number | null>(null);
  const dragState = useRef<{ isDown: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    isDown: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const cancelAutoScroll = () => {
    if (scrollRafRef.current !== null) {
      cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }
  };

  // Smoothly center the active template without fighting user touch/mouse gestures
  useEffect(() => {
    const scroller = scrollerRef.current;
    const el = itemRefs.current[activeTemplateId];
    if (!scroller || !el) return;

    const targetLeft = Math.max(
      0,
      Math.min(
        scroller.scrollWidth - scroller.clientWidth,
        el.offsetLeft - (scroller.clientWidth - el.offsetWidth) / 2
      )
    );

    if (prefersReducedMotion) {
      scroller.scrollLeft = targetLeft;
      return;
    }

    const startLeft = scroller.scrollLeft;
    const distance = targetLeft - startLeft;
    if (Math.abs(distance) < 1) return;

    cancelAutoScroll();
    const duration = 380;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Smooth ease-out curve (no overshoot, natural deceleration)
      const eased = 1 - Math.pow(1 - t, 3.2);
      scroller.scrollLeft = startLeft + distance * eased;
      if (t < 1) {
        scrollRafRef.current = requestAnimationFrame(step);
      } else {
        scrollRafRef.current = null;
      }
    };

    scrollRafRef.current = requestAnimationFrame(step);
    return cancelAutoScroll;
  }, [activeTemplateId, prefersReducedMotion]);

  const onMouseDown = (e: React.MouseEvent) => {
    cancelAutoScroll();
    const scroller = scrollerRef.current;
    if (!scroller) return;
    dragState.current = {
      isDown: true,
      startX: e.pageX - scroller.offsetLeft,
      scrollLeft: scroller.scrollLeft,
      moved: false,
    };
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragState.current.isDown || !scrollerRef.current) return;
    const x = e.pageX - scrollerRef.current.offsetLeft;
    const walk = x - dragState.current.startX;
    if (Math.abs(walk) > 5) dragState.current.moved = true;
    scrollerRef.current.scrollLeft = dragState.current.scrollLeft - walk;
  };

  const onMouseUpOrLeave = () => {
    dragState.current.isDown = false;
  };

  return (
    <div className="bg-white border-t border-[#E6E3DC] pt-2 pb-2.5 select-none">
      <div className="px-3.5 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E68]">
            Templates
          </span>
          <button
            type="button"
            onClick={() => {
              const rec = pickNextShuffle();
              if (rec) onSelectTemplate(rec.template);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-[#F5F3EE] hover:bg-[#EAE6DC] border border-[#E6E3DC] px-2 py-0.5 text-[11px] font-medium text-[#202020] transition-colors"
            title="Pick best-fitting templates for your photo"
          >
            <Sparkles className="w-3 h-3 text-[#C83228]" />
            <span>Smart Shuffle</span>
          </button>
        </div>
        <button
          type="button"
          onClick={onSeeAll}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#202020] hover:text-[#8C9C7B] transition-colors py-0.5 px-1.5"
        >
          <span>See All</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div
        ref={scrollerRef}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUpOrLeave}
        onMouseLeave={onMouseUpOrLeave}
        onTouchStart={cancelAutoScroll}
        onWheel={cancelAutoScroll}
        className="flex items-stretch gap-2.5 px-3.5 py-0.5 overflow-x-auto snap-x snap-mandatory cursor-grab active:cursor-grabbing"
        style={{ scrollbarWidth: 'none' }}
      >
        {templates.map((tpl) => {
          const isSelected = tpl.id === activeTemplateId;
          return (
            <motion.button
              key={tpl.id}
              ref={(el) => {
                itemRefs.current[tpl.id] = el;
              }}
              type="button"
              onClick={() => {
                if (!dragState.current.moved) {
                  onSelectTemplate(tpl);
                }
              }}
              initial={false}
              animate={{
                scale: isSelected ? 1 : 0.95,
                opacity: isSelected ? 1 : 0.84,
              }}
              whileTap={prefersReducedMotion ? undefined : { scale: isSelected ? 0.98 : 0.93 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      type: 'spring',
                      stiffness: 320,
                      damping: 28,
                      mass: 0.85,
                    }
              }
              style={{ willChange: 'transform, opacity' }}
              className={`relative w-[104px] shrink-0 snap-center flex flex-col rounded-md border overflow-hidden transition-[border-color,box-shadow,background-color] duration-300 ease-out ${
                isSelected
                  ? 'border-[#8C9C7B] ring-2 ring-[#8C9C7B] bg-[#FAF9F6] shadow-[0_6px_16px_rgba(32,32,32,0.08)]'
                  : 'border-[#E6E3DC] bg-white hover:border-[#C5C0B5]'
              }`}
            >
              <motion.div
                initial={false}
                animate={{
                  filter: prefersReducedMotion || isSelected ? 'blur(0px)' : 'blur(0.6px)',
                }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 0.28, ease: EASE_APPLE }
                }
                className="h-[80px] w-full bg-[#E4E0D8] p-1.5 flex items-center justify-center border-b border-[#E6E3DC]"
              >
                <TemplatePreviewCanvas template={tpl} currentPhoto={photo} />
              </motion.div>
              <div className="px-1.5 py-1.5 text-center w-full">
                <span
                  className={`block text-[11px] leading-tight line-clamp-1 transition-colors duration-250 ${
                    isSelected ? 'font-semibold text-[#202020]' : 'font-medium text-[#6E6E68]'
                  }`}
                >
                  {tpl.name}
                </span>
              </div>
              {isSelected && (
                <motion.span
                  layoutId="carousel-active-indicator"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 380, damping: 32 }
                  }
                  className="absolute bottom-0 inset-x-4 h-[2px] rounded-full bg-[#8C9C7B]"
                />
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
