import { getSessionUser, unauthorized } from "@/lib/session";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { emailEnabled, sendVerificationEmail } from "@/lib/email";
import { issueEmailVerification } from "@/lib/email-verification";

export async function POST() {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (user.emailVerifiedAt) return Response.json({ ok: true, verified: true });
  if (!emailEnabled())
    return Response.json(
      {
        error:
          "Email verification is not configured. Ask the app administrator to enable email delivery.",
      },
      { status: 503 },
    );
  if (!rateLimit(`verify-email:${user.id}`, 3, 15 * 60_000))
    return tooManyRequests("Check your inbox, or try again in 15 minutes.");
  const token = await issueEmailVerification(user.id);
  if (!(await sendVerificationEmail(user.email, token)))
    return Response.json(
      { error: "Couldn't send the verification email. Please try again." },
      { status: 502 },
    );
  return Response.json({ ok: true });
}
