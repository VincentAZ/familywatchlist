import { getSessionUser, unauthorized } from "@/lib/session";
import { listTitles } from "@/lib/repo";
import { missingMeta } from "@/lib/types";
import { enrichExistingTitle, enrichmentEnabled, mapLimit, type EnrichResult } from "@/lib/enrich";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

export const maxDuration = 60;

// Titles per request / upstream lookups in flight. Small slices keep each
// response fast so the client can render live progress and Vercel never
// times a call out; the client just keeps calling until nextOffset is null.
const BATCH = 12;
const CONCURRENCY = 4;
// Stop starting new titles once a request has been at it this long.
const BUDGET_MS = 7000;

// One sweep per household at a time (per instance — matches the rate limiter's
// single-process assumption).
const running = new Set<string>();

// POST /api/titles/enrich  { offset?: number }
//
// "Go fetch": sweeps the household's list, filling missing posters, trailers,
// streaming providers and IMDb data, upgrading stock 300px posters to TMDB art, and replacing
// poster URLs that no longer load. Only gaps are touched — user-entered
// values are never overwritten. Processes one slice per call and returns a
// cursor, so the caller loops:  {offset: 0} → {offset: 12} → … → done.
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  if (!enrichmentEnabled()) {
    return Response.json(
      { error: "Metadata fetching is off — set OMDB_API_KEY and/or TMDB_API_KEY first." },
      { status: 503 }
    );
  }
  // Generous: complete titles sweep fast (~1s per 12-title batch), so a big
  // list legitimately makes many calls per minute.
  if (!rateLimit(`gofetch:${user.householdId}`, 60, 60_000)) {
    return tooManyRequests("Fetching too fast — give it a minute.");
  }

  const body = await req.json().catch(() => null);
  const rawOffset = (body as { offset?: unknown } | null)?.offset;
  const offset = Number.isInteger(rawOffset) && (rawOffset as number) > 0 ? (rawOffset as number) : 0;

  if (running.has(user.householdId)) {
    return Response.json({ error: "A fetch is already running for your list." }, { status: 409 });
  }
  running.add(user.householdId);
  try {
    // Stable sweep order even if cards get dragged around mid-run.
    const all = (await listTitles(user.householdId)).sort(
      (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)
    );
    const slice = all.slice(offset, offset + BATCH);

    const started = Date.now();
    let cutoff = slice.length; // first index skipped because the budget ran out
    const results = await mapLimit(slice, CONCURRENCY, async (t, i): Promise<EnrichResult | null> => {
      if (Date.now() - started > BUDGET_MS) {
        cutoff = Math.min(cutoff, i);
        return null;
      }
      // A failed attempt still counts as processed — the next batch shouldn't stall on it.
      return enrichExistingTitle(t, user.householdId, { checkPoster: true }).catch(() => null);
    });

    const attempted = results.slice(0, cutoff);
    const found: Record<string, number> = {};
    let updated = 0;
    let deadPosters = 0;
    const misses: Array<{ id: string; title: string; missing: string[] }> = [];
    for (const r of attempted) {
      if (!r) continue;
      if (r.filled.length > 0) updated++;
      if (r.posterDead) deadPosters++;
      for (const key of r.filled) found[key] = (found[key] ?? 0) + 1;
      const gaps = missingMeta(r.title);
      if (gaps.includes("poster") || gaps.includes("trailer")) {
        misses.push({ id: r.title.id, title: r.title.title, missing: gaps });
      }
    }

    const processed = offset + attempted.length;
    return Response.json({
      total: all.length,
      processed,
      nextOffset: processed < all.length ? processed : null,
      updated,
      found,
      deadPosters,
      misses,
    });
  } finally {
    running.delete(user.householdId);
  }
}
