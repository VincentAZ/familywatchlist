import { getSessionUser, unauthorized } from "@/lib/session";
import { resetCustomization, restoreCustomizationVersion } from "@/lib/repo";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Restore: copies the chosen version forward as a new live version. The
 * special id "default" resets to the app's original look. Deliberately open
 * to every household member — revert is the safety valve and must never be
 * gated behind the Premium assistant.
 */
export async function POST(_req: Request, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;

  const result =
    id === "default"
      ? await resetCustomization(user.householdId, user.id)
      : await restoreCustomizationVersion(id, user.householdId, user.id);
  if (!result) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ ok: true, version: result.version });
}
