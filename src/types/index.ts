import type { CameraBrandId } from '../data/brands/cameraBrands';

export type AppPage =
  | 'home'
  | 'editor'
  | 'templates'
  | 'inspector'
  | 'watermark'
  | 'projects'
  | 'settings'
  | 'whats-new';

export type TemplateCategory =
  | 'minimal-gallery'
  | 'camera-identity'
  | 'film-analog'
  | 'editorial'
  | 'travel-journal'
  | 'cinematic'
  | 'social-media'
  | 'creative-frames';

export type TemplatePersonality =
  | 'Ultra-Minimal'
  | 'Luxury Editorial'
  | 'Analog Film'
  | 'Street Photography'
  | 'Cinematic'
  | 'Contemporary'
  | 'Vintage'
  | 'Brutalist'
  | 'Japanese-Inspired Minimalism'
  | 'Technical Camera Aesthetics'
  | 'Experimental Typography'
  | 'Typography & Editorial'
  | 'Classic Archive';

export type AspectRatioPreset =
  | 'original'
  | '1:1'
  | '4:5'
  | '3:4'
  | '2:3'
  | '9:16'
  | '3:2'
  | '4:3'
  | '5:4'
  | '16:9'
  | 'custom';

export type FrameLayoutMode =
  | 'classic-footer'
  | 'minimal-editorial'
  | 'technical-strip'
  | 'side-panel'
  | 'cinematic-caption'
  | 'minimal-border'
  | 'bottom-bar'
  | 'side-column'
  | 'split-asymmetric'
  | 'polaroid'
  | 'film-strip'
  | 'contact-sheet'
  | 'editorial-overlay'
  | 'brand-centered-pipes'
  | 'alpha-center-split'
  | 'nikon-dual-strip'
  | 'leica-red-bar'
  | 'alpha-left-badge'
  | 'editorial-side-table'
  | 'wetzlar-mat'
  | 'cereal-whisper'
  | 'aperture-monograph'
  | 'gothenburg-studio'
  | 'magnum-contact-sheet'
  | 'gate-120-vnotch'
  | 'rebate-35mm-dx'
  | 'lightbox-slide-mount'
  | 'street-28mm-snap'
  | 'darkroom-silver-print'
  | 'anamorphic-slate'
  | 'nocturne-800t'
  | 'frosted-glass-pill'
  | 'chroma-strip'
  | 'quartz-94-imprint'
  | 'steidl-diary'
  | 'brutalist-proof-grid'
  | 'apartamento-zine'
  | 'washi-hanko'
  | 'mack-silence'
  | 'lens-barrel-spec'
  | 'geo-telemetry'
  | 'side-rail-plaque'
  | 'overprint-kinetic'
  | 'circular-aperture-seal'
  | 'pure-optical-mat'
  | 'instant-polaroid'
  | 'sprocket-rocket-bleed'
  | 'kodak-box-strip'
  | 'magnum-provenance'
  | 'foam-boxed-spread'
  | 'helions-colophon'
  | 'paris-staircase'
  | 'polaroid-monograph'
  | 'vsco-diptych-gallery'
  | 'quiet-kind-of-green';

export type BrandBadgeStyle =
  | 'none'
  | 'fujifilm'
  | 'sony-alpha'
  | 'sony-wordmark'
  | 'nikon'
  | 'leica'
  | 'hasselblad';

export type FontFamilyOption = 'sans' | 'serif' | 'mono';

export type MetadataFieldKey =
  | 'camera'
  | 'lens'
  | 'aperture'
  | 'shutterSpeed'
  | 'iso'
  | 'focalLength'
  | 'exposureCompensation'
  | 'dateTaken'
  | 'dimensions'
  | 'location'
  | 'filmStock'
  | 'customNote';

export interface ExifMetadata {
  hasExif: boolean;
  cameraMake: string | null;
  cameraModel: string | null;
  lensMake: string | null;
  lensModel: string | null;
  aperture: string | null;
  shutterSpeed: string | null;
  iso: string | null;
  exposureCompensation: string | null;
  exposureMode: string | null;
  meteringMode: string | null;
  whiteBalance: string | null;
  flash: string | null;
  focalLength: string | null;
  focalLength35mm: string | null;
  width: number | null;
  height: number | null;
  orientation: number | null;
  dateTaken: string | null;
  gps: {
    latitude: number;
    longitude: number;
    altitude: number | null;
  } | null;
  rawTags: Record<string, string | number | boolean>;
}

export interface MetadataFieldConfig {
  key: MetadataFieldKey;
  label: string;
  visible: boolean;
  customValue?: string;
}

export interface PhotoAdjustments {
  fitMode: 'contain' | 'cover' | 'fill-background';
  zoom: number; // 0.5 to 3
  offsetX: number; // -1 to 1
  offsetY: number; // -1 to 1
  rotation: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
}

