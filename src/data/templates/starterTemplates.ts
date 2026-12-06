import { BRAND } from '../../config/brand.ts';
import { CURATED_25_TEMPLATES } from './new25Templates.ts';
import { ORIGINAL_STARTER_TEMPLATES } from './originalTemplates.ts';
import { TYPOGRAPHY_EDITORIAL_TEMPLATES } from './typographyTemplates.ts';
import {
  TEXT_STUDIO_PRESETS,
  instantiatePresetLayers,
} from '../fonts/textStudioPresets.ts';
import type {
  AppSettings,
  EditorState,
  MetadataFieldConfig,
  MetadataFieldKey,
  PhotographerIdentityPreset,
  TemplateConfig,
  TextLayer,
  WatermarkSettings,
} from '../../types';

export const DEFAULT_FIELD_LABELS: Record<MetadataFieldKey, string> = {
  camera: 'Camera',
  lens: 'Lens',
  aperture: 'Aperture',
  shutterSpeed: 'Shutter',
  iso: 'ISO',
  focalLength: 'Focal',
  exposureCompensation: 'EV',
  dateTaken: 'Date',
  dimensions: 'Size',
  location: 'Location',
  filmStock: 'Film Stock',
  customNote: 'Note',
};

export const ALL_METADATA_KEYS: MetadataFieldKey[] = [
  'camera',
  'lens',
  'aperture',
  'shutterSpeed',
  'iso',
  'focalLength',
  'exposureCompensation',
  'dateTaken',
  'dimensions',
  'location',
  'filmStock',
  'customNote',
];

export const DEFAULT_WATERMARK: WatermarkSettings = {
  enabled: false,
  mode: 'text',
  text: '© STILLMARK',
  logoDataUrl: null,
  position: 'bottom-right',
  customX: 85,
  customY: 88,
  fontFamily: 'mono',
  fontSize: 16,
  autoContrast: true,
  color: '#FFFFFF',
  opacity: 0.75,
  letterSpacing: 2,
  rotation: 0,
  scale: 1,
  repeatPattern: false,
  patternGap: 140,
};

const BASE_FRAME_DEFAULTS = {
  customWidth: 1600,
  customHeight: 1200,
  brandDisplayMode: 'logo' as const,
  logoSize: 1,
  logoAlignment: 'center' as const,
};

export const LEGACY_TEMPLATE_ID_MAP: Record<string, string> = {
  'style-classic-footer': 'tpl-01-wetzlar-mat',
  'style-minimal-editorial': 'tpl-02-cereal-whisper',
  'style-cinematic-caption': 'tpl-11-anamorphic-239-slate',
  'style-technical-strip': 'tpl-21-lens-barrel-spec',
  'style-side-panel': 'tpl-03-aperture-monograph',
  'ref-fuji-shadow': 'tpl-04-gothenburg-studio',
  'social-story': 'tpl-13-frosted-glass-capsule',
  'social-square': 'tpl-04-gothenburg-studio',
  'creative-polaroid': 'tpl-27-instant-polaroid',
  'ref-sony-ambient-blur': 'tpl-13-frosted-glass-capsule',
  'minimal-noir': 'tpl-12-800t-nocturne-halation',
  'ref-fuji-side-table': 'tpl-23-side-rail-plaque',
  'ref-leica-bar': 'tpl-01-wetzlar-mat',
  'ref-nikon-dual-strip': 'tpl-22-geo-telemetry-overview',
  'ref-alpha-split': 'tpl-01-wetzlar-mat',
  'ref-alpha-left-badge': 'tpl-01-wetzlar-mat',
  'creative-film-strip': 'tpl-07-35mm-rebate-dx',
  // Deleted Typography & Editorial templates gracefully map to surviving editorial frames
  'tpl-typo-01-poetic-frames': 'tpl-typo-04-editorial-stories',
  'tpl-typo-02-romantic-calligraphy': 'tpl-typo-06-vintage-letters',
  'tpl-typo-03-cinema-title': 'tpl-typo-04-editorial-stories',
  'tpl-typo-05-art-house-poster': 'tpl-typo-04-editorial-stories',
  'tpl-typo-07-quiet-poetry': 'tpl-typo-06-vintage-letters',
  'tpl-typo-08-film-credits': 'tpl-typo-04-editorial-stories',
};

export function resolveTemplateId(id: string): string {
  // All active original, curated & typography templates resolve directly; removed/unknown IDs fall back safely.
  if (
    ORIGINAL_STARTER_TEMPLATES.some((t) => t.id === id) ||
    CURATED_25_TEMPLATES.some((t) => t.id === id) ||
    TYPOGRAPHY_EDITORIAL_TEMPLATES.some((t) => t.id === id)
  ) {
    return id;
  }
  const mapped = LEGACY_TEMPLATE_ID_MAP[id];
  if (
    mapped &&
    (ORIGINAL_STARTER_TEMPLATES.some((t) => t.id === mapped) ||
      CURATED_25_TEMPLATES.some((t) => t.id === mapped) ||
      TYPOGRAPHY_EDITORIAL_TEMPLATES.some((t) => t.id === mapped))
  ) {
    return mapped;
  }
  return ORIGINAL_STARTER_TEMPLATES[0]?.id ?? CURATED_25_TEMPLATES[0]?.id ?? id;
}

