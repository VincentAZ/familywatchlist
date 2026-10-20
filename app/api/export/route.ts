import { getSessionUser, unauthorized } from "@/lib/session";
import { listTitles } from "@/lib/repo";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const titles = await listTitles(user.householdId);
  const payload = {
    household: user.householdName,
    exportedAt: new Date().toISOString(),
    titles,
  };
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="watchlist-export.json"',
    },
  });
}
