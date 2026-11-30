import Stripe from "stripe";
import {
  getUserById,
  getUserByStripeCustomerId,
  synchronizeBillingUser,
  type DbUser,
} from "@/lib/repo";

/**
 * Subscription tiers (Stripe-backed):
 *   free    — full watchlist + a one-time AI assistant trial (AI_CREDITS_TRIAL)
 *   premium — the AI assistant with a monthly credit allowance
 *   plus    — retired (was "no ads"); only legacy rows can still carry it
 *
 * The user's paid plan lives on the users row and is written ONLY from
 * Stripe data (webhook / post-checkout confirm) — never from client input.
 * `plan_expires_at` is the entitlement horizon (current period end + grace):
 * renewals push it forward, so a missed cancellation webhook degrades the
 * account on its own instead of leaving it entitled forever.
 *
 * With billing unconfigured (no Stripe env vars) the app stays fully free and
 * the assistant is available to everyone — same graceful-degradation contract
 * as every other optional integration. The one exception: if AdSense is
 * configured (NEXT_PUBLIC_ADSENSE_CLIENT) non-admin free users see ads; with
 * it unset nobody does.
 */

export type Plan = "free" | "plus" | "premium";

const PLAN_RANK: Record<Plan, number> = { free: 0, plus: 1, premium: 2 };

/** Renewal-webhook slack: stay entitled this long past the paid period end. */
const GRACE_MS = 3 * 24 * 60 * 60_000;

export function billingEnabled(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_PREMIUM,
  );
}

const g = globalThis as unknown as { __wlStripe?: Stripe };

export function stripeClient(): Stripe {
  if (!g.__wlStripe) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
    g.__wlStripe = new Stripe(key);
  }
  return g.__wlStripe;
}

export function premiumPriceId(): string {
  const id = process.env.STRIPE_PRICE_PREMIUM;
  if (!id) throw new Error("STRIPE_PRICE_PREMIUM is not set");
  return id;
}

function planFromPriceId(priceId: string): Plan | null {
  if (priceId === process.env.STRIPE_PRICE_PREMIUM) return "premium";
  // Retired tier: still recognized so a lingering legacy subscription syncs.
  if (process.env.STRIPE_PRICE_PLUS && priceId === process.env.STRIPE_PRICE_PLUS)
    return "plus";
  return null;
}

/* ---------------------------- entitlements ---------------------------- */

export type Entitlements = {
  plan: Plan;
  /** May the user talk to the AI assistant? (Premium, or trial credits left) */
  assistant: boolean;
  /** Free user on the one-time assistant trial — credits left, else null. */
  trialRemaining: number | null;
  /** Should the app show ads? (free tier, and only while AdSense is configured) */
  showAds: boolean;
  billingOn: boolean;
};

/** The plan the user is actually entitled to right now. */
export function effectivePlan(user: DbUser & { isAdmin: boolean }): Plan {
  if (!billingEnabled()) return "premium"; // billing off → everything stays free
  if (user.isAdmin) return "premium"; // app operators never hit their own paywall
  if (user.plan === "free") return "free";
  if (user.planExpiresAt != null && user.planExpiresAt < Date.now())
    return "free";
  return user.plan;
}

/**
 * One-time AI credits every account gets to try the assistant before
 * upgrading (default 100; 0 turns the trial off). Tracked locally only —
 * trial users have no Stripe customer. `users.ai_trial_used` counts credits
 * spent, so changing the allowance applies to everyone at once.
 */
export function trialCredits(): number {
  const raw = process.env.AI_CREDITS_TRIAL;
  if (raw == null || raw === "") return 100;
  const n = Math.floor(Number(raw));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Everyone below Premium runs on the trial when billing is on (Premium and
 * admins never do). That includes the retired Plus tier: it bought ad
 * removal, ads are gone, and a paying Plus member must never get less than
 * a Free one.
 */
export function userOnTrial(user: DbUser & { isAdmin: boolean }): boolean {
  return (
    billingEnabled() && !user.isAdmin && effectivePlan(user) !== "premium"
  );
}

/** Trial credits still unspent; 0 when the trial is off or used up. */
export function trialRemaining(user: DbUser): number {
  return Math.max(0, trialCredits() - (user.aiTrialUsed ?? 0));
}

/** Is a Google AdSense unit configured? (client id is the minimum needed.) */
export function adsenseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT);
}

