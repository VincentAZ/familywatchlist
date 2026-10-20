import { urlAlive } from "@/lib/poster-health";
export { urlAlive } from "@/lib/poster-health";
import type { Title, TitleType } from "@/lib/types";
import { missingMeta } from "@/lib/types";
import type { TitleCreateInput, TitleUpdateInput } from "@/lib/validation";
import {
  isOmdbPoster,
  omdbDetails,
  omdbEnabled,
  omdbResolveByName,
  type OmdbDetails,
} from "@/lib/omdb";
import { tmdbEnabled, tmdbResolve } from "@/lib/tmdb";
import { getTitle, updateTitle, upsertSeasonAvailability } from "@/lib/repo";
import type { SeasonAvailabilityInput } from "@/lib/seasons";
import {
  isEpisodic,
  needsSeasonRefresh,
  parseTargetSeason,
  seasonIsFullyAired,
} from "@/lib/seasons";

// The one enrichment engine. Every path that fills in title metadata —
// creating a title, the assistant, the per-card backfill and the
// bulk "Go fetch" sweep — goes through resolveMetadata so they all share the
// same rules:
//   • only gaps are filled; user-entered values are never overwritten
//   • posters prefer TMDB art (w500) over OMDb's 300px Amazon thumbnails;
//     stock OMDb posters are upgraded to TMDB when available
//   • a stored poster URL that no longer serves an image counts as missing
//     (checked only when asked — it costs a network round-trip)

export type EnrichableInput = {
  title: string;
  type?: TitleType | null;
  imdbId?: string | null;
  imdbUrl?: string | null;
  imdbRating?: number | null;
  posterUrl?: string | null;
  trailerKey?: string | null;
  description?: string | null;
  year?: string | null;
  releaseDate?: string | null;
  genres?: string | null;
  watchProviders?: string | null;
};

export type EnrichPatch = Partial<
  Pick<
    TitleUpdateInput,
    | "type"
    | "imdbId"
    | "imdbUrl"
    | "imdbRating"
    | "posterUrl"
    | "trailerKey"
    | "description"
    | "year"
    | "releaseDate"
    | "genres"
    | "watchProviders"
  >
>;

export function enrichmentEnabled(): boolean {
  return omdbEnabled() || tmdbEnabled();
}

/**
 * Computes the patch that fills a title's metadata gaps from OMDb + TMDB.
 * Never throws; on upstream failure it returns whatever resolved so far.
 * With `checkPoster`, a stored poster is verified and replaced (or cleared)
 * if it is confirmed dead.
 */
export async function resolveMetadata(
  input: EnrichableInput,
  opts: {
    checkPoster?: boolean;
    needSeasons?: boolean;
    skipSeasonNumbers?: number[];
  } = {},
): Promise<{
  patch: EnrichPatch;
  posterDead: boolean;
  seasons: SeasonAvailabilityInput[] | null;
}> {
  const patch: EnrichPatch = {};

  const currentPoster = input.posterUrl ?? null;
  const posterDead = Boolean(
    opts.checkPoster && currentPoster && !(await urlAlive(currentPoster)),
  );
  const posterMissing = !currentPoster || posterDead;
  // Stock OMDb artwork is fair game to swap for TMDB's cleaner render of the
  // same title; a hand-pasted custom URL is not.
  const posterUpgradeable =
    !posterMissing && tmdbEnabled() && isOmdbPoster(currentPoster as string);

  const typeHint =
    input.type === "movie"
      ? ("movie" as const)
      : input.type === "series" || input.type === "mini_series"
        ? ("series" as const)
        : undefined;
  const episodic = isEpisodic({
    type: input.type ?? "unknown",
    title: input.title,
  });

  // 1) Identity: resolve the IMDb id from the name when we don't have one.
  if (omdbEnabled() && !input.imdbId) {
    const hit = await omdbResolveByName(input.title, typeHint).catch(
      () => null,
    );
    if (hit?.imdbId) patch.imdbId = hit.imdbId;
  }
  const imdbId = patch.imdbId ?? input.imdbId ?? null;

  // 2) OMDb details for the text/metadata gaps.
  const typeMissing = !input.type || input.type === "unknown";
  const wantsOmdb =
    input.imdbRating == null ||
    !input.description ||
    !input.year ||
    !input.releaseDate ||
    !input.genres ||
    typeMissing ||
    posterMissing;
  let omdb: OmdbDetails | null = null;
  if (omdbEnabled() && imdbId && wantsOmdb) {
    omdb = await omdbDetails(imdbId).catch(() => null);
  }
  if (omdb) {
    if (input.imdbRating == null && omdb.imdbRating != null)
      patch.imdbRating = omdb.imdbRating;
    if (!input.description && omdb.description)
      patch.description = omdb.description;
    if (!input.year && omdb.year) patch.year = omdb.year;
    if (!input.releaseDate && omdb.releaseDate)
      patch.releaseDate = omdb.releaseDate;
    if (!input.genres && omdb.genre) patch.genres = omdb.genre;
    if (typeMissing && omdb.type !== "unknown") patch.type = omdb.type;
  }

  // 3) TMDB for artwork, the trailer and streaming providers.
  const needTrailer = !input.trailerKey;
  const needProviders = !input.watchProviders;
  const needSeasons = Boolean(opts.needSeasons ?? episodic);
  let tmdb = null;
  if (
    tmdbEnabled() &&
    (posterMissing ||
      posterUpgradeable ||
      needTrailer ||
      needProviders ||
      needSeasons)
  ) {
    tmdb = await tmdbResolve({
      imdbId,
      title: input.title,
      year: patch.year ?? input.year ?? null,
      type: (patch.type ?? input.type ?? undefined) as TitleType | undefined,
      needTrailer,
      needProviders,
      skipSeasonNumbers: opts.skipSeasonNumbers,
    });
  }
  if (tmdb) {
    if (needTrailer && tmdb.trailerKey) patch.trailerKey = tmdb.trailerKey;
    if (needProviders && tmdb.watchProviders)
      patch.watchProviders = tmdb.watchProviders;
    if (
      (posterMissing || posterUpgradeable) &&
      tmdb.posterUrl &&
      tmdb.posterUrl !== currentPoster
    ) {
      patch.posterUrl = tmdb.posterUrl;
    }
    if (!input.year && !patch.year && tmdb.year) patch.year = tmdb.year;
    if (typeMissing && !patch.type && tmdb.type) patch.type = tmdb.type;
  }

  // Poster fallbacks: OMDb art when TMDB had none; clear a confirmed-dead
  // poster nothing could replace so the board stops presenting a broken URL.
  if (
    posterMissing &&
    !patch.posterUrl &&
    omdb?.posterUrl &&
    omdb.posterUrl !== currentPoster
  ) {
    patch.posterUrl = omdb.posterUrl;
  }
  if (posterDead && !patch.posterUrl) patch.posterUrl = null;

  // Free fill: a canonical IMDb URL whenever we know the id.
  if (imdbId && !input.imdbUrl)
    patch.imdbUrl = `https://www.imdb.com/title/${imdbId}/`;

  return { patch, posterDead, seasons: tmdb?.seasons ?? null };
}

