import type { TextLayer } from '../../types';

export type TextFontCategory = 'calligraphy' | 'serif' | 'sans' | 'mono';

export interface TextStudioFontDef {
  id: string;
  name: string;
  family: string;
  cssFamily: string;
  category: TextFontCategory;
  weights: number[];
  hasItalic: boolean;
  isCommercial?: boolean;
  licenseNote?: string;
  openType: {
    ligatures: boolean;
    swash: boolean;
    stylisticAlternates: boolean;
    smallCaps: boolean;
    decorativeInitial: boolean;
  };
}

export const TEXT_STUDIO_FONTS: TextStudioFontDef[] = [
  // Calligraphy
  {
    id: 'pinyon-script',
    name: 'Pinyon Script',
    family: 'Pinyon Script',
    cssFamily: '"Pinyon Script", cursive',
    category: 'calligraphy',
    weights: [400],
    hasItalic: false,
    openType: {
      ligatures: true,
      swash: true,
      stylisticAlternates: true,
      smallCaps: false,
      decorativeInitial: true,
    },
  },
  {
    id: 'great-vibes',
    name: 'Great Vibes',
    family: 'Great Vibes',
    cssFamily: '"Great Vibes", cursive',
    category: 'calligraphy',
    weights: [400],
    hasItalic: false,
    openType: {
      ligatures: true,
      swash: true,
      stylisticAlternates: true,
      smallCaps: false,
      decorativeInitial: true,
    },
  },
  {
    id: 'allura',
    name: 'Allura',
    family: 'Allura',
    cssFamily: '"Allura", cursive',
    category: 'calligraphy',
    weights: [400],
    hasItalic: false,
    openType: {
      ligatures: true,
      swash: false,
      stylisticAlternates: true,
      smallCaps: false,
      decorativeInitial: true,
    },
  },
  {
    id: 'monsieur-la-doulaise',
    name: 'Monsieur La Doulaise',
    family: 'Monsieur La Doulaise',
    cssFamily: '"Monsieur La Doulaise", cursive',
    category: 'calligraphy',
    weights: [400],
    hasItalic: false,
    openType: {
      ligatures: true,
      swash: true,
      stylisticAlternates: true,
      smallCaps: false,
      decorativeInitial: true,
    },
  },
  {
    id: 'italianno',
    name: 'Italianno',
    family: 'Italianno',
    cssFamily: '"Italianno", cursive',
    category: 'calligraphy',
    weights: [400],
    hasItalic: false,
    openType: {
      ligatures: true,
      swash: false,
      stylisticAlternates: false,
      smallCaps: false,
      decorativeInitial: true,
    },
  },
  {
    id: 'bickham-script-pro',
    name: 'Bickham Script Pro (Licensed)',
    family: 'Bickham Script Pro',
    cssFamily: '"Bickham Script Pro"',
    category: 'calligraphy',
    weights: [400],
    hasItalic: false,
    isCommercial: true,
    licenseNote: 'Commercial font — load your licensed .woff2 / .otf / .ttf file to use.',
    openType: {
      ligatures: true,
      swash: true,
      stylisticAlternates: true,
      smallCaps: false,
      decorativeInitial: true,
    },
  },

  // Editorial Serif
  {
    id: 'bodoni-moda',
    name: 'Bodoni Moda',
    family: 'Bodoni Moda',
    cssFamily: '"Bodoni Moda", Georgia, serif',
    category: 'serif',
    weights: [400, 600],
    hasItalic: true,
    openType: {
      ligatures: true,
      swash: false,
      stylisticAlternates: true,
      smallCaps: true,
      decorativeInitial: true,
    },
  },
  {
    id: 'cormorant-garamond',
    name: 'Cormorant Garamond',
    family: 'Cormorant Garamond',
    cssFamily: '"Cormorant Garamond", Georgia, serif',
    category: 'serif',
    weights: [400, 600],
    hasItalic: true,
    openType: {
      ligatures: true,
      swash: true,
      stylisticAlternates: true,
      smallCaps: true,
      decorativeInitial: true,
    },
  },
  {
    id: 'playfair-display',
    name: 'Playfair Display',
    family: 'Playfair Display',
    cssFamily: '"Playfair Display", Georgia, serif',
    category: 'serif',
    weights: [400, 600],
    hasItalic: true,
    openType: {
      ligatures: true,
      swash: false,
      stylisticAlternates: false,
      smallCaps: true,
      decorativeInitial: true,
    },
  },
  {
    id: 'instrument-serif',
    name: 'Instrument Serif',
    family: 'Instrument Serif',
    cssFamily: '"Instrument Serif", Georgia, serif',
    category: 'serif',
    weights: [400],
    hasItalic: true,
    openType: {
      ligatures: true,
      swash: false,
      stylisticAlternates: false,
      smallCaps: false,
      decorativeInitial: true,
    },
  },
  {
    id: 'dm-serif-display',
    name: 'DM Serif Display',
    family: 'DM Serif Display',
    cssFamily: '"DM Serif Display", Georgia, serif',
    category: 'serif',
    weights: [400],
    hasItalic: true,
    openType: {
      ligatures: true,
      swash: false,
      stylisticAlternates: false,
      smallCaps: false,
      decorativeInitial: true,
    },
  },

  // Modern Sans
  {
    id: 'dm-sans',
    name: 'DM Sans',
    family: 'DM Sans',
    cssFamily: '"DM Sans", sans-serif',
    category: 'sans',
    weights: [400, 500],
    hasItalic: false,
    openType: {
      ligatures: false,
      swash: false,
      stylisticAlternates: false,
      smallCaps: false,
      decorativeInitial: false,
    },
  },
  {
    id: 'inter',
    name: 'Inter',
    family: 'Inter',
    cssFamily: '"Inter", sans-serif',
    category: 'sans',
    weights: [300, 400, 500, 600],
    hasItalic: false,
    openType: {
      ligatures: true,
      swash: false,
      stylisticAlternates: true,
      smallCaps: false,
      decorativeInitial: false,
    },
  },
  {
    id: 'manrope',
    name: 'Manrope',
    family: 'Manrope',
    cssFamily: '"Manrope", sans-serif',
    category: 'sans',
    weights: [400, 500, 600],
    hasItalic: false,
    openType: {
      ligatures: true,
      swash: false,
      stylisticAlternates: false,
      smallCaps: false,
      decorativeInitial: false,
    },
  },
  {
    id: 'plus-jakarta-sans',
    name: 'Plus Jakarta Sans',
    family: 'Plus Jakarta Sans',
    cssFamily: '"Plus Jakarta Sans", sans-serif',
    category: 'sans',
    weights: [400, 500, 600],
    hasItalic: false,
    openType: {
      ligatures: true,
      swash: false,
      stylisticAlternates: false,
      smallCaps: false,
      decorativeInitial: false,
    },
  },
  {
    id: 'montserrat',
    name: 'Montserrat',
    family: 'Montserrat',
    cssFamily: '"Montserrat", sans-serif',
    category: 'sans',
    weights: [300, 400, 500, 600],
    hasItalic: false,
    openType: {
      ligatures: false,
      swash: false,
      stylisticAlternates: false,
      smallCaps: false,
      decorativeInitial: false,
    },
  },

  // Technical / Mono
  {
    id: 'ibm-plex-mono',
    name: 'IBM Plex Mono',
    family: 'IBM Plex Mono',
    cssFamily: '"IBM Plex Mono", monospace',
    category: 'mono',
    weights: [400, 500],
    hasItalic: false,
    openType: {
      ligatures: false,
      swash: false,
      stylisticAlternates: false,
      smallCaps: false,
      decorativeInitial: false,
    },
  },
  {
    id: 'jetbrains-mono',
    name: 'JetBrains Mono',
    family: 'JetBrains Mono',
    cssFamily: '"JetBrains Mono", monospace',
    category: 'mono',
    weights: [400, 500],
    hasItalic: false,
    openType: {
      ligatures: true,
      swash: false,
      stylisticAlternates: false,
      smallCaps: false,
      decorativeInitial: false,
    },
  },
  {
    id: 'space-mono',
    name: 'Space Mono',
    family: 'Space Mono',
    cssFamily: '"Space Mono", monospace',
    category: 'mono',
    weights: [400, 700],
    hasItalic: false,
    openType: {
      ligatures: false,
      swash: false,
      stylisticAlternates: false,
      smallCaps: false,
      decorativeInitial: false,
    },
  },
];

