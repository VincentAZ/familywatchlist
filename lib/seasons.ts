import type { Rating, Status, Title } from "@/lib/types";

export const READY_WHEN_OPTIONS = ["first_episode", "binge"] as const;
export type ReadyWhen = (typeof READY_WHEN_OPTIONS)[number];

export const AUTO_MOVE_OPTIONS = ["all", "none"] as const;
export type AutoMove = (typeof AUTO_MOVE_OPTIONS)[number];

/** Who placed the season in its current status. Reconciliation may re-place
 *  'auto' rows as availability data changes; 'user' rows are never touched. */
export type SeasonStatusSource = "auto" | "user";

export type TitleSeason = {
  id: string;
  titleId: string;
  seasonNumber: number;
  episodeCount: number | null;
  airedEpisodes: number;
  premiereDate: string | null;
  finaleDate: string | null;
  status: Status;
  statusSource: SeasonStatusSource;
  rating: Rating | null;
  createdAt: number;
  updatedAt: number;
  statusChangedAt: number;
};

export type SeasonAvailabilityInput = {
  seasonNumber: number;
  episodeCount: number | null;
  airedEpisodes: number;
  premiereDate: string | null;
  finaleDate: string | null;
};

export type TitleWithSeasons = Title & { seasons: TitleSeason[] };

export type WatchSettings = {
  autoMove: AutoMove;
  readyWhen: ReadyWhen;
};

export const DEFAULT_WATCH_SETTINGS: WatchSettings = {
  autoMove: "all",
  readyWhen: "binge",
};

function dateHasArrived(date: string | null): boolean {
  if (!date) return false;
  const today = new Date().toISOString().slice(0, 10);
  const padded =
    date.length === 4 ? `${date}-01-01` : date.length === 7 ? `${date}-01` : date;
  return padded <= today;
}

/** Detect series from type or title hints like "Silo S3" / "House of the Dragon (Season 3)". */
export function parseTargetSeason(title: string): number | null {
  const paren = title.match(/\(([^)]*)\)/i);
  if (paren) {
    const m = paren[1].match(/\b(?:season\s*)?(\d{1,2})\b/i) ?? paren[1].match(/\bs(\d{1,2})\b/i);
    if (m) return Number(m[1]);
  }
  const tail = title.match(/\b(?:season\s*)?(\d{1,2})\s*$/i) ?? title.match(/\bs(\d{1,2})\s*$/i);
  return tail ? Number(tail[1]) : null;
}

