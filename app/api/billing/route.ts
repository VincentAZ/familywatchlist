import { getSessionUser, unauthorized } from "@/lib/session";
import {
  billingEnabled,
  entitlements,
  getPlanPrices,
  maybeResyncFromStripe,
  trialCredits,
} from "@/lib/billing";
import {
  creditsSummary,
  ensureUserMetered,
  meteringEnabled,
  monthlyIncludedCredits,
  sweepAiBilling,
  userIsMetered,
} from "@/lib/credits";
import { getUserById } from "@/lib/repo";

export const dynamic = "force-dynamic";

/** Refresh the cached credit balance from Stripe when it's this stale. */
const BALANCE_STALE_MS = 6 * 60 * 60_000;

// GET /api/billing — the signed-in user's plan + tier catalog (settings/upgrade UI).
export async function GET() {
  let user = await getSessionUser();
  if (!user) return unauthorized();

  // Looks lapsed but has a subscription on file? Re-pull the truth from
  // Stripe once (covers missed webhooks), then re-read.
  if (billingEnabled() && (await maybeResyncFromStripe(user))) {
    user = (await getSessionUser()) ?? user;
  }

  // Metering upkeep, off the chat hot path (same idea as the resync above):
  // bootstrap the Stripe side for subscribers who predate metering and
  // refresh a stale cached balance, then let the sweeper retry any failed
  // meter events / grants in the background.
  if (userIsMetered(user)) {
    const stale =
      user.aiBalanceSyncedAt == null || Date.now() - user.aiBalanceSyncedAt > BALANCE_STALE_MS;
    if (user.aiBalanceCredits == null || stale) {
      try {
        await ensureUserMetered(user);
        const fresh = await getUserById(user.id);
        if (fresh) user = { ...user, ...fresh, isAdmin: user.isAdmin };
      } catch (err) {
        console.error("[billing] metering upkeep failed:", err);
      }
    }
    sweepAiBilling().catch(() => {});
  }

  const ent = entitlements(user);
  return Response.json({
    enabled: ent.billingOn,
    plan: ent.plan,
    assistant: ent.assistant,
    showAds: ent.showAds,
    complimentary: ent.billingOn && user.isAdmin, // admins ride free
    storedPlan: user.plan,
    expiresAt: user.planExpiresAt,
    hasSubscription: Boolean(user.stripeSubscriptionId),
    hasCustomer: Boolean(user.stripeCustomerId),
    prices: ent.billingOn ? await getPlanPrices() : [],
    credits: await creditsSummary(user),
    // What Premium includes, for people who don't have it yet.
    premiumCredits: meteringEnabled() ? monthlyIncludedCredits() : null,
    trial: { credits: trialCredits(), remaining: ent.trialRemaining },
  });
}
