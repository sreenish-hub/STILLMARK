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
  return `ƒ/${rounded}`;
}

export function normalizeHookedAperture(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.replace(/\bf\/(\d+(?:\.\d+)?)/gi, 'ƒ/$1');
}

export function stripRedundantLensBrandPrefix(
  lensModel: string | null | undefined,
  cameraMake: string | null | undefined,
  lensMake?: string | null | undefined
): string | null {
  if (!lensModel) return null;
  let cleaned = lensModel.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  const candidates = [cameraMake, lensMake]
    .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
    .flatMap((m) => {
      const upper = m.trim().toUpperCase();
      const firstToken = upper.split(/[\s,/]+/)[0];
      return [m.trim(), firstToken];
    })
    .filter((token) => token.length >= 3);

  for (const prefix of candidates) {
    const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`^${escaped}\\s+`, 'i');
    if (regex.test(cleaned)) {
      const stripped = cleaned.replace(regex, '').trim();
      if (stripped.length >= 3) {
        cleaned = stripped;
      }
    }
  }

  return normalizeHookedAperture(cleaned);
}

export function joinMetadataParts(
  parts: Array<string | null | undefined>,
  separator = ' · '
): string {
  return parts
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter((p) => p.length > 0 && p !== '|' && p !== '·' && p !== '—')
    .join(separator);
}

export function formatGpsDms(
  latitude: number,
  longitude: number,
  altitude?: number | null
): string {
  const toDms = (val: number, posHem: string, negHem: string) => {
    const abs = Math.abs(val);
    const deg = Math.floor(abs);
    const minFloat = (abs - deg) * 60;
    const min = Math.floor(minFloat);
    const sec = Math.round((minFloat - min) * 60);
    const adjMin = sec === 60 ? min + 1 : min;
    const adjSec = sec === 60 ? 0 : sec;
    const hem = val >= 0 ? posHem : negHem;
    return `${deg}°${String(adjMin).padStart(2, '0')}'${String(adjSec).padStart(2, '0')}"${hem}`;
  };
  const coords = `${toDms(latitude, 'N', 'S')} ${toDms(longitude, 'E', 'W')}`;
  if (typeof altitude === 'number' && Number.isFinite(altitude)) {
    return `${coords} · ${Math.round(altitude)}M`;
  }
  return coords;
}

export function formatQuartzDate(dateVal: string | null | undefined): string | null {
  if (!dateVal || !dateVal.trim()) return null;
  const trimmed = dateVal.trim();
  const dotMatch = trimmed.match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (dotMatch) {
    const yy = dotMatch[1].slice(-2);
    const mm = dotMatch[2].padStart(2, '0');
    const dd = dotMatch[3].padStart(2, '0');
    return `'${yy} ${mm} ${dd}`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const yy = String(parsed.getFullYear()).slice(-2);
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getDate()).padStart(2, '0');
  return `'${yy} ${mm} ${dd}`;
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
  includeLocation = false,
  focalLengthMode: 'physical' | 'equivalent35mm' = 'physical',
  options?: {
    gpsFormat?: 'decimal' | 'dms';
    filmStock?: string;
  }
): string | null {
  if (fieldConfig?.customValue !== undefined && fieldConfig.customValue.trim() !== '') {
    const custom = fieldConfig.customValue.trim();
    if (key === 'aperture') return normalizeHookedAperture(custom);
    if (key === 'iso') {
      return /^iso\b/i.test(custom) ? custom.replace(/^iso\s*/i, 'ISO ') : `ISO ${custom}`;
    }
    return custom;
  }

  switch (key) {
    case 'camera':
      return formatCameraDisplay(exif);
    case 'lens':
      return stripRedundantLensBrandPrefix(exif.lensModel, exif.cameraMake, exif.lensMake);
    case 'aperture':
      return normalizeHookedAperture(exif.aperture);
    case 'shutterSpeed':
      return exif.shutterSpeed;
    case 'iso':
      return exif.iso;
    case 'focalLength':
      if (focalLengthMode === 'equivalent35mm' && exif.focalLength35mm) {
        return exif.focalLength && exif.focalLength !== exif.focalLength35mm
          ? `${exif.focalLength35mm} eq`
          : exif.focalLength35mm;
      }
      return exif.focalLength;
    case 'exposureCompensation':
      return exif.exposureCompensation;
    case 'dateTaken':
      return exif.dateTaken;
    case 'dimensions':
      return exif.width && exif.height ? `${exif.width} × ${exif.height}` : null;
    case 'location':
      if (!includeLocation || !exif.gps) return null;
      if (options?.gpsFormat === 'dms') {
        return formatGpsDms(exif.gps.latitude, exif.gps.longitude, exif.gps.altitude);
      }
      return `${exif.gps.latitude.toFixed(4)}°, ${exif.gps.longitude.toFixed(4)}°`;
    case 'filmStock':
      return options?.filmStock?.trim() || null;
    case 'customNote':
      return fieldConfig?.customValue?.trim() || null;
    default:
      return null;
  }
}
