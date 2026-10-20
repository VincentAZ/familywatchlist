import { getSessionUser, unauthorized } from "@/lib/session";
import { confirmEmailVerification } from "@/lib/email-verification";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  if (
    typeof body?.token !== "string" ||
    !(await confirmEmailVerification(user.id, body.token))
  ) {
    return Response.json(
      {
        error:
          "This link has expired, was already used, or belongs to another account. Request a new link from Settings.",
      },
      { status: 400 },
    );
  }
  return Response.json({ ok: true });
}
