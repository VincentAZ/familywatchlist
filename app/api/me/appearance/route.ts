import { getSessionUser, unauthorized } from "@/lib/session";
import { appearancePatchSchema } from "@/lib/appearance";
import { updateAppearance } from "@/lib/repo";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  return Response.json(
    { appearance: user.appearance },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const parsed = appearancePatchSchema.safeParse(
    await req.json().catch(() => null),
  );
  if (!parsed.success)
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid display choice." },
      { status: 400 },
    );
  const appearance = await updateAppearance(user.id, parsed.data);
  return Response.json(
    { appearance },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