export function isEpisodic(t: Pick<Title, "type" | "title">): boolean {
  if (t.type === "series" || t.type === "mini_series") return true;
  if (t.type === "movie" || t.type === "documentary") return false;
  if (/\b(?:mini[-\s]?series|miniseries)\b/i.test(t.title)) return true;
  if (/\((?:series|mini[-\s]?series|season|\bs\d)/i.test(t.title)) return true;
  if (/\b(?:season\s*\d+|s\d{1,2})\b/i.test(t.title)) return true;
  return false;
}

export function seasonIsFullyAired(
  season: Pick<TitleSeason, "episodeCount" | "airedEpisodes" | "finaleDate">
): boolean {
  if (season.episodeCount != null && season.episodeCount > 0) {
    return season.airedEpisodes >= season.episodeCount;
  }
  // No episode count — only trust a finale date that has actually arrived.
  return dateHasArrived(season.finaleDate);
}

export function seasonIsAvailable(
  season: Pick<
    TitleSeason,
    "premiereDate" | "finaleDate" | "episodeCount" | "airedEpisodes"
  >,
  readyWhen: ReadyWhen
): boolean {
  if (readyWhen === "first_episode") return dateHasArrived(season.premiereDate);
  return seasonIsFullyAired(season);
}

/** Seasons the household is tracking: at/after the target hint (all when no hint). */
function relevantSeasons(seasons: TitleSeason[], targetSeason?: number | null): TitleSeason[] {
  const sorted = [...seasons].sort((a, b) => a.seasonNumber - b.seasonNumber);
  return targetSeason != null
    ? sorted.filter((s) => s.seasonNumber >= targetSeason)
    : sorted;
}

/** First season the household still cares about (not finished or dropped). */
export function frontierSeason(
  seasons: TitleSeason[],
  targetSeason?: number | null
): TitleSeason | null {
  return (
    relevantSeasons(seasons, targetSeason).find(
      (s) => s.status !== "finished" && s.status !== "dropped"
    ) ?? null
  );
}

/**
 * A season hint parsed from the title, validated against what actually exists.
 * "Silo S3" with S1–S2 known is a plausible next-season hint; "Station 19"
 * with 7 known seasons is just a show whose name ends in a number.
 */
export function effectiveTargetSeason(
  titleName: string,
  seasons: TitleSeason[]
): number | null {
  const target = parseTargetSeason(titleName);
  if (target == null || seasons.length === 0) return target;
  const maxKnown = Math.max(...seasons.map((s) => s.seasonNumber));
  return target <= maxKnown + 1 ? target : null;
}

/** Show column follows the frontier season's watch status. */
export function deriveShowStatus(
  seasons: TitleSeason[],
  targetSeason?: number | null
): Status | null {
  if (seasons.length === 0) return null;
  const relevant = relevantSeasons(seasons, targetSeason);
  // Tracking a season that isn't listed anywhere yet — the show is waiting on
  // it, i.e. Coming Soon. (Never fall through to "finished" here: that moved
  // "Silo S3" cards to Finished before TMDB listed S3.)
  if (relevant.length === 0) return "staging";
  const active = relevant.find((s) => s.status !== "finished" && s.status !== "dropped");
  if (active) return active.status;
  const last = relevant[relevant.length - 1];
  return last.status === "dropped" ? "dropped" : "finished";
}

/**
 * Legacy-data heal: season rows created by the pre-status_source code were all
 * inserted as untouched 'staging' placeholders, even when the user had already
 * put the card in Watching/Finished/Stopped. If NOTHING on the show has ever
 * been placed by anyone (every row auto + staging + unrated) and the card sits
 * in a user-meaningful column, adopt that column into the tracked seasons
 * (stamped 'user' so it sticks) instead of letting reconciliation yank the
 * card out of it. One-time per title by construction.
 */
export function healUnplacedSeasons(
  title: TitleWithSeasons,
  targetSeason?: number | null
): { seasons: TitleSeason[]; changedSeasons: number[] } | null {
  if (title.status !== "watching" && title.status !== "finished" && title.status !== "dropped") {
    return null;
  }
  const untouched =
    title.seasons.length > 0 &&
    title.seasons.every(
      (s) => s.status === "staging" && s.statusSource === "auto" && s.rating == null
    );
  if (!untouched) return null;

  const seasons = title.seasons.map((s) => ({ ...s }));
  const relevant = relevantSeasons(seasons, targetSeason);
  const first = relevant[0] ?? null;
  const changedSeasons: number[] = [];
  for (const s of relevant) {
    const status: Status =
      title.status === "watching" ? (s === first ? "watching" : "staging") : title.status;
    if (s.status !== status) {
      s.status = status;
      s.statusSource = "user";
      changedSeasons.push(s.seasonNumber);
    }
  }
  return changedSeasons.length > 0 ? { seasons, changedSeasons } : null;
}

/**
 * What status availability supports for a season: Ready or Coming Soon.
 * Never "watching" — that column is a statement about the household, not the
 * airing schedule, so only the user can put something there.
 */
export function availabilityStatusForSeason(
  season: TitleSeason,
  readyWhen: ReadyWhen
): Extract<Status, "staging" | "ready"> {
  return seasonIsAvailable(season, readyWhen) ? "ready" : "staging";
}

/**
 * Reconcile the frontier season's status against availability, then derive the
 * show column. Only frontiers the reconciler itself placed ('auto') are
 * re-placed — anything a user set by hand sticks. This both promotes
 * (staging → ready when the season becomes available) and demotes
 * (ready → staging when it turns out not to be), and heals legacy rows the old
 * code auto-parked in "watching".
 */
export function reconcileSeriesTitle(
  title: TitleWithSeasons,
  settings: WatchSettings,
  targetSeason?: number | null
): {
  seasons: TitleSeason[];
  showStatus: Status;
  changedSeasons: number[];
  showStatusChanged: boolean;
} {
  const seasons = title.seasons.map((s) => ({ ...s }));
  const changedSeasons: number[] = [];
  const frontier = frontierSeason(seasons, targetSeason);
  const readyWhen = title.readyWhenOverride ?? settings.readyWhen;

  if (frontier && frontier.statusSource === "auto") {
    const next = availabilityStatusForSeason(frontier, readyWhen);
    if (next !== frontier.status) {
      const idx = seasons.findIndex((s) => s.seasonNumber === frontier.seasonNumber);
      if (idx !== -1) {
        seasons[idx] = { ...seasons[idx], status: next };
        changedSeasons.push(frontier.seasonNumber);
      }
    }
  }

  const derived = deriveShowStatus(seasons, targetSeason) ?? title.status;
  return {
    seasons,
    showStatus: derived,
    changedSeasons,
    showStatusChanged: derived !== title.status,
  };
}

/**
 * Dragging a series card translates the show-level gesture into season moves,
 * then re-derives the show column:
 *   • normal statuses land on the frontier season;
 *   • with no open season (all finished/dropped), the last tracked season
 *     reopens — dragging out of Finished means "back to this show";
 *   • "dropped" also drops every later unwatched season, so a stopped show
 *     stays in Stopped instead of resurfacing at the next season;
 *   • tracking a season that isn't listed yet (relevant list empty) changes
 *     nothing — the caller should tell the user the show is still waiting.
 */
export function applyShowStatusToFrontier(
  seasons: TitleSeason[],
  status: Status,
  targetSeason?: number | null,
  readyWhen?: ReadyWhen
): {
  seasons: TitleSeason[];
  showStatus: Status;
  changedSeasonNumbers: number[];
  rolledTo: number | null;
} {
  const next = seasons.map((s) => ({ ...s }));
  const relevant = relevantSeasons(next, targetSeason);
  const changedSeasonNumbers: number[] = [];
  let rolledTo: number | null = null;

  const pool =
    relevant.length > 0
      ? relevant
      : status === "finished" || status === "dropped"
        ? relevantSeasons(next, null) // "done with the show" applies to all of it
        : [];

  if (pool.length > 0) {
    const target =
      pool.find((s) => s.status !== "finished" && s.status !== "dropped") ??
      pool[pool.length - 1];
    if (target.status !== status) {
      const wasWatching = target.status === "watching";
      target.status = status;
      changedSeasonNumbers.push(target.seasonNumber);
      // "Finished" on a show the household is in the middle of means "finished
      // this season" — keep the binge going when the next one is already out.
      if (status === "finished" && wasWatching && readyWhen) {
        const roll = rollWatchingForward(next, target.seasonNumber, readyWhen, targetSeason);
        if (roll) {
          const idx = next.findIndex((s) => s.seasonNumber === roll);
          next[idx] = { ...next[idx], status: "watching" };
          changedSeasonNumbers.push(roll);
          rolledTo = roll;
        }
      }
    }
    if (status === "dropped") {
      for (const s of pool) {
        if (s.seasonNumber > target.seasonNumber && s.status !== "finished" && s.status !== "dropped") {
          s.status = "dropped";
          changedSeasonNumbers.push(s.seasonNumber);
        }
      }
    }
  }

  return {
    seasons: next,
    showStatus: deriveShowStatus(next, targetSeason) ?? status,
    changedSeasonNumbers,
    rolledTo,
  };
}

/**
 * Which season "watching" should roll on to after `finishedSeason` is wrapped
 * up, or null to leave the show alone. The household already said it was in
 * the middle of this show, and wrapping a season is a statement about that
 * season, not the show — so when the next tracked season is already available
 * under the ready-when rule, it becomes the new watching season and the card
 * never leaves the Thicket. Seasons a user placed by hand are respected (a
 * season parked on the Horizon on purpose stays there), as is a next season
 * that isn't out yet: nothing to watch means the card honestly goes to Coming
 * Soon. `seasons` is read with the finished season already marked finished.
 */
export function rollWatchingForward(
  seasons: TitleSeason[],
  finishedSeason: number,
  readyWhen: ReadyWhen,
  targetSeason?: number | null
): number | null {
  const relevant = relevantSeasons(seasons, targetSeason);
  const finished = relevant.find((s) => s.seasonNumber === finishedSeason);
  if (!finished || finished.status !== "finished") return null;
  // Only the frontier rolls — backfilling an old season while S8 is on the go
  // must not touch S8 (or anything else).
  const earlierOpen = relevant.some(
    (s) =>
      s.seasonNumber < finishedSeason &&
      s.status !== "finished" &&
      s.status !== "dropped"
  );
  if (earlierOpen) return null;
  // Likewise, if the household is already on some other season, this was a
  // backfill — two watching seasons would be nonsense.
  if (relevant.some((s) => s.status === "watching")) return null;
  const next = frontierSeason(relevant, targetSeason);
  if (!next || next.seasonNumber <= finishedSeason) return null;
  if (next.status === "watching") return null;
  if (next.statusSource === "user") return null;
  if (!seasonIsAvailable(next, readyWhen)) return null;
  return next.seasonNumber;
}

const RATING_SCORE: Record<Rating, number> = { not_for_me: 1, liked: 2, loved: 3 };
const SCORE_RATING: Rating[] = ["not_for_me", "liked", "loved"];

/**
 * The household's overall verdict on a show, from its rated seasons: the
 * majority rating wins (two not-for-me seasons outvote one loved one); with
 * no majority, the rounded average splits the difference (loved + liked +
 * not-for-me → liked). Display-only — never stored, so it always tracks the
 * current season ratings.
 */
export function deriveShowRating(
  seasons: TitleSeason[]
): { rating: Rating; count: number } | null {
  const ratings = seasons
    .map((s) => s.rating)
    .filter((r): r is Rating => r != null);
  if (ratings.length === 0) return null;

  const votes = new Map<Rating, number>();
  for (const r of ratings) votes.set(r, (votes.get(r) ?? 0) + 1);
  const top = Math.max(...votes.values());
  const leaders = [...votes.entries()].filter(([, n]) => n === top);
  if (leaders.length === 1) return { rating: leaders[0][0], count: ratings.length };

  const avg = ratings.reduce((sum, r) => sum + RATING_SCORE[r], 0) / ratings.length;
  return { rating: SCORE_RATING[Math.round(avg) - 1], count: ratings.length };
}

export function seasonChipLabel(season: TitleSeason): string {
  if (season.episodeCount != null && season.airedEpisodes >= season.episodeCount) {
    return `${season.airedEpisodes}/${season.episodeCount} out`;
  }
  if (season.episodeCount != null && season.airedEpisodes > 0) {
    return `${season.airedEpisodes}/${season.episodeCount} aired`;
  }
  if (season.airedEpisodes > 0) return `${season.airedEpisodes} aired`;
  if (season.premiereDate) return season.premiereDate;
  return "TBA";
}

// How often season availability is re-fetched from TMDB. Failed lookups are
// stamped too (negative caching), so an unmatched title can't hog a fetch slot
// on every board load.
const RECHECK_EMPTY_MS = 24 * 60 * 60 * 1000; // no rows yet (or lookup found nothing)
const RECHECK_OPEN_MS = 12 * 60 * 60 * 1000; // a season is still airing — aired counts move
const RECHECK_SETTLED_MS = 7 * 24 * 60 * 60 * 1000; // everything aired — only new-season discovery

/** Should this title's season availability be (re)fetched from TMDB? */
export function needsSeasonRefresh(
  t: Pick<Title, "type" | "title" | "seasons" | "seasonsCheckedAt">
): boolean {
  if (!isEpisodic(t)) return false;
  const age = Date.now() - (t.seasonsCheckedAt ?? 0);
  const seasons = t.seasons ?? [];
  if (seasons.length === 0) return age > RECHECK_EMPTY_MS;
  const open = seasons.some((s) => !seasonIsFullyAired(s));
  return age > (open ? RECHECK_OPEN_MS : RECHECK_SETTLED_MS);
}
