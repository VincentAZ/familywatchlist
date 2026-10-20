import { getSessionUser, unauthorized } from "@/lib/session";
import { listCustomizationVersions } from "@/lib/repo";

/** Appearance version history (metadata only) for the Settings panel. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const versions = await listCustomizationVersions(user.householdId);
  return Response.json({ versions });
}