export const TEXT_FONT_MAP = new Map<string, TextStudioFontDef>(
  TEXT_STUDIO_FONTS.map((f) => [f.id, f])
);

const loadedCommercialFonts = new Set<string>();

export function isFontAvailable(fontId: string): boolean {
  const def = TEXT_FONT_MAP.get(fontId);
  if (!def) return false;
  if (!def.isCommercial) return true;
  if (loadedCommercialFonts.has(fontId)) return true;
  if (typeof document !== 'undefined' && 'fonts' in document) {
    return document.fonts.check(`400 16px "${def.family}"`);
  }
  return false;
}

export async function loadLicensedFontFile(
  fontId: string,
  file: File
): Promise<{ ok: boolean; error?: string }> {
  const def = TEXT_FONT_MAP.get(fontId);
  if (!def) return { ok: false, error: 'Unknown font slot.' };

  const ext = file.name.toLowerCase();
  if (!/\.(woff2?|otf|ttf)$/.test(ext)) {
    return { ok: false, error: 'Please upload a valid .woff2, .woff, .otf, or .ttf font file.' };
  }

  try {
    const buffer = await file.arrayBuffer();
    const face = new FontFace(def.family, buffer, {
      weight: '400',
      style: 'normal',
    });
    const loaded = await face.load();
    document.fonts.add(loaded);
    loadedCommercialFonts.add(fontId);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to parse font file.',
    };
  }
}

export async function ensureTextLayerFontsLoaded(layers: TextLayer[] = []): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document) || layers.length === 0) {
    return;
  }
  const tasks: Promise<unknown>[] = [];
  for (const layer of layers) {
    const def = TEXT_FONT_MAP.get(layer.fontId);
    if (!def) continue;
    if (def.isCommercial && !isFontAvailable(def.id)) continue;
    const style = layer.italic && def.hasItalic ? 'italic' : 'normal';
    const weight = def.weights.includes(layer.fontWeight) ? layer.fontWeight : def.weights[0];
    tasks.push(document.fonts.load(`${style} ${weight} 24px "${def.family}"`));
  }
  await Promise.allSettled(tasks);
  await document.fonts.ready;
}