export const STARTER_TEMPLATES: TemplateConfig[] = [
  ...ORIGINAL_STARTER_TEMPLATES,
  ...CURATED_25_TEMPLATES,
  ...TYPOGRAPHY_EDITORIAL_TEMPLATES,
].map((tpl, index) => ({
  ...tpl,
  templateNumber: String(index + 1).padStart(3, '0'),
}));

export {
  CURATED_25_TEMPLATES,
  ORIGINAL_STARTER_TEMPLATES,
  TYPOGRAPHY_EDITORIAL_TEMPLATES,
};

export function buildMetadataFields(
  visibleKeys: MetadataFieldKey[],
  preserveCustomValues?: MetadataFieldConfig[]
): MetadataFieldConfig[] {
  const customMap = new Map<MetadataFieldKey, string>();
  if (preserveCustomValues) {
    for (const item of preserveCustomValues) {
      if (item.customValue && item.customValue.trim()) {
        customMap.set(item.key, item.customValue);
      }
    }
  }

  const visibleSet = new Set(visibleKeys);
  const ordered: MetadataFieldConfig[] = [];

  for (const key of visibleKeys) {
    ordered.push({
      key,
      label: DEFAULT_FIELD_LABELS[key],
      visible: true,
      customValue: customMap.get(key),
    });
  }

  for (const key of ALL_METADATA_KEYS) {
    if (!visibleSet.has(key)) {
      ordered.push({
        key,
        label: DEFAULT_FIELD_LABELS[key],
        visible: false,
        customValue: customMap.get(key),
      });
    }
  }

  return ordered;
}

export function createEditorStateFromTemplate(
  template: TemplateConfig,
  appSettings?: AppSettings,
  savedWatermark?: WatermarkSettings | null,
  preserveWatermark?: WatermarkSettings,
  preserveIdentity?: Partial<PhotographerIdentityPreset>,
  preserveFields?: MetadataFieldConfig[],
  preserveTextLayers?: TextLayer[],
  preserveTypographyCache?: Record<string, TextLayer[]>,
  preserveShowUniversal?: boolean
): EditorState {
  // Template-scoped typography layers: restore cached edits for this template, or instantiate defaults
  let templateTextLayers: TextLayer[] | undefined;
  const cachedForTpl = preserveTypographyCache?.[template.id];
  if (cachedForTpl && cachedForTpl.length > 0) {
    templateTextLayers = cachedForTpl;
  } else if (template.defaultTextLayers && template.defaultTextLayers.length > 0) {
    templateTextLayers = instantiatePresetLayers({
      id: template.id,
      name: template.name,
      subtitle: '',
      layers: template.defaultTextLayers,
    });
  } else if (template.frame.layout === 'quiet-kind-of-green') {
    templateTextLayers = instantiatePresetLayers(TEXT_STUDIO_PRESETS[0]);
  }

  return {
    templateId: template.id,
    photo: {
      fitMode: template.photoFitMode ?? 'contain',
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
      flipH: false,
      flipV: false,
    },
    frame: {
      ...BASE_FRAME_DEFAULTS,
      backgroundType: template.frame.backgroundTexture === 'blur-backdrop' ? 'blur' : 'solid',
      gradientColor1: '#F5F3EE',
      gradientColor2: '#D6B99A',
      gradientAngle: 135,
      darkModeSafeMatte: preserveIdentity?.darkModeSafeMatte ?? template.frame.darkModeSafeMatte ?? false,
      ...template.frame,
    },
    metadata: {
      fontFamily: template.metadata.fontFamily,
      fontVariant: template.metadata.fontVariant,
      fontSize: template.metadata.fontSize,
      autoContrast: true,
      textColor: template.metadata.textColor,
      secondaryTextColor: template.metadata.secondaryTextColor,
      textOpacity: 1,
      alignment: template.metadata.alignment,
      letterSpacing: template.metadata.letterSpacing,
      lineSpacing: template.metadata.lineSpacing,
      showLabels: template.metadata.showLabels,
      showCameraBadge: template.metadata.showCameraBadge,
      includeLocation: template.metadata.includeLocation,
      focalLengthMode: preserveIdentity?.focalLengthMode ?? template.metadata.focalLengthMode ?? 'physical',
      photographerName:
        preserveIdentity?.photographerName !== undefined
          ? preserveIdentity.photographerName
          : appSettings?.defaultPhotographerName !== undefined
          ? appSettings.defaultPhotographerName
          : BRAND.defaultPhotographerName,
      secondaryCredit: preserveIdentity?.secondaryCredit ?? template.metadata.secondaryCredit ?? '',
      showPhotographerCredit: true,
      signatureFontFamily: template.metadata.fontFamily,
      signatureFontSize: template.metadata.fontSize,
      signatureFontWeight: 'medium',
      signatureColor: '',
      signatureAlignment: 'auto',
      locationLabel:
        preserveIdentity?.locationLabel?.trim()
          ? preserveIdentity.locationLabel
          : template.metadata.locationLabel ?? '',
      filmStock:
        preserveIdentity?.filmStock?.trim()
          ? preserveIdentity.filmStock
          : template.metadata.filmStock ?? '',
      plateNumber: template.metadata.plateNumber ?? '',
      monogram:
        preserveIdentity?.monogram?.trim()
          ? preserveIdentity.monogram
          : template.metadata.monogram ?? 'SM',
      hankoText:
        preserveIdentity?.hankoText?.trim()
          ? preserveIdentity.hankoText
          : template.metadata.hankoText ?? '静印',
      kelvinNote: template.metadata.kelvinNote ?? '',
      editorialOverlay: {
        heading: 'A moment in stillness',
        paragraph: 'Some moments deserve to be remembered.',
        position: 'auto',
        alignment: 'left',
        headingSize: 48,
        paragraphSize: 14,
      },
      fields: buildMetadataFields(template.metadata.visibleKeys, preserveFields),
    },
    watermark: preserveWatermark
      ? { ...preserveWatermark }
      : savedWatermark
      ? { ...savedWatermark }
      : { ...DEFAULT_WATERMARK },
    exportSettings: {
      format: appSettings?.defaultExportFormat ?? 'image/jpeg',
      quality: appSettings?.defaultJpegQuality ?? 0.92,
      scale: appSettings?.defaultExportScale ?? 1,
      transparentBackground: false,
      useCustomDimensions: false,
      customWidth: 2400,
      customHeight: 1800,
      filenamePrefix: BRAND.defaultExportPrefix,
      preserveExif: true,
      seamlessCarouselSlides: template.frame.layout === 'circular-aperture-seal' && Boolean(template.frame.carouselMode),
    },
    templateTextLayers,
    templateTypographyCache: preserveTypographyCache,
    textLayers: preserveTextLayers,
    showUniversalTextLayers: preserveShowUniversal ?? true,
  };
}

