export interface SemanticColors {
  primaryText: string;
  secondaryText: string;
  mutedText: string;
  dividerColor: string;
  borderColor: string;
  isDarkSurface: boolean;
}

function parseHexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return null;
}

/**
 * Computes WCAG 2.1 relative luminance (0 = pure black, 1 = pure white).
 */
export function getRelativeLuminance(hex: string): number {
  const rgb = parseHexToRgb(hex);
  if (!rgb) return 1;

  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };

  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

/**
 * Computes WCAG 2.1 contrast ratio between two HEX colors (1 to 21).
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Picks optimal readable dark or light foregrounds against a given background HEX.
 */
export function computeAutoColorsForBackground(bgHex: string): SemanticColors {
  const darkInk = '#1A1A18';
  const lightInk = '#FAF9F6';

  const contrastWithDark = getContrastRatio(darkInk, bgHex);
  const contrastWithLight = getContrastRatio(lightInk, bgHex);

  const useLightText = contrastWithLight > contrastWithDark;

  if (useLightText) {
    return {
      primaryText: '#FAF9F6',
      secondaryText: '#D2D0C8',
      mutedText: '#A8A69E',
      dividerColor: 'rgba(255, 255, 255, 0.22)',
      borderColor: 'rgba(255, 255, 255, 0.24)',
      isDarkSurface: true,
    };
  }

  return {
    primaryText: '#1A1A18',
    secondaryText: '#5C5C57',
    mutedText: '#777772',
    dividerColor: 'rgba(0, 0, 0, 0.14)',
    borderColor: 'rgba(0, 0, 0, 0.14)',
    isDarkSurface: false,
  };
}

/**
 * Resolves final semantic colors for Canvas rendering, respecting manual overrides
 * while guaranteeing readable contrast in Automatic Contrast mode.
 */
export function resolveCanvasSemanticColors(options: {
  backgroundColor: string;
  backgroundType?: 'solid' | 'gradient' | 'blur';
  gradientColor1?: string;
  gradientColor2?: string;
  hasOverlayScrim: boolean;
  autoContrast: boolean;
  manualPrimaryText: string;
  manualSecondaryText: string;
  signatureColor?: string;
}): SemanticColors & { signatureText: string } {
  const {
    backgroundColor,
    backgroundType,
    gradientColor1,
    gradientColor2,
    hasOverlayScrim,
    autoContrast,
    manualPrimaryText,
    manualSecondaryText,
    signatureColor,
  } = options;

  // Overlay scrims and blur backdrops have dark gradients behind footer text
  const effectiveBg = hasOverlayScrim
    ? '#181816'
    : backgroundType === 'gradient' && gradientColor2
    ? gradientColor2
    : backgroundType === 'gradient' && gradientColor1
    ? gradientColor1
    : backgroundColor;

  const auto = computeAutoColorsForBackground(effectiveBg);

  if (autoContrast) {
    return {
      ...auto,
      signatureText: signatureColor?.trim() || auto.primaryText,
    };
  }

  return {
    primaryText: manualPrimaryText || auto.primaryText,
    secondaryText: manualSecondaryText || auto.secondaryText,
    mutedText: manualSecondaryText || auto.mutedText,
    dividerColor: auto.dividerColor,
    borderColor: auto.borderColor,
    isDarkSurface: auto.isDarkSurface,
    signatureText: signatureColor?.trim() || manualPrimaryText || auto.primaryText,
  };
}
