# Next.js 16 implementation facts for `maed`

Researched 2026-11-23 against the installed Next.js **16.4.6** in this repo. Primary source: the version-matched docs bundled at `node_modules/next/dist/docs/` (as required by `AGENTS.md`), plus the installed package and this repo's config.

## Executive summary

1. **This app uses Cache Components.** `next.config.ts` sets `cacheComponents: true` and `partialPrefetching: true`. That changes the default caching model: use `'use cache'` + `cacheLife` + `cacheTag` for cached data, and `updateTag`/`revalidatePath`/`refresh` after mutations.
2. **Turbopack is the default** for both `next dev` and `next build`. Do not add a custom `webpack` config; this repo already has a `turbopack.rules` entry for Tailwind.
3. **All request APIs are async.** `params`, `searchParams`, `cookies()`, `headers()`, `draftMode()` must be awaited. Synchronous access was removed in 16.
4. **`middleware` is now `proxy`.** The existing `proxy.ts` convention is correct, but it currently calls `headers()` from `next/headers`; use `request.headers` instead, and use `matcher: '/dashboard/:path*'`.
5. **Proxy is not an authorization boundary.** Treat it as an optimistic redirect. Do the real session + ownership checks in the dashboard layout and inside every Server Action.
6. **Server Actions are public POST endpoints.** Auth, ownership, and Zod validation must run inside each action. The default body limit is **1 MB**, so image uploads must not go through Server Actions; send compressed images directly to Vercel Blob.
7. **`revalidateTag` now requires a second argument** (a `cacheLife` profile). For immediate “owner edits are live” behavior, use `updateTag` (Server Actions only) or `revalidatePath`.
8. **`next/font/google` includes `Noto_Sans_Ethiopic`** with `subsets: ['ethiopic', 'latin']`. Inter and Geist do not cover Ethiopic.
9. **`next/image` requires `images.remotePatterns`** for Vercel Blob URLs. Configure the Blob hostname explicitly; do not use a wildcard for all hosts.
10. **Route Handlers are not cached by default.** With Cache Components, `GET` handlers run at request time unless they are prerenderable; `use cache` must be extracted to a helper function, not used directly in the handler body.

## 1. Toolchain and runtime

- Next.js 16 requires **Node.js 20.9+** and **TypeScript 5.1+** (`version-16.md`, “Node.js runtime and browser support”).
- **Turbopack is stable and default** for `next dev` and `next build`; the `--turbopack` flag is no longer needed (`version-16.md`, “Turbopack by default”).
- If a custom `webpack` config exists, `next build` fails unless you opt out with `--webpack` or migrate the config. This repo uses `turbopack.rules` for `*.css`, not `webpack`, so no migration is needed.
- `next lint` was removed; use the ESLint CLI. This repo already uses `eslint`.
- React 19.2 is used by the App Router in this version (`version-16.md`, “React 19.2”).

## 2. Cache Components is enabled in this repo

`next.config.ts` currently contains:

```ts
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
};
```

Consequences from `01-app/01-getting-started/08-caching.md` and `09-revalidating.md`:

- Cached work is opt-in with the `'use cache'` directive on an async function or component.
- Pair cached work with `cacheLife(...)`; otherwise the `default` profile applies (`stale 5m`, `revalidate 15m`, `expire never`).
- Tag cached work with `cacheTag('...')` so it can be invalidated on demand.
- Uncached async reads in a page/component should be wrapped in `<Suspense>` with a fallback; without a boundary, the dev overlay reports a blocking-route insight.
- `cacheLife` profiles: `default`, `seconds`, `minutes`, `hours`, `days`, `weeks`, `max`; custom objects are allowed.
- `revalidateTag(tag, profile)` is **stale-while-revalidate** and does not include an immediate re-render in a Server Action response.
- `updateTag(tag)` is **Server Actions only** and gives read-your-own-writes: it expires and refreshes within the same request.
- `revalidatePath(path)` invalidates by URL path and re-renders the current route in the action response.
- `refresh()` refetches the current route's RSC payload without invalidating cached data.
- `next/cache` exports `cacheLife`, `cacheTag`, `revalidatePath`, `revalidateTag`, `updateTag`, `refresh`.

### Recommended `maed` pattern: public menu

```ts
import { cacheLife, cacheTag } from "next/cache";

export async function getVenueBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(`venue:${slug}`);
  // one query returning venue + categories + items, ordered by sortOrder
}
```

After an owner mutation in a Server Action:

```ts
"use server";
import { updateTag, revalidatePath } from "next/cache";

export async function saveItem(...) {
  // auth + ownership + zod first
  // db write
  updateTag(`venue:${slug}`);        // immediate expiry
  revalidatePath(`/m/${slug}`);      // public route
  revalidatePath("/dashboard/menu"); // dashboard route
}
```

Why `updateTag` rather than `revalidateTag`: the scope says saved edits are live immediately, and `revalidateTag` intentionally serves stale content while refreshing in the background. Use `revalidateTag` only for content where a slight delay is acceptable.

