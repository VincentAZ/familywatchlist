/**
 * Public origin of the app (no trailing slash) — used for links in emails,
 * metadata canonical URLs, the sitemap and robots.txt. AUTH_URL is the
 * deployment's single source of truth for the public URL.
 */
export function appOrigin(): string {
  return (process.env.AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}
