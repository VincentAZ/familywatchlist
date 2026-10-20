import { getSessionUser, unauthorized } from "@/lib/session";
import { deleteTitle } from "@/lib/repo";
import { mutateTitle, TitleMutationError } from "@/lib/title-mutations";

type Ctx = { params: Promise<{ id: string }> };
export async function PATCH(req: Request, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  try {
    return Response.json(
      await mutateTitle(
        id,
        user.householdId,
        await req.json().catch(() => null),
      ),
    );
  } catch (error) {
    if (error instanceof TitleMutationError)
      return Response.json({ error: error.message }, { status: error.status });
    throw error;
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const ok = await deleteTitle(id, user.householdId);
  if (!ok) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ ok: true });
}