/**
 * Resets only the active template's frame/metadata/template-typography defaults while
 * preserving universal Text Studio layers, other templates' typography cache,
 * metadata field visibility/order preferences, and photographer identity.
 */
export function resetActiveTemplateState(
  prev: EditorState,
  template: TemplateConfig,
  appSettings?: AppSettings,
  photographerIdentity?: Partial<PhotographerIdentityPreset>
): EditorState {
  const nextCache = { ...(prev.templateTypographyCache ?? {}) };
  delete nextCache[template.id];

  const preservedFieldPrefs = prev.metadata.fields.map((f) => ({
    ...f,
    customValue: undefined,
  }));

  const next = createEditorStateFromTemplate(
    template,
    appSettings,
    null,
    prev.watermark,
    photographerIdentity,
    preservedFieldPrefs,
    prev.textLayers,
    Object.keys(nextCache).length > 0 ? nextCache : undefined,
    prev.showUniversalTextLayers
  );

  // Restore exact visibility/ordering preferences from previous metadata fields
  const prevVisMap = new Map(prev.metadata.fields.map((f) => [f.key, f.visible]));
  const prevOrderMap = new Map(prev.metadata.fields.map((f, idx) => [f.key, idx]));
  next.metadata.fields = next.metadata.fields
    .map((f) => ({
      ...f,
      visible: prevVisMap.has(f.key) ? Boolean(prevVisMap.get(f.key)) : f.visible,
    }))
    .sort(
      (a, b) =>
        (prevOrderMap.get(a.key) ?? 999) - (prevOrderMap.get(b.key) ?? 999)
    );

  return {
    ...next,
    exportSettings: prev.exportSettings,
  };
}

/**
 * Transitions editor state for a newly uploaded photograph while preserving
 * user-created universal Text Studio layers, template typography cache,
 * metadata field visibility/order preferences, and photographer identity.
 */
export function createEditorStateForNewPhoto(
  prev: EditorState,
  template: TemplateConfig,
  appSettings?: AppSettings,
  savedWatermark?: WatermarkSettings | null,
  photographerIdentity?: Partial<PhotographerIdentityPreset>
): EditorState {
  const preservedFieldPrefs = prev.metadata.fields.map((f) => ({
    ...f,
    customValue: undefined,
  }));

  const next = createEditorStateFromTemplate(
    template,
    appSettings,
    savedWatermark,
    prev.watermark,
    photographerIdentity,
    preservedFieldPrefs,
    prev.textLayers,
    prev.templateTypographyCache,
    prev.showUniversalTextLayers
  );

  const prevVisMap = new Map(prev.metadata.fields.map((f) => [f.key, f.visible]));
  const prevOrderMap = new Map(prev.metadata.fields.map((f, idx) => [f.key, idx]));
  next.metadata.fields = next.metadata.fields
    .map((f) => ({
      ...f,
      visible: prevVisMap.has(f.key) ? Boolean(prevVisMap.get(f.key)) : f.visible,
    }))
    .sort(
      (a, b) =>
        (prevOrderMap.get(a.key) ?? 999) - (prevOrderMap.get(b.key) ?? 999)
    );

  return next;
}
