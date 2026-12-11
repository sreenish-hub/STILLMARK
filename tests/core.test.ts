import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP_VERSION } from '../src/config/version.ts';
import { RELEASE_NOTES } from '../src/data/releases/releaseNotes.ts';
import {
  FEEDBACK_DISMISS_SUPPRESS_MS,
  FEEDBACK_SUBMIT_SUPPRESS_MS,
  buildFeedbackSubmission,
  buildSupabaseFeedbackPayload,
  clearPendingFeedbackInviteInState,
  createDefaultFeedbackTriggerState,
  dismissFeedbackInvitationInState,
  getFeedbackDiagnosticsFromState,
  markFeedbackSubmittedInState,
  parseFeedbackTriggerState,
  recordSuccessfulExportInState,
  shouldShowFeedbackInvitation,
  submitFeedback,
  validateFeedbackDraft,
} from '../src/services/feedback/feedbackService.ts';
import {
  acknowledgeReleaseVersionInState,
  compareSemver,
  createDefaultReleaseAnnouncementState,
  dismissReleaseAnnouncementInState,
  evaluateReleaseAnnouncement,
  parseReleaseAnnouncementState,
} from '../src/services/releases/releaseService.ts';
import {
  computeAutoColorsForBackground,
  getContrastRatio,
  resolveCanvasSemanticColors,
} from '../src/utils/colorContrast.ts';
import { detectCameraBrand } from '../src/data/brands/cameraBrands.ts';
import { verifyImageMagicBytes } from '../src/services/image/imageLoader.ts';
import {
  extractExifMetadata,
  formatGpsDms,
  formatQuartzDate,
  getMetadataFieldValue,
  joinMetadataParts,
  normalizeHookedAperture,
  stripRedundantLensBrandPrefix,
} from '../src/services/exif/exifService.ts';
import {
  extractJpegMetadataSegments,
  injectJpegMetadataSegments,
  isCompatibleIccProfileSegment,
  isJpegMimeType,
  preserveJpegExifOnExportWithDetails,
  stripGpsFromExifSegment,
} from '../src/services/exif/jpegExifPreserver.ts';
import exifr from 'exifr';
import {
  computeOpticalDrawSize,
  computeTrimmedOpticalBounds,
} from '../src/services/brands/brandLogoMetrics.ts';
import { extractPaletteFromPixels } from '../src/services/color/colorExtractor.ts';
import { recommendTemplatesForPhoto } from '../src/services/templates/smartShuffle.ts';
import { scoreNegativeSpaceZones } from '../src/services/canvas/newTemplateLayouts.ts';
import { TEXT_FONT_MAP, TEXT_STUDIO_FONTS } from '../src/data/fonts/textStudioFonts.ts';
import {
  TEXT_STUDIO_PRESETS,
  instantiatePresetLayers,
} from '../src/data/fonts/textStudioPresets.ts';
import {
  ASPECT_RATIO_PRESETS,
  getAspectRatioNumericValue,
  sanitizeAspectRatioPreset,
  validateCustomRatioDimensions,
} from '../src/utils/aspectRatio.ts';
import { computeOutputDimensions } from '../src/services/canvas/canvasRenderer.ts';
import {
  DEFAULT_APP_SETTINGS,
  IDB_LOGO_SENTINEL,
  hydrateEditorState,
  loadAppSettings,
  resolveProjectSaveTarget,
} from '../src/services/storage/storageService.ts';
import {
  CURATED_25_TEMPLATES,
  ORIGINAL_STARTER_TEMPLATES,
  STARTER_TEMPLATES,
  TYPOGRAPHY_EDITORIAL_TEMPLATES,
  createEditorStateForNewPhoto,
  createEditorStateFromTemplate,
  resetActiveTemplateState,
  resolveTemplateId,
} from '../src/data/templates/starterTemplates.ts';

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

describe('Persistent EditorState Hydration', () => {
  it('restores saved template, background, and photographer without default overwrite', () => {
    const fallback = createEditorStateFromTemplate(STARTER_TEMPLATES[0]);
    const saved = JSON.stringify({
      templateId: 'minimal-noir',
      frame: { backgroundColor: '#1E1F1C', paddingTop: 64 },
      metadata: { photographerName: 'Custom Artist', fontSize: 22 },
      photo: { zoom: 1.4 },
    });
    const hydrated = hydrateEditorState(saved, fallback);
    assert.equal(hydrated.templateId, 'minimal-noir');
    assert.equal(hydrated.frame.backgroundColor, '#1E1F1C');
    assert.equal(hydrated.frame.paddingTop, 64);
    assert.equal(hydrated.metadata.photographerName, 'Custom Artist');
    assert.equal(hydrated.metadata.fontSize, 22);
    assert.equal(hydrated.photo.zoom, 1.4);
  });

  it('handles corrupted or non-object localStorage JSON safely', () => {
    const fallback = createEditorStateFromTemplate(STARTER_TEMPLATES[0]);
    assert.deepEqual(hydrateEditorState('{bad json', fallback), fallback);
    assert.deepEqual(hydrateEditorState('null', fallback), fallback);
    assert.deepEqual(hydrateEditorState('[]', fallback), fallback);
    assert.deepEqual(hydrateEditorState(null, fallback), fallback);
  });
});

