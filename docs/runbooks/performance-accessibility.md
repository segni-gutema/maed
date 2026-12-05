# Performance and accessibility budget notes

Companion to [#42](https://github.com/segni-gutema/maed/issues/42) and the
build contract in [V1 §16](../..). These are the checks that were run against
the production build; real-device 4G and Lighthouse CI remain manual/out of
scope.

## Measured baseline

Local production build, `/m/demo`, 375 × 812, Chromium DevTools throttling
(`1.6 Mbps` down, `750 Kbps` up, `150 ms` latency):

| Metric | Budget | Result |
| --- | --- | --- |
| Public-menu first-load JS | < 170 KB gzipped | **138.4 KB** |
| LCP | < 2.5 s | **~1.06 s** (H1, three cold runs) |
| CLS | < 0.1 | **0.057** (font swap) |
| Horizontal scroll at 320 px | none | none on landing, public menu, dashboard and QR |
| Touch targets | ≥ 44 px | landing, public menu, dashboard and QR pass the automated scan |
| INP | < 200 ms | public menu ships no interactive client runtime; category chips are plain anchors |

The first-load figure counts every script resource in the initial document. It
was measured with `PerformanceResourceTiming.encodedBodySize` in
`tests/e2e/performance-accessibility.spec.ts`.

The automated browser test lives in
`tests/e2e/performance-accessibility.spec.ts` and covers:

- first-load JS and CLS budgets;
- no horizontal overflow at 320 px on `/`, `/m/[slug]`, `/dashboard`,
  `/dashboard/menu`, `/dashboard/qr` and `/dashboard/settings`;
- 44 px touch targets on the landing page, public menu, dashboard and QR tab;
- visible keyboard focus on the landing page;
- reduced-motion transitions and animations;
- Amharic and Tigrinya names at 320 px and 375 px, including the Noto Sans
  Ethiopic font load.

Run it with:

```bash
pnpm test:e2e tests/e2e/performance-accessibility.spec.ts
```

## What changed

- **Sentry is off the guest critical path.** `instrumentation-client.ts` loads
  the browser SDK after idle on owner surfaces and on navigation. Guest
  surfaces (`/`, `/m/[slug]`, legal pages) only pull it in when an error is
  actually reported, so the public menu does not download the SDK on a normal
  visit. Server and edge instrumentation are unchanged.
- **Public menu stays server-rendered.** Category chips and item cards are
  plain anchors/markup; the only client script is Vercel Analytics and the
  framework runtime. `next/image` keeps the cover, logo and item photos at
  fixed sizes with explicit `sizes`.
- **Sold out is text, not a tint.** The item keeps normal-contrast text and
  shows a `Sold out` pill; the old translucent card treatment was removed
  because it dropped text below AA.
- **Dashboard skeletons.** Every dashboard read now has a route-level
  `loading.tsx` (home, QR, preview, item edit/new) alongside the existing menu,
  category and settings skeletons. The skeleton shells mirror the final layout
  to avoid layout shift.
- **Touch targets and focus.** Small dashboard icon buttons, nav links, footer
  links, FAQ summaries, price controls and switches were raised to a 44 px hit
  area. Global `:focus-visible` styling plus field focus rings remain visible.

## Manual checks before launch

1. Build, start the production server, open DevTools → Performance, and run a
   mobile Lighthouse pass on `/m/demo` at throttled 4G. Record LCP, CLS and INP
   in the launch checklist.
2. Repeat the public-menu check in Amharic and Tigrinya at 320 px and 375 px.
3. Test a real mid-range Android phone over 4G (`#25`). The 2.5 s criterion is
   signed off on the real device, not only in DevTools.
4. Run the QR tab at 320 px and confirm the A6 preview, orientation toggle and
   download buttons do not overflow.
5. Toggle OS "reduce motion" and confirm the sheet, toast and skeleton motion
   collapses.
