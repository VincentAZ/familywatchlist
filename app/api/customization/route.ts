import { z } from "zod";
import { getSessionUser, unauthorized } from "@/lib/session";
import { getActiveCustomization, saveCustomizationVersion } from "@/lib/repo";
import { customizationSchema, deepMerge } from "@/lib/customization";
import { STATUSES } from "@/lib/types";

/** The household's live appearance config. Read by every member on page load. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { config, version } = await getActiveCustomization(user.householdId);
  return Response.json({ config, version });
}

const renameSchema = z.object({
  column: z.enum(STATUSES),
  label: z.string().trim().min(1).max(40),
});

/**
 * Inline column rename from the board header. Saved as a regular customization
 * version, so it shows up in — and can be undone from — Settings → Appearance.
 */
export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const parsed = renameSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: "Column names need 1–40 characters." },
      { status: 400 }
    );
  }
  const { column, label } = parsed.data;
  const { config } = await getActiveCustomization(user.householdId);
  const previous = config.columns[column].label;
  if (previous === label) return Response.json({ ok: true, config });

  const merged = customizationSchema.parse(
    deepMerge(config, { columns: { [column]: { label } } })
  );
  await saveCustomizationVersion(
    user.householdId,
    user.id,
    merged,
    `Renamed “${previous}” column to “${label}”`
  );
  return Response.json({ ok: true, config: merged });
}
