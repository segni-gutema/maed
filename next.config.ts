import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  env: {
    // Inline Vercel's build metadata so the browser SDK can tag its events.
    // Locally both stay empty and `sentry.shared.ts` falls back to NODE_ENV.
    NEXT_PUBLIC_SENTRY_RELEASE: process.env.VERCEL_GIT_COMMIT_SHA ?? "",
    NEXT_PUBLIC_SENTRY_ENVIRONMENT: process.env.VERCEL_ENV ?? "",
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
        pathname: "/**",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: {
    deleteSourcemapsAfterUpload: true,
  },
  // Browser events go through the app origin, so ad blockers do not drop them.
  // `tunnelRoute` is deprecated in SDK v11 but still supported; the runbook
  // fixes the public path at `/monitoring`, so the newer `tunnel: true` form
  // (which derives its own path) is not a drop-in replacement here.
  tunnelRoute: "/monitoring",
  silent: true,
});
