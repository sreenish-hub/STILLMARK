import React, { memo, useEffect, useRef, useState } from 'react';
import { getBrandSvgImage } from '../../data/brands/cameraBrands';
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
  className = 'max-h-full max-w-full w-auto h-auto object-contain shadow-sm',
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

  // Lazy-observe visibility so off-screen templates don't block main thread on mount
  useEffect(() => {
    const cached = thumbnailDataUrlCache.get(cacheKey);
    if (cached) {
      setThumbUrl(cached);
      setIsVisible(true);
      return;
    }

    setThumbUrl(null);
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '180px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [cacheKey]);

  useEffect(() => {
    if (!isVisible || thumbUrl) return;
    let cancelled = false;

    const generate = async () => {
      const img = currentPhoto
        ? await getCachedPhotoImage(currentPhoto.objectUrl)
        : await getSamplePreviewImage();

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

      if (cancelled) return;

      const offscreen = document.createElement('canvas');
      renderComposition({
        canvas: offscreen,
        image: img,
        brandLogoImage,
        exif,
        state: previewState,
        targetBaseWidth: 360,
      });

      const dataUrl = offscreen.toDataURL('image/webp', 0.84);
      offscreen.width = 0;
      offscreen.height = 0;

      if (!cancelled) {
        thumbnailDataUrlCache.set(cacheKey, dataUrl);
        setThumbUrl(dataUrl);
      }
    };

    generate().catch(() => {
      // Ignore transient decode errors
    });

    return () => {
      cancelled = true;
    };
  }, [isVisible, thumbUrl, template, currentPhoto, cacheKey]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-center"
    >
      {thumbUrl ? (
        <img
          src={thumbUrl}
          alt={`${template.name} preview`}
          loading="lazy"
          decoding="async"
          className={className}
        />
      ) : (
        <div
          aria-hidden="true"
          className="w-20 h-24 rounded bg-[#D5D0C6]/60 animate-pulse"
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