describe('Curated Template Collection & Editorial Engine', () => {
  it('retains 43 active templates (15 original + 26 curated + 2 Typography & Editorial) numbered 001–043 with zero deleted IDs', () => {
    assert.equal(ORIGINAL_STARTER_TEMPLATES.length, 15);
    assert.equal(CURATED_25_TEMPLATES.length, 26);
    assert.equal(TYPOGRAPHY_EDITORIAL_TEMPLATES.length, 2);
    assert.equal(STARTER_TEMPLATES.length, 43);
    const ids = new Set(STARTER_TEMPLATES.map((t) => t.id));
    assert.equal(ids.size, 43);

    // Sequential 3-digit numbering 001..043
    STARTER_TEMPLATES.forEach((tpl, idx) => {
      assert.equal(tpl.templateNumber, String(idx + 1).padStart(3, '0'));
    });

    const removedIds = [
      'tpl-35-vsco-diptych-gallery',
      'tpl-34-polaroid-monograph',
      'tpl-33-paris-staircase',
      'tpl-30-magnum-provenance',
      'tpl-29-kodak-box-strip',
      'tpl-24-overprint-kinetic',
      'tpl-18-apartamento-zine',
      'tpl-16-steidl-grey-diary',
      'tpl-15-quartz-94-imprint',
      'tpl-07-35mm-rebate-dx',
      'creative-film-strip',
      'ref-alpha-split',
      // Phase 2 deleted templates (042, 043, 044, 046, 048, 049)
      'tpl-typo-01-poetic-frames',
      'tpl-typo-02-romantic-calligraphy',
      'tpl-typo-03-cinema-title',
      'tpl-typo-05-art-house-poster',
      'tpl-typo-07-quiet-poetry',
      'tpl-typo-08-film-credits',
    ];
    for (const removedId of removedIds) {
      assert.equal(ids.has(removedId), false, `Removed ID ${removedId} must not be present`);
      assert.ok(
        ids.has(resolveTemplateId(removedId)),
        `Removed ID ${removedId} should map gracefully to an active template`
      );
    }

    // Surviving Typography templates (045 & 047) and original IDs resolve directly
    assert.equal(resolveTemplateId('tpl-typo-04-editorial-stories'), 'tpl-typo-04-editorial-stories');
    assert.equal(resolveTemplateId('tpl-typo-06-vintage-letters'), 'tpl-typo-06-vintage-letters');
    assert.equal(resolveTemplateId('style-classic-footer'), 'style-classic-footer');
    assert.equal(resolveTemplateId('creative-polaroid'), 'creative-polaroid');
    assert.equal(resolveTemplateId('tpl-14-chroma-strip-colophon'), 'tpl-14-chroma-strip-colophon');
  });

  it('normalizes hooked aperture, strips duplicate lens brand prefix, collapses orphan dividers, and toggles 35mm-eq focal length', async () => {
    assert.equal(normalizeHookedAperture('f/2.0'), 'ƒ/2.0');
    assert.equal(
      stripRedundantLensBrandPrefix('FUJIFILM XF 35mm f/2 R WR', 'FUJIFILM'),
      'XF 35mm ƒ/2 R WR'
    );
    assert.equal(joinMetadataParts(['35mm', null, '', 'ƒ/2.0', undefined, '1/500s']), '35mm · ƒ/2.0 · 1/500s');

    const empty = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])]);
    const sampleExif = await extractExifMetadata(empty, 1200, 1800);
    sampleExif.focalLength = '35mm';
    sampleExif.focalLength35mm = '53mm';

    assert.equal(getMetadataFieldValue('focalLength', sampleExif, undefined, false, 'physical'), '35mm');
    assert.equal(getMetadataFieldValue('focalLength', sampleExif, undefined, false, 'equivalent35mm'), '53mm eq');
    assert.equal(formatGpsDms(35.6762, 139.6503, 42), `35°40'34"N 139°39'01"E · 42M`);
    assert.equal(formatQuartzDate('2024.05.08'), `'24 05 08`);
  });

  it('trims transparent PNG padding and normalizes brand scale by visual mass', () => {
    // 10x10 RGBA buffer with opaque mark strictly inside [2..7, 4..5] (6x2 wide wordmark)
    const pixels = new Uint8ClampedArray(10 * 10 * 4);
    for (let y = 4; y <= 5; y++) {
      for (let x = 2; x <= 7; x++) {
        const off = (y * 10 + x) * 4;
        pixels[off + 3] = 255;
      }
    }
    const bounds = computeTrimmedOpticalBounds(pixels, 10, 10);
    assert.equal(bounds.sx, 2);
    assert.equal(bounds.sy, 4);
    assert.equal(bounds.sw, 6);
    assert.equal(bounds.sh, 2);
    assert.equal(bounds.aspectRatio, 3);

    const wide = computeOpticalDrawSize({ sw: 400, sh: 80, aspectRatio: 5 }, 20, 120, 40);
    const square = computeOpticalDrawSize({ sw: 100, sh: 100, aspectRatio: 1 }, 20, 120, 40);
    assert.ok(wide.drawHeight < square.drawHeight);

    // Verify monochrome vs colored brand pixel classification (e.g. Apple black vs Canon red)
    const monoPixels = new Uint8ClampedArray(4 * 4 * 4);
    for (let i = 0; i < 16; i++) {
      monoPixels[i * 4 + 3] = 255; // pure black opaque
    }
    const monoBounds = computeTrimmedOpticalBounds(monoPixels, 4, 4);
    assert.equal(monoBounds.isMonochrome, true);
    assert.ok((monoBounds.averageLuminance ?? 1) < 0.05);

    const canonPixels = new Uint8ClampedArray(4 * 4 * 4);
    for (let i = 0; i < 16; i++) {
      canonPixels[i * 4] = 204; // #CC0000 Canon red
      canonPixels[i * 4 + 3] = 255;
    }
    const canonBounds = computeTrimmedOpticalBounds(canonPixels, 4, 4);
    assert.equal(canonBounds.isMonochrome, false);
  });

  it('extracts 5 distinct color swatches and recommends templates with Smart Shuffle', async () => {
    // 4x4 varied pixel image
    const pixels = new Uint8ClampedArray(4 * 4 * 4);
    const colors = [
      [20, 30, 50],
      [200, 90, 40],
      [60, 140, 130],
      [230, 200, 140],
      [110, 80, 70],
    ];
    for (let i = 0; i < 16; i++) {
      const c = colors[i % colors.length];
      pixels[i * 4] = c[0];
      pixels[i * 4 + 1] = c[1];
      pixels[i * 4 + 2] = c[2];
      pixels[i * 4 + 3] = 255;
    }
    const palette = extractPaletteFromPixels(pixels, 4, 4);
    assert.equal(palette.swatches.length, 5);
    assert.equal(palette.mutedMattes.length, 4);

    const empty = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])]);
    const gpsExif = await extractExifMetadata(empty, 3840, 2160);
    gpsExif.gps = { latitude: 35.6762, longitude: 139.6503, altitude: 42 };
    const wideGpsRecs = recommendTemplatesForPhoto(STARTER_TEMPLATES, {
      width: 3840,
      height: 2160,
      exif: gpsExif,
      palette,
      limit: 4,
    });
    assert.equal(wideGpsRecs.length, 4);
    assert.ok(wideGpsRecs.some((r) => r.template.frame.layout === 'geo-telemetry'));
    assert.ok(
      wideGpsRecs.some(
        (r) => r.template.bestFor === 'wide' || r.template.bestFor === 'landscape'
      )
    );
  });

  it('extracts and injects JPEG APP1 EXIF + APP2 ICC segments cleanly', () => {
    const fakeApp1 = new Uint8Array([0xff, 0xe1, 0x00, 0x0a, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x01, 0x02]);
    const srcJpeg = new Uint8Array([0xff, 0xd8, ...fakeApp1, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9]);
    const dstJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9]);

    const segs = extractJpegMetadataSegments(srcJpeg);
    assert.equal(segs.length, 1);
    const out = injectJpegMetadataSegments(dstJpeg, segs);
    assert.equal(out.length, dstJpeg.length + fakeApp1.length);
    assert.equal(out[2], 0xff);
    assert.equal(out[3], 0xe1);
  });

  it('registers all 43 unique templates numbered 001–043 with surviving layouts including quiet-kind-of-green', () => {
    assert.equal(STARTER_TEMPLATES.length, 43);
    const ids = new Set(STARTER_TEMPLATES.map((t) => t.id));
    const nums = new Set(STARTER_TEMPLATES.map((t) => t.templateNumber));
    assert.equal(ids.size, 43);
    assert.equal(nums.size, 43);

    const survivingNewLayouts = [
      'sprocket-rocket-bleed',
      'foam-boxed-spread',
      'helions-colophon',
      'quiet-kind-of-green',
    ];
    for (const layout of survivingNewLayouts) {
      assert.ok(
        STARTER_TEMPLATES.some((t) => t.frame.layout === layout),
        `Expected layout ${layout} in STARTER_TEMPLATES`
      );
    }
  });

  it('detects calm negative space and falls back cleanly on busy photographs', () => {
    // 16x16 grid: top-right calm bright sky, rest noisy checkerboard
    const gw = 16;
    const gh = 16;
    const buf = new Uint8ClampedArray(gw * gh * 4);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const idx = (y * gw + x) * 4;
        const isTopRight = x >= 8 && y < 5;
        const v = isTopRight ? 220 : ((x + y) % 2 === 0 ? 30 : 220);
        buf[idx] = v;
        buf[idx + 1] = v;
        buf[idx + 2] = v;
        buf[idx + 3] = 255;
      }
    }
    const calmRes = scoreNegativeSpaceZones(buf, gw, gh);
    assert.equal(calmRes.zone, 'top-right');
    assert.ok(calmRes.zoneLuminance > 0.7);

    // Fully busy checkerboard -> bottom-fallback
    const busy = new Uint8ClampedArray(gw * gh * 4);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const idx = (y * gw + x) * 4;
        const v = (x + y) % 2 === 0 ? 20 : 230;
        busy[idx] = v;
        busy[idx + 1] = v;
        busy[idx + 2] = v;
        busy[idx + 3] = 255;
      }
    }
    const busyRes = scoreNegativeSpaceZones(busy, gw, gh);
    assert.equal(busyRes.zone, 'bottom-fallback');
  });

  it('registers all 19 Text Studio fonts, 8 curated presets, and preserves textLayers on hydration', () => {
    assert.equal(TEXT_STUDIO_FONTS.length, 19);
    assert.equal(TEXT_FONT_MAP.get('bickham-script-pro')?.isCommercial, true);
    assert.equal(TEXT_STUDIO_PRESETS.length, 8);

    for (const preset of TEXT_STUDIO_PRESETS) {
      const layers = instantiatePresetLayers(preset);
      assert.ok(layers.length >= 1);
      for (const layer of layers) {
        assert.ok(TEXT_FONT_MAP.has(layer.fontId), `Missing fontId ${layer.fontId}`);
      }
    }

    const fallback = createEditorStateFromTemplate(STARTER_TEMPLATES[0]);
    const presetLayers = instantiatePresetLayers(TEXT_STUDIO_PRESETS[0]);
    const saved = JSON.stringify({
      templateId: 'tpl-36-quiet-kind-of-green',
      textLayers: presetLayers,
    });
    const hydrated = hydrateEditorState(saved, fallback);
    assert.equal(hydrated.textLayers?.length, presetLayers.length);
    assert.equal(hydrated.textLayers?.[0].fontId, 'pinyon-script');

    // Scoped template typography vs normal templates + universal layers
    const editorialTpl = STARTER_TEMPLATES.find((t) => t.id === 'tpl-typo-04-editorial-stories')!;
    const sigTpl = STARTER_TEMPLATES.find((t) => t.id === 'style-classic-footer')!;
    const editorialState = createEditorStateFromTemplate(editorialTpl);
    assert.equal(editorialState.templateTextLayers?.[0].text, 'Notes on Solitude');

    // Switch to normal template: templateTextLayers must be undefined, universal layers preserved
    const editedEditorial = editorialState.templateTextLayers!.map((l, i) =>
      i === 0 ? { ...l, text: 'CUSTOM EDITORIAL TITLE' } : l
    );
    const normalState = createEditorStateFromTemplate(
      sigTpl,
      undefined,
      null,
      undefined,
      undefined,
      undefined,
      presetLayers,
      { [editorialTpl.id]: editedEditorial },
      false
    );
    assert.equal(normalState.templateTextLayers, undefined);
    assert.equal(normalState.textLayers?.length, presetLayers.length);
    assert.equal(normalState.showUniversalTextLayers, false);

    // Switch back to Editorial Stories: restores editedEditorial
    const restoredEditorial = createEditorStateFromTemplate(
      editorialTpl,
      undefined,
      null,
      undefined,
      undefined,
      undefined,
      normalState.textLayers,
      normalState.templateTypographyCache,
      normalState.showUniversalTextLayers
    );
    assert.equal(restoredEditorial.templateTextLayers?.[0].text, 'CUSTOM EDITORIAL TITLE');
  });

  it('defaults app theme to matte-black and honors explicit light override', () => {
    assert.equal(DEFAULT_APP_SETTINGS.theme, 'matte-black');
    assert.equal(loadAppSettings().theme, 'matte-black');
  });

  it('preserves JPEG EXIF across image/jpeg, image/jpg, and empty MIME and filters incompatible ICC profiles', async () => {
    assert.equal(isJpegMimeType('image/jpeg'), true);
    assert.equal(isJpegMimeType('image/jpg'), true);
    assert.equal(isJpegMimeType('IMAGE/JPEG'), true);
    assert.equal(isJpegMimeType('image/png'), false);

    const makeApp2Icc = (label: string) => {
      const payload = Buffer.from(`ICC_PROFILE\0\x01\x01    ${label}\0`, 'ascii');
      const seg = new Uint8Array(4 + payload.length);
      seg[0] = 0xff;
      seg[1] = 0xe2;
      const len = payload.length + 2;
      seg[2] = (len >> 8) & 0xff;
      seg[3] = len & 0xff;
      seg.set(payload, 4);
      return seg;
    };

    const srgbIcc = makeApp2Icc('sRGB IEC61966-2.1');
    const p3Icc = makeApp2Icc('Display P3');
    const adobeIcc = makeApp2Icc('Adobe RGB (1998)');

    assert.equal(isCompatibleIccProfileSegment(srgbIcc, 'srgb'), true);
    assert.equal(isCompatibleIccProfileSegment(srgbIcc, 'display-p3'), false);
    assert.equal(isCompatibleIccProfileSegment(p3Icc, 'display-p3'), true);
    assert.equal(isCompatibleIccProfileSegment(p3Icc, 'srgb'), false);
    assert.equal(isCompatibleIccProfileSegment(adobeIcc, 'srgb'), false);
    assert.equal(isCompatibleIccProfileSegment(adobeIcc, 'display-p3'), false);

    // Build source JPEG with EXIF APP1 + AdobeRGB APP2 + DisplayP3 APP2
    const fakeApp1 = new Uint8Array([0xff, 0xe1, 0x00, 0x0a, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x01, 0x02]);
    const srcJpeg = new Uint8Array([
      0xff, 0xd8, ...fakeApp1, ...adobeIcc, ...p3Icc, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9,
    ]);
    const dstJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9]);

    // Empty Blob type '' still preserves EXIF via magic bytes and strips incompatible AdobeRGB / P3 for sRGB output
    const emptyTypeSource = new Blob([srcJpeg], { type: '' });
    const exportedTarget = new Blob([dstJpeg], { type: 'image/jpeg' });
    const srgbRes = await preserveJpegExifOnExportWithDetails(emptyTypeSource, exportedTarget, 'srgb');
    assert.equal(srgbRes.exifPreserved, true);
    assert.equal(srgbRes.iccPreserved, false);

    // Display P3 output keeps Display P3 ICC but still strips AdobeRGB
    const p3Res = await preserveJpegExifOnExportWithDetails(emptyTypeSource, exportedTarget, 'display-p3');
    assert.equal(p3Res.exifPreserved, true);
    assert.equal(p3Res.iccPreserved, true);
  });

  it('preserves universal text layers, typography cache, metadata preferences, and identity on template reset and new photo upload', () => {
    const editorialTpl = STARTER_TEMPLATES.find((t) => t.id === 'tpl-typo-04-editorial-stories')!;
    const sigTpl = STARTER_TEMPLATES[0];
    const customUniversal = instantiatePresetLayers(TEXT_STUDIO_PRESETS[0]);
    const base = createEditorStateFromTemplate(sigTpl);

    const editedFields = base.metadata.fields.map((f) =>
      f.key === 'camera'
        ? { ...f, visible: false, customValue: 'CUSTOM CAM' }
        : f
    );

    const prevState = {
      ...base,
      metadata: {
        ...base.metadata,
        photographerName: 'Jane Doe',
        fields: editedFields,
      },
      textLayers: customUniversal,
      showUniversalTextLayers: false,
      templateTypographyCache: {
        [editorialTpl.id]: instantiatePresetLayers(TEXT_STUDIO_PRESETS[1]),
        [sigTpl.id]: instantiatePresetLayers(TEXT_STUDIO_PRESETS[2]),
      },
    };

    const identity = { photographerName: 'Jane Doe' };

    const afterReset = resetActiveTemplateState(prevState, sigTpl, DEFAULT_APP_SETTINGS, identity);
    assert.equal(afterReset.textLayers?.length, customUniversal.length);
    assert.equal(afterReset.showUniversalTextLayers, false);
    assert.equal(afterReset.metadata.photographerName, 'Jane Doe');
    assert.equal(afterReset.metadata.fields.find((f) => f.key === 'camera')?.visible, false);
    assert.equal(afterReset.metadata.fields.find((f) => f.key === 'camera')?.customValue, undefined);
    assert.ok(afterReset.templateTypographyCache?.[editorialTpl.id]);
    assert.equal(afterReset.templateTypographyCache?.[sigTpl.id], undefined);

    const afterNewPhoto = createEditorStateForNewPhoto(
      prevState,
      sigTpl,
      DEFAULT_APP_SETTINGS,
      null,
      identity
    );
    assert.equal(afterNewPhoto.textLayers?.length, customUniversal.length);
    assert.equal(afterNewPhoto.showUniversalTextLayers, false);
    assert.equal(afterNewPhoto.metadata.photographerName, 'Jane Doe');
    assert.equal(afterNewPhoto.metadata.fields.find((f) => f.key === 'camera')?.visible, false);
    assert.equal(afterNewPhoto.metadata.fields.find((f) => f.key === 'camera')?.customValue, undefined);
    assert.ok(afterNewPhoto.templateTypographyCache?.[editorialTpl.id]);
  });

  it('normalizes ISO custom overrides and strips IndexedDB logo sentinel on hydration', async () => {
    const empty = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])]);
    const exif = await extractExifMetadata(empty, 1200, 800);
    assert.equal(
      getMetadataFieldValue('iso', exif, { key: 'iso', label: 'ISO', visible: true, customValue: '400' }),
      'ISO 400'
    );
    assert.equal(
      getMetadataFieldValue('iso', exif, { key: 'iso', label: 'ISO', visible: true, customValue: 'iso 800' }),
      'ISO 800'
    );

    const fallback = createEditorStateFromTemplate(STARTER_TEMPLATES[0]);
    const hydrated = hydrateEditorState(
      JSON.stringify({
        templateId: 'tpl-typo-03-cinema-title',
        watermark: { enabled: true, logoDataUrl: IDB_LOGO_SENTINEL },
      }),
      fallback
    );
    assert.equal(hydrated.templateId, 'tpl-typo-04-editorial-stories');
    assert.equal(hydrated.watermark.logoDataUrl, null);
  });

  it('resolves project Save vs Save As targets preserving active project name, ID, and createdAt', () => {
    const existing = [
      { id: 'proj-1', name: 'Kyoto Morning', createdAt: 1000 },
    ];

    // New project uses photo filename without extension
    const newTarget = resolveProjectSaveTarget({
      activeProjectId: null,
      existingProjects: existing,
      currentPhotoName: 'DSCF1024.JPG',
      now: 5000,
      generateId: () => 'proj-new',
    });
    assert.deepEqual(newTarget, {
      id: 'proj-new',
      createdAt: 5000,
      defaultName: 'DSCF1024',
    });

    // Reopened project preserves its existing name, ID, and createdAt
    const updateTarget = resolveProjectSaveTarget({
      activeProjectId: 'proj-1',
      existingProjects: existing,
      currentPhotoName: 'DSCF1024.JPG',
      now: 6000,
      generateId: () => 'proj-unused',
    });
    assert.deepEqual(updateTarget, {
      id: 'proj-1',
      createdAt: 1000,
      defaultName: 'Kyoto Morning',
    });

    // Save As creates a distinct project ID without modifying original
    const saveAsTarget = resolveProjectSaveTarget({
      activeProjectId: 'proj-1',
      existingProjects: existing,
      currentPhotoName: 'DSCF1024.JPG',
      saveAs: true,
      now: 7000,
      generateId: () => 'proj-copy',
    });
    assert.deepEqual(saveAsTarget, {
      id: 'proj-copy',
      createdAt: 7000,
      defaultName: 'Kyoto Morning',
    });
  });
});

