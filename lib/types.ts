// Shared domain types + display metadata. Safe to import from client and server code.

export const STATUSES = ["staging", "ready", "watching", "finished", "dropped"] as const;
export type Status = (typeof STATUSES)[number];

export const TITLE_TYPES = ["movie", "series", "mini_series", "documentary", "other", "unknown"] as const;
export type TitleType = (typeof TITLE_TYPES)[number];

export type TitleSearchItem = {
  imdbId: string;
  title: string;
  year: string | null;
  type: TitleType;
  posterUrl: string | null;
};

export const TYPE_LABELS: Record<TitleType, string> = {
  movie: "Movie",
  series: "Series",
  mini_series: "Mini-series",
  documentary: "Documentary",
  other: "Other",
  unknown: "—",
};

export const RATINGS = ["not_for_me", "liked", "loved"] as const;
export type Rating = (typeof RATINGS)[number];

export const RATING_META: Record<Rating, { label: string; emoji: string }> = {
  not_for_me: { label: "Not for me", emoji: "😕" },
  liked: { label: "Liked", emoji: "👍" },
  loved: { label: "Loved!!", emoji: "❤️" },
};

import type { ReadyWhen, TitleSeason } from "@/lib/seasons";

export type Title = {
  id: string;
  title: string;
  description: string | null;
  type: TitleType;
  status: Status;
  rating: Rating | null;
  /** Populated on list/detail reads for episodic titles. */
  seasons?: TitleSeason[];
  imdbId: string | null;
  imdbUrl: string | null;
  imdbRating: number | null;
  posterUrl: string | null;
  trailerKey: string | null; // YouTube video id for the trailer
  releaseDate: string | null; // YYYY-MM-DD (or YYYY / YYYY-MM)
  year: string | null;
  genres: string | null; // comma-separated, e.g. "Drama, Dark Comedy, Period Piece"
  watchProviders: string | null; // comma-separated streaming services, e.g. "Netflix, Hulu"
  notes: string | null;
  externalId: string | null;
  addedBy: string | null;
  addedByName: string | null;
  sortOrder: number; // higher = nearer the top of its column
  enrichedAt: number | null; // last metadata fetch attempt (even if it found nothing)
  seasonsCheckedAt: number | null; // last season-availability fetch attempt (even if it found nothing)
  readyWhenOverride: ReadyWhen | null; // per-show override of the household ready_when setting
  createdAt: number;
  updatedAt: number;
  statusChangedAt: number;
};

export const META_GAPS = ["poster", "trailer", "imdb", "rating", "plot", "year", "genres", "providers"] as const;
export type MetaGap = (typeof META_GAPS)[number];

/**
 * Which fetchable metadata a title is missing. Drives the "Go fetch" badge,
 * the per-card backfill trigger and the server-side sweep — one definition so
 * they can never disagree.
 */
export function missingMeta(
  t: Pick<
    Title,
    | "posterUrl"
    | "trailerKey"
    | "imdbId"
    | "imdbUrl"
    | "imdbRating"
    | "description"
    | "year"
    | "genres"
    | "watchProviders"
  >
): MetaGap[] {
  const gaps: MetaGap[] = [];
  if (!t.posterUrl) gaps.push("poster");
  if (!t.trailerKey) gaps.push("trailer");
  if (!t.imdbId && !t.imdbUrl) gaps.push("imdb");
  if (t.imdbRating == null) gaps.push("rating");
  if (!t.description) gaps.push("plot");
  if (!t.year) gaps.push("year");
  if (!t.genres) gaps.push("genres");
  if (!t.watchProviders) gaps.push("providers");
  return gaps;
}

export type Member = {
  id: string;
  name: string | null;
  email: string;
  role: "owner" | "member";
};

export function isReleased(t: Pick<Title, "releaseDate">): boolean {
  if (!t.releaseDate) return false;
  const today = new Date().toISOString().slice(0, 10);
  // releaseDate may be a prefix (YYYY or YYYY-MM); pad so a bare year counts once it starts
  const padded = t.releaseDate.length === 4
    ? `${t.releaseDate}-01-01`
    : t.releaseDate.length === 7
      ? `${t.releaseDate}-01`
      : t.releaseDate;
  return padded <= today;
}

export function imdbLink(t: Pick<Title, "imdbId" | "imdbUrl">): string | null {
  if (t.imdbUrl) return t.imdbUrl;
  if (t.imdbId) return `https://www.imdb.com/title/${t.imdbId}/`;
  return null;
}

/** Accept a bare title ID or an IMDb title link, including shared links with tracking parameters. */
export function parseImdbId(input: string): string | null {
  const match = input.trim().match(/^(?:(?:https?:\/\/)?(?:www\.|m\.)?imdb\.com\/title\/)?(tt\d{7,12})(?:[/?#].*)?$/i);
  return match?.[1].toLowerCase() ?? null;
}

/** IMDb title-search URL — the fallback for titles with no known IMDb id. */
export function imdbSearchUrl(title: string): string {
  return `https://www.imdb.com/find/?q=${encodeURIComponent(title)}&s=tt`;
}

/**
 * A usable IMDb link for every title: the exact title page when the id is
 * known, otherwise an IMDb search for the name. `exact` says which one.
 */
export function imdbLinkOrSearch(
  t: Pick<Title, "imdbId" | "imdbUrl" | "title">
): { url: string; exact: boolean } {
  const exactUrl = imdbLink(t);
  return exactUrl
    ? { url: exactUrl, exact: true }
    : { url: imdbSearchUrl(t.title), exact: false };
}
