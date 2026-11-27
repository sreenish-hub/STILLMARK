import { extractExifMetadata, createEmptyExif } from '../exif/exifService.ts';
import type { LoadedPhoto } from '../../types';

const SUPPORTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const SUPPORTED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB safety limit
const MAX_DIMENSION_PX = 12000;
const MAX_TOTAL_PIXELS = 100_000_000; // 100 MP decompression-bomb guard

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function verifyImageMagicBytes(
  file: Blob
): Promise<'image/jpeg' | 'image/png' | 'image/webp' | null> {
  if (file.size < 12) return null;
  const buf = await file.slice(0, 12).arrayBuffer();
  const b = new Uint8Array(buf);

  // JPEG: FF D8 FF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47 &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" (0..3) + "WEBP" (8..11)
  if (
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45 &&
    b[10] === 0x42 &&
    b[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

export function validateImageFile(file: File): { valid: boolean; error?: string } {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const mime = file.type.toLowerCase();

  if (ext === 'heic' || ext === 'heif' || mime.includes('heic') || mime.includes('heif')) {
    return {
      valid: false,
      error:
        'HEIC/HEIF files are not supported directly in this browser workflow. Please convert to JPG, PNG, or WebP first.',
    };
  }

  const isSupportedMime = SUPPORTED_MIME_TYPES.has(mime);
  const isSupportedExt = SUPPORTED_EXTENSIONS.has(ext);

  if (!isSupportedMime && !isSupportedExt) {
    return {
      valid: false,
      error: `Unsupported file format (${ext || mime || 'unknown'}). STILLMARK supports JPG, JPEG, PNG, and WebP.`,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: 'The selected file is empty.',
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size (${formatFileSize(file.size)}) exceeds the 50 MB browser memory limit.`,
    };
  }

  return { valid: true };
}

export function loadImageDimensions(objectUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (w <= 0 || h <= 0) {
        reject(new Error('Image has invalid dimensions.'));
        return;
      }
      if (w > MAX_DIMENSION_PX || h > MAX_DIMENSION_PX || w * h > MAX_TOTAL_PIXELS) {
        reject(
          new Error(
            `Image dimensions (${w}×${h}) exceed the safe browser limit (max ${MAX_DIMENSION_PX}px edge / 100 MP).`
          )
        );
        return;
      }
      resolve({ width: w, height: h });
    };
    img.onerror = () => {
      reject(new Error('Could not decode this image file. It may be corrupted or unsupported.'));
    };
    img.src = objectUrl;
  });
}

export async function processUploadedPhoto(
  file: File,
  autoExtractExif = true
): Promise<LoadedPhoto> {
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const detectedMime = await verifyImageMagicBytes(file);
  if (!detectedMime) {
    throw new Error(
      'File signature does not match a valid JPG, PNG, or WebP image. Upload rejected.'
    );
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const { width, height } = await loadImageDimensions(objectUrl);
    const exif = autoExtractExif
      ? await extractExifMetadata(file, width, height)
      : createEmptyExif(width, height);

    return {
      id: crypto.randomUUID ? crypto.randomUUID() : `photo-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      name: file.name,
      size: file.size,
      mimeType: detectedMime,
      objectUrl,
      naturalWidth: width,
      naturalHeight: height,
      exif,
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function createThumbnailDataUrl(blob: Blob, maxEdge = 420): Promise<string> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to create thumbnail'));
      el.src = url;
    });

    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(img, 0, 0, width, height);
    const urlOut = canvas.toDataURL('image/jpeg', 0.8);
    canvas.width = 0;
    canvas.height = 0;
    return urlOut;
  } finally {
    URL.revokeObjectURL(url);
  }
}
