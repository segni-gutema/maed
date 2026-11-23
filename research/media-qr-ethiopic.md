# Research: Media, QR Codes, Ethiopic Text & Performance for Next.js + Vercel Blob

**Date:** 2026-11-23  
**Branch:** `research/media-qr-ethiopic`  
**Project:** maed (Next.js 16.4.6, React 19, Tailwind 4, Better Auth, Drizzle)

---

## Table of Contents

1. [Vercel Blob on Hobby Tier](#1-vercel-blob-on-hobby-tier)
2. [Client-Side Image Compression](#2-client-side-image-compression-from-phone-camera)
3. [next/image with Blob URLs](#3-nextimage-with-blob-urls)
4. [QR Code Generation](#4-qr-code-generation)
5. [A6 Print Card Composition](#5-a6-print-card-at-300dpi)
6. [Ethiopic Text Rendering](#6-ethiopic-text-rendering)
7. [Accessibility & Performance Budget](#7-accessibilityperformance-budget-for-public-menu)

---

## 1. Vercel Blob on Hobby Tier

### 1.1 Free Tier Limits (Hobby)

| Resource | Hobby Included | Pro (Usage-Based) | Notes |
|----------|---------------|-------------------|-------|
| **Blob Storage Size** | 1 GB/month | $0.023/GB-month | Monthly average of snapshots taken every 15 min |
| **Simple Operations** (reads, cache misses) | 10,000/month | $0.40/1M | Cache HITs don't count |
| **Advanced Operations** (writes, copies, lists) | 2,000/month | $5.00/1M | `put`, `upload`, `copy`, `list`, store creation |
| **Blob Data Transfer** (downloads) | 10 GB/month | $0.05/GB (iad1) | Separate from Fast Data Transfer |
| **CDN Requests** | 10M/month | Included in Flat Rate CDN | Each blob URL access = 1 request |
| **Fast Origin Transfer** (cache miss) | 100 GB/month | $0.06/GB (iad1) | Only on cache MISS |

**Key Hobby constraints:** Exceeding limits pauses Blob access for 30 days — no overage charges. [[1]](#ref-1)

### 1.2 Upload Options

| Method | Max Size | Use Case | Data Transfer Cost |
|--------|----------|----------|-------------------|
| **Server Upload** (`put()`) | 4.5 MB (Function body limit) | Small files, server-controlled | Fast Data Transfer on upload |
| **Client Upload** (`upload()` from `@vercel/blob/client`) | 5 TB (multipart >100 MB) | Large files, direct browser→Blob | **No upload transfer charges** |
| **Multipart Upload** | 5 TB | Files >100 MB | Splits into parts; each part = 1 Advanced Op |

**Recommendation:** Use **client uploads** for phone photos (typically 4–8 MB). Server uploads hit the 4.5 MB Vercel Function body limit. [[2]](#ref-2)

### 1.3 Public vs Private Access

| Aspect | Public Store | Private Store |
|--------|--------------|---------------|
| **Read Access** | Anyone with URL | Authenticated (token required) |
| **Write Access** | Authenticated | Authenticated |
| **Delivery** | Direct blob URL via CDN | Through your Function (`get()` + stream) |
| **Best For** | Public images, videos, assets | User documents, sensitive content |
| **next/image** | ✅ Direct URL | ❌ Must proxy via Function route |

**Critical:** Access mode is **immutable** after store creation. Choose deliberately. [[3]](#ref-3)

### 1.4 Caching Behavior

- **Default:** Vercel CDN caches blobs for **up to 1 month** (`Cache-Control: public, max-age=0, must-revalidate` stripped of `s-maxage` for browser).
- **Customize:** Set `cacheControlMaxAge` on upload (minimum 60 seconds).
- **Public blobs:** Browser + CDN both cache. Cache key = URL + query string.
- **Private blobs:** CDN caches; browser caching controlled by your Function's `Cache-Control` header.
- **Cache size limit:** 512 MB/blob. Larger blobs = always cache MISS + Fast Origin Transfer charges. [[4]](#ref-4)

### 1.5 Rate Limits (Operations/Minute)

| Plan | Simple Ops | Advanced Ops |
|------|------------|--------------|
| Hobby | 1,200/min (20/s) | 900/min (15/s) |
| Pro | 7,200/min (120/s) | 4,500/min (75/s) |

Rate limits are per-operation, not per-HTTP-request (batch `del()` counts each blob). [[1]](#ref-1)

---

## 2. Client-Side Image Compression from Phone Camera

### 2.1 Recommended Library: `browser-image-compression`

**Package:** `browser-image-compression` v2.0.2 (MIT, ~55 KB raw / ~20 KB gzipped) [[5]](#ref-5)  
**Maintained:** Yes — latest release March 2026, 300+ commits, 294 dependents.

### 2.2 Optimal Settings for ~1600px WebP Output

```ts
import imageCompression from 'browser-image-compression';

const compressedFile = await imageCompression(file, {
  maxSizeMB: 0.8,                    // Target ~800 KB max
  maxWidthOrHeight: 1600,            // Downscale to 1600px max dimension
  useWebWorker: true,                // Non-blocking (OffscreenCanvas)
  fileType: 'image/webp',            // WebP: 25–35% smaller than JPEG at same quality
  initialQuality: 0.8,               // Seed binary search at q=0.8
  maxIteration: 10,                  // Default; enough for convergence
  preserveExif: false,               // Strip GPS/metadata (privacy + size)
  exifOrientation: -1,               // Auto-detect & correct orientation
  onProgress: (pct) => setProgress(pct), // Optional UI feedback
});
```

**Expected output:** 12 MP phone photo (4032×3024, ~5.8 MB JPEG) → 1600×1200 WebP ~280 KB in ~600 ms on mid-range Android. [[6]](#ref-6)

### 2.3 EXIF Orientation Handling

- **Problem:** Phone cameras store landscape pixels + EXIF orientation flag (1–8). Browsers inconsistently honor it on `<canvas>`.
- **Solution:** `browser-image-compression` auto-detects (`exifOrientation: -1`) and rotates canvas to match. Uses `createImageBitmap()` which applies `imageOrientation: "from-image"` by default (standard behavior). [[7]](#ref-7)
- **Manual override:** Pass explicit `exifOrientation: 1–8` if needed.
- **Note:** `preserveExif: true` only works for JPEG output (not WebP).

### 2.4 Browser Support (2026)

| Feature | Chrome | Firefox | Safari | Edge |
|---------|--------|---------|--------|------|
| `OffscreenCanvas` | ✅ | ✅ | ✅ (16.4+) | ✅ |
| `canvas.toBlob('image/webp')` | ✅ | ✅ | ✅ (16.4+) | ✅ |
| `createImageBitmap()` | ✅ | ✅ | ✅ | ✅ |
| Web Workers | ✅ | ✅ | ✅ | ✅ |

**Fallback:** Library falls back to main thread if `OffscreenCanvas` unavailable. [[5]](#ref-5)

### 2.5 Input Constraints

- **Accept:** `image/jpeg`, `image/png`, `image/webp`, `image/bmp`
- **Reject:** HEIC/HEIF (iPhone default) — not supported in Canvas API. Convert server-side or guide users to "Most Compatible" camera setting.
- **Max input size:** Enforce 50 MB client-side to prevent OOM on low-end devices. [[8]](#ref-8)

---

## 3. next/image with Blob URLs

### 3.1 Required `remotePatterns` Configuration

For **public** Blob stores (only), add the store hostname to `next.config.ts`:

```ts
// next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'your-store-id.public.blob.vercel-storage.com',
        pathname: '/**', // or restrict to '/uploads/**'
      },
    ],
    // Optional: optimize formats
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
};

export default nextConfig;
```

**Critical:** `next/image` with direct Blob URLs **only works with public stores**. Private blobs must be served via a Function route (e.g., `/api/blob/[pathname]`). [[9]](#ref-9)

### 3.2 Optimization Behavior with External URLs

- **On-demand optimization:** Vercel fetches source image, resizes, converts to AVIF/WebP, caches on CDN.
- **Cache key:** Project ID + query params (`q`, `w`, `url`) + `Accept` header + content hash.
- **Cache TTL:** Up to 31 days for remote images (configurable via `minimumCacheTTL`).
- **No build-time analysis:** Must provide `width`/`height` or use `fill` + `sizes`.
- **Unoptimized fallback:** Set `unoptimized={true}` to bypass optimization (serves original). [[10]](#ref-10)

### 3.3 Fallback Strategies

| Scenario | Strategy |
|----------|----------|
| Private store | Proxy via `/api/blob/[pathname]` route that calls `get()` and streams with `Cache-Control` |
| Blob URL changes | Add `?v=<hash>` query param to bust browser cache (CDN updates within 60s) |
| Optimization fails | `unoptimized={true}` + manual `srcSet`/`sizes` |
| Large blobs (>512 MB) | Always cache MISS → consider smaller variants or direct `<img>` |

---

## 4. QR Code Generation

### 4.1 Recommended Library: `qrcode` (node-qrcode)

**Package:** `qrcode` v1.5.4 (MIT, ~30 KB, 2.5M weekly downloads) [[11]](#ref-11)  
**Maintained:** Yes — active, zero dependencies, works in Node.js + browser.  
**Output formats:** SVG (string), PNG (Buffer/Uint8Array), Data URL, UTF-8 text, Canvas.

### 4.2 Level-H Error Correction & Quiet Zone

```ts
import QRCode from 'qrcode';

// SVG for print (vector, infinite resolution)
const svg = await QRCode.toString(url, {
  type: 'svg',
  errorCorrectionLevel: 'H',    // ~30% recovery (max)
  margin: 4,                    // Quiet zone: 4 modules (ISO minimum)
  width: 512,                   // Target pixel width (scales modules)
  color: {
    dark: '#000000',
    light: '#ffffff',           // or '#0000' for transparent
  },
});

// High-res PNG for screens (if SVG not accepted)
const pngDataUrl = await QRCode.toDataURL(url, {
  type: 'png',
  errorCorrectionLevel: 'H',
  margin: 4,
  width: 1024,                  // 2× for retina
  rendererOpts: { deflateLevel: 9 },
});
```

### 4.3 Error Correction Levels (ISO/IEC 18004)

| Level | Recovery | Capacity (bytes @ v40) | Module Density | Use Case |
|-------|----------|------------------------|----------------|----------|
| L | ~7% | 2,953 | Lowest | Clean screens, max data |
| M | ~15% | 2,331 | Medium | **Default** — general print/digital |
| Q | ~25% | 1,663 | High | Packaging, outdoor, light wear |
| H | ~30% | 1,273 | Highest | **Logo overlay, harsh environments** |

**Key insight:** Higher correction → larger version → denser modules. For same printed size, H needs larger physical dimensions. [[12]](#ref-12)

### 4.4 Quiet Zone Configuration

- **ISO minimum:** 4 modules (library default `margin: 4`).
- **Do not reduce below 4** — scanners fail to locate symbol.
- **For print:** Keep margin ≥ 4; add extra whitespace in layout if needed.
- **Logo overlay:** Use Level H + keep logo ≤ 30% of symbol area (typically ≤ 1/3 width centered). [[13]](#ref-13)

### 4.5 Test Matrix for iOS/Android Scanning

| Test Condition | iOS (Camera.app) | Android (Google Lens / Camera) |
|----------------|------------------|--------------------------------|
| Clean print (M) | ✅ | ✅ |
| Clean print (H) | ✅ | ✅ |
| 20% center logo (H) | ✅ | ✅ |
| 30% center logo (H) | ⚠️ Test | ⚠️ Test |
| Low contrast (gray on white) | ❌ | ❌ |
| Glossy laminate + flash | ⚠️ Test | ⚠️ Test |
| Curved surface (bottle) | ⚠️ (H helps) | ⚠️ (H helps) |
| Low light (10 lux) | ⚠️ Test | ⚠️ Test |
| Distance: 10 cm (A6 card) | ✅ | ✅ |
| Distance: 30 cm (poster) | ⚠️ Size-dependent | ⚠️ Size-dependent |

**Minimum module size for reliable scanning:** 0.3–0.4 mm (≈ 3–4 px at 300 DPI). For A6 card at 300 DPI, a version 6 QR (41×41 modules + 8 quiet zone = 49 modules) at 100 px/module = 4,900 px — too large. Target version 3–4 (29–33 modules) → ~120–150 mm width at 0.35 mm/module. Adjust `width`/`margin` to fit card layout. [[14]](#ref-14)

### 4.6 Alternative Libraries (if styling needed)

| Library | Zero-dep | SVG | PNG | Logo | Custom Shapes | Best For |
|---------|----------|-----|-----|------|---------------|----------|
| `qrcode` | ✅ | ✅ | ✅ | ❌ | ❌ | Standard generation |
| `qr-code-styling` | ❌ (canvas) | ✅ | ✅ | ✅ | ✅ (rounded, dots, gradients) | Branded/marketing QR |
| `@brajkowski/qr-code` | ✅ | ✅ | ✅ | ❌ | ❌ | Modern Node (v22+), CLI |
| `modqr` | ✅ | ✅ | ✅ | ✅ | ✅ (15+ styles) | Modern TS, advanced styling |

---

## 5. A6 Print Card at 300 DPI (105 mm × 148 mm = 1240 px × 1748 px)

### 5.1 Physical Specifications

| Property | Value |
|----------|-------|
| Trim size (portrait) | 105 mm × 148 mm (4.13″ × 5.83″) |
| **Pixels @ 300 DPI (trim)** | **1240 px × 1748 px** |
| Bleed (3 mm each side) | 111 mm × 154 mm |
| **Pixels @ 300 DPI (with bleed)** | **1311 px × 1819 px** |
| Safe zone | Keep critical content ≥ 5 mm inside trim |
| Aspect ratio | 1 : √2 (≈ 1 : 1.414) — "silver ratio" |

**Formula:** `pixels = (mm ÷ 25.4) × DPI` → `105 ÷ 25.4 × 300 = 1240.16 ≈ 1240` [[15]](#ref-15)

### 5.2 Composition Approaches (No PDF Engine)

| Approach | Pros | Cons | Best For |
|----------|------|------|----------|
| **Server-side SVG** (string concat / template) | Vector-sharp text/logo/QR; zero deps; small output; easy `@media print` | Manual layout; no auto-flow; complex for multi-line text | **Recommended** — logo + name + QR + caption |
| **Server-side Canvas** (`@napi-rs/canvas` or `canvas`) | Bitmap operations; image compositing; familiar API | Raster output (needs high DPI); native deps; heavier | When bitmap effects needed |
| **HTML + Print Stylesheet** (`@media print` + `@page`) | Declarative; CSS layout (flex/grid); browser print-to-PDF | Browser pagination quirks; font subsetting needed; headless Chrome for automation | Web-to-print workflows |
| **React + `@react-pdf/renderer`** | React components; Flexbox; PDF output | Extra dep (~200 KB); learning curve; not "no PDF engine" | Complex multi-page docs |

### 5.3 Recommended: Server-Side SVG Composition

```tsx
// lib/print-card.tsx
export function generateA6CardSvg({
  logoSvg,           // Inline SVG string
  venueName,         // Text
  qrSvg,             // QRCode.toString(..., { type: 'svg', margin: 4 })
  caption,           // Text
}: CardData): string {
  const width = 1240;   // 300 DPI trim width
  const height = 1748;  // 300 DPI trim height
  const bleed = 106;    // 3 mm = 35.4 px ≈ 36 px (use 36 for safety)
  const safeInset = 59; // 5 mm = 59 px

  // ViewBox uses mm for precision (1 user unit = 1 mm)
  // Trim: 105×148, Bleed: 111×154 → viewBox="-3 -3 111 154"
  return `
<svg xmlns="http://www.w3.org/2000/svg"
     width="111mm" height="154mm"
     viewBox="-3 -3 111 154"
     style="background: white;">
  <!-- Bleed background -->
  <rect x="-3" y="-3" width="111" height="154" fill="#fafafa"/>
  
  <!-- Trim line (for reference, remove in production) -->
  <rect x="0" y="0" width="105" height="148" fill="none" stroke="#ccc" stroke-width="0.2" stroke-dasharray="1,1"/>
  
  <!-- Safe zone -->
  <rect x="5" y="5" width="95" height="138" fill="none" stroke="#0f0" stroke-width="0.1" stroke-dasharray="2,2"/>
  
  <!-- Logo (top center, max 30mm wide) -->
  <g transform="translate(52.5, 15) scale(0.5)">
    ${logoSvg}
  </g>
  
  <!-- Venue name -->
  <text x="52.5" y="55" 
        font-family="Noto Sans Ethiopic, system-ui, sans-serif"
        font-size="6" font-weight="600" 
        text-anchor="middle" fill="#111">
    ${escapeXml(venueName)}
  </text>
  
  <!-- QR code (center, ~40mm = 1600px at 300 DPI) -->
  <g transform="translate(32.5, 70) scale(0.158)">
    ${qrSvg}
  </g>
  
  <!-- Caption (bottom) -->
  <text x="52.5" y="138" 
        font-family="Noto Sans Ethiopic, system-ui, sans-serif"
        font-size="3.5" 
        text-anchor="middle" fill="#444">
    ${escapeXml(caption)}
  </text>
</svg>`;
}
```

**Why SVG?**
- Text/QR/logo stay **vector-sharp** at any print size.
- QR code as SVG scales without module blur (critical for scanning).
- File size tiny (~5–15 KB).
- Can embed directly in HTML for `@media print` or convert to PNG via `sharp`/`resvg` for preview.

### 5.4 CSS Print Media Considerations (if using HTML route)

```css
/* globals.css or print.css */
@page {
  size: 105mm 148mm;        /* A6 portrait */
  margin: 0;                /* Handle bleed in SVG/viewBox */
}

@media print {
  .no-print { display: none !important; }
  .card {
    width: 105mm;
    height: 148mm;
    page-break-after: always;
    break-after: page;
  }
  /* Ensure images don't downscale */
  img, svg { max-width: 100%; height: auto; image-rendering: crisp-edges; }
}
```

**Test matrix:** Chrome, Firefox, Safari print preview + actual print to PDF. Pagination differs across engines. [[16]](#ref-16)

---

## 6. Ethiopic Text Rendering

### 6.1 Script & Unicode Coverage

| Block | Range | Characters | Notes |
|-------|-------|------------|-------|
| Ethiopic | U+1200–U+137F | 358 | Basic syllabary (Amharic, Tigrinya, Tigre, Ge'ez) |
| Ethiopic Supplement | U+1380–U+139F | 32 | Extended letters |
| Ethiopic Extended | U+2D80–U+2DDF | 96 | Historic/linguistic |
| Ethiopic Extended-A | U+AB00–U+AB2F | 48 | Gurage, Gamo, Gumuz |
| Ethiopic Extended-B | U+1E7E0–U+1E7FF | 28 | Modern Gurage orthography |
| **Total** | — | **~562** | Unicode 14.0+ |

Ethiopic is an **abugida** (syllabary) — each glyph = consonant + vowel. Requires OpenType shaping (GSUB/GPOS) for proper rendering. [[17]](#ref-17)

### 6.2 next/font Support for Noto Sans Ethiopic

```ts
// app/ui/fonts.ts
import { Noto_Sans_Ethiopic } from 'next/font/google';

export const notoSansEthiopic = Noto_Sans_Ethiopic({
  subsets: ['ethiopic'],           // Critical: loads only Ethiopic glyphs
  weight: ['400', '500', '700'],   // Variable font: 100–900
  display: 'swap',
  preload: true,
  variable: '--font-ethiopic',
  fallback: ['system-ui', 'sans-serif'],
  adjustFontFallback: true,        // Auto-generates metric-compatible fallback
});
```

**Subsetting:** `next/font/google` **automatically subsets** to requested `subsets` at build time. Specifying `subsets: ['ethiopic']` downloads only Ethiopic glyphs (~100–150 KB WOFF2 vs 1.1 MB full). [[18]](#ref-18)

### 6.3 Fallback Metrics & CLS Prevention

`next/font` auto-computes `size-adjust`, `ascent-override`, `descent-override` against **Arial** (sans-serif default) when `adjustFontFallback: true` (default). 

**Critical:** Your CSS `font-family` chain must match the fallback `next/font` computes against:

```css
/* globals.css */
:root {
  --font-ethiopic: 'Noto Sans Ethiopic', 'Noto Sans Ethiopic Fallback', system-ui, sans-serif;
}

/* If you override font-family, ensure Arial is in chain for sans-serif */
body { font-family: var(--font-ethiopic); }
```

Mismatch → CLS on font swap. [[19]](#ref-19)

### 6.4 Performance on Mid-Range Android (2026)

| Metric | Full Noto Sans Ethiopic (1.1 MB) | Subsetted (ethiopic only, ~130 KB WOFF2) |
|--------|----------------------------------|------------------------------------------|
| Download (4G, 10 Mbps) | ~900 ms | ~100 ms |
| Parse + layout | ~50 ms | ~20 ms |
| `font-display: swap` block period | 3 s (FOIT risk) | < 100 ms (FOUT barely visible) |
| **CLS risk** | High (layout shift on swap) | Negligible (metric fallback matches) |

**Recommendation:** Always subset via `subsets: ['ethiopic']`. Variable font (100–900) single file < static weights. [[18]](#ref-18)

### 6.5 Inter / Geist Do NOT Cover Ethiopic

| Font | Scripts Covered | Ethiopic (U+1200+) |
|------|-----------------|-------------------|
| **Inter** v4.0 | Latin, Latin-Ext, Greek, Greek-Ext, Cyrillic, Cyrillic-Ext, Vietnamese | ❌ **No** |
| **Geist** v5 | Latin, Latin-Ext, Turkish, Cyrillic, Cyrillic-Ext, Vietnamese | ❌ **No** |

**Evidence:** 
- Inter glyph coverage: 972 languages, but Ethiopic not listed. Fontsource shows 0% Ethiopic. [[20]](#ref-20)
- Geist: 513 languages (387 Latin + 39 Cyrillic + others). GitHub issue confirms "CJK and Arabic are not supported" — Ethiopic similarly absent. [[21]](#ref-21)

**Conclusion:** You **must** load a dedicated Ethiopic font (Noto Sans Ethiopic or Abyssinica SIL) for Ethiopic text. Inter/Geist will show tofu (□) for Ethiopic characters.

### 6.6 Alternative: Abyssinica SIL (Self-Hosted)

- **License:** SIL OFL 1.1 (free, modifiable, redistributable)
- **Coverage:** Complete Unicode 14.0 Ethiopic (all 5 blocks + Extended-B)
- **Features:** OpenType shaping (GPOS/GSUB) for proper syllable positioning
- **Weight:** Regular only (no bold/italic planned)
- **Self-host:** Download WOFF2 from [software.sil.org/abyssinica](https://software.sil.org/abyssinica) → use `next/font/local` [[22]](#ref-22)

```ts
import localFont from 'next/font/local';

export const abyssinicaSIL = localFont({
  src: '../fonts/AbyssinicaSIL-Regular.woff2',
  display: 'swap',
  variable: '--font-ethiopic',
  fallback: ['system-ui', 'sans-serif'],
  adjustFontFallback: 'Arial',
});
```

---

## 7. Accessibility & Performance Budget for Public Menu

### 7.1 Realistic Image Sizes (Menu Context)

| Image Type | Max Display Size | Recommended Source | Compressed Target |
|------------|------------------|-------------------|-------------------|
| Hero/banner | 1200×600 (desktop) | 1600×900 WebP | 80–120 KB |
| Category icon | 80×80 | 160×160 WebP | 3–6 KB |
| Item photo (thumb) | 200×150 | 400×300 WebP | 15–25 KB |
| Item photo (modal) | 800×600 | 1200×900 WebP | 60–90 KB |
| QR code (print) | 40×40 mm | SVG (vector) | 2–5 KB |
| Logo | 120×40 | SVG or 240×80 WebP | 5–10 KB |

**Guideline:** Serve images at **2× max display density** for crispness. Use `next/image` with `sizes` to let browser pick correct `srcSet` candidate. [[23]](#ref-23)

### 7.2 JavaScript Payload Budgets

| Budget Tier | First-Load JS (gzipped) | Total Page Weight | Enforcement |
|-------------|------------------------|-------------------|-------------|
| **Strict** (content sites) | **< 100 KB** | < 300 KB | CI fail |
| **Standard** (interactive apps) | **< 170 KB** | < 500 KB | CI fail |
| **Lenient** (heavy dashboards) | < 250 KB | < 700 KB | CI warn |

**Current Next.js 16 baseline:** ~70 KB (app router, minimal deps). Each `use client` boundary adds chunk overhead.

### 7.3 Budget Enforcement Tooling

```json
// package.json
{
  "scripts": {
    "build": "next build",
    "analyze": "ANALYZE=true next build",
    "check-budget": "size-limit"
  },
  "devDependencies": {
    "@next/bundle-analyzer": "^16.4.6",
    "size-limit": "^11.0.0",
    "@size-limit/preset-app": "^11.0.0",
    "lighthouse-ci": "^0.14.0"
  }
}
```

```js
// size-limit.config.js
export default [
  { path: '.next/static/chunks/*.js', limit: '170 kB', gzip: true, name: 'First-load JS' },
  { path: '.next/static/css/*.css', limit: '30 kB', gzip: true, name: 'CSS' },
];
```

**CI (GitHub Actions):**
```yaml
- name: Check bundle size
  run: npx size-limit
- name: Lighthouse CI
  run: npx lhci autorun
  env:
    LHCI_GITHUB_APP_TOKEN: ${{ secrets.LHCI_GITHUB_APP_TOKEN }}
```

### 7.4 Core Web Vitals Targets (Public Menu)

| Metric | Target | Measurement |
|--------|--------|-------------|
| **LCP** | < 2.5 s | Lighthouse CI (lab) + RUM (field) |
| **INP** | < 200 ms | RUM (field) — main-thread budget |
| **CLS** | < 0.1 | Lighthouse CI + RUM |
| **FCP** | < 1.5 s | Lighthouse CI |
| **TBT** | < 200 ms | Lighthouse CI (proxy for INP) |

### 7.5 Quick Wins for Menu Page

1. **Keep menu rendering on Server Components** — no client JS for static content.
2. **`next/image` with accurate `sizes`** — prevents 100vw assumption on mobile.
3. **`next/font` with `display: 'swap'` + subset** — eliminates font CLS.
4. **Defer non-critical JS** — `next/dynamic(() => import('...'), { ssr: false })` for modals, QR generator.
5. **Preload hero image** — `<link rel="preload" as="image" href="/hero.webp" fetchpriority="high">` in layout.
6. **Inline critical CSS** — Next.js does this automatically for App Router.
7. **Use ISR** — `export const revalidate = 60` for cached menu pages (~80 ms TTFB).

---

## References

<a id="ref-1"></a>[1] Vercel Blob Pricing & Limits — https://vercel.com/docs/vercel-blob/usage-and-pricing  
<a id="ref-2"></a>[2] Vercel Blob Server Upload (4.5 MB limit) — https://vercel.com/docs/vercel-blob/server-upload  
<a id="ref-3"></a>[3] Vercel Blob Public vs Private Storage — https://vercel.com/docs/vercel-blob/public-storage  
<a id="ref-4"></a>[4] Vercel Blob Caching Behavior — https://vercel.com/docs/vercel-blob#caching  
<a id="ref-5"></a>[5] browser-image-compression v2.0.2 — https://github.com/Donaldcwl/browser-image-compression  
<a id="ref-6"></a>[6] Client-side Compression Performance (WASM vs Canvas) — https://webassembly-wasm.com/production-wasm-workloads-and-deployment/media-processing-and-codecs/compressing-images-before-upload-with-wasm  
<a id="ref-7"></a>[7] EXIF Orientation Handling in Browser — https://tarkarn.com/blog/browser-image-compression-guide  
<a id="ref-8"></a>[8] Browser Image Compression Caveats — https://www.npmjs.com/package/browser-image-compression  
<a id="ref-9"></a>[9] next/image with Vercel Blob URLs — https://vercel.com/docs/vercel-blob/public-storage#delivering-public-blobs  
<a id="ref-10"></a>[10] Next.js Image Optimization Remote Patterns — https://nextjs.org/docs/app/api-reference/components/image#remotepatterns  
<a id="ref-11"></a>[11] qrcode (node-qrcode) — https://github.com/soldair/node-qrcode  
<a id="ref-12"></a>[12] QR Code Error Correction Levels — https://www.qrcode.com/en/about/error_correction.html  
<a id="ref-13"></a>[13] QR Code Best Practices (Quiet Zone, Logo) — https://openqr.uk/guides/qr-code-best-practices  
<a id="ref-14"></a>[14] QR Code Module Size & Scanning Distance — https://imgkilo.com/guides/qr-code-error-correction-levels  
<a id="ref-15"></a>[15] A6 Size Pixel Conversion (300 DPI) — https://www.stressfreeprint.co.uk/postcard-size-guide  
<a id="ref-16"></a>[16] CSS Print Styling Guide — https://flaviocopes.com/css-printing  
<a id="ref-17"></a>[17] Unicode Ethiopic Blocks — https://www.unicode.org/Public/18.0.0/charts/PDF/U1200.pdf  
<a id="ref-18"></a>[18] Next.js Font Optimization (Subsetting) — https://nextjs.org/docs/app/api-reference/components/font  
<a id="ref-19"></a>[19] Improved Font Fallbacks (Next.js) — https://developer.chrome.com/blog/framework-tools-font-fallback  
<a id="ref-20"></a>[20] Inter Font Coverage — https://fontsource.org/fonts/inter/about  
<a id="ref-21"></a>[21] Geist Font Coverage — https://github.com/vercel/geist-font/issues/22  
<a id="ref-22"></a>[22] Abyssinica SIL Ethiopic Font — https://software.sil.org/abyssinica  
<a id="ref-23"></a>[23] Next.js Image Sizes Attribute Guide — https://aidtoolstack.com/blog/nextjs-image-optimization-complete-guide  

---

## Action Items for maed

1. **Add `@vercel/blob`** and create public store for menu images.
2. **Install `browser-image-compression`** for client-side photo upload → Blob.
3. **Configure `next.config.ts`** with Blob hostname in `images.remotePatterns`.
4. **Install `qrcode`** for server-side QR SVG generation (print cards).
5. **Add `Noto_Sans_Ethiopic`** via `next/font/google` with `subsets: ['ethiopic']`.
6. **Build SVG print card generator** (server-side, no PDF engine).
7. **Set up `size-limit` + Lighthouse CI** budgets in GitHub Actions.
8. **Test QR scanning** on iOS/Android at A6 card size before print.