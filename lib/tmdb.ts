import type { TitleType } from "@/lib/types";
import type { SeasonAvailabilityInput } from "@/lib/seasons";

// TMDB (https://www.themoviedb.org/) resolves artwork and trailers:
// clean high-res poster art (OMDb only serves 300px Amazon thumbnails) and
// an official YouTube trailer. OMDb remains the source for IMDb ids,
// ratings and plots.

export function tmdbEnabled(): boolean {
  return Boolean(process.env.TMDB_API_KEY);
}

// w500 stays crisp at every size the app renders (cards, dialog, theater
// header) without shipping the multi-MB "original" files.
const POSTER_BASE = "https://image.tmdb.org/t/p/w500";

async function tmdbFetch(path: string, params: Record<string, string> = {}) {
  const key = process.env.TMDB_API_KEY;
  if (!key) return null;
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  url.searchParams.set("api_key", key);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`TMDB request failed (${res.status})`);
  return (await res.json()) as Record<string, unknown>;
}

type VideoRow = {
  key?: string;
  site?: string;
  type?: string;
  official?: boolean;
  published_at?: string;
  iso_639_1?: string;
};

// Only genuine promo videos — never a random Clip/Featurette/Behind-the-Scenes,
// which is what produced the mismatched videos on the board.
function pickTrailerKey(videos: VideoRow[]): string | null {
  const yt = videos.filter(
    (v) => v.site === "YouTube" && v.key && (v.type === "Trailer" || v.type === "Teaser")
  );
  if (yt.length === 0) return null;
  const score = (v: VideoRow) => {
    let s = v.type === "Trailer" ? 4 : 2;
    if (v.official) s += 1;
    // English promos first, but a foreign-language trailer still beats nothing.
    if (v.iso_639_1 === "en") s += 2;
    // Ties resolve to the newest promo (latest season / re-cut trailers).
    return s;
  };
  yt.sort((a, b) => {
    const d = score(b) - score(a);
    if (d !== 0) return d;
    return (b.published_at ?? "").localeCompare(a.published_at ?? "");
  });
  return yt[0].key ?? null;
}

/**
 * Watch-list titles are stored with human suffixes like "You (S5)",
 * "Zodiac (2007 Movie)" or "Sirens (Miniseries)". TMDB search needs a clean
 * name, so we strip those hints while using them to guess movie-vs-TV + year.
 */
function parseTitle(raw: string): { query: string; year: string | null; media: "movie" | "tv" | null } {
  let media: "movie" | "tv" | null = null;
  let year: string | null = null;

  for (const m of raw.matchAll(/\(([^)]*)\)/g)) {
    const inner = m[1];
    if (/mini[-\s]?series|miniseries|series|season|\bs\d/i.test(inner)) media = "tv";
    else if (/movie|film/i.test(inner)) media = media ?? "movie";
    const y = inner.match(/(?:19|20)\d{2}/);
    if (y) year = y[0];
  }

  let query = raw
    .replace(/\([^)]*\)/g, " ") // drop all parenthetical hints
    .replace(/\b(?:season\s*\d+|s\d+(?:\s*\+\s*s\d+)*)\b/gi, " ") // stray S1 / S1 + S2
    .replace(/[:–-]\s*$/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!query) query = raw.trim();

  return { query, year, media };
}

// TMDB provider availability is per-country; default to US unless overridden.
const WATCH_REGION = process.env.TMDB_WATCH_REGION || "US";

type ProviderRow = { provider_name?: string; display_priority?: number };
type RegionProviders = {
  flatrate?: ProviderRow[];
  free?: ProviderRow[];
  ads?: ProviderRow[];
};

/**
 * Subscription/free streaming services only — rent/buy listings would put
 * every major title "on" Apple TV and Amazon, which isn't useful signal.
 */
function pickProviders(details: Record<string, unknown> | null): string | null {
  const region = (
    details?.["watch/providers"] as { results?: Record<string, RegionProviders> } | undefined
  )?.results?.[WATCH_REGION];
  if (!region) return null;
  const rows = [...(region.flatrate ?? []), ...(region.free ?? []), ...(region.ads ?? [])];
  rows.sort((a, b) => (a.display_priority ?? 999) - (b.display_priority ?? 999));
  const names: string[] = [];
  for (const r of rows) {
    // "Apple TV Amazon Channel", "Netflix Standard with Ads" etc. are the
    // same service resold/re-tiered — fold them into the base provider name.
    const name = r.provider_name
      ?.trim()
      .replace(/ (?:Amazon|Apple TV|Roku Premium) Channel$/i, "")
      .replace(/ (?:Standard )?with Ads$/i, "");
    if (name && !names.includes(name)) names.push(name);
  }
  return names.length > 0 ? names.slice(0, 5).join(", ") : null;
}

type Candidate = {
  media: "movie" | "tv";
  id: number;
  posterPath: string | null;
  year: string | null;
};

