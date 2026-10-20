import type Stripe from "stripe";
import { z } from "zod";
import { getSessionUser, unauthorized } from "@/lib/session";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { billingEnabled, entitlements, stripeClient, syncSubscriptionToUser } from "@/lib/billing";
import { ensureUserMetered, grantTopOffCredits } from "@/lib/credits";
import { getUserById, setStripeCustomerId } from "@/lib/repo";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ sessionId: z.string().min(1).max(200) });

// POST /api/billing/confirm { sessionId } — called by the upgrade page after
// Stripe redirects back with ?session_id=… . Verifies the checkout session
// against Stripe and activates the purchase immediately, so entitlement
// doesn't wait on webhook delivery (and local dev works without
// `stripe listen`). Handles both subscription checkouts and one-time
// AI-credit top-off packs; the granted plan/credits still come from Stripe
// objects — never the client.
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!billingEnabled()) {
    return Response.json({ error: "Billing isn't configured on this server." }, { status: 503 });
  }
  if (!rateLimit(`billing:confirm:${user.id}`, 20, 10 * 60_000)) return tooManyRequests();

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  try {
    const session = await stripeClient().checkout.sessions.retrieve(parsed.data.sessionId, {
      expand: ["subscription", "line_items"],
    });

    // The session must belong to the signed-in user.
    const customerId =
      typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;
    const isMine =
      session.client_reference_id === user.id ||
      (customerId != null && customerId === user.stripeCustomerId);
    if (!isMine) return Response.json({ error: "Not your checkout session." }, { status: 403 });

    if (session.status !== "complete") {
      return Response.json({ activated: false, reason: session.status });
    }

    if (customerId && !user.stripeCustomerId) await setStripeCustomerId(user.id, customerId);

    // One-time AI-credit top-off. grantTopOffCredits is idempotent on the
    // session id, so racing the webhook fulfilment is harmless.
    if (session.mode === "payment" && session.metadata?.kind === "ai_credits") {
      if (session.payment_status !== "paid") {
        return Response.json({ activated: false, reason: session.payment_status });
      }
      const fresh = (await getUserById(user.id)) ?? user;
      const credits = await grantTopOffCredits(fresh, session);
      return Response.json({ activated: credits != null, kind: "credits", credits });
    }

    const sub = session.subscription as Stripe.Subscription | null;
    if (sub && typeof sub === "object") await syncSubscriptionToUser(sub);

    // New Premium subscription: set up metering right away (metered item is
    // already on the sub from checkout; this issues the first-period grant
    // and caches the balance) so the assistant works before any webhook.
    let fresh = await getUserById(user.id);
    if (fresh) {
      try {
        await ensureUserMetered({ ...fresh, isAdmin: fresh.isAdmin || user.isAdmin });
        fresh = (await getUserById(user.id)) ?? fresh;
      } catch (err) {
        console.error("[billing] post-checkout metering setup failed:", err);
      }
    }
    const plan = fresh ? entitlements({ ...fresh, isAdmin: fresh.isAdmin || user.isAdmin }).plan : "free";
    return Response.json({ activated: true, kind: "subscription", plan });
  } catch (err) {
    console.error("[billing] confirm failed:", err);
    return Response.json({ error: "Couldn't verify the checkout session." }, { status: 502 });
  }
}
