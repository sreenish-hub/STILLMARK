<div align="center">

# STILLMARK

**Photography. Framed with intention.**

STILLMARK is a photography-focused web application that helps photographers transform their photographs into professionally presented visual stories through customizable EXIF metadata, camera information, typography, and personal branding.

[![Live Demo](https://img.shields.io/badge/Live_App-stillmark--blue.vercel.app-8C9C7B?style=for-the-badge)](https://stillmark-blue.vercel.app/)
[![GitHub Repo](https://img.shields.io/badge/GitHub-sreenish--hub%2FSTILLMARK-252622?style=for-the-badge&logo=github)](https://github.com/sreenish-hub/STILLMARK)
[![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

</div>

---

## Project Preview

### Studio Home & Upload Workspace
![STILLMARK Studio Home](docs/screenshots/studio-home.png)

### Curated Template Library
![STILLMARK Template Library](docs/screenshots/template-library.png)

### Darkroom Editor Workspace
![STILLMARK Editor Workspace](docs/screenshots/editor-workspace.png)

### High-Resolution Export & Mobile Workspace

| High-Resolution Export Modal | Mobile Editor (`390 × 844`) |
| :---: | :---: |
| ![STILLMARK Export Modal](docs/screenshots/export-modal.png) | ![STILLMARK Mobile Editor](docs/screenshots/mobile-editor.png) |

---

## Features

- **43 Built-in Frame Templates + Custom Templates**
  - Organized across **Original Archive**, **Curated Studio**, and **Typography & Editorial** (`001`–`043`), including flagship layouts such as *Wetzlar Gallery Mat*, *Cereal Whisper*, *Magnum Contact Sheet*, *Frosted Glass Capsule*, and *QUIET FORM*.
  - Search, category/personality filtering, favorites, **Smart Shuffle** (5-swatch color palette matching), and custom template duplication/saving.
- **Local EXIF Inspection & Metadata Customization**
  - Extracts camera make/model, lens model, aperture, shutter speed, ISO, focal length (with optional 35mm-equivalent toggle), exposure compensation, and capture date locally in the browser via `exifr`.
  - Supports per-field visibility toggles, custom overrides, and automatic camera brand badge detection.
- **Text Studio & Bundled Typography**
  - Add independent universal or per-template text layers with **19 locally bundled `@fontsource/*` typefaces** (calligraphy, editorial serif, sans-serif, and monospace), **8 curated presets**, and custom preset saving.
- **Watermark Studio & Personal Branding**
  - Upload custom PNG or SVG marks (persisted locally in `IndexedDB`), adjust corner placement, scale, and opacity, and customize photographer credits, monograms, and *hanko* chops.
- **Image Framing & Canvas Controls**
  - Supports `Original`, `1:1`, `3:2`, `4:3`, `4:5`, `5:4`, `9:16`, `16:9`, and `Custom` aspect ratios with `Contain`, `Cover`, and `Fill Blur` placement, zoom, pan, 90° rotation, flips, undo/redo history, and **Before / After** comparison.
- **High-Resolution Export**
  - Exports **PNG** and **JPEG** compositions at `1×`, `2×`, or `Native` resolution (capped at `4096 px` on the longest edge) with live output pixel previews, quality control, and optional `APP1` EXIF + compatible `ICC` profile preservation on JPEG exports.
- **Local Project Archive & Studio Themes**
  - Save, update in place, duplicate (`Save As New`), rename, and reopen projects with framed thumbnails stored locally in `IndexedDB`, paired with **Matte Black** (default) and **Light** UI themes.
- **What's New & Review-First Feedback**
  - Version-aware **What's New** release notes (`Settings → What’s New`) driven by `package.json` version metadata, plus a non-intrusive star review system connected to the shared **STILLMARK INSIGHTS** Supabase project.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Framer Motion, Lucide React |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`), CSS custom properties (Matte Black & Light themes), `@fontsource/*` bundled fonts |
| **Backend & Database** | Local-first `IndexedDB` + `localStorage` for studio state & projects; Supabase REST API (`public.feedback_responses` with RLS `INSERT`-only policy) for optional review submissions |
| **Image Processing** | HTML5 `<canvas>` 2D composition engine, `exifr` (local EXIF parsing), custom JPEG `APP1`/`APP2` segment preserver |
| **Testing** | Node.js built-in test runner (`node --experimental-strip-types --test`) with `node:assert/strict` |
| **Deployment** | Vercel (static Vite build + cookieless Vercel Web Analytics in production) |

---

## Installation & Setup

### Prerequisites

- **Node.js** `22+` (required for native TypeScript stripping in `node --experimental-strip-types --test`)
- **npm** `10+`

### 1. Clone the repository

```bash
git clone https://github.com/sreenish-hub/STILLMARK.git
cd STILLMARK
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables (optional, for centralized reviews)

```bash
cp .env.example .env.local
```

Edit `.env.local` with your Supabase project URL and public anonymous/publishable key (see [Environment Variables](#environment-variables) below). STILLMARK's photo editor, EXIF inspector, templates, and exports work 100% locally even without these variables set.

### 4. Start the development server

```bash
npm run dev
```

### 5. Build & preview for production

```bash
npm run build
npm run preview
```

### 6. Run unit tests

```bash
node --experimental-strip-types --test tests/core.test.ts
```

---

## Environment Variables

Create a `.env.local` file in the project root (see [.env.example](.env.example)):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

- **Public client variables:** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are safe to expose in client-side Vite builds **only** when protected by Supabase Row Level Security (RLS) so anonymous clients can `INSERT` reviews without `SELECT`, `UPDATE`, or `DELETE` privileges.
- **Keep secret:** Never place `SUPABASE_SERVICE_ROLE_KEY`, database passwords, or admin credentials in `VITE_*` variables or frontend code, and never commit `.env.local` or `.env` files to Git.

---

## Project Architecture

```text
STILLMARK/
├── docs/
│   └── screenshots/          # Application screenshots used in README
├── public/
│   ├── assets/camera-brands/ # Camera & smartphone brand logo assets + manifest
│   └── brands/               # SVG/PNG brand marks for template headers
├── src/
│   ├── components/
│   │   ├── common/           # ErrorBoundary, StudioDialog, StudioUI primitives
│   │   ├── editor/           # CanvasPreview, Left/Right panels, Text Studio, TemplateCarousel
│   │   ├── export/           # ExportModal (PNG/JPEG, scaling, EXIF/ICC options)
│   │   ├── feedback/         # FeedbackDialog & post-export FeedbackInvitationBanner
│   │   ├── navigation/       # AppShell (desktop sidebar, header actions, mobile nav)
│   │   ├── releases/         # WhatsNewDialog (first-launch & upgrade modal)
│   │   ├── templates/        # TemplatePreviewCanvas
│   │   └── upload/           # PhotoUploadZone with magic-byte validation
│   ├── config/               # Brand constants (brand.ts) & centralized version (version.ts)
│   ├── data/
│   │   ├── brands/           # Camera brand detection rules
│   │   ├── fonts/            # 19 Text Studio font definitions & 8 curated presets
│   │   ├── releases/         # Structured release notes (releaseNotes.ts)
│   │   └── templates/        # 43 built-in templates (original, curated 25, typography)
│   ├── hooks/                # useHistoryState (undo/redo), useSmartShuffle
│   ├── pages/                # Home, Editor, Templates, Inspector, Watermark, Projects, Settings, WhatsNew
│   ├── services/
│   │   ├── brands/           # Optical brand logo trimming & scaling
│   │   ├── canvas/           # 2D canvas renderer, layout engines & text layer renderer
│   │   ├── color/            # 5-swatch palette extraction
│   │   ├── exif/             # exifr extraction & JPEG APP1/APP2 metadata preservation
│   │   ├── feedback/         # Review trigger state, cooldowns & Supabase REST submission
│   │   ├── image/            # Magic-byte validation, decoding & thumbnail generation
│   │   ├── releases/         # Semver comparison & announcement acknowledgement state
│   │   ├── storage/          # IndexedDB (projects, active session, logos) & localStorage
│   │   └── templates/        # Smart Shuffle color-matching scorer
│   ├── types/                # Shared TypeScript interfaces
│   ├── utils/                # WCAG contrast & semantic color helpers
│   ├── App.tsx               # Root application state, lazy routes & dialog coordination
│   └── main.tsx              # Entry point & bundled font imports
├── tests/
│   └── core.test.ts          # Automated unit test suite
├── .env.example              # Safe environment variable template
├── index.html                # HTML shell
├── package.json              # Scripts & dependencies
└── vite.config.ts            # Vite + Tailwind v4 + manual chunk splitting + version define
```

---

## Testing & Quality

- **Automated Unit Tests (`tests/core.test.ts`):** Covers WCAG contrast & semantic colors, camera brand detection, upload magic-byte validation, EXIF extraction safety, `EditorState` hydration, 43-template registration, JPEG `APP1`/`ICC` segment injection, project `Save` vs `Save As New` resolution, review trigger cooldowns/diagnostics, and `What's New` semver detection.
  ```bash
  node --experimental-strip-types --test tests/core.test.ts
  ```
- **TypeScript & Production Build Check:**
  ```bash
  npm run build
  ```
  Runs `tsc -b` followed by `vite build` with route-level code splitting (`EditorPage`, `TemplatesPage`, `InspectorPage`, `WatermarkPage`, `ProjectsPage`, `SettingsPage`, `WhatsNewPage`).

---

## Future Improvements *(Planned — Not Yet Implemented)*

- **Batch Framing & Export:** Apply a selected template and export multiple photographs in a single batch or ZIP archive.
- **RAW / DNG Preview Support:** Client-side decoding or embedded JPEG preview extraction for camera RAW files.
- **Backup & Restore:** Export and import local `IndexedDB` projects as portable archive bundles.
- **Custom Font Upload:** Allow photographers to load personal `.woff2` / `.ttf` typefaces into Text Studio.

---

## Author

**Sreenish T**

- Portfolio: [portfolio-lyart-phi-8vjg77qqtm.vercel.app](https://portfolio-lyart-phi-8vjg77qqtm.vercel.app/)
- GitHub: [@sreenish-hub](https://github.com/sreenish-hub)
