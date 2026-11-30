import type { TitleSearchItem, TitleType } from "@/lib/types";

// OMDb (https://www.omdbapi.com/) is the metadata source for IMDb data:
// titles, plots, poster images, IMDb ids and IMDb ratings.

export type OmdbDetails = {
  imdbId: string;
  imdbUrl: string;
  title: string;
  description: string | null;
  type: TitleType;
  imdbRating: number | null;
  posterUrl: string | null;
  year: string | null;
  releaseDate: string | null;
  genre: string | null;
  runtime: string | null;
  totalSeasons: string | null;
  actors: string | null;
};

export function omdbEnabled(): boolean {
  return Boolean(process.env.OMDB_API_KEY);
}

async function omdbFetch(params: Record<string, string>): Promise<Record<string, unknown> | null> {
  const key = process.env.OMDB_API_KEY;
  if (!key) return null;
  const url = new URL("https://www.omdbapi.com/");
  url.searchParams.set("apikey", key);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`OMDb request failed (${res.status})`);
  const data = (await res.json()) as Record<string, unknown>;
  if (data.Response === "False" && !/not found|incorrect imdb id|too many results/i.test(String(data.Error))) {
    throw new Error("OMDb lookup unavailable");
  }
  return data;
}

function na(v: unknown): string | null {
  return typeof v === "string" && v && v !== "N/A" ? v : null;
}

/** True when a poster URL is OMDb's stock Amazon artwork (vs. a custom URL). */
export function isOmdbPoster(url: string): boolean {
  return /media-amazon\.com\/.*\._V1_/.test(url);
}

// OMDb hardcodes 300px-wide Amazon thumbnails (`_SX300`), which look soft in
// the theater view. The same asset is served at any requested width, so ask
// for double.
function posterFrom(v: unknown): string | null {
  const url = na(v);
  return url ? url.replace(/\._V1_SX300\./, "._V1_SX600.") : null;
}

function mapType(omdbType: unknown, genre?: string | null): TitleType {
  if (genre && /documentary/i.test(genre)) return "documentary";
  if (omdbType === "movie") return "movie";
  if (omdbType === "series") return "series";
  return "unknown";
}

function parseReleased(released: string | null): string | null {
  if (!released) return null;
  const d = new Date(released);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

export async function omdbSearch(query: string, type?: "movie" | "series"): Promise<TitleSearchItem[]> {
  const data = await omdbFetch({ s: query, ...(type ? { type } : {}) });
  if (!data) return [];
  if (data.Response === "False") return [];
  const list = Array.isArray(data.Search) ? data.Search : [];
  return list.map((it: Record<string, unknown>) => ({
    imdbId: String(it.imdbID ?? ""),
    title: String(it.Title ?? ""),
    year: na(it.Year),
    type: mapType(it.Type),
    posterUrl: posterFrom(it.Poster),
  }));
}

/**
 * Strips the season/type/year annotations people tack onto titles
 * (e.g. "Black Doves (S1)", "Annihilation (2018 Movie)", "Sirens (Miniseries)")
 * so OMDb can match the base name. Returns the cleaned query, any year hint,
 * and detected media type (series, movie, or undefined if ambiguous).
 */
export function cleanTitleForSearch(raw: string): { query: string; year?: string; media?: "series" | "movie" } {
  const year = raw.match(/\b(19|20)\d\d\b/)?.[0];
  let media: "series" | "movie" | undefined;

  if (/mini[-\s]?series|miniseries|series|season|\bs\d/i.test(raw)) media = "series";
  else if (/movie|film/i.test(raw)) media = "movie";

  let s = raw
    .replace(/\([^)]*\)/g, " ") // (S1), (2025 Movie), (Miniseries), (German Movie)…
    .replace(/\b(S\d+(\s*\+\s*S\d+)*|Season\s*\d+|Mini[-\s]?series)\b.*$/i, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) s = raw.trim();

  return year ? { query: s, year, media } : { query: s, media };
}

/**
 * Best-effort resolve of a possibly-messy title to an IMDb match: cleans the
 * name, tries OMDb's exact-title lookup (with year + type hints), then falls
 * back to a fuzzy search. Returns the top candidate or null.
 */
export async function omdbResolveByName(
  rawTitle: string,
  type?: "movie" | "series"
): Promise<TitleSearchItem | null> {
  const { query, year, media } = cleanTitleForSearch(rawTitle);
  // Use the media type extracted from the title (e.g. "(S1)" → series) unless
  // overridden by the explicit type parameter.
  const effectiveType = type ?? media;

  const byTitle = await omdbFetch({
    t: query,
    ...(year ? { y: year } : {}),
    ...(effectiveType ? { type: effectiveType } : {}),
  }).catch(() => null);
  if (byTitle && byTitle.Response !== "False" && byTitle.imdbID) {
    return {
      imdbId: String(byTitle.imdbID),
      title: String(byTitle.Title ?? query),
      year: na(byTitle.Year),
      type: mapType(byTitle.Type, na(byTitle.Genre)),
      posterUrl: posterFrom(byTitle.Poster),
    };
  }

  const results = await omdbSearch(query, effectiveType).catch(() => []);
  return results[0] ?? null;
}

export async function omdbDetails(imdbId: string): Promise<OmdbDetails | null> {
  const data = await omdbFetch({ i: imdbId, plot: "short" });
  if (!data || data.Response === "False") return null;
  const genre = na(data.Genre);
  const ratingStr = na(data.imdbRating);
  const rating = ratingStr ? Number.parseFloat(ratingStr) : NaN;
  return {
    imdbId: String(data.imdbID ?? imdbId),
    imdbUrl: `https://www.imdb.com/title/${String(data.imdbID ?? imdbId)}/`,
    title: String(data.Title ?? ""),
    description: na(data.Plot),
    type: mapType(data.Type, genre),
    imdbRating: Number.isFinite(rating) ? rating : null,
    posterUrl: posterFrom(data.Poster),
    year: na(data.Year),
    releaseDate: parseReleased(na(data.Released)),
    genre,
    runtime: na(data.Runtime),
    totalSeasons: na(data.totalSeasons),
    actors: na(data.Actors),
  };
}
