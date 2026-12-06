import type { ExifMetadata, TemplateConfig } from '../../types';
import type { ExtractedPhotoPalette } from '../color/colorExtractor.ts';

export interface SmartShuffleRecommendation {
  template: TemplateConfig;
  score: number;
  reason: string;
}

export function recommendTemplatesForPhoto(
  templates: TemplateConfig[],
  options: {
    width: number;
    height: number;
    exif: ExifMetadata;
    palette?: ExtractedPhotoPalette | null;
    limit?: number;
  }
): SmartShuffleRecommendation[] {
  const { width, height, exif, palette, limit = 4 } = options;
  const ratio = width > 0 && height > 0 ? width / height : 1;
  const isWide = ratio >= 1.55;
  const isLandscape = ratio >= 1.18;
  const isPortrait = ratio <= 0.86;
  const isSquare = ratio > 0.86 && ratio < 1.18;

  const isDark = (palette?.averageLuminance ?? 0.5) < 0.36;
  const isVibrant = (palette?.averageSaturation ?? 0.3) > 0.34;
  const isMonochrome = (palette?.averageSaturation ?? 0.3) < 0.1;

  const cameraCombined = `${exif.cameraMake ?? ''} ${exif.cameraModel ?? ''}`.toLowerCase();
  const hasGps = Boolean(exif.gps);
  const missingExif = !exif.hasExif;

  const scored: SmartShuffleRecommendation[] = templates
    .filter((t) => t.tier !== 'classic') // Prefer 25-template studio catalog for Smart Shuffle
    .map((tpl) => {
      let score = tpl.tier === 'flagship' ? 14 : 8;
      let reason = tpl.personality ?? 'Balanced frame';

      // Aspect-ratio affinity
      if (isWide && (tpl.bestFor === 'wide' || tpl.bestFor === 'landscape')) {
        score += 30;
        reason =
          tpl.frame.layout === 'side-rail-plaque' || tpl.frame.layout === 'aperture-monograph'
            ? 'Side-rail layout preserves wide framing'
            : 'Wide cinema proportions fit landscape';
      } else if (isLandscape && tpl.bestFor === 'landscape') {
        score += 24;
        reason = 'Engineered for horizontal 3:2 frames';
      } else if (isPortrait && tpl.bestFor === 'portrait') {
        score += 22;
        reason = 'Optical bottom-weight suits portrait work';
      } else if (isSquare && tpl.bestFor === 'square') {
        score += 26;
        reason = 'Built around 1:1 / 6×6 medium-format balance';
      } else if (tpl.bestFor === 'any') {
        score += 12;
      }

      // Penalty so wide shots don't default to cramped narrow vertical cards
      if (isWide && tpl.frame.aspectRatio === '4:5' && tpl.frame.layout === 'mack-silence') {
        score -= 8;
      }

      // Luminance / Darkroom mood matching
      if (isDark) {
        if (
          tpl.bestFor === 'night' ||
          tpl.frame.layout === 'nocturne-800t' ||
          tpl.frame.layout === 'anamorphic-slate' ||
          tpl.frame.layout === 'lens-barrel-spec'
        ) {
          score += 26;
          reason = 'Dark obsidian ground elevates night highlights';
        }
      } else if (isMonochrome) {
        if (
          tpl.frame.layout === 'darkroom-silver-print' ||
          tpl.frame.layout === 'washi-hanko' ||
          tpl.frame.layout === 'steidl-diary' ||
          tpl.frame.layout === 'street-28mm-snap'
        ) {
          score += 24;
          reason = 'Archival silver contrast ideal for monochrome';
        }
      } else if (isVibrant && tpl.frame.layout === 'chroma-strip') {
        score += 25;
        reason = 'Auto-extracted 5-swatch palette shines here';
      }

      // EXIF / camera affinity
      if (hasGps && tpl.frame.layout === 'geo-telemetry') {
        score += 34;
        reason = 'GPS coordinates detected for telemetry bar';
      }
      if (missingExif) {
        if (
          tpl.frame.layout === 'cereal-whisper' ||
          tpl.frame.layout === 'mack-silence' ||
          tpl.frame.layout === 'washi-hanko' ||
          tpl.frame.layout === 'quartz-94-imprint'
        ) {
          score += 22;
          reason = 'Graceful editorial poise without heavy specs';
        }
      }

      if (cameraCombined.includes('hasselblad') && tpl.frame.layout === 'gothenburg-studio') {
        score += 20;
        reason = 'Medium-format Scandinavian monograph fit';
      }
      if (cameraCombined.includes('leica') && tpl.frame.layout === 'wetzlar-mat') {
        score += 20;
        reason = 'Museum-grade Swiss gallery pairing';
      }
      if (cameraCombined.includes('ricoh') && tpl.frame.layout === 'street-28mm-snap') {
        score += 22;
        reason = 'Street pocket-camera snap aesthetic';
      }
      if (cameraCombined.includes('fuji') && tpl.frame.layout === 'lightbox-slide-mount') {
        score += 18;
        reason = 'Classic reversal transparency slide aesthetic';
      }

      return { template: tpl, score, reason };
    });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}
