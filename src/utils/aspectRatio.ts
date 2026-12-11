import type { AspectRatioPreset } from '../types';

export interface AspectRatioPresetMeta {
  id: AspectRatioPreset;
  code: string;
  label: string;
  previewW: number;
  previewH: number;
}

export const CUSTOM_RATIO_MIN = 1;
export const CUSTOM_RATIO_MAX = 10000;
export const DEFAULT_CUSTOM_WIDTH = 1600;
export const DEFAULT_CUSTOM_HEIGHT = 1200;

export const ASPECT_RATIO_PRESETS: AspectRatioPresetMeta[] = [
  { id: '1:1', code: '1:1', label: 'Square', previewW: 16, previewH: 16 },
  { id: '4:5', code: '4:5', label: 'Instagram Portrait', previewW: 14, previewH: 17.5 },
  { id: '3:4', code: '3:4', label: 'Portrait', previewW: 13.5, previewH: 18 },
  { id: '2:3', code: '2:3', label: 'Photography Portrait', previewW: 12, previewH: 18 },
  { id: '9:16', code: '9:16', label: 'Story / Vertical', previewW: 10, previewH: 18 },
  { id: '3:2', code: '3:2', label: 'Landscape', previewW: 18, previewH: 12 },
  { id: '4:3', code: '4:3', label: 'Classic Landscape', previewW: 18, previewH: 13.5 },
  { id: '16:9', code: '16:9', label: 'Widescreen', previewW: 20, previewH: 11.25 },
  { id: 'original', code: 'Original', label: 'Original Photo Ratio', previewW: 17, previewH: 13 },
  { id: 'custom', code: 'Custom', label: 'Custom Ratio', previewW: 16, previewH: 12 },
];

const VALID_PRESET_SET = new Set<AspectRatioPreset>([
  'original',
  '1:1',
  '4:5',
  '3:4',
  '2:3',
  '9:16',
  '3:2',
  '4:3',
  '5:4',
  '16:9',
  'custom',
]);

export function sanitizeAspectRatioPreset(value: unknown): AspectRatioPreset {
  if (typeof value === 'string' && VALID_PRESET_SET.has(value as AspectRatioPreset)) {
    return value as AspectRatioPreset;
  }
  return 'original';
}

export function validateCustomRatioDimensions(
  rawWidth: number | string,
  rawHeight: number | string
): {
  valid: boolean;
  width: number;
  height: number;
  error: string | null;
} {
  const w = typeof rawWidth === 'number' ? rawWidth : Number(rawWidth);
  const h = typeof rawHeight === 'number' ? rawHeight : Number(rawHeight);

  if (!Number.isFinite(w) || !Number.isFinite(h)) {
    return {
      valid: false,
      width: DEFAULT_CUSTOM_WIDTH,
      height: DEFAULT_CUSTOM_HEIGHT,
      error: 'Enter valid numeric width and height values.',
    };
  }

  if (w < CUSTOM_RATIO_MIN || h < CUSTOM_RATIO_MIN) {
    return {
      valid: false,
      width: Math.max(CUSTOM_RATIO_MIN, Math.round(w) || DEFAULT_CUSTOM_WIDTH),
      height: Math.max(CUSTOM_RATIO_MIN, Math.round(h) || DEFAULT_CUSTOM_HEIGHT),
      error: 'Custom ratio width and height must be positive numbers (at least 1).',
    };
  }

  if (w > CUSTOM_RATIO_MAX || h > CUSTOM_RATIO_MAX) {
    return {
      valid: false,
      width: Math.min(CUSTOM_RATIO_MAX, Math.round(w)),
      height: Math.min(CUSTOM_RATIO_MAX, Math.round(h)),
      error: `Custom ratio values cannot exceed ${CUSTOM_RATIO_MAX.toLocaleString()}.`,
    };
  }

  const ratio = w / h;
  if (ratio > 20 || ratio < 1 / 20) {
    return {
      valid: false,
      width: Math.round(w),
      height: Math.round(h),
      error: 'Custom aspect ratio is too extreme (keep within 1:20 to 20:1).',
    };
  }

  return {
    valid: true,
    width: Math.round(w * 100) / 100,
    height: Math.round(h * 100) / 100,
    error: null,
  };
}

export function getAspectRatioNumericValue(
  preset: AspectRatioPreset,
  photoW: number,
  photoH: number,
  customW = DEFAULT_CUSTOM_WIDTH,
  customH = DEFAULT_CUSTOM_HEIGHT
): number {
  switch (preset) {
    case '1:1':
      return 1;
    case '4:5':
      return 4 / 5;
    case '3:4':
      return 3 / 4;
    case '2:3':
      return 2 / 3;
    case '9:16':
      return 9 / 16;
    case '3:2':
      return 3 / 2;
    case '4:3':
      return 4 / 3;
    case '5:4':
      return 5 / 4;
    case '16:9':
      return 16 / 9;
    case 'custom': {
      const checked = validateCustomRatioDimensions(customW, customH);
      return checked.valid ? checked.width / checked.height : DEFAULT_CUSTOM_WIDTH / DEFAULT_CUSTOM_HEIGHT;
    }
    case 'original':
    default:
      return photoW > 0 && photoH > 0 ? photoW / photoH : 4 / 3;
  }
}

export function formatAspectRatioSummary(
  preset: AspectRatioPreset,
  customW = DEFAULT_CUSTOM_WIDTH,
  customH = DEFAULT_CUSTOM_HEIGHT
): string {
  if (preset === '5:4') return '5:4 · Large Format';
  if (preset === 'custom') return `Custom (${customW}:${customH})`;
  const found = ASPECT_RATIO_PRESETS.find((item) => item.id === preset);
  return found ? `${found.code} · ${found.label}` : 'Original Photo Ratio';
}