export function entitlements(
  user: DbUser & { isAdmin: boolean },
): Entitlements {
  const plan = effectivePlan(user);
  // Ads are the ad-supported mode's revenue: AdSense configured and no paid
  // tier. With billing on the Free tier is ad-free (Plus, the ad-removal
  // tier, was retired with the ads). Admins/operators never see their own
  // ads (also AdSense policy).
  const showAds = adsenseConfigured() && !user.isAdmin && !billingEnabled();
  const trial = userOnTrial(user) ? trialRemaining(user) : null;
  return {
    plan,
    assistant: PLAN_RANK[plan] >= PLAN_RANK.premium || (trial ?? 0) > 0,
    trialRemaining: trial,
    showAds,
    billingOn: billingEnabled(),
  };
}

/* ------------------------- subscription sync ------------------------- */

/** Statuses that keep an entitlement alive (past_due rides the grace window). */
const ENTITLED_STATUSES = new Set<Stripe.Subscription.Status>([
  "active",
  "trialing",
  "past_due",
]);

/**
 * Period end in ms, across Stripe API shapes: older API versions carry
 * `current_period_end` on the subscription, 2025-03-31.basil+ moved it onto
 * each subscription item.
 */
export function subscriptionPeriodEnd(sub: Stripe.Subscription): number | null {
  const top = (sub as unknown as { current_period_end?: number })
    .current_period_end;
  const itemEnds = (sub.items?.data ?? [])
    .map(
      (it) =>
        (it as unknown as { current_period_end?: number }).current_period_end,
    )
    .filter((n): n is number => typeof n === "number");
  const end =
    typeof top === "number"
      ? top
      : itemEnds.length
        ? Math.max(...itemEnds)
        : null;
  return end == null ? null : end * 1000;
}

/** Period start in ms — same API-shape dance as `subscriptionPeriodEnd`. */
export function subscriptionPeriodStart(
  sub: Stripe.Subscription,
): number | null {
  const top = (sub as unknown as { current_period_start?: number })
    .current_period_start;
  const itemStarts = (sub.items?.data ?? [])
    .map(
      (it) =>
        (it as unknown as { current_period_start?: number })
          .current_period_start,
    )
    .filter((n): n is number => typeof n === "number");
  const start =
    typeof top === "number"
      ? top
      : itemStarts.length
        ? Math.min(...itemStarts)
        : null;
  return start == null ? null : start * 1000;
}

function subscriptionPlan(sub: Stripe.Subscription): Plan {
  let best: Plan = "free";
  for (const item of sub.items?.data ?? []) {
    const plan = planFromPriceId(item.price?.id ?? "");
    if (plan && PLAN_RANK[plan] > PLAN_RANK[best]) best = plan;
  }
  return best;
}

function customerIdOf(sub: Stripe.Subscription): string | null {
  const c = sub.customer;
  if (typeof c === "string") return c;
  return c?.id ?? null;
}

/**
 * Applies a Stripe subscription's current state to our users table.
 * Resolves the user by stored customer id, falling back to the userId we
 * stamp into subscription metadata at checkout.
 */