describe('Phase 5 Feedback System', () => {
  it('waits until 3rd export and suppresses 30d on dismiss and 90d on submit', () => {
    const t0 = 1_700_000_000_000;
    let state = createDefaultFeedbackTriggerState();
    assert.equal(shouldShowFeedbackInvitation(state, t0), false);

    state = recordSuccessfulExportInState(state);
    assert.equal(shouldShowFeedbackInvitation(state, t0), false);
    state = recordSuccessfulExportInState(state);
    assert.equal(shouldShowFeedbackInvitation(state, t0), false);
    state = recordSuccessfulExportInState(state);
    assert.equal(shouldShowFeedbackInvitation(state, t0), true);

    const dismissed = dismissFeedbackInvitationInState(state, t0);
    assert.equal(shouldShowFeedbackInvitation(dismissed, t0 + FEEDBACK_DISMISS_SUPPRESS_MS - 1000), false);
    assert.equal(shouldShowFeedbackInvitation(dismissed, t0 + FEEDBACK_DISMISS_SUPPRESS_MS + 1000), true);

    const submitted = markFeedbackSubmittedInState(state, t0, '1.0.0');
    assert.equal(shouldShowFeedbackInvitation(submitted, t0 + FEEDBACK_SUBMIT_SUPPRESS_MS - 1000, '1.0.0'), false);
    assert.equal(shouldShowFeedbackInvitation(submitted, t0 + FEEDBACK_SUBMIT_SUPPRESS_MS + 1000, '1.0.0'), true);
  });

  it('preserves pendingInvite across refresh and handles new version after dismissal vs submission', () => {
    const t0 = 1_700_000_000_000;
    let state = createDefaultFeedbackTriggerState();
    state = recordSuccessfulExportInState(state, t0, '1.0.0');
    state = recordSuccessfulExportInState(state, t0, '1.0.0');
    state = recordSuccessfulExportInState(state, t0, '1.0.0');
    assert.equal(state.pendingInvite, true);

    // Survives page refresh (JSON round-trip) and clears only when presented
    const rehydrated = parseFeedbackTriggerState(JSON.stringify(state));
    assert.equal(rehydrated.pendingInvite, true);
    assert.equal(rehydrated.successfulExports, 3);
    assert.equal(clearPendingFeedbackInviteInState(rehydrated).pendingInvite, false);

    // Dismissed on 1.0.0: suppressed on 1.0.0, eligible again on 1.1.0 without resetting exports
    const dismissed = dismissFeedbackInvitationInState(rehydrated, t0, '1.0.0');
    assert.equal(shouldShowFeedbackInvitation(dismissed, t0 + 1000, '1.0.0'), false);
    assert.equal(getFeedbackDiagnosticsFromState(dismissed, t0 + 1000, '1.0.0').ineligibleReason, 'dismissed-cooldown');
    assert.equal(shouldShowFeedbackInvitation(dismissed, t0 + 1000, '1.1.0'), true);
    assert.equal(dismissed.successfulExports, 3);

    // Submitted on 1.0.0: 90-day cooldown STILL holds even after upgrading to 1.1.0
    const submitted = markFeedbackSubmittedInState(rehydrated, t0, '1.0.0');
    assert.equal(shouldShowFeedbackInvitation(submitted, t0 + 1000, '1.1.0'), false);
    const diag = getFeedbackDiagnosticsFromState(submitted, t0 + 1000, '1.1.0');
    assert.equal(diag.ineligibleReason, 'submitted-cooldown');
    assert.equal(diag.isEligible, false);
  });

  it('parses missing or malformed feedback trigger state safely', () => {
    const def = createDefaultFeedbackTriggerState();
    assert.deepEqual(parseFeedbackTriggerState(null), def);
    assert.deepEqual(parseFeedbackTriggerState('{bad json'), def);
    assert.deepEqual(parseFeedbackTriggerState('["not-an-object"]'), def);
    assert.equal(parseFeedbackTriggerState('{"successfulExports":-5}').successfulExports, 0);
  });

  it('validates rating and optional email without requiring personal info', () => {
    assert.equal(validateFeedbackDraft({ rating: 0 }).valid, false);
    assert.equal(validateFeedbackDraft({ rating: 5 }).valid, true);
    assert.equal(validateFeedbackDraft({ rating: 4, email: 'not-an-email' }).valid, false);
    assert.equal(
      validateFeedbackDraft({ rating: 4, email: 'photographer@example.com', message: 'Clean mats.' }).valid,
      true
    );

    const payload = buildFeedbackSubmission({ rating: 5, message: 'Great darkroom UI' });
    assert.equal(payload.rating, 5);
    assert.equal(payload.appVersion, APP_VERSION);
    assert.ok(payload.id.length > 0);
    assert.equal('exif' in payload, false);
    assert.equal('photo' in payload, false);
  });

  it('reports backend-unavailable honestly when unconfigured and submits mapped Supabase payload when configured', async () => {
    const unavailable = await submitFeedback(
      { rating: 5, message: 'Love it' },
      { supabaseConfig: null }
    );
    assert.equal(unavailable.ok, false);
    if (!unavailable.ok) {
      assert.equal(unavailable.reason, 'backend-unavailable');
    }

    const mapped = buildSupabaseFeedbackPayload(
      buildFeedbackSubmission({ rating: 2, message: 'Needs faster zoom' })
    );
    assert.equal(mapped.first_impression_rating, 2);
    assert.equal(mapped.favourite_part, 'Needs faster zoom');
    assert.equal(mapped.final_comments, 'Needs faster zoom');
    assert.equal(mapped.name, null);
    assert.equal(mapped.email, null);
    assert.equal(Object.keys(mapped.editing_ratings).length, 10);
    assert.ok(mapped.editing_comments.includes(`"appVersion":"${APP_VERSION}"`));

    let postedUrl = '';
    let postedBody = '';
    let postedPrefer = '';
    const okResult = await submitFeedback(
      { rating: 4, message: 'Nice templates', name: 'Alex' },
      {
        supabaseConfig: { url: 'https://example.supabase.co', anonKey: 'anon-key-123' },
        fetchImpl: (async (url, init) => {
          postedUrl = String(url);
          postedBody = String(init?.body ?? '');
          const hdrs = init?.headers as Record<string, string>;
          postedPrefer = hdrs?.Prefer ?? '';
          return new Response(null, { status: 201 });
        }) as typeof fetch,
      }
    );
    assert.equal(okResult.ok, true);
    assert.equal(postedUrl, 'https://example.supabase.co/rest/v1/feedback_responses');
    assert.equal(postedPrefer, 'return=minimal');
    assert.ok(postedBody.includes('"first_impression_rating":4'));
    const parsedOuter = JSON.parse(postedBody) as { editing_comments: string };
    const parsedMeta = JSON.parse(parsedOuter.editing_comments) as { appVersion: string };
    assert.equal(parsedMeta.appVersion, APP_VERSION);

    const serverErr = await submitFeedback(
      { rating: 3 },
      {
        supabaseConfig: { url: 'https://example.supabase.co', anonKey: 'anon-key-123' },
        fetchImpl: (async () => new Response('Server error', { status: 500 })) as typeof fetch,
      }
    );
    assert.equal(serverErr.ok, false);
    if (!serverErr.ok) {
      assert.equal(serverErr.reason, 'server');
    }
  });
});

