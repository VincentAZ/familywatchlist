import { getSessionUser, unauthorized } from "@/lib/session";
import { getActiveCustomization, saveCustomizationVersion } from "@/lib/repo";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Removing a widget from its ✕ button. Saved as a regular customization
 * version, so it shows up in — and can be undone from — Settings → Appearance.
 */
export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;

  const { config } = await getActiveCustomization(user.householdId);
  const widget = config.widgets.find((w) => w.id === id);
  if (!widget) return Response.json({ error: "Not found" }, { status: 404 });

  const next = { ...config, widgets: config.widgets.filter((w) => w.id !== id) };
  await saveCustomizationVersion(
    user.householdId,
    user.id,
    next,
    `Removed widget “${widget.title}”`
  );
  return Response.json({ ok: true });
}