export async function syncSubscriptionToUser(
  sub: Stripe.Subscription,
): Promise<void> {
  const customerId = customerIdOf(sub);
  let user = customerId ? await getUserByStripeCustomerId(customerId) : null;
  if (!user) {
    const metaUserId = sub.metadata?.userId;
    if (metaUserId) user = await getUserById(metaUserId);
  }
  if (!user) return; // not one of ours (e.g. another product on the same Stripe account)

  await synchronizeBillingUser(user.id, async (current) => {
    // Events can arrive out of order. Re-read after acquiring the account lock,
    // so a delayed active event cannot restore a canceled subscription.
    const fresh = await stripeClient().subscriptions.retrieve(sub.id);
    const entitled = ENTITLED_STATUSES.has(fresh.status);
    if (!entitled) {
      if (
        current.stripeSubscriptionId &&
        current.stripeSubscriptionId !== fresh.id
      )
        return null;
      return { plan: "free", expiresAt: null, subscriptionId: null };
    }
    const plan = subscriptionPlan(fresh);
    if (plan === "free") return null;
    if (
      current.stripeSubscriptionId &&
      current.stripeSubscriptionId !== fresh.id
    ) {
      const previous = await stripeClient().subscriptions.retrieve(
        current.stripeSubscriptionId,
      );
      if (
        ENTITLED_STATUSES.has(previous.status) &&
        previous.created >= fresh.created
      )
        return null;
    }
    const periodEnd = subscriptionPeriodEnd(fresh);
    if (periodEnd == null)
      throw new Error(
        "Subscription period is missing; refusing an unlimited entitlement.",
      );
    let expiresAt = periodEnd + GRACE_MS;
    if (fresh.status === "past_due") {
      // Stripe advances the period at rollover whether or not the renewal was
      // paid, so a past-due period's end must never extend the entitlement.
      // Keep whatever the last *paid* sync granted (period end + grace); a
      // past-due sub we've never seen gets grace from the unpaid period's
      // start, i.e. from when the payment failed.
      const unpaidFrom = subscriptionPeriodStart(fresh) ?? periodEnd;
      const paidUntil =
        current.stripeSubscriptionId === fresh.id && current.planExpiresAt != null
          ? current.planExpiresAt
          : unpaidFrom + GRACE_MS;
      expiresAt = Math.min(expiresAt, paidUntil);
    }
    return { plan, expiresAt, subscriptionId: fresh.id };
  });
}

/**
 * Self-heal for missed webhooks: if the stored plan looks expired but a
 * subscription id exists, re-pull the truth from Stripe. Called from the
 * billing status endpoint (settings/upgrade pages), never on hot paths.
 */
export async function maybeResyncFromStripe(user: DbUser): Promise<boolean> {
  if (!billingEnabled() || !user.stripeSubscriptionId) return false;
  const expired =
    user.plan !== "free" &&
    user.planExpiresAt != null &&
    user.planExpiresAt < Date.now();
  if (!expired) return false;
  try {
    const sub = await stripeClient().subscriptions.retrieve(
      user.stripeSubscriptionId,
    );
    await syncSubscriptionToUser(sub);
    return true;
  } catch {
    return false;
  }
}

/* ---------------------------- price display ---------------------------- */

export type PlanPrice = {
  plan: "premium";
  amount: number | null; // smallest currency unit, e.g. cents
  currency: string;
  interval: string; // "month" | "year" | …
};

type PriceCache = { at: number; prices: PlanPrice[] };
const pc = globalThis as unknown as { __wlPriceCache?: PriceCache };
const PRICE_TTL_MS = 10 * 60_000;

/** Display prices for the upgrade page, cached briefly. Best-effort. */
export async function getPlanPrices(): Promise<PlanPrice[]> {
  if (!billingEnabled()) return [];
  if (pc.__wlPriceCache && Date.now() - pc.__wlPriceCache.at < PRICE_TTL_MS) {
    return pc.__wlPriceCache.prices;
  }
  const stripe = stripeClient();
  const prices: PlanPrice[] = [];
  try {
    const p = await stripe.prices.retrieve(premiumPriceId());
    prices.push({
      plan: "premium",
      amount: p.unit_amount,
      currency: p.currency,
      interval: p.recurring?.interval ?? "month",
    });
  } catch {
    prices.push({ plan: "premium", amount: null, currency: "usd", interval: "month" });
  }
  pc.__wlPriceCache = { at: Date.now(), prices };
  return prices;
}