export type EnrichResult = {
  title: Title;
  /** Patch keys that gained a value (posterUrl, trailerKey, imdbRating, …). */
  filled: string[];
  /** The stored poster URL was confirmed dead during this pass. */
  posterDead: boolean;
};

/**
 * Runs one enrichment attempt on an existing title and persists the outcome.
 * Always stamps `enrichedAt` when an attempt ran, so lookups that found
 * nothing aren't retried on every board load.
 */
export async function enrichExistingTitle(
  title: Title,
  householdId: string,
  opts: { checkPoster?: boolean } = {},
): Promise<EnrichResult> {
  const shouldCheckPoster = Boolean(opts.checkPoster && title.posterUrl);
  const needsSeasons = tmdbEnabled() && needsSeasonRefresh(title);
  if (missingMeta(title).length === 0 && !shouldCheckPoster && !needsSeasons) {
    return { title, filled: [], posterDead: false };
  }

  const { patch, posterDead, seasons } = await resolveMetadata(title, {
    checkPoster: opts.checkPoster,
    needSeasons: needsSeasons,
    // Fully-aired seasons can't change — don't refetch their episode lists.
    skipSeasonNumbers: (title.seasons ?? [])
      .filter(seasonIsFullyAired)
      .map((s) => s.seasonNumber),
  });
  const filled = (Object.keys(patch) as Array<keyof EnrichPatch>).filter(
    (k) => patch[k] != null && patch[k] !== title[k],
  ) as string[];

  let updated = await updateTitle(title.id, householdId, {
    ...patch,
    enrichedAt: Date.now(),
    // Stamp even when nothing came back — negative caching keeps unmatched
    // titles from being retried on every board load.
    ...(needsSeasons ? { seasonsCheckedAt: Date.now() } : {}),
  });
  if (seasons?.length) {
    await upsertSeasonAvailability(title.id, seasons, {
      titleStatus: title.status,
      targetSeason: parseTargetSeason(title.title),
    });
    filled.push("seasons");
    updated = await getTitle(title.id, householdId);
  }
  return { title: updated ?? title, filled, posterDead };
}

/**
 * Create-path enrichment: fills the gaps in user/assistant-provided
 * fields before the row is written. Best-effort — never blocks the save.
 * Season availability resolved along the way is returned so the caller can
 * persist it after the title row exists (instead of re-resolving from TMDB).
 */
export async function enrichTitleInput<
  T extends Partial<TitleCreateInput> & { title: string },
>(
  data: T,
): Promise<{
  data: T & { enrichedAt?: number };
  seasons: SeasonAvailabilityInput[] | null;
}> {
  try {
    const { patch, seasons } = await resolveMetadata(data);
    const filled = Object.fromEntries(
      Object.entries(patch).filter(([, v]) => v != null),
    );
    return { data: { ...data, ...filled, enrichedAt: Date.now() }, seasons };
  } catch {
    return { data, seasons: null };
  }
}

/** Maps `items` through `fn` with at most `limit` in flight at once. */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from(
    { length: Math.max(1, Math.min(limit, items.length)) },
    async () => {
      while (true) {
        const i = next++;
        if (i >= items.length) return;
        out[i] = await fn(items[i], i);
      }
    },
  );
  await Promise.all(workers);
  return out;
}
