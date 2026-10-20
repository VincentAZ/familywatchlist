import { z } from "zod";
import { getSessionUser, unauthorized } from "@/lib/session";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { billingEnabled, premiumPriceId, stripeClient } from "@/lib/billing";
import { creditPackPriceIds, meteringEnabled, usagePriceId, userIsMetered } from "@/lib/credits";
import { setStripeCustomerId } from "@/lib/repo";

export const dynamic = "force-dynamic";

// Either start a subscription or buy a one-time AI-credit top-off pack.
const bodySchema = z.union([
  z.object({ plan: z.literal("premium") }),
  z.object({ pack: z.string().min(1).max(200) }),
]);

/** Canonical origin for Stripe redirect URLs. */
function appOrigin(req: Request): string {
  return process.env.AUTH_URL?.replace(/\/$/, "") || new URL(req.url).origin;
}

// POST /api/billing/checkout { plan } → { url } to send the browser to.
// Existing subscribers are routed to the billing portal instead — plan
// switches must go through proration there, not a second subscription.
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!billingEnabled()) {
    return Response.json({ error: "Billing isn't configured on this server." }, { status: 503 });
  }
  if (!rateLimit(`billing:checkout:${user.id}`, 10, 10 * 60_000)) return tooManyRequests();

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });

  const stripe = stripeClient();
  const origin = appOrigin(req);

  try {
    // One Stripe customer per user, created on first need.
    let customerId = user.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name: user.name ?? undefined,
        metadata: { userId: user.id },
      });
      customerId = customer.id;
      await setStripeCustomerId(user.id, customerId);
    }

    // AI-credit top-off: a one-time payment, fulfilled as a Stripe credit
    // grant by the webhook / confirm endpoint. Only prices from the
    // operator's configured pack list are accepted — never arbitrary ids.
    if ("pack" in parsed.data) {
      if (!userIsMetered(user)) {
        return Response.json(
          { error: "Credit top-offs are only available on a metered Premium plan." },
          { status: 400 }
        );
      }
      if (!creditPackPriceIds().includes(parsed.data.pack)) {
        return Response.json({ error: "Unknown credit pack." }, { status: 400 });
      }
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer: customerId,
        line_items: [{ price: parsed.data.pack, quantity: 1 }],
        client_reference_id: user.id,
        metadata: { kind: "ai_credits", userId: user.id },
        success_url: `${origin}/upgrade?success=1&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/upgrade?canceled=1`,
      });
      if (!session.url) throw new Error("Stripe did not return a checkout URL");
      return Response.json({ url: session.url });
    }
    // Already on a live subscription → manage/switch in the portal.
    const hasLiveSub =
      Boolean(user.stripeSubscriptionId) &&
      user.plan !== "free" &&
      (user.planExpiresAt == null || user.planExpiresAt > Date.now());
    if (hasLiveSub) {
      const portal = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: `${origin}/upgrade`,
      });
      return Response.json({ url: portal.url, portal: true });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [
        { price: premiumPriceId(), quantity: 1 },
        // Metered Premium is born with the usage item (credit grants can
        // only offset metered prices). No quantity — metered prices reject it.
        ...(meteringEnabled() ? [{ price: usagePriceId() }] : []),
      ],
      client_reference_id: user.id,
      subscription_data: { metadata: { userId: user.id } },
      allow_promotion_codes: true,
      success_url: `${origin}/upgrade?success=1&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/upgrade?canceled=1`,
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL");
    return Response.json({ url: session.url });
  } catch (err) {
    console.error("[billing] checkout failed:", err);
    return Response.json(
      { error: "Couldn't start checkout. Please try again in a moment." },
      { status: 502 }
    );
  }
}