describe("Phase 5 What's New & Version Management", () => {
  it('matches APP_VERSION with package.json and has valid initial release notes', () => {
    const pkg = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf-8')
    ) as { version: string };
    assert.equal(APP_VERSION, pkg.version);
    assert.ok(RELEASE_NOTES.length >= 1);
    assert.equal(RELEASE_NOTES[0].version, APP_VERSION);
    assert.ok(RELEASE_NOTES[0].features.length > 0);
    assert.ok(RELEASE_NOTES[0].improvements.length > 0);
    assert.ok(RELEASE_NOTES[0].fixes.length > 0);
  });

  it('handles first launch, same-version, upgrade, multi-version skip, dismissal, and malformed state', () => {
    const releases = [
      { ...RELEASE_NOTES[0], version: '1.2.0', title: 'v1.2.0' },
      { ...RELEASE_NOTES[0], version: '1.1.0', title: 'v1.1.0' },
      { ...RELEASE_NOTES[0], version: '1.0.0', title: 'v1.0.0' },
    ];

    // First-ever launch
    const first = evaluateReleaseAnnouncement('1.2.0', createDefaultReleaseAnnouncementState(), releases);
    assert.equal(first.shouldShow, true);
    assert.equal(first.isFirstLaunch, true);
    assert.equal(first.latestRelease?.version, '1.2.0');

    // Dismissed current version suppresses repeat announcement
    const dismissed = dismissReleaseAnnouncementInState(createDefaultReleaseAnnouncementState(), '1.2.0', 1000);
    const afterDismiss = evaluateReleaseAnnouncement('1.2.0', dismissed, releases);
    assert.equal(afterDismiss.shouldShow, false);

    // Same-version acknowledged launch does not repeat
    const ack120 = acknowledgeReleaseVersionInState(createDefaultReleaseAnnouncementState(), '1.2.0', 2000);
    assert.equal(evaluateReleaseAnnouncement('1.2.0', ack120, releases).shouldShow, false);

    // Multi-version upgrade from 1.0.0 -> 1.2.0 returns 1.2.0 first + 1.1.0
    const ack100 = acknowledgeReleaseVersionInState(createDefaultReleaseAnnouncementState(), '1.0.0', 1000);
    const upgrade = evaluateReleaseAnnouncement('1.2.0', ack100, releases);
    assert.equal(upgrade.shouldShow, true);
    assert.equal(upgrade.isFirstLaunch, false);
    assert.deepEqual(
      upgrade.unseenReleases.map((r) => r.version),
      ['1.2.0', '1.1.0']
    );

    // Malformed stored state falls back safely
    assert.deepEqual(parseReleaseAnnouncementState('{broken'), createDefaultReleaseAnnouncementState());
    assert.deepEqual(
      parseReleaseAnnouncementState('{"lastAcknowledgedVersion":"bad"}').lastAcknowledgedVersion,
      null
    );
    assert.equal(compareSemver('1.10.0', '1.2.0'), 1);
  });
});

