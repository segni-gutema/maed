export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");

  // Vercel exposes the stable production host separately from the per-deploy
  // VERCEL_URL, so canonical URLs do not change on every deployment.
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) return `https://${production}`;

  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) return `https://${vercel}`;

  const port = process.env.PORT?.trim() || "3002";
  return `http://localhost:${port}`;
}