type RawHit = {
  id?: number;
  poster_path?: string | null;
  release_date?: string;
  first_air_date?: string;
};

function toCandidate(media: "movie" | "tv", hit: RawHit | undefined): Candidate | null {
  if (!hit?.id) return null;
  const date = media === "tv" ? hit.first_air_date : hit.release_date;
  return {
    media,
    id: hit.id,
    posterPath: hit.poster_path ?? null,
    year: date && /^\d{4}/.test(date) ? date.slice(0, 4) : null,
  };
}

async function findByImdbId(imdbId: string, preferTv: boolean): Promise<Candidate[]> {
  const found = await tmdbFetch(`/find/${imdbId}`, { external_source: "imdb_id" });
  const movie = toCandidate("movie", (found?.movie_results as RawHit[] | undefined)?.[0]);
  const tv = toCandidate("tv", (found?.tv_results as RawHit[] | undefined)?.[0]);
  const ordered = preferTv ? [tv, movie] : [movie, tv];
  return ordered.filter((c): c is Candidate => c !== null);
}

async function searchCandidate(
  media: "movie" | "tv",
  query: string,
  year: string | null,
  verifyImdbId?: string | null
): Promise<Candidate[]> {
  const candidates: Candidate[] = [];

  // Try with year first if provided.
  if (year) {
    const params: Record<string, string> = { query };
    params[media === "tv" ? "first_air_date_year" : "primary_release_year"] = year;
    const search = await tmdbFetch(`/search/${media}`, params);
    const hit = toCandidate(media, (search?.results as RawHit[] | undefined)?.[0]);
    if (hit && await verifyImdbIdMatch(media, hit.id, verifyImdbId)) candidates.push(hit);
  }

  // If year didn't match or no year was given, try without year.
  if (candidates.length === 0) {
    const search = await tmdbFetch(`/search/${media}`, { query });
    const hit = toCandidate(media, (search?.results as RawHit[] | undefined)?.[0]);
    if (hit && await verifyImdbIdMatch(media, hit.id, verifyImdbId)) candidates.push(hit);
  }

  // If no match and query starts with "The ", retry without it.
  if (candidates.length === 0 && query.toLowerCase().startsWith("the ")) {
    const unthe = query.slice(4);
    const search = await tmdbFetch(`/search/${media}`, { query: unthe });
    const hit = toCandidate(media, (search?.results as RawHit[] | undefined)?.[0]);
    if (hit && await verifyImdbIdMatch(media, hit.id, verifyImdbId)) candidates.push(hit);
  }

  return candidates;
}

async function verifyImdbIdMatch(
  media: "movie" | "tv",
  tmdbId: number,
  expectedImdbId?: string | null
): Promise<boolean> {
  if (!expectedImdbId) return true;
  const details = await tmdbFetch(`/${media}/${tmdbId}`, { append_to_response: "external_ids" });
  const extImdbId = (details?.external_ids as { imdb_id?: string | null } | undefined)?.imdb_id;
  return extImdbId === expectedImdbId;
}

export type TmdbResolved = {
  posterUrl: string | null;
  trailerKey: string | null;
  year: string | null;
  type: TitleType | null;
  watchProviders: string | null; // comma-separated streaming service names
  seasons: SeasonAvailabilityInput[] | null;
};

type SeasonSummary = { season_number?: number; episode_count?: number; air_date?: string | null };
type EpisodeSummary = { air_date?: string | null };

function dateHasArrived(date: string | null): boolean {
  return Boolean(date && date <= new Date().toISOString().slice(0, 10));
}

async function resolveSeasonRow(
  tvId: number,
  season: SeasonSummary
): Promise<SeasonAvailabilityInput | null> {
  const seasonNumber = season.season_number;
  if (seasonNumber == null || seasonNumber <= 0) return null;

  const details = await tmdbFetch(`/tv/${tvId}/season/${seasonNumber}`).catch(() => null);
  const episodes = (details?.episodes as EpisodeSummary[] | undefined) ?? [];
  const dated = episodes
    .map((e) => e.air_date)
    .filter((d): d is string => Boolean(d))
    .sort();

  const premiereDate = dated[0] ?? season.air_date ?? null;
  const expectedCount = season.episode_count ?? episodes.length;
  const airedEpisodes = dated.filter(dateHasArrived).length;
  const fullyAired = expectedCount > 0 && airedEpisodes >= expectedCount;
  const lastAiredDate = dated.filter(dateHasArrived).sort().at(-1) ?? null;

  return {
    seasonNumber,
    episodeCount: expectedCount || null,
    airedEpisodes,
    premiereDate,
    // Only set finale when every episode has actually aired — not merely scheduled.
    finaleDate: fullyAired ? lastAiredDate : null,
  };
}

