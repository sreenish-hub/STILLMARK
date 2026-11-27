import exifr from 'exifr';
import type { ExifMetadata, MetadataFieldConfig, MetadataFieldKey } from '../../types';

function formatShutterSpeed(exposureTime: unknown): string | null {
  if (typeof exposureTime !== 'number' || !Number.isFinite(exposureTime) || exposureTime <= 0) {
    return null;
  }
  if (exposureTime >= 1) {
    const rounded = Math.round(exposureTime * 10) / 10;
    return `${rounded}s`;
  }
  const denominator = Math.round(1 / exposureTime);
  if (denominator <= 1) {
    return `${Math.round(exposureTime * 100) / 100}s`;
  }
  return `1/${denominator}s`;
}

function formatAperture(fNumber: unknown): string | null {
  if (typeof fNumber !== 'number' || !Number.isFinite(fNumber) || fNumber <= 0) {
    return null;
  }
  const rounded = Math.round(fNumber * 10) / 10;
  return `f/${rounded}`;
}

function formatIso(iso: unknown): string | null {
  if (typeof iso === 'number' && Number.isFinite(iso) && iso > 0) {
    return `ISO ${Math.round(iso)}`;
  }
  if (Array.isArray(iso) && typeof iso[0] === 'number' && iso[0] > 0) {
    return `ISO ${Math.round(iso[0])}`;
  }
  return null;
}

function formatFocalLength(fl: unknown): string | null {
  if (typeof fl !== 'number' || !Number.isFinite(fl) || fl <= 0) {
    return null;
  }
  return `${Math.round(fl)}mm`;
}

function formatExposureComp(ev: unknown): string | null {
  if (typeof ev !== 'number' || !Number.isFinite(ev)) {
    return null;
  }
  const rounded = Math.round(ev * 10) / 10;
  if (rounded === 0) return '0 EV';
  return `${rounded > 0 ? '+' : ''}${rounded} EV`;
}

