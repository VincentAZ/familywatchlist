// Only service-owned image CDNs are eligible for server-side checking. Custom
// artwork can still render in the browser, but must never direct server traffic.
const POSTER_HOSTS = new Set([
  "image.tmdb.org",
  "m.media-amazon.com",
  "images-na.ssl-images-amazon.com",
  "images-eu.ssl-images-amazon.com",
  "ia.media-imdb.com",
]);
export function trustedPosterUrl(input: string): URL | null {
  try {
    const url = new URL(input);
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === "443") &&
      POSTER_HOSTS.has(url.hostname)
      ? url
      : null;
  } catch {
    return null;
  }
}

async function check(url: URL, method: "HEAD" | "GET"): Promise<number | null> {
  let current = url;
  for (let redirects = 0; redirects < 4; redirects++) {
    const response = await fetch(current.toString(), {
      method,
      redirect: "manual",
      signal: AbortSignal.timeout(4000),
      ...(method === "GET" ? { headers: { Range: "bytes=0-0" } } : {}),
    });
    await response.body?.cancel();
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      const next = location
        ? trustedPosterUrl(new URL(location, current).toString())
        : null;
      if (!next) return null;
      current = next;
    } else {
      return response.status;
    }
  }
  return null;
}

/** Unchecked/temporarily unreachable art is retained, never treated as dead. */
export async function urlAlive(input: string): Promise<boolean> {
  const url = trustedPosterUrl(input);
  if (!url) return true;
  try {
    let status = await check(url, "HEAD");
    if (status === 403 || status === 405) status = await check(url, "GET");
    // Only explicit not-found/gone responses establish broken artwork.
    return status !== 404 && status !== 410;
  } catch {
    return true;
  }
}