export interface FrameSettings {
  layout: FrameLayoutMode;
  aspectRatio: AspectRatioPreset;
  customWidth: number;
  customHeight: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  borderThickness: number;
  borderColor: string;
  borderRadius: number;
  backgroundColor: string;
  backgroundType?: 'solid' | 'gradient' | 'blur';
  gradientColor1?: string;
  gradientColor2?: string;
  gradientAngle?: number;
  backgroundTexture: 'none' | 'paper' | 'film-grain' | 'blur-backdrop';
  photoShadow: boolean;
  brandBadge: BrandBadgeStyle;
  brandLogoId: CameraBrandId;
  brandDisplayMode: 'logo' | 'text' | 'both';
  logoSize: number; // 0.6 to 1.8
  logoAlignment: 'left' | 'center' | 'right';
  innerGap: number;
  alignment: 'left' | 'center' | 'right';
  accentColor?: string;
  darkModeSafeMatte?: boolean;
  outerHairline?: boolean;
  innerKeyline?: boolean;
  slideMountTone?: 'ivory' | 'charcoal';
  filmStripMode?: 'single' | 'diptych' | 'contact-3';
  carouselMode?: boolean;
  quartzColor?: string;
  matteSource?: 'preset' | 'photo-muted';
}

export interface MetadataTypographySettings {
  fontFamily: FontFamilyOption;
  fontVariant?: 'default' | 'grotesk' | 'typewriter';
  fontSize: number;
  autoContrast?: boolean;
  textColor: string;
  secondaryTextColor: string;
  textOpacity?: number;
  alignment: 'left' | 'center' | 'right';
  letterSpacing: number;
  lineSpacing: number;
  showLabels: boolean;
  showCameraBadge: boolean;
  includeLocation: boolean;
  focalLengthMode?: 'physical' | 'equivalent35mm';
  photographerName: string;
  secondaryCredit?: string;
  showPhotographerCredit?: boolean;
  signatureFontFamily?: FontFamilyOption;
  signatureFontSize?: number;
  signatureFontWeight?: 'normal' | 'medium' | 'semibold';
  signatureColor?: string;
  signatureAlignment?: 'auto' | 'left' | 'center' | 'right';
  locationLabel: string;
  filmStock?: string;
  plateNumber?: string;
  monogram?: string;
  hankoText?: string;
  kelvinNote?: string;
  editorialOverlay?: EditorialOverlaySettings;
  fields: MetadataFieldConfig[];
}

export interface EditorialOverlaySettings {
  heading: string;
  paragraph: string;
  position:
    | 'auto'
    | 'top-left'
    | 'top-center'
    | 'upper-right'
    | 'center'
    | 'lower-left';
  alignment: 'left' | 'center' | 'right';
  headingSize: number;
  paragraphSize: number;
}

export interface PhotographerIdentityPreset {
  photographerName: string;
  secondaryCredit: string;
  monogram: string;
  hankoText: string;
  filmStock: string;
  locationLabel: string;
  focalLengthMode: 'physical' | 'equivalent35mm';
  darkModeSafeMatte: boolean;
}

export type WatermarkPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'
  | 'custom';

export interface WatermarkSettings {
  enabled: boolean;
  mode: 'text' | 'logo' | 'both';
  text: string;
  logoDataUrl: string | null;
  position: WatermarkPosition;
  customX: number; // 0..100 %
  customY: number; // 0..100 %
  fontFamily: FontFamilyOption;
  fontSize: number;
  autoContrast?: boolean;
  color: string;
  opacity: number; // 0..1
  letterSpacing: number;
  rotation: number; // -45..45
  scale: number; // 0.5..2
  repeatPattern: boolean;
  patternGap: number;
}

export interface ExportSettings {
  format: 'image/png' | 'image/jpeg';
  quality: number; // 0.5..1
  scale: 1 | 2 | 'original';
  transparentBackground: boolean;
  useCustomDimensions: boolean;
  customWidth: number;
  customHeight: number;
  filenamePrefix: string;
  preserveExif?: boolean;
  preserveGps?: boolean;
  seamlessCarouselSlides?: boolean;
}

export interface TextLayerShadow {
  enabled: boolean;
  blur: number;
  opacity: number;
  offsetY: number;
}

export interface TextLayerOpenType {
  ligatures?: boolean;
  swash?: boolean;
  stylisticAlternates?: boolean;
  smallCaps?: boolean;
  decorativeInitial?: boolean;
}

