import { getSessionUser, unauthorized } from "@/lib/session";
import {
  createTitle,
  getTitle,
  getWatchSettings,
  listTitles,
  syncSeasonStatuses,
  updateTitle,
  upsertSeasonAvailability,
} from "@/lib/repo";
import { enrichTitleInput } from "@/lib/enrich";
import {
  effectiveTargetSeason,
  healUnplacedSeasons,
  isEpisodic,
  needsSeasonRefresh,
  parseTargetSeason,
  reconcileSeriesTitle,
  seasonIsFullyAired,
} from "@/lib/seasons";
import { isReleased, type Title } from "@/lib/types";
import { titleCreateSchema } from "@/lib/validation";
import { tmdbEnabled, tmdbResolve } from "@/lib/tmdb";

const SORT_STEP = 1024;
const SEASON_FETCH_LIMIT = 5;

/**
 * Fetches/refreshes season availability for the stalest few episodic titles.
 * Every attempt stamps seasons_checked_at — found or not — so unmatched
 * titles rotate out of the fetch slots instead of starving everything else
 * and re-firing TMDB lookups on each board load.
 */
async function ensureSeasons(
  householdId: string,
  titles: Title[],
  limit = SEASON_FETCH_LIMIT
): Promise<Title[]> {
  if (!tmdbEnabled()) return titles;

  const pending = titles.filter((t) => needsSeasonRefresh(t)).slice(0, limit);
  if (pending.length === 0) return titles;

  for (const title of pending) {
    const tmdb = await tmdbResolve({
      imdbId: title.imdbId,
      title: title.title,
      year: title.year,
      type: title.type === "unknown" ? undefined : title.type,
      needTrailer: false,
      needProviders: false,
      skipSeasonNumbers: (title.seasons ?? [])
        .filter(seasonIsFullyAired)
        .map((s) => s.seasonNumber),
    });
    if (tmdb?.seasons?.length) {
      await upsertSeasonAvailability(title.id, tmdb.seasons, {
        titleStatus: title.status,
        targetSeason: parseTargetSeason(title.title),
      });
      if (tmdb.type && title.type === "unknown") {
        await updateTitle(title.id, householdId, { type: tmdb.type });
      }
    }
    await updateTitle(title.id, householdId, { seasonsCheckedAt: Date.now() });
  }

  return listTitles(householdId);
}

async function reconcileTitles(householdId: string, loaded: Title[]) {
  const settings = await getWatchSettings(householdId);
  let titles = await ensureSeasons(householdId, loaded);

  // Adopt the card's column into legacy never-placed season rows before
  // reconciling, so old data can't pull a Finished/Stopped show out of its
  // column. Runs even with auto-move off — it's data hygiene, not a move.
  let healedAny = false;
  for (const title of titles) {
    if (!isEpisodic(title) || !title.seasons?.length) continue;
    const targetSeason = effectiveTargetSeason(title.title, title.seasons);
    const healed = healUnplacedSeasons({ ...title, seasons: title.seasons }, targetSeason);
    if (healed) {
      healedAny = true;
      await syncSeasonStatuses(title.id, householdId, healed.seasons, "user");
    }
  }
  if (healedAny) {
    titles = await listTitles(householdId);
  }

  if (settings.autoMove === "none") {
    return { titles, movedNames: [] as string[], watch: settings };
  }

  const movedNames: string[] = [];
  let changed = false;

  const readyTop = titles
    .filter((t) => t.status === "ready")
    .reduce((top, t) => Math.max(top, t.sortOrder), Date.now());

  let moveIndex = 0;
  for (const title of titles) {
    // Series without season rows can't be judged — never fall back to releaseDate.
    if (isEpisodic(title)) {
      if (!title.seasons || title.seasons.length === 0) continue;

      const targetSeason = effectiveTargetSeason(title.title, title.seasons);
      const result = reconcileSeriesTitle(
        { ...title, seasons: title.seasons },
        settings,
        targetSeason
      );
      if (result.changedSeasons.length > 0 || result.showStatusChanged) {
        changed = true;
        await syncSeasonStatuses(title.id, householdId, result.seasons, "auto");
        if (result.showStatusChanged) {
          const sortOrder =
            result.showStatus === "ready"
              ? readyTop + SORT_STEP * (++moveIndex)
              : title.sortOrder;
          await updateTitle(title.id, householdId, {
            status: result.showStatus,
            ...(result.showStatus === "ready" ? { sortOrder } : {}),
          });
          if (result.showStatus === "ready" && title.status === "staging") {
            movedNames.push(title.title);
          }
        }
      }
      continue;
    }

    if (title.status === "staging" && isReleased(title)) {
      changed = true;
      const sortOrder = readyTop + SORT_STEP * (++moveIndex);
      await updateTitle(title.id, householdId, { status: "ready", sortOrder });
      movedNames.push(title.title);
    }
  }

  // Reload after ANY change — demotions and season syncs must not be returned stale.
  if (changed) {
    titles = await listTitles(householdId);
  }

  return { titles, movedNames, watch: settings };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const loaded = await listTitles(user.householdId);
  const result = await reconcileTitles(user.householdId, loaded);
  return Response.json(result);
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const body = await req.json().catch(() => null);
  const parsed = titleCreateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { data, seasons } = await enrichTitleInput(parsed.data);
  const title = await createTitle(user.householdId, user.id, data);

  if (seasons?.length) {
    await upsertSeasonAvailability(title.id, seasons, {
      titleStatus: data.status,
      targetSeason: parseTargetSeason(data.title),
    });
  }
  if (tmdbEnabled() && isEpisodic({ type: data.type, title: data.title })) {
    await updateTitle(title.id, user.householdId, { seasonsCheckedAt: Date.now() });
  }

  const full = await getTitle(title.id, user.householdId);
  return Response.json({ title: full ?? title }, { status: 201 });
}
