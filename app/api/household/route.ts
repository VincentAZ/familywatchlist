import { z } from "zod";
import { getSessionUser, unauthorized } from "@/lib/session";
import {
  countTitles,
  getWatchSettings,
  listInvitesForEmail,
  listInvitesForHousehold,
  listMembers,
  renameHousehold,
  updateWatchSettings,
} from "@/lib/repo";
import { watchSettingsSchema } from "@/lib/validation";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorized();

  const [members, invitesSent, myInvites, watch, titleCount] = await Promise.all([
    listMembers(user.householdId),
    listInvitesForHousehold(user.householdId),
    user.emailVerifiedAt
      ? listInvitesForEmail(user.email)
      : Promise.resolve([]),
    getWatchSettings(user.householdId),
    countTitles(user.householdId),
  ]);

  return Response.json({
    household: { id: user.householdId, name: user.householdName },
    watch,
    me: {
      id: user.id,
      role: user.role,
      email: user.email,
      emailVerified: Boolean(user.emailVerifiedAt),
    },
    members: members.map((m) => ({ ...m, isMe: m.id === user.id })),
    // What accepting an invite leaves behind: the current list stays with the
    // current household, and if nobody else is in it, nobody can reach it.
    leavingBehind: { titles: titleCount, alone: members.length <= 1 },
    invitesSent: invitesSent.map((i) => ({ id: i.id, email: i.email })),
    myInvites: myInvites
      .filter((i) => i.householdId !== user.householdId)
      .map((i) => ({
        id: i.id,
        householdName: i.householdName,
        invitedByName: i.invitedByName,
      })),
  });
}

const renameSchema = z.object({ name: z.string().trim().min(1).max(120) });

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);

  const watchParsed = watchSettingsSchema.safeParse(body);
  if (
    watchParsed.success &&
    (watchParsed.data.autoMove || watchParsed.data.readyWhen)
  ) {
    const watch = await updateWatchSettings(user.householdId, watchParsed.data);
    return Response.json({ ok: true, watch });
  }

  if (user.role !== "owner") {
    return Response.json(
      { error: "Only the owner can rename the household." },
      { status: 403 },
    );
  }
  const parsed = renameSchema.safeParse(body);
  if (!parsed.success)
    return Response.json({ error: "Enter a name" }, { status: 400 });
  await renameHousehold(user.householdId, parsed.data.name);
  return Response.json({ ok: true });
}