async function resolveSeasonAvailability(
  tvId: number,
  seasons: SeasonSummary[],
  skip: Set<number>
) {
  const realSeasons = seasons
    .filter((s) => (s.season_number ?? 0) > 0)
    .sort((a, b) => (a.season_number ?? 0) - (b.season_number ?? 0));
  if (realSeasons.length === 0) return null;

  // Fully-aired seasons never change — callers pass them in `skip` so a
  // 20-season back catalog doesn't cost 20 requests on every refresh.
  const wanted = realSeasons.filter((s) => !skip.has(s.season_number ?? -1));
  const rows = await Promise.all(wanted.map((s) => resolveSeasonRow(tvId, s)));
  return rows.filter((r): r is SeasonAvailabilityInput => r != null);
}

/**
 * Resolves poster art and a YouTube trailer for a title in as few requests as
 * possible: an identity lookup (IMDb-id find, else cleaned-title search) that
 * already carries the poster, then one details call with videos appended.
 * Candidates are tried best-first; the first match locks in identity fields
 * (poster/year/type), and the trailer cascade keeps going movie↔tv like the
 * old resolver did. Best-effort: returns null when TMDB is off or unmatched.
 */
export async function tmdbResolve(opts: {
  imdbId?: string | null;
  title: string;
  year?: string | null;
  type?: TitleType;
  needTrailer?: boolean;
  needProviders?: boolean;
  /** Season numbers whose availability is already settled — not refetched. */
  skipSeasonNumbers?: number[];
}): Promise<TmdbResolved | null> {
  if (!tmdbEnabled()) return null;
  const needTrailer = opts.needTrailer !== false;
  const needProviders = opts.needProviders !== false;
  const skipSeasons = new Set(opts.skipSeasonNumbers ?? []);

  const parsed = parseTitle(opts.title);
  const fromType: "movie" | "tv" | null =
    opts.type === "series" || opts.type === "mini_series"
      ? "tv"
      : opts.type === "movie" || opts.type === "documentary"
        ? "movie"
        : null;
  const year = parsed.year ?? (opts.year && /^\d{4}/.test(opts.year) ? opts.year.slice(0, 4) : null);
  const primary = parsed.media ?? fromType ?? "movie";
  const secondary: "movie" | "tv" = primary === "movie" ? "tv" : "movie";

  const sources: Array<() => Promise<Candidate[]>> = [
    ...(opts.imdbId ? [() => findByImdbId(opts.imdbId as string, primary === "tv")] : []),
    () => searchCandidate(primary, parsed.query, year, opts.imdbId),
    () => searchCandidate(secondary, parsed.query, year, opts.imdbId),
  ];

  const out: TmdbResolved = {
    posterUrl: null,
    trailerKey: null,
    year: null,
    type: null,
    watchProviders: null,
    seasons: null,
  };
  try {
    const seen = new Set<string>();
    for (const source of sources) {
      for (const c of await source()) {
        if (seen.has(`${c.media}:${c.id}`)) continue;
        seen.add(`${c.media}:${c.id}`);

        if (!out.posterUrl && c.posterPath) out.posterUrl = `${POSTER_BASE}${c.posterPath}`;
        if (!out.year && c.year) out.year = c.year;
        if (!out.type) out.type = c.media === "tv" ? "series" : "movie";

        const wantVideos = needTrailer && !out.trailerKey;
        const wantProviders = needProviders && !out.watchProviders;
        const wantSeasons = c.media === "tv" && !out.seasons;
        if (wantVideos || wantProviders || wantSeasons) {
          const append = [wantVideos && "videos", wantProviders && "watch/providers"]
            .filter(Boolean)
            .join(",");
          const details = await tmdbFetch(`/${c.media}/${c.id}`, {
            append_to_response: append,
          });
          if (wantVideos) {
            // No language filter here — pickTrailerKey prefers English but a
            // foreign film's only (native-language) trailer must stay reachable.
            const videos = (details?.videos as { results?: VideoRow[] } | undefined)?.results;
            out.trailerKey = pickTrailerKey(Array.isArray(videos) ? videos : []);
          }
          if (wantProviders) out.watchProviders = pickProviders(details);
          if (wantSeasons) {
            out.seasons = await resolveSeasonAvailability(
              c.id,
              (details?.seasons as SeasonSummary[] | undefined) ?? [],
              skipSeasons
            );
          }
          const posterPath = details?.poster_path;
          if (!out.posterUrl && typeof posterPath === "string" && posterPath) {
            out.posterUrl = `${POSTER_BASE}${posterPath}`;
          }
        }

        if (
          out.posterUrl &&
          (!needTrailer || out.trailerKey) &&
          (!needProviders || out.watchProviders) &&
          (c.media !== "tv" || out.seasons)
        ) {
          return out;
        }
      }
    }
  } catch {
    // fall through with whatever resolved before the failure
  }
  return out.posterUrl || out.trailerKey || out.watchProviders || out.seasons ? out : null;
}