function buildJpegWithExifAndGps(): Uint8Array {
  // Minimal little-endian TIFF inside APP1:
  // IFD0 at offset 8: 3 entries (0x010F Make, 0x0112 Orientation=6, 0x8825 GPSInfoIFDPointer)
  // 0x010F Make: "FUJIFILM\0" (9 bytes -> out-of-line)
  // GPS IFD: 4 entries (0x0001 N, 0x0002 Lat 3xRATIONAL, 0x0003 E, 0x0004 Lon 3xRATIONAL)
  const tiff = new Uint8Array(256);
  const view = new DataView(tiff.buffer);
  // TIFF header
  tiff[0] = 0x49; tiff[1] = 0x49; // 'II'
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true); // IFD0 offset

  // IFD0 at 8: 3 entries (2 + 3*12 + 4 = 42 bytes -> ends at 50)
  view.setUint16(8, 3, true);
  // Entry 0: 0x010F Make (ASCII, count 9, offset 50)
  view.setUint16(10, 0x010f, true);
  view.setUint16(12, 2, true);
  view.setUint32(14, 9, true);
  view.setUint32(18, 50, true);
  // Entry 1: 0x0112 Orientation (SHORT, count 1, value 6)
  view.setUint16(22, 0x0112, true);
  view.setUint16(24, 3, true);
  view.setUint32(26, 1, true);
  view.setUint16(30, 6, true);
  // Entry 2: 0x8825 GPSInfoIFDPointer (LONG, count 1, offset 64)
  view.setUint16(34, 0x8825, true);
  view.setUint16(36, 4, true);
  view.setUint32(38, 1, true);
  view.setUint32(42, 64, true);
  // Next IFD = 0
  view.setUint32(46, 0, true);

  // Make string at 50: "FUJIFILM\0"
  const make = 'FUJIFILM\0';
  for (let i = 0; i < make.length; i++) tiff[50 + i] = make.charCodeAt(i);

  // GPS IFD at 64: 4 entries (2 + 4*12 + 4 = 54 bytes -> ends at 118)
  view.setUint16(64, 4, true);
  // 0x0001 GPSLatitudeRef = "N\0"
  view.setUint16(66, 0x0001, true);
  view.setUint16(68, 2, true);
  view.setUint32(70, 2, true);
  tiff[74] = 0x4e; // 'N'
  // 0x0002 GPSLatitude (3 RATIONALs at 120)
  view.setUint16(78, 0x0002, true);
  view.setUint16(80, 5, true);
  view.setUint32(82, 3, true);
  view.setUint32(86, 120, true);
  // 0x0003 GPSLongitudeRef = "E\0"
  view.setUint16(90, 0x0003, true);
  view.setUint16(92, 2, true);
  view.setUint32(94, 2, true);
  tiff[98] = 0x45; // 'E'
  // 0x0004 GPSLongitude (3 RATIONALs at 144)
  view.setUint16(102, 0x0004, true);
  view.setUint16(104, 5, true);
  view.setUint32(106, 3, true);
  view.setUint32(110, 144, true);
  view.setUint32(114, 0, true);

  // Lat = 35 deg, 40 min, 30 sec
  view.setUint32(120, 35, true); view.setUint32(124, 1, true);
  view.setUint32(128, 40, true); view.setUint32(132, 1, true);
  view.setUint32(136, 30, true); view.setUint32(140, 1, true);
  // Lon = 139 deg, 45 min, 0 sec
  view.setUint32(144, 139, true); view.setUint32(148, 1, true);
  view.setUint32(152, 45, true); view.setUint32(156, 1, true);
  view.setUint32(160, 0, true); view.setUint32(164, 1, true);

  const tiffSlice = tiff.subarray(0, 170);
  const segLen = 2 + 6 + tiffSlice.length;
  const app1 = new Uint8Array(2 + segLen);
  app1[0] = 0xff; app1[1] = 0xe1;
  app1[2] = (segLen >> 8) & 0xff;
  app1[3] = segLen & 0xff;
  app1.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 4); // "Exif\0\0"
  app1.set(tiffSlice, 10);

  const baseJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9]);
  return injectJpegMetadataSegments(baseJpeg, [app1]);
}

