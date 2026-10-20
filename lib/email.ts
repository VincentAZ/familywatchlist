import nodemailer, { type Transporter } from "nodemailer";
import { appOrigin } from "@/lib/origin";

// Transactional email via Gmail SMTP. Like the OMDb/TMDB/OpenRouter
// integrations, this is optional: with GMAIL_USER / GMAIL_APP_PASSWORD unset
// the helper no-ops (invites still save, they just aren't emailed).
//
// GMAIL_APP_PASSWORD is a Google "App Password" (16 chars), NOT the account
// password — generate one at https://myaccount.google.com/apppasswords
// (requires 2-Step Verification enabled).

export function emailEnabled(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

let transporter: Transporter | null = null;
function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.GMAIL_USER,
        // App passwords are often shown with spaces; strip them.
        pass: (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, ""),
      },
    });
  }
  return transporter;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Emails an invitee a link to join a household. Returns whether an email was
 * actually sent. Never throws — delivery problems are logged, not surfaced to
 * the caller, so a failed send can't break the invite flow.
 */
export async function sendInviteEmail(input: {
  to: string;
  inviterName: string | null;
  householdName: string;
}): Promise<boolean> {
  if (!emailEnabled()) {
    console.warn(
      "[email] GMAIL_USER/GMAIL_APP_PASSWORD not set — invite email skipped",
    );
    return false;
  }

  const inviter = input.inviterName?.trim() || "Someone";
  const household = input.householdName.trim() || "their watch list";
  const signupUrl = `${appOrigin()}/signup`;
  const to = input.to;
  const from = `Watch List <${process.env.GMAIL_USER}>`;

  const subject = `${inviter} invited you to "${household}" on Watch List`;
  const heading = `${escapeHtml(inviter)} invited you to join "${escapeHtml(household)}"`;
  const html = `
    <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111">
      <h2 style="margin:0 0 12px">${heading}</h2>
      <p style="margin:0 0 16px;line-height:1.5">
        Watch List is a shared TV &amp; movie tracker. To accept, create an account
        using <strong>this email address</strong> (${escapeHtml(to)}), verify your email in Settings, then accept the invitation in the app.
      </p>
      <p style="margin:0 0 24px">
        <a href="${signupUrl}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px">
          Create your account
        </a>
      </p>
      <p style="margin:0;color:#666;font-size:13px">
        Or open <a href="${signupUrl}" style="color:#666">${signupUrl}</a> and sign up with ${escapeHtml(to)}.
      </p>
    </div>`;
  const text =
    `${inviter} invited you to join "${household}" on Watch List.\n\n` +
    `To accept, sign up with ${to}, verify your email in Settings, and accept the invitation in the app:\n` +
    `${signupUrl}\n`;

  try {
    await getTransporter().sendMail({ from, to, subject, html, text });
    return true;
  } catch (err) {
    console.error("[email] invite send failed:", err);
    return false;
  }
}

/** Only called after the signed-in user explicitly requests verification. */
export async function sendVerificationEmail(
  to: string,
  token: string,
): Promise<boolean> {
  if (!emailEnabled()) return false;
  const url = `${appOrigin()}/verify-email?token=${encodeURIComponent(token)}`;
  try {
    await getTransporter().sendMail({
      from: `Watch List <${process.env.GMAIL_USER}>`,
      to,
      subject: "Verify your Watch List email",
      text: `Confirm this email for your signed-in Watch List account: ${url}\nThis link expires in 30 minutes. If you did not request it, ignore this message.`,
      html: `<p>Confirm this email for your signed-in Watch List account.</p><p><a href="${escapeHtml(url)}">Verify email</a></p><p>This link expires in 30 minutes. If you did not request it, ignore this message.</p>`,
    });
    return true;
  } catch {
    console.error("[email] verification delivery failed");
    return false;
  }
}
