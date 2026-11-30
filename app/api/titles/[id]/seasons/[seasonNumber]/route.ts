import { getSessionUser, unauthorized } from "@/lib/session";
import { getTitle, updateSeason } from "@/lib/repo";
import { seasonUpdateSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string; seasonNumber: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id, seasonNumber } = await params;
  const n = Number(seasonNumber);
  if (!Number.isFinite(n) || n < 1) {
    return Response.json({ error: "Invalid season" }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = seasonUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const existing = await getTitle(id, user.householdId);
  if (!existing) return Response.json({ error: "Not found" }, { status: 404 });

  if (parsed.data.rating != null) {
    const season = existing.seasons?.find((s) => s.seasonNumber === n);
    const effectiveStatus = parsed.data.status ?? season?.status;
    if (effectiveStatus !== "finished" && effectiveStatus !== "dropped") {
      return Response.json(
        { error: "Rate a season after marking it Finished or Stopped." },
        { status: 400 }
      );
    }
  }

  const { title, season, rolledTo } = await updateSeason(id, user.householdId, n, parsed.data);
  if (!title || !season) return Response.json({ error: "Season not found" }, { status: 404 });
  return Response.json({ title, season, rolledTo });
}