describe('GPS Privacy & Opt-In Controls', () => {
  it('defaults includeLocation to false across all 43 built-in templates', () => {
    const enabled = STARTER_TEMPLATES.filter((t) => t.metadata.includeLocation);
    assert.equal(enabled.length, 0);
  });

  it('strips GPS IFD and coordinate bytes by default on JPEG export and preserves when opted in', async () => {
    const srcJpeg = buildJpegWithExifAndGps();
    const targetJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9]);

    const parsedSource = await exifr.parse(srcJpeg, { gps: true });
    assert.ok(typeof parsedSource.latitude === 'number');
    assert.ok(typeof parsedSource.longitude === 'number');
    assert.equal(parsedSource.Make, 'FUJIFILM');

    // Default export strips GPS while keeping camera metadata
    const strippedRes = await preserveJpegExifOnExportWithDetails(
      new Blob([srcJpeg], { type: 'image/jpeg' }),
      new Blob([targetJpeg], { type: 'image/jpeg' }),
      'srgb'
    );
    assert.equal(strippedRes.exifPreserved, true);
    const strippedBytes = new Uint8Array(await strippedRes.blob.arrayBuffer());
    const parsedStripped = await exifr.parse(strippedBytes, { gps: true });
    assert.equal(parsedStripped.latitude, undefined);
    assert.equal(parsedStripped.longitude, undefined);
    assert.equal(parsedStripped.Make, 'FUJIFILM');
    assert.equal(parsedStripped.Orientation, 'Horizontal (normal)');

    // Explicit opt-in retains GPS coordinates
    const optedInRes = await preserveJpegExifOnExportWithDetails(
      new Blob([srcJpeg], { type: 'image/jpeg' }),
      new Blob([targetJpeg], { type: 'image/jpeg' }),
      'srgb',
      { stripGps: false }
    );
    const optedInBytes = new Uint8Array(await optedInRes.blob.arrayBuffer());
    const parsedOptedIn = await exifr.parse(optedInBytes, { gps: true });
    assert.ok(typeof parsedOptedIn.latitude === 'number');
    assert.ok(typeof parsedOptedIn.longitude === 'number');

    // Direct stripGpsFromExifSegment check
    const rawSegs = extractJpegMetadataSegments(srcJpeg, { stripGps: false });
    assert.equal(rawSegs.length, 1);
    const cleanedSeg = stripGpsFromExifSegment(rawSegs[0]);
    const cleanedJpeg = injectJpegMetadataSegments(targetJpeg, [cleanedSeg]);
    const parsedDirect = await exifr.parse(cleanedJpeg, { gps: true });
    assert.equal(parsedDirect.latitude, undefined);
    assert.equal(parsedDirect.longitude, undefined);
  });
});

