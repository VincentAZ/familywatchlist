import { getSessionUser, unauthorized } from "@/lib/session";
import { omdbDetails, omdbEnabled, omdbSearch } from "@/lib/omdb";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";

// GET /api/lookup                 -> { enabled }
// GET /api/lookup?q=dune          -> { enabled, results: [...] }
// GET /api/lookup?imdbId=tt123    -> { enabled, details: {...} }
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!rateLimit(`lookup:${user.id}`, 60, 60_000)) {
    return tooManyRequests("Searching too fast — give it a few seconds.");
  }

  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  const imdbId = url.searchParams.get("imdbId")?.trim();
  const typeParam = url.searchParams.get("type");
  const type = typeParam === "movie" || typeParam === "series" ? typeParam : undefined;

  const enabled = omdbEnabled();
  if (!enabled) return Response.json({ enabled: false });

  try {
    if (imdbId) {
      const details = await omdbDetails(imdbId);
      return Response.json({ enabled, details });
    }
    if (q && q.length >= 2) {
      const results = await omdbSearch(q, type);
      return Response.json({ enabled, results });
    }
    return Response.json({ enabled });
  } catch {
    return Response.json({ enabled, error: "IMDb lookup failed. Try again." }, { status: 502 });
  }
}
