import Stripe from "stripe";
import {
  billingEnabled,
  effectivePlan,
  stripeClient,
  subscriptionPeriodEnd,
  subscriptionPeriodStart,
} from "@/lib/billing";
import {
  addAiTrialUsage,
  adjustAiBalance,
  getUserById,
  hasIncludedCreditGrant,
  insertAiCreditGrant,
  insertAiUsageEvent,
  listUnreportedAiUsage,
  listExpirableIncludedGrants,
  listUnsyncedAiGrants,
  markAiGrantExpired,
  markAiUsageAttempt,
  markAiUsageReported,
  setAiBalance,
  setAiGrantStripeId,
  setAiPeriodStart,
  setAiUsageItemId,
  sumAiUsageSince,
  type AiGrantKind,
  type DbUser,
} from "@/lib/repo";

/**
 * Metered AI usage on top of Stripe billing meters + credit grants.
 *
 * Stripe is the ledger of record: the Premium subscription carries a metered
 * $0.01-per-credit price; monthly included credits (promotional grants) and
 * prepaid top-off packs (paid grants) offset that metered line on each cycle
 * invoice. 1 credit = $0.01 retail, so credit counts and USD cents are the
 * same number — grants can be created with `value: credits` directly.
 *
 * The chat route can't call Stripe per request, and Stripe only settles
 * credit balances at invoice time anyway, so enforcement runs against a
 * locally cached `users.ai_balance_credits`, decremented atomically per
 * request and recomputed at sync points as
 *   Stripe available balance − local usage recorded since the period start.
 *
 * Usage is written to the `ai_usage_events` outbox before the meter event is
 * sent; the row id doubles as the Stripe meter-event `identifier` (deduped
 * for 24h+), so `sweepAiBilling` can retry failed sends without
 * double-counting. Retries later than that window can, after a crash between
 * send and mark, double-count a request — accepted, the stakes are cents.
 *
 * With `STRIPE_PRICE_AI_USAGE` / `AI_CREDITS_MONTHLY_PREMIUM` unset, all of
 * this is inert and Premium stays unmetered — existing deployments are
 * unaffected until the operator opts in.
 */

