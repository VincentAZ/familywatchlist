import { getSessionUser, unauthorized } from "@/lib/session";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { billingEnabled, stripeClient } from "@/lib/billing";

export const dynamic = "force-dynamic";

// POST /api/billing/portal → { url } for Stripe's billing portal
// (payment method, invoices, plan switches, cancellation).
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!billingEnabled()) {
    return Response.json({ error: "Billing isn't configured on this server." }, { status: 503 });
  }
  if (!rateLimit(`billing:portal:${user.id}`, 10, 10 * 60_000)) return tooManyRequests();
  if (!user.stripeCustomerId) {
    return Response.json({ error: "No billing account yet — subscribe first." }, { status: 400 });
  }

  const origin = process.env.AUTH_URL?.replace(/\/$/, "") || new URL(req.url).origin;
  try {
    const portal = await stripeClient().billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${origin}/upgrade`,
    });
    return Response.json({ url: portal.url });
  } catch (err) {
    console.error("[billing] portal failed:", err);
    return Response.json(
      { error: "Couldn't open the billing portal. Please try again in a moment." },
      { status: 502 }
    );
  }
}