export interface TextLayer {
  id: string;
  name: string;
  text: string;
  fontId: string;
  fontWeight: number;
  italic: boolean;
  fontSize: number; // relative to 1000-unit canvas base
  color: string;
  opacity: number; // 0..1
  letterSpacing: number; // px at 1000-unit base
  lineHeight: number; // 0.9..2.4
  alignment: 'left' | 'center' | 'right';
  rotation: number; // -180..180 deg
  x: number; // 0..100 % of canvas width
  y: number; // 0..100 % of canvas height
  maxWidth: number; // 15..95 % of canvas width
  shadow: TextLayerShadow;
  openType?: TextLayerOpenType;
}

export interface TextStudioPreset {
  id: string;
  number?: string;
  name: string;
  subtitle: string;
  isCustom?: boolean;
  layers: Omit<TextLayer, 'id'>[];
}

export interface EditorState {
  templateId: string;
  photo: PhotoAdjustments;
  frame: FrameSettings;
  metadata: MetadataTypographySettings;
  watermark: WatermarkSettings;
  exportSettings: ExportSettings;
  /** Template-scoped typography layers (reset/restored per template) */
  templateTextLayers?: TextLayer[];
  /** Per-template saved typography edits so switching away & back preserves user edits */
  templateTypographyCache?: Record<string, TextLayer[]>;
  /** Universal user-created Text Studio layers (independent of template) */
  textLayers?: TextLayer[];
  /** Toggle visibility of universal Text Studio layers without deleting them */
  showUniversalTextLayers?: boolean;
}

export type TypographyTemplateKind =
  | 'poetic'
  | 'cinema'
  | 'editorial'
  | 'calligraphy'
  | 'poster'
  | 'letter'
  | 'credits';

export interface TemplateConfig {
  id: string;
  templateNumber?: string;
  name: string;
  description: string;
  category: TemplateCategory;
  personality?: TemplatePersonality;
  tier?: 'flagship' | 'curated' | 'classic';
  bestFor?: 'portrait' | 'landscape' | 'wide' | 'square' | 'night' | 'any';
  isCustom?: boolean;
  isFavorite?: boolean;
  typographyKind?: TypographyTemplateKind;
  defaultTextLayers?: Omit<TextLayer, 'id'>[];
  frame: FrameSettings;
  metadata: Omit<MetadataTypographySettings, 'fields'> & {
    visibleKeys: MetadataFieldKey[];
  };
  photoFitMode?: 'contain' | 'cover' | 'fill-background';
}

export interface LoadedPhoto {
  id: string;
  file: File | Blob;
  name: string;
  size: number;
  mimeType: string;
  objectUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  exif: ExifMetadata;
}

export interface SavedProject {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  imageBlob: Blob;
  thumbnailDataUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  naturalWidth: number;
  naturalHeight: number;
  exif: ExifMetadata;
  editorState: EditorState;
}

export type AppTheme = 'light' | 'matte-black';

export interface AppSettings {
  theme?: AppTheme;
  defaultExportFormat: 'image/png' | 'image/jpeg';
  defaultJpegQuality: number;
  defaultExportScale: 1 | 2;
  autoExtractExif: boolean;
  defaultTemplateId: string;
  defaultPhotographerName: string;
}

export type FeedbackRating = 1 | 2 | 3 | 4 | 5;
export type FeedbackDeviceCategory = 'mobile' | 'tablet' | 'desktop';

export interface FeedbackDraft {
  rating: FeedbackRating | 0;
  message?: string;
  name?: string;
  email?: string;
}

export interface FeedbackSubmission {
  id: string;
  rating: FeedbackRating;
  message?: string;
  name?: string;
  email?: string;
  appVersion: string;
  deviceCategory: FeedbackDeviceCategory;
  timestamp: string;
}

export interface FeedbackTriggerState {
  version: 1;
  successfulExports: number;
  pendingInvite: boolean;
  dismissedUntil: number | null;
  dismissedVersion: string | null;
  submittedUntil: number | null;
  submittedVersion: string | null;
  lastAppVersion: string | null;
  lastPromptedAt: number | null;
}

export interface FeedbackDiagnostics {
  appVersion: string;
  successfulExports: number;
  exportThreshold: number;
  pendingInvite: boolean;
  dismissedUntil: string | null;
  dismissedVersion: string | null;
  submittedUntil: string | null;
  submittedVersion: string | null;
  lastAppVersion: string | null;
  isEligible: boolean;
  ineligibleReason:
    | 'eligible'
    | 'below-export-threshold'
    | 'dismissed-cooldown'
    | 'submitted-cooldown';
  reasonDetail: string;
}

export interface ReleaseNoteItem {
  title: string;
  description: string;
}

export interface ReleaseNoteEntry {
  version: string;
  releaseDate: string;
  title: string;
  introduction: string;
  features: ReleaseNoteItem[];
  improvements: ReleaseNoteItem[];
  fixes: ReleaseNoteItem[];
}

export interface ReleaseAnnouncementState {
  version: 1;
  lastAcknowledgedVersion: string | null;
  dismissedVersion: string | null;
  updatedAt: number;
}
