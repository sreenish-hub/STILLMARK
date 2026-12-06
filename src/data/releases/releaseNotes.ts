import { APP_VERSION } from '../../config/version.ts';
import type { ReleaseNoteEntry } from '../../types';

export const RELEASE_NOTES: ReleaseNoteEntry[] = [
  {
    version: APP_VERSION,
    releaseDate: '2026-12-06',
    title: 'Studio Release — Editorial Framing & Text Studio',
    introduction:
      'STILLMARK brings darkroom-inspired framing, local EXIF precision, expressive typography, and offline-first project archiving together in a cohesive studio workspace.',
    features: [
      {
        title: 'Text Studio & Expressive Typography',
        description:
          'Add independent universal or per-template text layers with 19 bundled fonts, 8 curated presets, custom presets, and direct canvas positioning.',
      },
      {
        title: '43 Curated Templates & Typography Category',
        description:
          'Explore minimal gallery mats, film & analog borders, technical camera ledgers, and Typography & Editorial compositions numbered 001–043.',
      },
      {
        title: 'Local EXIF Inspector & JPEG Metadata Preservation',
        description:
          'Inspect camera, lens, and exposure metadata locally in your browser, with optional APP1 EXIF and compatible ICC profile retention on JPEG export.',
      },
      {
        title: 'Watermark Studio & Local Project Archive',
        description:
          'Apply custom PNG or SVG marks with corner and opacity controls, and save projects with framed thumbnails to local IndexedDB storage.',
      },
    ],
    improvements: [
      {
        title: 'Matte Black & Light Studio Themes',
        description:
          'Work in a distraction-free Matte Black darkroom interface by default or switch to Light mode in Settings without altering exported frames.',
      },
      {
        title: 'Refined Template Browsing & Smart Shuffle',
        description:
          'Filter by category, search by style, bookmark favorites, save custom templates, and get palette-matched recommendations from 5 extracted swatches.',
      },
      {
        title: 'Mobile Editing & Sticky Watermark Preview',
        description:
          'Edit on smaller viewports with a 4-tab mobile toolbar, pinned Watermark preview, and responsive Studio dialogs.',
      },
      {
        title: 'Export Dimension Clarity & Route Code Splitting',
        description:
          'Preview exact pixel dimensions across 1×, 2×, and Native scaling (capped at 4096px) while keeping workspace routes fast and lightweight.',
      },
    ],
    fixes: [
      {
        title: 'Project Update & Save As New',
        description:
          'Reopened projects default to their saved project name and update in place without creating unintended duplicates.',
      },
      {
        title: 'EXIF Field Clarity',
        description:
          'Unavailable EXIF tags remain clearly distinguished from manual overrides and are never exported as placeholder text.',
      },
      {
        title: 'Consistent Studio Dialogs',
        description:
          'Replaced native browser alerts and prompts with themed, keyboard-accessible Studio dialogs across save and reset flows.',
      },
    ],
  },
];
