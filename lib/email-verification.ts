import { createHash, randomBytes } from "node:crypto";
import { db, dbReady } from "@/lib/db";

export const VERIFICATION_TTL = 30 * 60_000;
export function verificationHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function issueEmailVerification(userId: string): Promise<string> {
  await dbReady();
  const token = randomBytes(32).toString("hex");
  await db.execute({
    sql: `INSERT INTO email_verifications (user_id, token_hash, expires_at) VALUES (?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET token_hash = excluded.token_hash, expires_at = excluded.expires_at`,
    args: [userId, verificationHash(token), Date.now() + VERIFICATION_TTL],
  });
  return token;
}

/** Consume and verify atomically; links cannot verify a different signed-in account. */
export async function confirmEmailVerification(
  userId: string,
  token: string,
): Promise<boolean> {
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  await dbReady();
  const now = Date.now();
  const result = await db.execute({
    sql: `WITH used AS (
      DELETE FROM email_verifications WHERE user_id = ? AND token_hash = ? AND expires_at > ? RETURNING user_id
    ) UPDATE users SET email_verified_at = ? WHERE id IN (SELECT user_id FROM used) RETURNING id`,
    args: [userId, verificationHash(token), now, now],
  });
  return result.rowsAffected === 1;
}
