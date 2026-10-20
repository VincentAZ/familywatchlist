import { getSessionUser, unauthorized } from "@/lib/session";
import { getTitle } from "@/lib/repo";
import { missingMeta } from "@/lib/types";
import { needsSeasonRefresh } from "@/lib/seasons";
import { enrichExistingTitle, enrichmentEnabled } from "@/lib/enrich";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

type Ctx = { params: Promise<{ id: string }> };

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// POST /api/titles/[id]/enrich  { checkPoster?: boolean }
//
// Per-card metadata backfill: fills whatever the title is missing (poster,
// trailer, IMDb id/rating, plot, year) and persists it. `enrichedAt` throttles
// this — a title whose gaps couldn't be filled isn't retried until tomorrow,
// instead of on every board load like the old /api/imdb + /api/trailer pair.
// `checkPoster` is sent when the card's <img> failed to load: the server
// re-verifies the stored URL itself and replaces (or clears) it if it's dead,
// with an hourly retry cap.
export async function POST(req: Request, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;

  const title = await getTitle(id, user.householdId);
  if (!title) return Response.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const checkPoster =
    (body as { checkPoster?: unknown } | null)?.checkPoster === true &&
    Boolean(title.posterUrl);

  const age =
    title.enrichedAt == null ? Infinity : Date.now() - title.enrichedAt;
  const wantHeal = checkPoster && age > HOUR;
  const wantFill = missingMeta(title).length > 0 && age > DAY;
  const wantSeasons = needsSeasonRefresh(title);
  if (!enrichmentEnabled())
    return Response.json({ title, skipped: "disabled" });
  if (!wantHeal && !wantFill && !wantSeasons) {
    return Response.json({ title, skipped: "recent" });
  }

  if (!rateLimit(`enrich:${user.householdId}`, 120, 60_000)) {
    return tooManyRequests("Fetching metadata too fast — give it a minute.");
  }

  const { title: updated } = await enrichExistingTitle(
    title,
    user.householdId,
    {
      checkPoster: wantHeal,
    },
  );
  return Response.json({ title: updated });
}
