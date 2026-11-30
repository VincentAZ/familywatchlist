import type Stripe from "stripe";
import { stripeClient, syncSubscriptionToUser } from "@/lib/billing";
import {
  ensureMeteredSubscriptionItem,
  grantMonthlyCredits,
  grantTopOffCredits,
  meteringEnabled,
  syncCreditBalance,
  userIsMetered,
} from "@/lib/credits";
import { getUserById, getUserByStripeCustomerId, setStripeCustomerId, type DbUser } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Resolve our user from a Stripe customer id, falling back to stamped metadata. */
async function resolveUser(
  customerId: string | null,
  metaUserId: string | undefined | null
): Promise<DbUser | null> {
  const byCustomer = customerId ? await getUserByStripeCustomerId(customerId) : null;
  if (byCustomer) return byCustomer;
  return metaUserId ? getUserById(metaUserId) : null;
}

function customerIdOf(obj: { customer: string | Stripe.Customer | Stripe.DeletedCustomer | null }): string | null {
  return typeof obj.customer === "string" ? obj.customer : obj.customer?.id ?? null;
}

/**
 * Subscription id off an invoice, across Stripe API shapes: older versions
 * carry `invoice.subscription`; 2025-03-31.basil+ moved it under
 * `parent.subscription_details` (same dance as `subscriptionPeriodEnd`).
 */
function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const legacy = (invoice as unknown as { subscription?: string | { id: string } | null })
    .subscription;
  if (typeof legacy === "string") return legacy;
  if (legacy?.id) return legacy.id;
  const parent = (
    invoice as unknown as {
      parent?: { subscription_details?: { subscription?: string | { id: string } | null } | null } | null;
    }
  ).parent;
  const nested = parent?.subscription_details?.subscription;
  if (typeof nested === "string") return nested;
  return nested?.id ?? null;
}

// POST /api/billing/webhook — Stripe event sink (configure in the Stripe
// dashboard; see README). Unauthenticated by design: every request must
// carry a valid signature over the RAW body, so nothing unsigned is ever
// processed. Point it at these events:
//   checkout.session.completed
//   customer.subscription.created / updated / deleted
//   invoice.paid                    (metering: monthly credit allowance)
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY) {
    return Response.json({ error: "Webhook not configured" }, { status: 503 });
  }
  const signature = req.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    const payload = await req.text(); // raw body — required for signature verification
    event = await stripeClient().webhooks.constructEventAsync(payload, signature, secret);
  } catch {
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      // async_payment_succeeded is the delayed-notification twin (ACH, SEPA,
      // bank debits): the session completed unpaid and the money cleared
      // later. Same fulfilment, same idempotency on the session id.
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        // Make sure the customer↔user link exists even if checkout was the
        // first time we saw this customer.
        const customerId = customerIdOf(session);
        if (customerId && session.client_reference_id) {
          const user = await getUserById(session.client_reference_id);
          if (user && !user.stripeCustomerId) await setStripeCustomerId(user.id, customerId);
        }
        // One-time AI-credit top-off pack. Idempotent on the session id, so
        // racing the /api/billing/confirm fulfilment is harmless.
        if (session.mode === "payment" && session.metadata?.kind === "ai_credits") {
          if (session.payment_status === "paid") {
            const user = await resolveUser(customerId, session.client_reference_id);
            if (user) await grantTopOffCredits(user, session);
          }
          break;
        }
        if (typeof session.subscription === "string") {
          // Fetch fresh state rather than trusting event ordering.
          const sub = await stripeClient().subscriptions.retrieve(session.subscription);
          await syncSubscriptionToUser(sub);
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        await syncSubscriptionToUser(sub);
        // Migration path for subscribers who predate metering: make sure a
        // live Premium subscription carries the metered usage item. The
        // helper checks the in-hand sub's items before calling the API, so
        // the `updated` event its own create fires converges instead of
        // looping. Best-effort: the item add has other converging paths
        // (invoice.paid, billing status, first chat), so its failure must
        // not fail the whole webhook into endless Stripe retries.
        if (meteringEnabled() && event.type !== "customer.subscription.deleted") {
          try {
            const user = await resolveUser(customerIdOf(sub), sub.metadata?.userId);
            if (user && userIsMetered(user)) await ensureMeteredSubscriptionItem(user, sub);
          } catch (err) {
            console.error("[billing] metered-item ensure failed:", err);
          }
        }
        break;
      }
      case "invoice.paid": {
        // Cycle boundary: issue the period's included credits and reset the
        // cached balance exactly (Stripe has just settled last period's
        // metered usage against its grants).
        if (!meteringEnabled()) break;
        const invoice = event.data.object as Stripe.Invoice;
        if (
          invoice.billing_reason !== "subscription_create" &&
          invoice.billing_reason !== "subscription_cycle"
        ) {
          break;
        }
        const subId = invoiceSubscriptionId(invoice);
        if (!subId) break;
        const sub = await stripeClient().subscriptions.retrieve(subId);
        // Sync plan state first — on subscription_create this event can win
        // the race against customer.subscription.created.
        await syncSubscriptionToUser(sub);
        const user = await resolveUser(customerIdOf(invoice), sub.metadata?.userId);
        if (!user || !userIsMetered(user)) break;
        await ensureMeteredSubscriptionItem(user, sub);
        await grantMonthlyCredits(user, sub, invoice.id);
        const fresh = (await getUserById(user.id)) ?? user;
        await syncCreditBalance(fresh);
        break;
      }
      default:
        break; // events we didn't subscribe to — acknowledge and move on
    }
  } catch (err) {
    // Non-2xx makes Stripe retry with backoff — the right behavior for a
    // transient DB/API failure.
    console.error(`[billing] webhook ${event.type} failed:`, err);
    return Response.json({ error: "Handler failed" }, { status: 500 });
  }

  return Response.json({ received: true });
}