function formatDateTaken(dateVal: unknown): string | null {
  if (!dateVal) return null;
  const date = dateVal instanceof Date ? dateVal : new Date(String(dateVal));
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function cleanString(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function createEmptyExif(width: number | null = null, height: number | null = null): ExifMetadata {
  return {
    hasExif: false,
    cameraMake: null,
    cameraModel: null,
    lensMake: null,
    lensModel: null,
    aperture: null,
    shutterSpeed: null,
    iso: null,
    exposureCompensation: null,
    exposureMode: null,
    meteringMode: null,
    whiteBalance: null,
    flash: null,
    focalLength: null,
    focalLength35mm: null,
    width,
    height,
    orientation: null,
    dateTaken: null,
    gps: null,
    rawTags: {},
  };
}

export async function extractExifMetadata(
  file: Blob,
  naturalWidth?: number,
  naturalHeight?: number
): Promise<ExifMetadata> {
  try {
    const parsed = await exifr.parse(file, {
      tiff: true,
      exif: true,
      gps: true,
      xmp: false,
      icc: false,
      iptc: false,
    });

    if (!parsed || typeof parsed !== 'object') {
      return createEmptyExif(naturalWidth ?? null, naturalHeight ?? null);
    }

    const rawTags: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean'
      ) {
        rawTags[key] = value;
      } else if (value instanceof Date) {
        rawTags[key] = value.toISOString();
      }
    }

    const cameraMake = cleanString(parsed.Make);
    const cameraModel = cleanString(parsed.Model);
    const lensMake = cleanString(parsed.LensMake);
    const lensModel = cleanString(parsed.LensModel) || cleanString(parsed.Lens);
    const aperture = formatAperture(parsed.FNumber ?? parsed.ApertureValue);
    const shutterSpeed = formatShutterSpeed(parsed.ExposureTime);
    const iso = formatIso(parsed.ISO);
    const exposureCompensation = formatExposureComp(parsed.ExposureCompensation);
    const exposureMode =
      parsed.ExposureMode !== undefined ? String(parsed.ExposureMode) : null;
    const meteringMode =
      parsed.MeteringMode !== undefined ? String(parsed.MeteringMode) : null;
    const whiteBalance =
      parsed.WhiteBalance !== undefined ? String(parsed.WhiteBalance) : null;
    const flash = parsed.Flash !== undefined ? String(parsed.Flash) : null;
    const focalLength = formatFocalLength(parsed.FocalLength);
    const focalLength35mm = formatFocalLength(parsed.FocalLengthIn35mmFormat);
    const dateTaken = formatDateTaken(
      parsed.DateTimeOriginal ?? parsed.DateTimeDigitized ?? parsed.CreateDate ?? parsed.ModifyDate
    );

    const width =
      typeof parsed.ExifImageWidth === 'number'
        ? parsed.ExifImageWidth
        : naturalWidth ?? null;
    const height =
      typeof parsed.ExifImageHeight === 'number'
        ? parsed.ExifImageHeight
        : naturalHeight ?? null;
    const orientation = typeof parsed.Orientation === 'number' ? parsed.Orientation : null;

    let gps: ExifMetadata['gps'] = null;
    if (
      typeof parsed.latitude === 'number' &&
      typeof parsed.longitude === 'number' &&
      Number.isFinite(parsed.latitude) &&
      Number.isFinite(parsed.longitude)
    ) {
      gps = {
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        altitude:
          typeof parsed.GPSAltitude === 'number' && Number.isFinite(parsed.GPSAltitude)
            ? Math.round(parsed.GPSAltitude * 10) / 10
            : null,
      };
    }

    const hasMeaningfulExif = Boolean(
      cameraMake ||
        cameraModel ||
        lensModel ||
        aperture ||
        shutterSpeed ||
        iso ||
        focalLength ||
        dateTaken ||
        gps ||
        Object.keys(rawTags).length > 0
    );

    return {
      hasExif: hasMeaningfulExif,
      cameraMake,
      cameraModel,
      lensMake,
      lensModel,
      aperture,
      shutterSpeed,
      iso,
      exposureCompensation,
      exposureMode,
      meteringMode,
      whiteBalance,
      flash,
      focalLength,
      focalLength35mm,
      width,
      height,
      orientation,
      dateTaken,
      gps,
      rawTags,
    };
  } catch {
    return createEmptyExif(naturalWidth ?? null, naturalHeight ?? null);
  }
}

export function formatCameraDisplay(exif: ExifMetadata): string | null {
  if (exif.cameraMake && exif.cameraModel) {
    const makeLower = exif.cameraMake.toLowerCase();
    const modelLower = exif.cameraModel.toLowerCase();
    if (modelLower.startsWith(makeLower)) {
      return exif.cameraModel;
    }
    return `${exif.cameraMake} ${exif.cameraModel}`;
  }
  return exif.cameraModel || exif.cameraMake || null;
}

export function getMetadataFieldValue(
  key: MetadataFieldKey,
  exif: ExifMetadata,
  fieldConfig?: MetadataFieldConfig,
  includeLocation = false
): string | null {
  if (fieldConfig?.customValue !== undefined && fieldConfig.customValue.trim() !== '') {
    return fieldConfig.customValue.trim();
  }

  switch (key) {
    case 'camera':
      return formatCameraDisplay(exif);
    case 'lens':
      return exif.lensModel;
    case 'aperture':
      return exif.aperture;
    case 'shutterSpeed':
      return exif.shutterSpeed;
    case 'iso':
      return exif.iso;
    case 'focalLength':
      return exif.focalLength;
    case 'exposureCompensation':
      return exif.exposureCompensation;
    case 'dateTaken':
      return exif.dateTaken;
    case 'dimensions':
      return exif.width && exif.height ? `${exif.width} × ${exif.height}` : null;
    case 'location':
      if (!includeLocation || !exif.gps) return null;
      return `${exif.gps.latitude.toFixed(4)}°, ${exif.gps.longitude.toFixed(4)}°`;
    case 'customNote':
      return fieldConfig?.customValue?.trim() || null;
    default:
      return null;
  }
}
