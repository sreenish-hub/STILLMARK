/**
 * Preserves JPEG APP1 (EXIF/XMP) and APP2 (ICC Display P3 / AdobeRGB / sRGB)
 * metadata segments from an original JPEG Blob and injects them into a freshly
 * rendered canvas JPEG Blob so photographers do not lose archive provenance.
 */

function readU16(bytes: Uint8Array, offset: number, littleEndian: boolean): number {
  if (offset + 1 >= bytes.length) return 0;
  return littleEndian
    ? bytes[offset] | (bytes[offset + 1] << 8)
    : (bytes[offset] << 8) | bytes[offset + 1];
}

function readU32(bytes: Uint8Array, offset: number, littleEndian: boolean): number {
  if (offset + 3 >= bytes.length) return 0;
  return littleEndian
    ? (bytes[offset] |
        (bytes[offset + 1] << 8) |
        (bytes[offset + 2] << 16) |
        (bytes[offset + 3] << 24)) >>>
        0
    : ((bytes[offset] << 24) |
        (bytes[offset + 1] << 16) |
        (bytes[offset + 2] << 8) |
        bytes[offset + 3]) >>>
        0;
}

function writeU16(bytes: Uint8Array, offset: number, value: number, littleEndian: boolean) {
  if (offset + 1 >= bytes.length) return;
  if (littleEndian) {
    bytes[offset] = value & 0xff;
    bytes[offset + 1] = (value >> 8) & 0xff;
  } else {
    bytes[offset] = (value >> 8) & 0xff;
    bytes[offset + 1] = value & 0xff;
  }
}

/**
 * Normalizes TIFF IFD0 Orientation tag (0x0112) to 1 inside a copied APP1 EXIF segment
 * because Canvas already baked pixel orientation upright during drawing.
 */
export function normalizeExifSegmentOrientation(app1Segment: Uint8Array): Uint8Array {
  const copy = new Uint8Array(app1Segment);
  // Expect: FF E1 lenHi lenLo 'E' 'x' 'i' 'f' 00 00
  if (
    copy.length < 20 ||
    copy[0] !== 0xff ||
    copy[1] !== 0xe1 ||
    copy[4] !== 0x45 ||
    copy[5] !== 0x78 ||
    copy[6] !== 0x69 ||
    copy[7] !== 0x66
  ) {
    return copy;
  }

  const tiffStart = 10;
  const le = copy[tiffStart] === 0x49 && copy[tiffStart + 1] === 0x49;
  const be = copy[tiffStart] === 0x4d && copy[tiffStart + 1] === 0x4d;
  if (!le && !be) return copy;

  const ifd0Offset = readU32(copy, tiffStart + 4, le);
  const ifd0Start = tiffStart + ifd0Offset;
  if (ifd0Start + 2 >= copy.length) return copy;

  const entryCount = readU16(copy, ifd0Start, le);
  for (let i = 0; i < entryCount; i++) {
    const entryOff = ifd0Start + 2 + i * 12;
    if (entryOff + 12 > copy.length) break;
    const tag = readU16(copy, entryOff, le);
    if (tag === 0x0112) {
      writeU16(copy, entryOff + 8, 1, le);
      break;
    }
  }
  return copy;
}

export type CanvasOutputColorSpace = 'srgb' | 'display-p3';

export interface ExtractJpegMetadataOptions {
  targetColorSpace?: CanvasOutputColorSpace;
}

export interface PreserveJpegResult {
  blob: Blob;
  exifPreserved: boolean;
  iccPreserved: boolean;
}

export function isJpegMagicBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8;
}

export function isJpegMimeType(mimeType?: string | null): boolean {
  const normalized = (mimeType ?? '').trim().toLowerCase();
  return normalized === 'image/jpeg' || normalized === 'image/jpg';
}

/**
 * Inspects an APP2 ICC_PROFILE segment to determine whether copying it onto
 * canvas output encoded in `targetColorSpace` is color-safe.
 * Prevents copying AdobeRGB / ProPhoto / mismatched profiles onto sRGB or Display-P3 pixels.
 */
export function isCompatibleIccProfileSegment(
  app2Segment: Uint8Array,
  targetColorSpace: CanvasOutputColorSpace
): boolean {
  // Check for "ICC_PROFILE\0" header at offset 4..15
  if (app2Segment.length < 18) return false;
  const header = String.fromCharCode(...app2Segment.subarray(4, 15));
  if (header !== 'ICC_PROFILE') return false;

  // Decode ASCII-printable bytes inside the ICC profile header/description
  let ascii = '';
  const limit = Math.min(app2Segment.length, 4096);
  for (let i = 16; i < limit; i++) {
    const c = app2Segment[i];
    ascii += c >= 32 && c <= 126 ? String.fromCharCode(c) : ' ';
  }
  const lower = ascii.toLowerCase();

  const isDisplayP3 =
    lower.includes('display p3') ||
    lower.includes('dci-p3') ||
    lower.includes('apple wide color');
  const isSrgb = lower.includes('srgb') || lower.includes('iec61966');
  const isOtherWideGamut =
    lower.includes('adobe rgb') ||
    lower.includes('adobergb') ||
    lower.includes('prophoto') ||
    lower.includes('romm rgb') ||
    lower.includes('wide gamut');

  if (isOtherWideGamut) return false;
  if (targetColorSpace === 'display-p3') return isDisplayP3;
  return isSrgb;
}

