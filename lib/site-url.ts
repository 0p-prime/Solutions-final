/**
 * The site's public origin, for metadataBase, the sitemap and robots.txt.
 * The domain is still an open question (docs/09 Q10), so nothing is hard-coded:
 * NEXT_PUBLIC_SITE_URL wins; on Vercel the production URL is used; locally, localhost.
 */
export function siteUrl(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return new URL(explicit);
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  if (vercel) return new URL(`https://${vercel}`);
  return new URL("http://localhost:3000");
}
