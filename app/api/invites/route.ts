import { z } from "zod";
import { getSessionUser, unauthorized } from "@/lib/session";
import { acceptInvite, deleteInvite, getInvite } from "@/lib/repo";

const actionSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["accept", "decline", "cancel"]),
  /** accept only: move my current list into the new household too. */
  bringTitles: z.boolean().optional(),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const parsed = actionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Invalid request" }, { status: 400 });
  const { id, action, bringTitles } = parsed.data;

  const invite = await getInvite(id);
  if (!invite)
    return Response.json({ error: "Invite not found" }, { status: 404 });

  const isInvitee =
    Boolean(user.emailVerifiedAt) &&
    invite.email.toLowerCase() === user.email.toLowerCase();
  const isHouseholdMember = invite.householdId === user.householdId;

  if (action === "accept") {
    if (!user.emailVerifiedAt)
      return Response.json(
        {
          error: "Verify your email from Settings before joining a household.",
          code: "email_verification_required",
        },
        { status: 403 },
      );
    if (!isInvitee)
      return Response.json(
        { error: "This invite isn't for you." },
        { status: 403 },
      );
    const { movedTitles } = await acceptInvite(user, invite, { bringTitles });
    return Response.json({ ok: true, joined: true, movedTitles });
  }

  // decline (invitee) or cancel (someone in the inviting household)
  if (!isInvitee && !isHouseholdMember) {
    return Response.json({ error: "Not allowed" }, { status: 403 });
  }
  await deleteInvite(id);
  return Response.json({ ok: true });
}