export function extractJpegMetadataSegments(
  jpegBytes: Uint8Array,
  options?: ExtractJpegMetadataOptions
): Uint8Array[] {
  if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
    return [];
  }

  const segments: Uint8Array[] = [];
  let pos = 2;

  while (pos + 4 <= jpegBytes.length) {
    if (jpegBytes[pos] !== 0xff) break;
    // Skip padding 0xFF bytes
    while (pos < jpegBytes.length && jpegBytes[pos] === 0xff) {
      pos++;
    }
    if (pos >= jpegBytes.length) break;
    const marker = jpegBytes[pos];
    pos++;

    // Start of Scan (0xDA) or End of Image (0xD9) -> stop scanning headers
    if (marker === 0xda || marker === 0xd9) break;
    // Standalone markers
    if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd8)) continue;

    if (pos + 2 > jpegBytes.length) break;
    const length = (jpegBytes[pos] << 8) | jpegBytes[pos + 1];
    if (length < 2 || pos + length > jpegBytes.length) break;

    // APP1 (EXIF/XMP = 0xE1) and APP2 (ICC color profile = 0xE2)
    if (marker === 0xe1 || marker === 0xe2) {
      const fullSeg = new Uint8Array(2 + length);
      fullSeg[0] = 0xff;
      fullSeg[1] = marker;
      fullSeg.set(jpegBytes.subarray(pos, pos + length), 2);
      if (marker === 0xe1) {
        segments.push(normalizeExifSegmentOrientation(fullSeg));
      } else if (
        !options?.targetColorSpace ||
        isCompatibleIccProfileSegment(fullSeg, options.targetColorSpace)
      ) {
        segments.push(fullSeg);
      }
    }

    pos += length;
  }

  return segments;
}

export function injectJpegMetadataSegments(
  targetJpegBytes: Uint8Array,
  segments: Uint8Array[]
): Uint8Array {
  if (
    segments.length === 0 ||
    targetJpegBytes.length < 4 ||
    targetJpegBytes[0] !== 0xff ||
    targetJpegBytes[1] !== 0xd8
  ) {
    return targetJpegBytes;
  }

  // Advance past SOI (0xFF 0xD8) and keep any existing JFIF APP0 right after SOI if present
  let insertOffset = 2;
  if (
    targetJpegBytes.length >= 6 &&
    targetJpegBytes[2] === 0xff &&
    targetJpegBytes[3] === 0xe0
  ) {
    const app0Len = (targetJpegBytes[4] << 8) | targetJpegBytes[5];
    if (app0Len >= 2 && 4 + app0Len <= targetJpegBytes.length) {
      insertOffset = 4 + app0Len;
    }
  }

  const totalExtra = segments.reduce((acc, s) => acc + s.length, 0);
  const out = new Uint8Array(targetJpegBytes.length + totalExtra);
  out.set(targetJpegBytes.subarray(0, insertOffset), 0);

  let cursor = insertOffset;
  for (const seg of segments) {
    out.set(seg, cursor);
    cursor += seg.length;
  }

  out.set(targetJpegBytes.subarray(insertOffset), cursor);
  return out;
}

export async function preserveJpegExifOnExportWithDetails(
  sourceBlob: Blob,
  exportedJpegBlob: Blob,
  targetColorSpace: CanvasOutputColorSpace = 'srgb'
): Promise<PreserveJpegResult> {
  try {
    const [srcBuf, dstBuf] = await Promise.all([
      sourceBlob.arrayBuffer(),
      exportedJpegBlob.arrayBuffer(),
    ]);
    const srcBytes = new Uint8Array(srcBuf);
    if (!isJpegMagicBytes(srcBytes)) {
      return { blob: exportedJpegBlob, exifPreserved: false, iccPreserved: false };
    }
    const segments = extractJpegMetadataSegments(srcBytes, { targetColorSpace });
    if (segments.length === 0) {
      return { blob: exportedJpegBlob, exifPreserved: false, iccPreserved: false };
    }

    const exifPreserved = segments.some((s) => s[1] === 0xe1);
    const iccPreserved = segments.some((s) => s[1] === 0xe2);
    const merged = injectJpegMetadataSegments(new Uint8Array(dstBuf), segments);
    return {
      blob: new Blob([merged.buffer as ArrayBuffer], { type: 'image/jpeg' }),
      exifPreserved,
      iccPreserved,
    };
  } catch {
    return { blob: exportedJpegBlob, exifPreserved: false, iccPreserved: false };
  }
}

export async function preserveJpegExifOnExport(
  sourceBlob: Blob,
  exportedJpegBlob: Blob,
  targetColorSpace?: CanvasOutputColorSpace
): Promise<Blob> {
  const res = await preserveJpegExifOnExportWithDetails(
    sourceBlob,
    exportedJpegBlob,
    targetColorSpace
  );
  return res.blob;
}
