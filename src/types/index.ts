import type { CameraBrandId } from '../data/brands/cameraBrands';

export type AppPage =
  | 'home'
  | 'editor'
  | 'templates'
  | 'inspector'
  | 'watermark'
  | 'projects'
  | 'settings';

export type TemplateCategory =
  | 'minimal-gallery'
  | 'camera-identity'
  | 'film-analog'
  | 'editorial'
  | 'travel-journal'
  | 'cinematic'
  | 'social-media'
  | 'creative-frames';

export type AspectRatioPreset =
  | 'original'
  | '1:1'
  | '3:2'
  | '4:3'
  | '4:5'
  | '5:4'
  | '9:16'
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
  | 'editorial-side-table';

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
}

export interface MetadataTypographySettings {
  fontFamily: FontFamilyOption;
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
  photographerName: string;
  secondaryCredit?: string;
  showPhotographerCredit?: boolean;
  signatureFontFamily?: FontFamilyOption;
  signatureFontSize?: number;
  signatureFontWeight?: 'normal' | 'medium' | 'semibold';
  signatureColor?: string;
  signatureAlignment?: 'auto' | 'left' | 'center' | 'right';
  locationLabel: string;
  fields: MetadataFieldConfig[];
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
}

export interface EditorState {
  templateId: string;
  photo: PhotoAdjustments;
  frame: FrameSettings;
  metadata: MetadataTypographySettings;
  watermark: WatermarkSettings;
  exportSettings: ExportSettings;
}

export interface TemplateConfig {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  isCustom?: boolean;
  isFavorite?: boolean;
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

export interface AppSettings {
  defaultExportFormat: 'image/png' | 'image/jpeg';
  defaultJpegQuality: number;
  defaultExportScale: 1 | 2;
  autoExtractExif: boolean;
  defaultTemplateId: string;
  defaultPhotographerName: string;
}