### Recommended `maed` pattern: dashboard

Dashboard data is per-user and should not be globally cached without a user-specific tag. Either:

- render dynamic data under `<Suspense>` boundaries (the default with Cache Components), or
- cache per-user queries with `cacheTag(\`venue:${venueId}:owner:${userId}\`)` and invalidate with `updateTag` after mutations.

Do not cache a dashboard query with no tag and no `cacheLife`; that is how one owner's data leaks into another request.

## 3. Async request APIs (breaking change)

Synchronous access to these was removed in 16 (`version-16.md`, “Async Request APIs”):

- `cookies()`
- `headers()`
- `draftMode()`
- `params` in pages, layouts, route handlers, `default`, `opengraph-image`, `twitter-image`, `icon`, `apple-icon`
- `searchParams` in pages

The repo already uses `await headers()` in `proxy.ts` and `LayoutProps<"/">` in `app/layout.tsx`. Generated type helpers (`PageProps`, `LayoutProps`, `RouteContext`) come from `next typegen`; `.next/types/routes.d.ts` already contains `LayoutProps`.

Use:

```tsx
export default async function Page(props: PageProps<'/m/[slug]'>) {
  const { slug } = await props.params;
}
```

For route handlers:

```ts
export async function GET(_req: NextRequest, ctx: RouteContext<'/api/venues/[slug]'>) {
  const { slug } = await ctx.params;
}
```

## 4. Proxy (`proxy.ts`) replaces middleware

Sources: `01-app/01-getting-started/16-proxy.md` and `03-api-reference/03-file-conventions/proxy.md`.

- `middleware` is deprecated and renamed to `proxy`; functionality is the same.
- `proxy.ts` must live at the project root (or `src/`), one file per project.
- Proxy **defaults to the Node.js runtime** in 16. The `runtime` config option is not available inside proxy.
- Proxy is not for slow data fetching or full session management. Use it for optimistic checks, redirects, rewrites, and headers.
- The matcher is required to scope it; without a matcher it runs on every request, including `_next/static`, `_next/image`, and `public/`.
- `headers()`, `cookies()`, and `'use cache'` behave differently in proxy; use `request.headers`, `request.cookies`, and the URL. Directives have no effect there.
- Auth reference: proxy can do an **optimistic** redirect; the authoritative check belongs in the route/layout/action.

### This repo's `proxy.ts` has three concrete issues

Current code:

```ts
import { headers } from "next/headers";
export async function proxy(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.redirect(new URL("/sign-in", request.url));
  return NextResponse.next();
}
export const config = { matcher: ["/dashboard"] };
```

Recommended changes:

1. Use `request.headers` instead of `await headers()`:
   `auth.api.getSession({ headers: request.headers })`.
2. Match dashboard subpaths: `matcher: ['/dashboard/:path*']`.
3. Keep the redirect optimistic, and add a real session + ownership check in `app/dashboard/layout.tsx` and every Server Action. The proxy alone is not authorization.
4. If the proxy's session lookup becomes expensive, reduce it to a cookie-presence check and let the layout do the authoritative lookup.

## 5. Server Actions and mutations

Source: `01-app/02-guides/server-actions.md`.

- Actions run as POST requests reachable by anyone; treat every action as an untrusted entry point.
- Built-in protections: Origin/Host CSRF check, **1 MB default body size**, encrypted action IDs, closure encryption.
- Required application checks inside every action: authenticate, authorize ownership, validate input (Zod), and return only shaped data (not raw DB rows).
- Server Actions are dispatched sequentially per client; do not `Promise.all` actions from the client. Parallelize inside one action or use a route handler.
- `redirect()` throws a control-flow exception; place `revalidatePath`/`updateTag` before it if the destination needs fresh data.
- For multi-instance/self-hosted deployments, set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` stable across instances. Vercel deployments are single-platform, but keeping a stable key avoids action-ID failures across rolling deploys.
- **Image uploads:** the 1 MB action body limit is smaller than a phone photo. Compress client-side and upload directly to Vercel Blob (client upload) or use a route handler with an explicit limit. Do not send `File` objects through Server Actions.

## 6. Route Handlers

Source: `01-app/01-getting-started/15-route-handlers.md`.

- `app/**/route.ts`; cannot coexist with `page.tsx` at the same segment.
- Route handlers are **not cached by default**. Only `GET` can opt into caching.
- With Cache Components, `GET` handlers follow the UI route model: request-time by default, prerendered when no uncached/runtime data is used.
- `'use cache'` cannot be used directly inside a route handler body; extract a helper.
- The existing `app/api/auth/[...all]/route.ts` stays dynamic; it reads request headers/cookies and must not be cached.
- Use route handlers for webhooks, file uploads, and non-mutation APIs; use Server Actions for owner mutations.

## 7. Fonts and Ethiopic

Source: `01-app/01-getting-started/13-fonts.md` and `node_modules/next/dist/compiled/@next/font/dist/google/index.d.ts`.

- `next/font/google` self-hosts Google Fonts at build time; no browser request to Google.
- `Noto_Sans_Ethiopic` is exported and supports `subsets: ['ethiopic', 'latin', 'latin-ext']` and `weight: 'variable'`.
- Inter and Geist do **not** cover Ethiopic; use `Noto_Sans_Ethiopic` for menu content.
- Recommended pattern:

```ts
import { Noto_Sans_Ethiopic, Inter } from "next/font/google";

const ethiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic", "latin"],
  variable: "--font-ethiopic",
  display: "swap",
});

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
```

- Preload only the primary UI font; preloading every font increases payload. Use `adjustFontFallback` to reduce layout shift.
- Apply `--font-ethiopic` to the public menu content, and keep UI chrome on the sans stack.

## 8. Images

Sources: `01-app/01-getting-started/12-images.md` and `03-api-reference/02-components/image.md`.

- Remote images must be allowed explicitly with `images.remotePatterns`; unmatched hosts return `400`.
- Use the object form with `protocol`, `hostname`, `pathname`, and `search` to avoid over-permissive optimization.
- Vercel Blob URLs are expected to be `https://<store-id>.public.blob.vercel-storage.com/...`. Confirm the exact hostname in the media/QR research, then configure a single-subdomain wildcard such as `*.public.blob.vercel-storage.com` (not `**.` unless you need nested subdomains).
- Always supply `width`/`height` or `fill` + a sized container to prevent layout shift.
- For the QR SVG/PNG downloads, use a plain `<img>` or `next/image` with `unoptimized`; the image optimizer is unnecessary for a generated QR.
- Vercel's image optimizer has plan limits; item photos should already be compressed to ~1600px before upload.

## 9. Metadata, OG images, sitemap, robots

Source: `01-app/01-getting-started/14-metadata-and-og-images.md`.

- `metadata` and `generateMetadata` are Server Component-only.
- `generateMetadata` receives async `params`/`searchParams`; await them.
- `generateMetadata` can query the same data as the page; use React `cache()` to dedupe per request, or call the cached `getVenueBySlug`.
- `opengraph-image.tsx` image functions receive `params` and `id` as Promises in 16; await them.
- `sitemap.ts` and `robots.ts` are file conventions. Published menus can be included; unpublished ones should be excluded and `noindex`.
- Dynamic metadata is streamed for browsers but disabled for bots that need it in `<head>`; this is fine for public menus.
- Set `alternates.canonical` to the public menu URL to avoid duplicate content.

## 10. Deployment

Source: `01-app/01-getting-started/17-deploying.md`.

- Vercel is a verified Next.js adapter; Vercel auto-detects Next.js.
- This app needs a Node.js/server runtime (auth, DB, Server Actions); do **not** use `output: 'export'`.
- `next build` uses Turbopack. `next start` serves the production Node server locally.
- Environment variables must exist at build/runtime as required by `next build` and server code; Vercel project settings handle this.
- Keep the `BETTER_AUTH_URL` and OAuth redirects aligned with the deployment origin; this is covered in the auth research.

## 11. “Do not do this in Next 16” checklist

- Do not access `params`, `searchParams`, `cookies()`, or `headers()` synchronously.
- Do not create `middleware.ts`; use `proxy.ts`.
- Do not rely on proxy alone for authentication or authorization.
- Do not call `revalidateTag('tag')` with one argument; pass a `cacheLife` profile, or use `updateTag` for immediate invalidation.
- Do not use `'use cache'` for per-user dashboard data without a user-specific `cacheTag`.
- Do not send image uploads through Server Actions; the default limit is 1 MB.
- Do not add a custom `webpack` config without opting out of Turbopack (`--webpack`) or migrating it.
- Do not cache the auth route handler or any handler reading request headers/cookies.
- Do not use `next/image` with an unconfigured remote host; add `remotePatterns`.
- Do not assume `next lint` exists.

## Sources

- `node_modules/next/dist/docs/01-app/02-guides/upgrading/version-16.md`
- `node_modules/next/dist/docs/01-app/01-getting-started/08-caching.md`
- `node_modules/next/dist/docs/01-app/01-getting-started/09-revalidating.md`
- `node_modules/next/dist/docs/01-app/02-guides/caching-without-cache-components.md` (not this repo's model, but useful contrast)
- `node_modules/next/dist/docs/01-app/01-getting-started/16-proxy.md`
- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`
- `node_modules/next/dist/docs/01-app/02-guides/server-actions.md`
- `node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md`
- `node_modules/next/dist/docs/01-app/01-getting-started/13-fonts.md`
- `node_modules/next/dist/docs/01-app/01-getting-started/12-images.md`
- `node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md`
- `node_modules/next/dist/docs/01-app/01-getting-started/14-metadata-and-og-images.md`
- `node_modules/next/dist/docs/01-app/01-getting-started/17-deploying.md`
- `node_modules/next/dist/compiled/@next/font/dist/google/index.d.ts` (`Noto_Sans_Ethiopic`)
- This repo: `next.config.ts`, `proxy.ts`, `app/layout.tsx`, `app/api/auth/[...all]/route.ts`
