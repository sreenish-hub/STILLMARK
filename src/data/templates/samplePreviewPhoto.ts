import type { ExifMetadata } from '../../types';

export const SAMPLE_PREVIEW_EXIF: ExifMetadata = {
  hasExif: true,
  cameraMake: 'FUJIFILM',
  cameraModel: 'X-T5',
  lensMake: 'FUJIFILM',
  lensModel: 'XF 35mm F2 R WR',
  aperture: 'f/2.0',
  shutterSpeed: '1/2000s',
  iso: 'ISO 80',
  exposureCompensation: '0 EV',
  exposureMode: 'Auto',
  meteringMode: 'Multi-segment',
  whiteBalance: 'Auto',
  flash: 'No Flash',
  focalLength: '35mm',
  focalLength35mm: '53mm',
  width: 1200,
  height: 1500,
  orientation: 1,
  dateTaken: '2024.05.08',
  gps: null,
  rawTags: {},
};

let cachedSamplePromise: Promise<HTMLImageElement> | null = null;

/**
 * Generates a realistic, atmospheric golden-hour landscape & architecture sample photograph
 * locally as an HTMLImageElement so template previews render real photographic compositions.
 */
export function getSamplePreviewImage(): Promise<HTMLImageElement> {
  if (cachedSamplePromise) return cachedSamplePromise;

  cachedSamplePromise = new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1125;
    const ctx = canvas.getContext('2d');

    if (ctx) {
      // Warm golden-hour sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, 740);
      sky.addColorStop(0, '#4E6B85');
      sky.addColorStop(0.45, '#B69A81');
      sky.addColorStop(0.85, '#E4BA8B');
      sky.addColorStop(1, '#F2D7B3');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 900, 1125);

      // Soft sun glow
      const sun = ctx.createRadialGradient(540, 420, 12, 540, 420, 320);
      sun.addColorStop(0, 'rgba(255, 250, 232, 0.95)');
      sun.addColorStop(0.25, 'rgba(255, 224, 175, 0.55)');
      sun.addColorStop(1, 'rgba(255, 224, 175, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, 900, 1125);

      // Distant mountain ridge
      ctx.fillStyle = '#5D6163';
      ctx.beginPath();
      ctx.moveTo(0, 650);
      ctx.quadraticCurveTo(210, 560, 430, 620);
      ctx.quadraticCurveTo(660, 680, 900, 580);
      ctx.lineTo(900, 1125);
      ctx.lineTo(0, 1125);
      ctx.closePath();
      ctx.fill();

      // Water / horizon reflection
      const water = ctx.createLinearGradient(0, 680, 0, 960);
      water.addColorStop(0, '#3C4A52');
      water.addColorStop(1, '#1E2528');
      ctx.fillStyle = water;
      ctx.fillRect(0, 680, 900, 445);

      // Sun shimmer on water
      for (let i = 0; i < 28; i++) {
        const y = 700 + i * 11;
        const w = 130 - i * 2.5 + ((i * 19) % 35);
        ctx.fillStyle = `rgba(252, 226, 184, ${0.42 - i * 0.012})`;
        ctx.fillRect(540 - w / 2 + ((i * 7) % 16) - 8, y, w, 3.5);
      }

      // Foreground silhouette foliage / framing trees
      ctx.fillStyle = '#181D16';
      ctx.beginPath();
      ctx.moveTo(0, 1125);
      ctx.lineTo(0, 790);
      ctx.quadraticCurveTo(180, 740, 320, 860);
      ctx.quadraticCurveTo(470, 980, 620, 910);
      ctx.quadraticCurveTo(780, 840, 900, 920);
      ctx.lineTo(900, 1125);
      ctx.closePath();
      ctx.fill();

      // Architectural / tree trunk framing element on right
      ctx.fillStyle = '#141712';
      ctx.beginPath();
      ctx.moveTo(730, 0);
      ctx.lineTo(820, 0);
      ctx.lineTo(760, 1125);
      ctx.lineTo(650, 1125);
      ctx.closePath();
      ctx.fill();
    }

    const img = new Image();
    img.onload = () => resolve(img);
    img.src = canvas.toDataURL('image/jpeg', 0.9);
  });

  return cachedSamplePromise;
}
