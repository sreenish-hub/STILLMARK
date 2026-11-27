import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAutoColorsForBackground,
  getContrastRatio,
  resolveCanvasSemanticColors,
} from '../src/utils/colorContrast.ts';
import { detectCameraBrand } from '../src/data/brands/cameraBrands.ts';
import { verifyImageMagicBytes } from '../src/services/image/imageLoader.ts';
import { extractExifMetadata } from '../src/services/exif/exifService.ts';

describe('WCAG Contrast & Semantic Colors', () => {
  it('selects dark ink on white background with high contrast', () => {
    const res = computeAutoColorsForBackground('#FFFFFF');
    assert.equal(res.isDarkSurface, false);
    assert.equal(res.primaryText, '#1A1A18');
    assert.ok(getContrastRatio(res.primaryText, '#FFFFFF') > 15);
  });

  it('selects light ink on black, red, and blue backgrounds', () => {
    for (const bg of ['#000000', '#B91C1C', '#1D4ED8']) {
      const res = computeAutoColorsForBackground(bg);
      assert.equal(res.isDarkSurface, true);
      assert.equal(res.primaryText, '#FAF9F6');
      assert.ok(getContrastRatio(res.primaryText, bg) >= 4.5);
    }
  });

  it('preserves manual text color override when autoContrast is false', () => {
    const res = resolveCanvasSemanticColors({
      backgroundColor: '#000000',
      hasOverlayScrim: false,
      autoContrast: false,
      manualPrimaryText: '#FACC15',
      manualSecondaryText: '#FACC15',
    });
    assert.equal(res.primaryText, '#FACC15');
  });
});

describe('Camera Brand Detection', () => {
  it('detects Google Pixel accurately and never confuses with Nikon', () => {
    assert.equal(detectCameraBrand('Google', 'Pixel 8 Pro'), 'google-pixel');
  });

  it('distinguishes Sony Alpha from Sony Xperia', () => {
    assert.equal(detectCameraBrand('SONY', 'ILCE-7M4'), 'sony');
    assert.equal(detectCameraBrand('Sony', 'Xperia 1 V'), 'sony-xperia');
  });

  it('detects Apple, Canon, Nikon, Fujifilm, Leica, and Generic fallback', () => {
    assert.equal(detectCameraBrand('Apple', 'iPhone 15 Pro'), 'apple');
    assert.equal(detectCameraBrand('Canon', 'Canon EOS R5'), 'canon');
    assert.equal(detectCameraBrand('NIKON CORPORATION', 'NIKON Z 8'), 'nikon');
    assert.equal(detectCameraBrand('FUJIFILM', 'X-T5'), 'fujifilm');
    assert.equal(detectCameraBrand('Leica Camera AG', 'M11'), 'leica');
    assert.equal(detectCameraBrand(null, null), 'generic');
  });
});

describe('File Upload Magic-Byte Validation', () => {
  it('accepts valid JPEG, PNG, and WebP signatures', async () => {
    const jpg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])]);
    const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])]);
    const webp = new Blob([new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])]);

    assert.equal(await verifyImageMagicBytes(jpg), 'image/jpeg');
    assert.equal(await verifyImageMagicBytes(png), 'image/png');
    assert.equal(await verifyImageMagicBytes(webp), 'image/webp');
  });

  it('rejects spoofed HTML/script disguised as image', async () => {
    const spoofed = new Blob(['<script>alert(1)</script>'], { type: 'image/jpeg' });
    assert.equal(await verifyImageMagicBytes(spoofed), null);
  });
});

describe('EXIF Extraction Safety', () => {
  it('handles blobs without EXIF gracefully without inventing metadata', async () => {
    const empty = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])]);
    const exif = await extractExifMetadata(empty, 800, 600);
    assert.equal(exif.hasExif, false);
    assert.equal(exif.cameraMake, null);
    assert.equal(exif.cameraModel, null);
    assert.equal(exif.width, 800);
    assert.equal(exif.height, 600);
  });
});