export function monthlyIncludedCredits(): number {
  const n = Math.floor(Number(process.env.AI_CREDITS_MONTHLY_PREMIUM));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function meteringEnabled(): boolean {
  return Boolean(
    billingEnabled() &&
      process.env.STRIPE_PRICE_AI_USAGE &&
      monthlyIncludedCredits() > 0,
  );
}

/**
 * Only paying Premium subscribers are metered. Admins and complimentary
 * Premium accounts (plan set by hand, no Stripe subscription) stay unlimited;
 * free users run on the one-time trial allowance instead.
 */
export function userIsMetered(user: DbUser): boolean {
  return (
    meteringEnabled() &&
    !user.isAdmin &&
    Boolean(user.stripeSubscriptionId) &&
    effectivePlan(user) === "premium"
  );
}

/* ------------------------------- free trial ------------------------------- */

// Allowance + eligibility live in billing.ts (entitlements need them).
/** Books a trial request's cost against the user's allowance. Never throws. */
export async function recordTrialUsage(
  user: DbUser,
  costUsd: number,
): Promise<void> {
  try {
    const credits = creditsFromCost(costUsd);
    if (credits > 0) await addAiTrialUsage(user.id, credits);
  } catch (err) {
    console.error("[credits] recordTrialUsage failed:", err);
  }
}

function creditMargin(): number {
  const n = Number(process.env.AI_CREDIT_MARGIN);
  return Number.isFinite(n) && n > 0 ? n : 1.5;
}

/** Retail credits for an upstream cost; any non-zero cost bills at least 1. */
export function creditsFromCost(costUsd: number): number {
  if (!Number.isFinite(costUsd) || costUsd <= 0) return 0;
  return Math.ceil(costUsd * creditMargin() * 100);
}

export function usagePriceId(): string {
  const id = process.env.STRIPE_PRICE_AI_USAGE;
  if (!id) throw new Error("STRIPE_PRICE_AI_USAGE is not set");
  return id;
}

/* --------------------------- meter event name --------------------------- */

const g = globalThis as unknown as {
  __wlMeterEventName?: string;
  __wlCreditPacks?: { at: number; packs: CreditPack[] };
  __wlAiSweepAt?: number;
};

/**
 * The meter's event name, derived from the metered price (price →
 * recurring.meter → meter.event_name) so it isn't one more env var. Cached
 * for the process lifetime; null while Stripe is unreachable (callers leave
 * the usage row unreported and the sweeper retries).
 */
export async function getMeterEventName(): Promise<string | null> {
  if (g.__wlMeterEventName) return g.__wlMeterEventName;
  try {
    const stripe = stripeClient();
    const price = await stripe.prices.retrieve(usagePriceId());
    const meterId = (price.recurring as { meter?: string | null } | null)
      ?.meter;
    if (!meterId) return null;
    const meter = await stripe.billing.meters.retrieve(meterId);
    if (!meter.event_name) return null;
    g.__wlMeterEventName = meter.event_name;
    return meter.event_name;
  } catch (err) {
    console.error("[credits] meter event name lookup failed:", err);
    return null;
  }
}

/* ------------------------------ top-off packs ------------------------------ */

export type CreditPack = {
  priceId: string;
  credits: number;
  amount: number | null; // smallest currency unit
  currency: string;
};

export function creditPackPriceIds(): string[] {
  return (process.env.STRIPE_PRICE_CREDIT_PACKS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const PACKS_TTL_MS = 10 * 60_000;

/** Display data for the top-off packs; credit amounts come from price metadata. */
export async function getCreditPacks(): Promise<CreditPack[]> {
  if (!meteringEnabled()) return [];
  const ids = creditPackPriceIds();
  if (ids.length === 0) return [];
  if (g.__wlCreditPacks && Date.now() - g.__wlCreditPacks.at < PACKS_TTL_MS) {
    return g.__wlCreditPacks.packs;
  }
  const stripe = stripeClient();
  const packs: CreditPack[] = [];
  for (const id of ids) {
    try {
      const p = await stripe.prices.retrieve(id);
      const credits = Math.floor(Number(p.metadata?.credits));
      if (!Number.isFinite(credits) || credits <= 0) {
        console.error(
          `[credits] pack price ${id} has no integer metadata.credits — skipped`,
        );
        continue;
      }
      packs.push({
        priceId: id,
        credits,
        amount: p.unit_amount,
        currency: p.currency,
      });
    } catch (err) {
      console.error(`[credits] pack price ${id} lookup failed:`, err);
    }
  }
  g.__wlCreditPacks = { at: Date.now(), packs };
  return packs;
}

/* ------------------------- metered subscription item ------------------------- */

/**
 * Makes sure the user's subscription carries the metered usage price (credit
 * grants only offset metered items). Checks the in-hand subscription's items
 * before calling the API — `subscriptionItems.create` fires a
 * `customer.subscription.updated` webhook, and an unconditional create from
 * that webhook's handler would loop.
 */
export async function ensureMeteredSubscriptionItem(
  user: DbUser,
  sub?: Stripe.Subscription,
): Promise<void> {
  if (!meteringEnabled() || user.aiUsageItemId || !user.stripeSubscriptionId)
    return;
  const stripe = stripeClient();
  const subscription =
    sub ?? (await stripe.subscriptions.retrieve(user.stripeSubscriptionId));
  const existing = (subscription.items?.data ?? []).find(
    (it) => it.price?.id === usagePriceId(),
  );
  if (existing) {
    await setAiUsageItemId(user.id, existing.id);
    return;
  }
  const item = await stripe.subscriptionItems.create({
    subscription: subscription.id,
    price: usagePriceId(),
    proration_behavior: "none",
  });
  await setAiUsageItemId(user.id, item.id);
}

/* ------------------------------ credit grants ------------------------------ */

/** Scope grants/balance lookups to our metered price. */
function applicabilityScope(): { prices: Array<{ id: string }> } {
  return { prices: [{ id: usagePriceId() }] };
}

/**
 * Stripe applies credit grants only when the cycle invoice *finalizes* —
 * typically an hour after the period ends, later with payment-collection
 * delays — and only if the invoice's period_end is strictly before the
 * grant's expires_at with balance still available. A grant that expires at
 * the period end itself therefore never applies to that period's usage. The
 * Stripe-side expiry gets this buffer; the local row keeps the logical
 * period end, and the previous grant is expired explicitly once the next
 * period's allowance is issued (see `expirePreviousIncludedGrants`).
 */
const STRIPE_GRANT_EXPIRY_BUFFER_MS = 7 * 24 * 60 * 60_000;

async function createStripeGrant(
  rowId: string,
  user: DbUser,
  kind: AiGrantKind,
  credits: number,
  expiresAtMs: number | null,
): Promise<boolean> {
  if (!user.stripeCustomerId) return false;
  if (expiresAtMs != null) expiresAtMs += STRIPE_GRANT_EXPIRY_BUFFER_MS;
  try {
    const grant = await stripeClient().billing.creditGrants.create(
      {
        customer: user.stripeCustomerId,
        name: kind === "topoff" ? "AI credits top-off" : "Monthly AI credits",
        // Paid top-offs never expire; included monthly credits do, so they
        // burn first (lower priority number = consumed first).
        category: kind === "topoff" ? "paid" : "promotional",
        priority: kind === "topoff" ? 60 : 40,
        amount: {
          type: "monetary",
          monetary: { currency: "usd", value: credits },
        },
        applicability_config: { scope: applicabilityScope() },
        ...(expiresAtMs != null
          ? { expires_at: Math.floor(expiresAtMs / 1000) }
          : {}),
        metadata: { userId: user.id, kind, grantRow: rowId },
      },
      { idempotencyKey: `wl-grant-${rowId}` },
    );
    await setAiGrantStripeId(rowId, grant.id);
    return true;
  } catch (err) {
    // Leave stripe_grant_id NULL — sweepAiBilling repairs it.
    console.error(`[credits] grant ${kind}/${rowId} creation failed:`, err);
    return false;
  }
}

/**
 * Records a grant locally (source_ref UNIQUE collapses webhook/confirm races
 * to one grant), creates the Stripe grant, and bumps the cached balance.
 * Returns true when this call actually granted.
 */
export async function grantCredits(
  user: DbUser,
  kind: AiGrantKind,
  sourceRef: string,
  credits: number,
  expiresAtMs: number | null,
): Promise<boolean> {
  if (credits <= 0) return false;
  const rowId = await insertAiCreditGrant(
    user.id,
    kind,
    sourceRef,
    credits,
    expiresAtMs,
  );
  if (!rowId) return false; // already granted from the other path
  await createStripeGrant(rowId, user, kind, credits, expiresAtMs);
  await adjustAiBalance(user.id, credits);
  return true;
}

/**
 * The monthly included allowance, issued once per cycle invoice. Callers
 * follow with `syncCreditBalance` so the cached balance resets exactly at
 * the cycle boundary (expired leftovers dropped, invoiced usage settled).
 */
export async function grantMonthlyCredits(
  user: DbUser,
  sub: Stripe.Subscription,
  invoiceId: string,
): Promise<void> {
  // Invoice ID is retained at the call site for webhook diagnostics. The
  // allowance identity is the cycle, shared with lazy bootstrap.
  void invoiceId;
  await grantIncludedCredits(user, sub, "monthly");
}

/** Both invoice delivery and bootstrap compete for one idempotency key. */
export async function grantIncludedCredits(
  user: DbUser,
  sub: Stripe.Subscription,
  kind: "initial" | "monthly",
): Promise<number> {
  const start = subscriptionPeriodStart(sub);
  const end = subscriptionPeriodEnd(sub);
  if (start == null || end == null || end <= start)
    throw new Error(
      "A valid subscription period is required for included credits.",
    );
  if (!(await hasIncludedCreditGrant(user.id, end))) {
    await grantCredits(
      user,
      kind,
      `included-${sub.id}-${Math.floor(start / 1000)}`,
      monthlyIncludedCredits(),
      end,
    );
  }
  // Also repairs a previous attempt that inserted the grant but stopped before
  // saving the period. The grant's unique key prevents another allowance.
  await setAiPeriodStart(user.id, start);
  // Last period's invoice has finalized by now (that's what triggered this),
  // so whatever is left on its grant must not spill into this period.
  await expirePreviousIncludedGrants(user, start);
  return start;
}

/**
 * Expires, on Stripe, every included grant whose period ended at or before
 * `periodStart` and that is still inside its Stripe-side buffer. Best-effort:
 * a miss only means leftovers linger until the buffer runs out.
 */
async function expirePreviousIncludedGrants(
  user: DbUser,
  periodStart: number,
): Promise<void> {
  const stale = await listExpirableIncludedGrants(
    user.id,
    periodStart,
    Date.now() - STRIPE_GRANT_EXPIRY_BUFFER_MS,
  );
  for (const grant of stale) {
    try {
      await stripeClient().billing.creditGrants.expire(grant.stripeGrantId);
      await markAiGrantExpired(grant.id);
    } catch (err) {
      console.error(`[credits] expiring grant ${grant.id} failed:`, err);
    }
  }
}

/**
 * Fulfils a top-off purchase. Credits come from the purchased price's
 * metadata — never from client input. Returns the pack size (also when the
 * other fulfilment path already granted it, so confirm can report it), or
 * null when the session has no recognizable pack.
 */
export async function grantTopOffCredits(
  user: DbUser,
  session: Stripe.Checkout.Session,
): Promise<number | null> {
  const stripe = stripeClient();
  const lineItems =
    session.line_items?.data ??
    (await stripe.checkout.sessions.listLineItems(session.id, { limit: 10 }))
      .data;
  for (const item of lineItems) {
    const price = item.price;
    if (!price || !creditPackPriceIds().includes(price.id)) continue;
    const credits = Math.floor(Number(price.metadata?.credits));
    if (!Number.isFinite(credits) || credits <= 0) continue;
    await grantCredits(user, "topoff", session.id, credits, null);
    return credits;
  }
  console.error(
    `[credits] checkout session ${session.id} had no recognizable credit pack`,
  );
  return null;
}

/* ------------------------------ balance sync ------------------------------ */

/**
 * Recomputes the cached balance. Stripe's available credit balance only
 * shrinks when an invoice consumes credits (cycle end), so "remaining right
 * now" = available balance − usage we've recorded locally since the current
 * period started.
 */
export async function syncCreditBalance(user: DbUser): Promise<void> {
  if (!meteringEnabled() || !user.stripeCustomerId) return;
  const summary = await stripeClient().billing.creditBalanceSummaries.retrieve({
    customer: user.stripeCustomerId,
    filter: {
      type: "applicability_scope",
      applicability_scope: applicabilityScope(),
    },
  });
  const available = summary.balances.reduce(
    (sum, b) => sum + (b.available_balance?.monetary?.value ?? 0),
    0,
  );
  const unbilled = await sumAiUsageSince(user.id, user.aiPeriodStart ?? 0);
  await setAiBalance(user.id, available - unbilled);
}

/**
 * Bootstrap + migration path, safe to call repeatedly: makes sure the
 * subscription has the metered item, issues a first-period grant to
 * subscribers who predate metering (so they don't wait for renewal), and
 * refreshes the cached balance. Reached from three converging places — the
 * subscription webhooks, the billing status endpoint, and the chat route's
 * lazy NULL-balance bootstrap.
 */
export async function ensureUserMetered(user: DbUser): Promise<void> {
  if (!userIsMetered(user) || !user.stripeSubscriptionId) return;
  const sub = await stripeClient().subscriptions.retrieve(
    user.stripeSubscriptionId,
  );
  await ensureMeteredSubscriptionItem(user, sub);
  if (user.aiPeriodStart == null) {
    const periodStart = await grantIncludedCredits(user, sub, "initial");
    user = { ...user, aiPeriodStart: periodStart };
  } else {
    // Self-heal: the subscription has rolled into a newer period than the
    // one we last granted for (the invoice.paid webhook was missed, failed
    // past Stripe's retries, or isn't subscribed). The grant key is the
    // cycle, so this can't double up with a webhook that does arrive.
    const current = subscriptionPeriodStart(sub);
    if (current != null && current > user.aiPeriodStart) {
      const periodStart = await grantIncludedCredits(user, sub, "monthly");
      user = { ...user, aiPeriodStart: periodStart };
    }
  }
  await syncCreditBalance(user);
}

/* ------------------------------ usage capture ------------------------------ */

export type UsageInput = {
  costUsd: number;
  promptTokens: number | null;
  completionTokens: number | null;
  model: string | null;
  source: "provider" | "estimate";
};

/**
 * Books one chat request's usage: outbox row, atomic balance decrement, and
 * a best-effort inline meter event (the sweeper retries failures using the
 * row id as the dedup identifier). Never throws — billing must not break a
 * chat response that already streamed.
 */
export async function recordUsage(
  user: DbUser,
  usage: UsageInput,
): Promise<void> {
  try {
    const credits = creditsFromCost(usage.costUsd);
    const rowId = await insertAiUsageEvent({
      userId: user.id,
      stripeCustomerId: user.stripeCustomerId,
      credits,
      costUsd: usage.costUsd,
      promptTokens: usage.promptTokens,
      completionTokens: usage.completionTokens,
      model: usage.model,
      source: usage.source,
    });
    if (credits === 0) return;
    await adjustAiBalance(user.id, -credits);
    const eventName = await getMeterEventName();
    if (!eventName || !user.stripeCustomerId) return; // sweeper's problem
    try {
      await stripeClient().billing.meterEvents.create({
        event_name: eventName,
        identifier: rowId,
        payload: {
          stripe_customer_id: user.stripeCustomerId,
          value: String(credits),
        },
      });
      await markAiUsageReported(rowId);
    } catch (err) {
      await markAiUsageAttempt(
        rowId,
        err instanceof Error ? err.message : String(err),
      );
    }
  } catch (err) {
    console.error("[credits] recordUsage failed:", err);
  }
}

/* -------------------------------- sweeper -------------------------------- */

const SWEEP_MIN_INTERVAL_MS = 60_000;
const SWEEP_RETRY_AGE_MS = 30_000; // skip rows a live request may still be sending
const SWEEP_MAX_ATTEMPTS = 10;

/**
 * Lazy repair loop, fired-and-forgotten from chat requests and the billing
 * status endpoint (this app has no cron): resends unreported meter events
 * and creates Stripe grants that failed at record time. Throttled per
 * process; every step is individually best-effort.
 */
export async function sweepAiBilling(): Promise<void> {
  if (!meteringEnabled()) return;
  const now = Date.now();
  if (g.__wlAiSweepAt && now - g.__wlAiSweepAt < SWEEP_MIN_INTERVAL_MS) return;
  g.__wlAiSweepAt = now;
  try {
    const eventName = await getMeterEventName();
    if (eventName) {
      const rows = await listUnreportedAiUsage(
        SWEEP_RETRY_AGE_MS,
        SWEEP_MAX_ATTEMPTS,
        25,
      );
      for (const row of rows) {
        if (!row.stripeCustomerId) {
          await markAiUsageAttempt(row.id, "no stripe customer id");
          continue;
        }
        try {
          await stripeClient().billing.meterEvents.create({
            event_name: eventName,
            identifier: row.id,
            payload: {
              stripe_customer_id: row.stripeCustomerId,
              value: String(row.credits),
            },
          });
          await markAiUsageReported(row.id);
        } catch (err) {
          await markAiUsageAttempt(
            row.id,
            err instanceof Error ? err.message : String(err),
          );
        }
      }
    }
    for (const grantRow of await listUnsyncedAiGrants(10)) {
      const user = await getUserById(grantRow.userId);
      if (!user) continue;
      const created = await createStripeGrant(
        grantRow.id,
        user,
        grantRow.kind,
        grantRow.credits,
        grantRow.expiresAt,
      );
      // The cached balance already includes this grant; resync so a sync run
      // between failure and repair (which deflated it) gets corrected.
      if (created) await syncCreditBalance(user).catch(() => {});
    }
  } catch (err) {
    console.error("[credits] sweep failed:", err);
  }
}

/* ---------------------------- cost estimation ---------------------------- */

/** When even token counts are unknown (client abort), assume ~4 chars/token. */
export function estimateTokensFromChars(chars: number): number {
  return Math.ceil(Math.max(0, chars) / 4);
}

/* ------------------------------ status payload ------------------------------ */

export type CreditsSummary = {
  balance: number;
  monthlyIncluded: number;
  usedThisPeriod: number;
  packs: CreditPack[];
};

/** The credits block for the billing status endpoint; null when unmetered. */
export async function creditsSummary(
  user: DbUser,
): Promise<CreditsSummary | null> {
  if (!userIsMetered(user)) return null;
  return {
    balance: user.aiBalanceCredits ?? 0,
    monthlyIncluded: monthlyIncludedCredits(),
    usedThisPeriod: await sumAiUsageSince(user.id, user.aiPeriodStart ?? 0),
    packs: await getCreditPacks(),
  };
}