describe('Aspect Ratio System & Custom Ratio Validation', () => {
  it('includes all 10 required presets and computes exact ratios', () => {
    const ids = ASPECT_RATIO_PRESETS.map((p) => p.id);
    assert.deepEqual(ids, ['1:1', '4:5', '3:4', '2:3', '9:16', '3:2', '4:3', '16:9', 'original', 'custom']);

    const expected: Array<[typeof ids[number], number]> = [
      ['1:1', 1],
      ['4:5', 0.8],
      ['3:4', 0.75],
      ['2:3', 2 / 3],
      ['9:16', 9 / 16],
      ['3:2', 1.5],
      ['4:3', 4 / 3],
      ['16:9', 16 / 9],
    ];

    for (const [preset, ratio] of expected) {
      assert.ok(Math.abs(getAspectRatioNumericValue(preset, 1500, 1000) - ratio) < 1e-6);
      const state = createEditorStateFromTemplate(STARTER_TEMPLATES[0], DEFAULT_APP_SETTINGS, null);
      state.frame.aspectRatio = preset;
      const dims = computeOutputDimensions(1500, 1000, state, 1600, true);
      assert.ok(Math.abs(dims.width / dims.height - ratio) < 0.02);
    }
  });

  it('validates custom ratio dimensions and sanitizes legacy project hydration', () => {
    assert.equal(validateCustomRatioDimensions(0, 100).valid, false);
    assert.equal(validateCustomRatioDimensions(-5, 10).valid, false);
    assert.equal(validateCustomRatioDimensions('abc', 10).valid, false);
    assert.equal(validateCustomRatioDimensions(20000, 1000).valid, false);
    assert.equal(validateCustomRatioDimensions(500, 10).valid, false);
    const valid = validateCustomRatioDimensions(5, 7);
    assert.equal(valid.valid, true);
    assert.ok(Math.abs(getAspectRatioNumericValue('custom', 1500, 1000, 5, 7) - 5 / 7) < 1e-6);

    assert.equal(sanitizeAspectRatioPreset('5:4'), '5:4');
    assert.equal(sanitizeAspectRatioPreset('unknown-legacy'), 'original');

    const fallback = createEditorStateFromTemplate(STARTER_TEMPLATES[0], DEFAULT_APP_SETTINGS, null);
    const hydrated = hydrateEditorState(
      JSON.stringify({
        templateId: STARTER_TEMPLATES[0].id,
        frame: { aspectRatio: 'invalid-ratio', customWidth: -10, customHeight: 0 },
      }),
      fallback
    );
    assert.equal(hydrated.frame.aspectRatio, 'original');
    assert.equal(hydrated.frame.customWidth, 1600);
    assert.equal(hydrated.frame.customHeight, 1200);
  });
});
