import React, { memo, useEffect, useRef, useState } from 'react';
import { getBrandSvgImage } from '../../data/brands/cameraBrands';
import { ensureTextLayerFontsLoaded } from '../../data/fonts/textStudioFonts';
import { createEditorStateFromTemplate } from '../../data/templates/starterTemplates';
import {
  getSamplePreviewImage,
  SAMPLE_PREVIEW_EXIF,
} from '../../data/templates/samplePreviewPhoto';
import {
  isDarkHex,
  renderComposition,
  resolveEffectiveBrandId,
} from '../../services/canvas/canvasRenderer';
import type { LoadedPhoto, TemplateConfig } from '../../types';

interface TemplatePreviewCanvasProps {
  template: TemplateConfig;
  currentPhoto: LoadedPhoto | null;
  className?: string;
}

// Cache rendered thumbnail data URLs by (templateId + photoId) to avoid re-rendering during scroll
const thumbnailDataUrlCache = new Map<string, string>();
const loadedPhotoImageCache = new Map<string, Promise<HTMLImageElement>>();

// Bounded async render queue so 50+ thumbnails render smoothly without main-thread jank
const MAX_CONCURRENT_RENDERS = 3;
let activeRenderCount = 0;
const renderWaitQueue: Array<() => void> = [];

function enqueueRender<T>(task: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      activeRenderCount++;
      task()
        .then(resolve, reject)
        .finally(() => {
          activeRenderCount--;
          const next = renderWaitQueue.shift();
          if (next) {
            setTimeout(next, 0);
          }
        });
    };

    if (activeRenderCount < MAX_CONCURRENT_RENDERS) {
      run();
    } else {
      renderWaitQueue.push(run);
    }
  });
}

function getCachedPhotoImage(objectUrl: string): Promise<HTMLImageElement> {
  const existing = loadedPhotoImageCache.get(objectUrl);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = objectUrl;
  });
  loadedPhotoImageCache.set(objectUrl, promise);
  // Keep cache bounded
  if (loadedPhotoImageCache.size > 8) {
    const firstKey = loadedPhotoImageCache.keys().next().value;
    if (firstKey) loadedPhotoImageCache.delete(firstKey);
  }
  return promise;
}

const TemplatePreviewCanvasInner: React.FC<TemplatePreviewCanvasProps> = ({
  template,
  currentPhoto,
  className = 'w-full h-full object-contain drop-shadow-sm',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const photoKey = currentPhoto ? currentPhoto.id : 'sample';
  const cacheKey = `${template.id}:${photoKey}`;

  const [thumbUrl, setThumbUrl] = useState<string | null>(
    () => thumbnailDataUrlCache.get(cacheKey) ?? null
  );
  const [isVisible, setIsVisible] = useState<boolean>(() =>
    thumbnailDataUrlCache.has(cacheKey)
  );
  const [renderFailed, setRenderFailed] = useState(false);

  // Lazy-observe visibility with an eager fallback timer so previews never stay stuck as skeletons
  useEffect(() => {
    const cached = thumbnailDataUrlCache.get(cacheKey);
    if (cached) {
      setThumbUrl(cached);
      setIsVisible(true);
      setRenderFailed(false);
      return;
    }

    setThumbUrl(null);
    setRenderFailed(false);
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    let settled = false;
    const trigger = () => {
      if (!settled) {
        settled = true;
        setIsVisible(true);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          trigger();
          observer.disconnect();
        }
      },
      { rootMargin: '400px' }
    );
    observer.observe(el);

    const fallbackTimer = window.setTimeout(() => {
      trigger();
      observer.disconnect();
    }, 350);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, [cacheKey]);

  useEffect(() => {
    if (!isVisible || thumbUrl) return;
    let cancelled = false;

    const generate = async () => {
      await enqueueRender(async () => {
        if (cancelled) return;
        let img: HTMLImageElement;
        try {
          img = currentPhoto
            ? await getCachedPhotoImage(currentPhoto.objectUrl)
            : await getSamplePreviewImage();
        } catch {
          img = await getSamplePreviewImage();
        }

        if (cancelled) return;
        const exif = currentPhoto ? currentPhoto.exif : SAMPLE_PREVIEW_EXIF;
        const previewState = createEditorStateFromTemplate(template);

        const resolvedBrand = resolveEffectiveBrandId(
          previewState.frame.brandLogoId,
          previewState.frame.brandBadge,
          exif
        );
        const isDark =
          previewState.frame.layout === 'editorial-overlay' ||
          previewState.frame.layout === 'cinematic-caption' ||
          previewState.frame.backgroundTexture === 'blur-backdrop' ||
          isDarkHex(previewState.frame.backgroundColor);

        const brandLogoImage = resolvedBrand
          ? await getBrandSvgImage(resolvedBrand, isDark)
          : null;

        await ensureTextLayerFontsLoaded(previewState.templateTextLayers);
        if (cancelled) return;

        const offscreen = document.createElement('canvas');
        renderComposition({
          canvas: offscreen,
          image: img,
          brandLogoImage,
          exif,
          state: previewState,
          targetBaseWidth: 320,
        });

        const dataUrl = offscreen.toDataURL('image/webp', 0.84);
        offscreen.width = 0;
        offscreen.height = 0;

        if (!cancelled && dataUrl && dataUrl.length > 32) {
          thumbnailDataUrlCache.set(cacheKey, dataUrl);
          setThumbUrl(dataUrl);
        }
      });
    };

    generate().catch(() => {
      if (!cancelled) setRenderFailed(true);
    });

    return () => {
      cancelled = true;
    };
  }, [isVisible, thumbUrl, template, currentPhoto, cacheKey]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex items-center justify-center"
    >
      {thumbUrl ? (
        <img
          src={thumbUrl}
          alt={`${template.name} preview`}
          decoding="async"
          className={className}
        />
      ) : renderFailed ? (
        <div
          className="w-4/5 h-4/5 rounded border border-black/10 flex flex-col items-center justify-center p-2 text-center"
          style={{ backgroundColor: template.frame.backgroundColor }}
        >
          <span className="text-[10px] font-medium opacity-75 line-clamp-2">
            {template.name}
          </span>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="w-3/5 h-4/5 rounded bg-[#D5D0C6]/50 animate-pulse"
        />
      )}
    </div>
  );
};

export const TemplatePreviewCanvas = memo(
  TemplatePreviewCanvasInner,
  (prev, next) =>
    prev.template.id === next.template.id &&
    prev.currentPhoto?.id === next.currentPhoto?.id &&
    prev.className === next.className
);
