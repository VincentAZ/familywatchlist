import { z } from "zod";
import { getSessionUser, unauthorized } from "@/lib/session";
import {
  createInvite,
  detachUserToOwnHousehold,
  getUserByEmail,
  getUserById,
} from "@/lib/repo";
import { sendInviteEmail } from "@/lib/email";

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

// POST — invite someone (new or existing account) to share this household's list.
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const parsed = inviteSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Enter a valid email" }, { status: 400 });
  const email = parsed.data.email;

  if (email === user.email.toLowerCase()) {
    return Response.json({ error: "That's you!" }, { status: 400 });
  }
  const existing = await getUserByEmail(email);
  if (existing?.householdId === user.householdId) {
    return Response.json(
      { error: "Already a member of this household." },
      { status: 400 },
    );
  }

  await createInvite(email, user.householdId, user.id);

  // Best-effort: email the invitee a link to join. Never blocks or fails the
  // invite — no-ops when GMAIL_USER/GMAIL_APP_PASSWORD aren't configured.
  const emailed = await sendInviteEmail({
    to: email,
    inviterName: user.name,
    householdName: user.householdName,
  });

  return Response.json({
    ok: true,
    pendingAccount: !existing,
    emailed,
    message: existing
      ? "Invite sent — they'll see it next time they open the app."
      : emailed
        ? "Invite emailed — they can verify this email and accept the invite after signing in."
        : "Invite saved — they can verify this email and accept the invite after signing in.",
  });
}

// DELETE ?userId=... — owner removes a member, or a member removes themself (leave).
export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const url = new URL(req.url);
  const userId = url.searchParams.get("userId");
  if (!userId)
    return Response.json({ error: "userId is required" }, { status: 400 });

  const target = await getUserById(userId);
  if (!target || target.householdId !== user.householdId) {
    return Response.json({ error: "Member not found" }, { status: 404 });
  }

  const isSelf = target.id === user.id;
  if (!isSelf && user.role !== "owner") {
    return Response.json(
      { error: "Only the owner can remove members." },
      { status: 403 },
    );
  }

  await detachUserToOwnHousehold(target);
  return Response.json({ ok: true, left: isSelf });
}
