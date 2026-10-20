import { cache } from "react";
import { auth } from "@/auth";
import { getUserWithHousehold, type DbUser } from "@/lib/repo";

export type SessionUser = DbUser & { householdName: string };

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Resolves the signed-in user with a fresh DB read (household may change).
 * Wrapped in React `cache` so multiple callers in one request (e.g. a layout
 * deciding on ads + the page itself) share a single lookup.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth();
  const uid = session?.user?.id;
  if (!uid) return null;
  const user = await getUserWithHousehold(uid);
  if (!user) return null;
  // App-level admin: the DB flag, or any email listed in ADMIN_EMAILS.
  if (
    !user.isAdmin &&
    user.emailVerifiedAt &&
    adminEmails().includes(user.email.toLowerCase())
  ) {
    user.isAdmin = true;
  }
  return user;
});

export function unauthorized(): Response {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

export function forbidden(): Response {
  return Response.json({ error: "Admins only" }, { status: 403 });
}
