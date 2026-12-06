import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  extractPaletteFromImage,
  type ExtractedPhotoPalette,
} from '../services/color/colorExtractor';
import {
  getSamplePreviewImage,
  SAMPLE_PREVIEW_EXIF,
} from '../data/templates/samplePreviewPhoto';
import {
  recommendTemplatesForPhoto,
  type SmartShuffleRecommendation,
} from '../services/templates/smartShuffle';
import type { LoadedPhoto, TemplateConfig } from '../types';

export function useSmartShuffle(
  templates: TemplateConfig[],
  currentPhoto: LoadedPhoto | null,
  activeTemplateId?: string
) {
  const [palette, setPalette] = useState<ExtractedPhotoPalette | null>(null);
  const [shuffleIdx, setShuffleIdx] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const loadPalette = async () => {
      try {
        const img = currentPhoto
          ? await new Promise<HTMLImageElement>((resolve, reject) => {
              const el = new Image();
              el.onload = () => resolve(el);
              el.onerror = reject;
              el.src = currentPhoto.objectUrl;
            })
          : await getSamplePreviewImage();

        if (cancelled) return;
        const extracted = extractPaletteFromImage(
          img,
          currentPhoto ? `photo:${currentPhoto.id}` : 'sample-preview'
        );
        if (!cancelled) setPalette(extracted);
      } catch {
        // Ignore palette failure gracefully
      }
    };
    loadPalette();
    return () => {
      cancelled = true;
    };
  }, [currentPhoto]);

  const recommendations: SmartShuffleRecommendation[] = useMemo(() => {
    const w = currentPhoto?.naturalWidth ?? 900;
    const h = currentPhoto?.naturalHeight ?? 1125;
    const exif = currentPhoto?.exif ?? SAMPLE_PREVIEW_EXIF;
    return recommendTemplatesForPhoto(templates, {
      width: w,
      height: h,
      exif,
      palette,
      limit: 6,
    });
  }, [templates, currentPhoto, palette]);

  const pickNextShuffle = useCallback((): SmartShuffleRecommendation | null => {
    if (recommendations.length === 0) return null;
    let nextIdx = shuffleIdx % recommendations.length;
    if (
      activeTemplateId &&
      recommendations[nextIdx]?.template.id === activeTemplateId &&
      recommendations.length > 1
    ) {
      nextIdx = (nextIdx + 1) % recommendations.length;
    }
    setShuffleIdx(nextIdx + 1);
    return recommendations[nextIdx];
  }, [recommendations, shuffleIdx, activeTemplateId]);

  return { palette, recommendations, pickNextShuffle };
}
