import { readAppearance, type Appearance } from "@/lib/appearance";
import { db, dbReady, newId, transaction, type DbExecutor } from "@/lib/db";
import type {
  SeasonAvailabilityInput,
  SeasonStatusSource,
  TitleSeason,
  WatchSettings,
} from "@/lib/seasons";
import {
  deriveShowStatus,
  effectiveTargetSeason,
  isEpisodic,
  rollWatchingForward,
} from "@/lib/seasons";
import type { Member, Rating, Status, Title, TitleType } from "@/lib/types";
import type {
  SeasonUpdateInput,
  TitleCreateInput,
  TitleUpdateInput,
} from "@/lib/validation";
import {
  customizationSchema,
  DEFAULT_CUSTOMIZATION,
  type CustomizationConfig,
} from "@/lib/customization";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type DbUser = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  passwordHash: string | null;
  emailVerifiedAt: number | null;
  appearance: Appearance;
  householdId: string;
  role: "owner" | "member";
  isAdmin: boolean;
  plan: "free" | "plus" | "premium";
  planExpiresAt: number | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  aiBalanceCredits: number | null;
  aiBalanceSyncedAt: number | null;
  aiPeriodStart: number | null;
  aiUsageItemId: string | null;
  aiTrialUsed: number;
  createdAt: number;
};

export type Invite = {
  id: string;
  email: string;
  householdId: string;
  householdName?: string;
  invitedBy: string;
  invitedByName?: string | null;
  createdAt: number;
};

function rowToUser(r: any): DbUser {
  return {
    id: r.id,
    email: r.email,
    name: r.name ?? null,
    image: r.image ?? null,
    passwordHash: r.password_hash ?? null,
    emailVerifiedAt:
      r.email_verified_at == null ? null : Number(r.email_verified_at),
    appearance: readAppearance(r),
    householdId: r.household_id,
    role: r.role === "owner" ? "owner" : "member",
    isAdmin: Number(r.is_admin ?? 0) === 1,
    plan: r.plan === "plus" || r.plan === "premium" ? r.plan : "free",
    planExpiresAt: r.plan_expires_at == null ? null : Number(r.plan_expires_at),
    stripeCustomerId: r.stripe_customer_id ?? null,
    stripeSubscriptionId: r.stripe_subscription_id ?? null,
    aiBalanceCredits:
      r.ai_balance_credits == null ? null : Number(r.ai_balance_credits),
    aiBalanceSyncedAt:
      r.ai_balance_synced_at == null ? null : Number(r.ai_balance_synced_at),
    aiPeriodStart: r.ai_period_start == null ? null : Number(r.ai_period_start),
    aiUsageItemId: r.ai_usage_item_id ?? null,
    aiTrialUsed: Number(r.ai_trial_used ?? 0),
    createdAt: Number(r.created_at),
  };
}

function rowToSeason(r: any): TitleSeason {
  return {
    id: r.id,
    titleId: r.title_id,
    seasonNumber: Number(r.season_number),
    episodeCount: r.episode_count == null ? null : Number(r.episode_count),
    airedEpisodes: Number(r.aired_episodes ?? 0),
    premiereDate: r.premiere_date ?? null,
    finaleDate: r.finale_date ?? null,
    status: r.status as Status,
    statusSource: r.status_source === "user" ? "user" : "auto",
    rating: (r.rating ?? null) as Rating | null,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
    statusChangedAt: Number(r.status_changed_at),
  };
}

function rowToTitle(r: any, seasons?: TitleSeason[]): Title {
  return {
    id: r.id,
    title: r.title,
    description: r.description ?? null,
    type: (r.type ?? "unknown") as TitleType,
    status: r.status as Status,
    rating: (r.rating ?? null) as Rating | null,
    imdbId: r.imdb_id ?? null,
    imdbUrl: r.imdb_url ?? null,
    imdbRating: r.imdb_rating == null ? null : Number(r.imdb_rating),
    posterUrl: r.poster_url ?? null,
    trailerKey: r.trailer_key ?? null,
    releaseDate: r.release_date ?? null,
    year: r.year ?? null,
    genres: r.genres ?? null,
    watchProviders: r.watch_providers ?? null,
    notes: r.notes ?? null,
    externalId: r.external_id ?? null,
    addedBy: r.added_by ?? null,
    addedByName: r.added_by_name ?? null,
    sortOrder:
      r.sort_order == null ? Number(r.created_at) : Number(r.sort_order),
    enrichedAt: r.enriched_at == null ? null : Number(r.enriched_at),
    seasonsCheckedAt:
      r.seasons_checked_at == null ? null : Number(r.seasons_checked_at),
    readyWhenOverride:
      r.ready_when_override === "binge" ||
      r.ready_when_override === "first_episode"
        ? r.ready_when_override
        : null,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
    statusChangedAt: Number(r.status_changed_at),
    ...(seasons ? { seasons } : {}),
  };
}

async function listSeasonsForTitleIds(
  titleIds: string[],
): Promise<Map<string, TitleSeason[]>> {
  const map = new Map<string, TitleSeason[]>();
  if (titleIds.length === 0) return map;
  const placeholders = titleIds.map(() => "?").join(", ");
  const rs = await db.execute({
    sql: `SELECT * FROM title_seasons WHERE title_id IN (${placeholders}) ORDER BY season_number ASC`,
    args: titleIds,
  });
  for (const row of rs.rows) {
    const season = rowToSeason(row);
    const list = map.get(season.titleId) ?? [];
    list.push(season);
    map.set(season.titleId, list);
  }
  return map;
}

async function attachSeasons(titles: Title[]): Promise<Title[]> {
  const episodicIds = titles.filter((t) => isEpisodic(t)).map((t) => t.id);
  const byTitle = await listSeasonsForTitleIds(episodicIds);
  return titles.map((t) =>
    isEpisodic(t) ? { ...t, seasons: byTitle.get(t.id) ?? [] } : t,
  );
}

export async function listSeasons(titleId: string): Promise<TitleSeason[]> {
  await dbReady();
  const rs = await db.execute({
    sql: "SELECT * FROM title_seasons WHERE title_id = ? ORDER BY season_number ASC",
    args: [titleId],
  });
  return rs.rows.map(rowToSeason);
}

export async function getWatchSettings(
  householdId: string,
): Promise<WatchSettings> {
  await dbReady();
  const rs = await db.execute({
    sql: "SELECT auto_move, ready_when FROM households WHERE id = ?",
    args: [householdId],
  });
  const r: any = rs.rows[0];
  if (!r) return { autoMove: "all", readyWhen: "binge" };
  return {
    autoMove: r.auto_move === "none" ? "none" : "all",
    readyWhen: r.ready_when === "first_episode" ? "first_episode" : "binge",
  };
}

export async function updateWatchSettings(
  householdId: string,
  patch: Partial<WatchSettings>,
): Promise<WatchSettings> {
  await dbReady();
  const current = await getWatchSettings(householdId);
  const next = { ...current, ...patch };
  await db.execute({
    sql: "UPDATE households SET auto_move = ?, ready_when = ? WHERE id = ?",
    args: [next.autoMove, next.readyWhen, householdId],
  });
  return next;
}

export type SeasonSeed = {
  /** The title's current column when its season rows are first created. */
  titleStatus: Status;
  /** Raw season hint from the title text (validated against the rows here). */
  targetSeason: number | null;
};

/**
 * Status for a season row being created. On the FIRST fetch the rows must
 * respect where the user already put the card (a show they marked Watching
 * must not snap back to Coming Soon just because rows appeared); user-derived
 * placements are stamped 'user' so reconciliation leaves them alone. Rows
 * added later (newly announced seasons) start at 'staging' — except for a
 * dropped show, whose new seasons stay dropped instead of resurfacing it.
 */
function seededSeasonStatus(
  seasonNumber: number,
  seed: SeasonSeed | undefined,
  initial: boolean,
  firstRelevant: number | null,
): { status: Status; source: SeasonStatusSource } {
  if (!seed) return { status: "staging", source: "auto" };
  if (!initial) {
    return seed.titleStatus === "dropped"
      ? { status: "dropped", source: "auto" }
      : { status: "staging", source: "auto" };
  }
  const relevant =
    seed.targetSeason == null || seasonNumber >= seed.targetSeason;
  if (!relevant) return { status: "staging", source: "auto" };
  if (seed.titleStatus === "dropped")
    return { status: "dropped", source: "user" };
  if (seed.titleStatus === "finished")
    return { status: "finished", source: "user" };
  if (seed.titleStatus === "watching" && seasonNumber === firstRelevant) {
    return { status: "watching", source: "user" };
  }
  return { status: "staging", source: "auto" };
}

export async function upsertSeasonAvailability(
  titleId: string,
  rows: SeasonAvailabilityInput[],
  seed?: SeasonSeed,
): Promise<TitleSeason[]> {
  await dbReady();
  const now = Date.now();
  const existing = await listSeasons(titleId);
  const byNumber = new Map(existing.map((s) => [s.seasonNumber, s]));
  const initial = existing.length === 0;

  // Validate the season hint against everything we now know about the show.
  const maxKnown = Math.max(
    0,
    ...existing.map((s) => s.seasonNumber),
    ...rows.map((r) => r.seasonNumber),
  );
  const effectiveSeed: SeasonSeed | undefined = seed && {
    ...seed,
    targetSeason:
      seed.targetSeason != null && seed.targetSeason <= maxKnown + 1
        ? seed.targetSeason
        : null,
  };
  const firstRelevant =
    rows
      .map((r) => r.seasonNumber)
      .filter(
        (n) =>
          effectiveSeed?.targetSeason == null ||
          n >= effectiveSeed.targetSeason,
      )
      .sort((a, b) => a - b)[0] ?? null;

  for (const row of rows) {
    const prev = byNumber.get(row.seasonNumber);
    if (prev) {
      await db.execute({
        sql: `UPDATE title_seasons
              SET episode_count = ?, aired_episodes = ?, premiere_date = ?, finale_date = ?, updated_at = ?
              WHERE id = ?`,
        args: [
          row.episodeCount,
          row.airedEpisodes,
          row.premiereDate,
          row.finaleDate,
          now,
          prev.id,
        ],
      });
    } else {
      const { status, source } = seededSeasonStatus(
        row.seasonNumber,
        effectiveSeed,
        initial,
        firstRelevant,
      );
      const id = newId();
      await db.execute({
        sql: `INSERT INTO title_seasons (
                id, title_id, season_number, episode_count, aired_episodes,
                premiere_date, finale_date, status, status_source, rating,
                created_at, updated_at, status_changed_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
        args: [
          id,
          titleId,
          row.seasonNumber,
          row.episodeCount,
          row.airedEpisodes,
          row.premiereDate,
          row.finaleDate,
          status,
          source,
          now,
          now,
          now,
        ],
      });
    }
  }

  return listSeasons(titleId);
}

export async function updateSeason(
  titleId: string,
  householdId: string,
  seasonNumber: number,
  patch: SeasonUpdateInput,
): Promise<{
  title: Title | null;
  season: TitleSeason | null;
  /** Season "watching" rolled on to after this one was wrapped up, if any. */
  rolledTo: number | null;
}> {
  await dbReady();
  const none = { title: null, season: null, rolledTo: null };
  const title = await getTitle(titleId, householdId);
  if (!title || !isEpisodic(title)) return none;

  const rs = await db.execute({
    sql: "SELECT * FROM title_seasons WHERE title_id = ? AND season_number = ?",
    args: [titleId, seasonNumber],
  });
  const row: any = rs.rows[0];
  if (!row) return none;

  if (patch.rating != null) {
    const effectiveStatus = (patch.status ?? row.status) as Status;
    if (effectiveStatus !== "finished" && effectiveStatus !== "dropped") {
      return none;
    }
  }

  const now = Date.now();
  const sets: string[] = ["updated_at = ?"];
  const args: unknown[] = [now];

  if (patch.status !== undefined && patch.status !== row.status) {
    // Explicit chip/drag placement — reconciliation must never override it.
    sets.push("status = ?", "status_source = 'user'", "status_changed_at = ?");
    args.push(patch.status, now);
  }
  if (patch.rating !== undefined) {
    sets.push("rating = ?");
    args.push(patch.rating);
  }

  args.push(titleId, seasonNumber);
  await db.execute({
    sql: `UPDATE title_seasons SET ${sets.join(", ")} WHERE title_id = ? AND season_number = ?`,
    args: args as any,
  });

  let seasons = await listSeasons(titleId);
  const targetSeason = effectiveTargetSeason(title.title, seasons);

  // Wrapping up the season the household was watching keeps the binge going:
  // the next season, if it's already out, takes over as the watching one so
  // the card stays put instead of bouncing to Ready/Coming Soon.
  let rolledTo: number | null = null;
  if (patch.status === "finished" && row.status === "watching") {
    const readyWhen =
      title.readyWhenOverride ??
      (await getWatchSettings(householdId)).readyWhen;
    rolledTo = rollWatchingForward(seasons, seasonNumber, readyWhen, targetSeason);
    if (rolledTo != null) {
      await db.execute({
        sql: `UPDATE title_seasons
              SET status = 'watching', status_source = 'user', updated_at = ?, status_changed_at = ?
              WHERE title_id = ? AND season_number = ?`,
        args: [now, now, titleId, rolledTo],
      });
      seasons = await listSeasons(titleId);
    }
  }

  const derived = deriveShowStatus(seasons, targetSeason);
  if (derived && derived !== title.status) {
    await updateTitle(titleId, householdId, { status: derived });
  }

  const updated = await getTitle(titleId, householdId);
  const season = seasons.find((s) => s.seasonNumber === seasonNumber) ?? null;
  return { title: updated, season, rolledTo };
}

/**
 * Persists the given season statuses (only rows that actually changed are
 * written, so status_changed_at stays honest) and re-derives the show column.
 * `source` records who placed the changed rows: 'user' for drags, 'auto' for
 * reconciliation.
 */
export async function syncSeasonStatuses(
  titleId: string,
  householdId: string,
  seasons: TitleSeason[],
  source: SeasonStatusSource,
): Promise<Title | null> {
  await dbReady();
  const title = await getTitle(titleId, householdId);
  if (!title) return null;
  const byNumber = new Map(
    (title.seasons ?? []).map((s) => [s.seasonNumber, s]),
  );
  const now = Date.now();
  for (const season of seasons) {
    const prev = byNumber.get(season.seasonNumber);
    if (prev && prev.status === season.status) continue;
    await db.execute({
      sql: `UPDATE title_seasons
            SET status = ?, status_source = ?, updated_at = ?, status_changed_at = ?
            WHERE title_id = ? AND season_number = ?`,
      args: [season.status, source, now, now, titleId, season.seasonNumber],
    });
  }
  const targetSeason = effectiveTargetSeason(title.title, seasons);
  const derived = deriveShowStatus(seasons, targetSeason);
  if (derived) {
    return updateTitle(titleId, householdId, { status: derived });
  }
  return getTitle(titleId, householdId);
}

/* ------------------------------ users ------------------------------ */

export async function getUserByEmail(email: string): Promise<DbUser | null> {
  await dbReady();
  const rs = await db.execute({
    sql: "SELECT * FROM users WHERE email = ?",
    args: [email.toLowerCase()],
  });
  return rs.rows[0] ? rowToUser(rs.rows[0]) : null;
}

export async function getUserById(id: string): Promise<DbUser | null> {
  await dbReady();
  const rs = await db.execute({
    sql: "SELECT * FROM users WHERE id = ?",
    args: [id],
  });
  return rs.rows[0] ? rowToUser(rs.rows[0]) : null;
}

export async function getUserWithHousehold(
  id: string,
): Promise<(DbUser & { householdName: string }) | null> {
  await dbReady();
  const rs = await db.execute({
    sql: `SELECT u.*, h.name AS household_name
          FROM users u JOIN households h ON h.id = u.household_id
          WHERE u.id = ?`,
    args: [id],
  });
  const r: any = rs.rows[0];
  if (!r) return null;
  return { ...rowToUser(r), householdName: r.household_name as string };
}

/** A claimed email never joins another household; accepting an invite requires proof. */
export async function createUserWithHousehold(input: {
  email: string;
  name?: string | null;
  image?: string | null;
  passwordHash?: string | null;
  emailVerifiedAt?: number | null;
}): Promise<DbUser> {
  const email = input.email.toLowerCase();
  const now = Date.now();
  const userId = newId();
  const householdId = newId();
  const first = (input.name || email.split("@")[0] || "My")
    .trim()
    .split(/\s+/)[0];
  return transaction(async (tx) => {
    await tx.execute({
      sql: "INSERT INTO households (id, name, created_at) VALUES (?, ?, ?)",
      args: [householdId, `${first}'s Watchlist`, now],
    });
    const result = await tx.execute({
      sql: `INSERT INTO users (id, email, name, image, password_hash, household_id, role, created_at, email_verified_at)
            VALUES (?, ?, ?, ?, ?, ?, 'owner', ?, ?) RETURNING *`,
      args: [
        userId,
        email,
        input.name ?? null,
        input.image ?? null,
        input.passwordHash ?? null,
        householdId,
        now,
        input.emailVerifiedAt ?? null,
      ],
    });
    return rowToUser(result.rows[0]);
  });
}

/** For OAuth sign-ins: fetch or lazily create the user record. */
export async function ensureOAuthUser(input: {
  verifiedEmail: true;
  email: string;
  name?: string | null;
  image?: string | null;
}): Promise<DbUser> {
  if (input.verifiedEmail !== true)
    throw new Error("Verified provider email is required.");
  const existing = await getUserByEmail(input.email);
  if (existing) {
    if (existing.passwordHash && !existing.emailVerifiedAt)
      throw new Error(
        "Verify your email from your password account before connecting Google.",
      );
    if (!existing.emailVerifiedAt) {
      await db.execute({
        sql: "UPDATE users SET email_verified_at = ? WHERE id = ?",
        args: [Date.now(), existing.id],
      });
    }
    if ((!existing.name && input.name) || (!existing.image && input.image)) {
      await db.execute({
        sql: "UPDATE users SET name = COALESCE(name, ?), image = COALESCE(image, ?) WHERE id = ?",
        args: [input.name ?? null, input.image ?? null, existing.id],
      });
    }
    return existing;
  }
  return createUserWithHousehold({ ...input, emailVerifiedAt: Date.now() });
}

/* ------------------------------ billing ------------------------------ */

export async function getUserByStripeCustomerId(
  customerId: string,
): Promise<DbUser | null> {
  await dbReady();
  const rs = await db.execute({
    sql: "SELECT * FROM users WHERE stripe_customer_id = ?",
    args: [customerId],
  });
  return rs.rows[0] ? rowToUser(rs.rows[0]) : null;
}

export async function setStripeCustomerId(
  userId: string,
  customerId: string,
): Promise<void> {
  await dbReady();
  await db.execute({
    sql: "UPDATE users SET stripe_customer_id = ? WHERE id = ?",
    args: [customerId, userId],
  });
}

/** Writes the billing state derived from a Stripe subscription (webhook/confirm only). */
export async function setUserPlan(
  userId: string,
  plan: DbUser["plan"],
  planExpiresAt: number | null,
  stripeSubscriptionId: string | null,
): Promise<void> {
  await dbReady();
  await db.execute({
    sql: `UPDATE users SET plan = ?, plan_expires_at = ?, stripe_subscription_id = ? WHERE id = ?`,
    args: [plan, planExpiresAt, stripeSubscriptionId, userId],
  });
}

/** Serialize provider reads and entitlement writes across webhook workers. */
export async function synchronizeBillingUser(
  userId: string,
  resolve: (user: DbUser) => Promise<{
    plan: DbUser["plan"];
    expiresAt: number | null;
    subscriptionId: string | null;
  } | null>,
): Promise<void> {
  await transaction(async (tx) => {
    const result = await tx.execute({
      sql: "SELECT * FROM users WHERE id = ? FOR UPDATE",
      args: [userId],
    });
    if (!result.rows[0]) return;
    const next = await resolve(rowToUser(result.rows[0]));
    if (!next) return;
    await tx.execute({
      sql: "UPDATE users SET plan = ?, plan_expires_at = ?, stripe_subscription_id = ? WHERE id = ?",
      args: [next.plan, next.expiresAt, next.subscriptionId, userId],
    });
    // Losing the subscription ends its metering cycle too: a later
    // re-subscribe must bootstrap a fresh period, usage item and balance
    // instead of inheriting the old sub's (negative balance, dead item id).
    if (next.subscriptionId == null) {
      await tx.execute({
        sql: `UPDATE users
              SET ai_period_start = NULL, ai_usage_item_id = NULL,
                  ai_balance_credits = NULL, ai_balance_synced_at = NULL
              WHERE id = ?`,
        args: [userId],
      });
    }
  });
}

/* ----------------------------- AI credits ----------------------------- */

export type AiUsageEventInput = {
  userId: string;
  stripeCustomerId: string | null;
  credits: number;
  costUsd: number | null;
  promptTokens: number | null;
  completionTokens: number | null;
  model: string | null;
  source: "provider" | "estimate";
};

export type AiUsageOutboxRow = {
  id: string;
  userId: string;
  stripeCustomerId: string | null;
  credits: number;
  attempts: number;
};

export type AiGrantKind = "monthly" | "topoff" | "initial";

export async function setAiUsageItemId(
  userId: string,
  itemId: string,
): Promise<void> {
  await dbReady();
  await db.execute({
    sql: "UPDATE users SET ai_usage_item_id = ? WHERE id = ?",
    args: [itemId, userId],
  });
}

/** Overwrites the cached balance from a Stripe resync (sync points only). */
export async function setAiBalance(
  userId: string,
  credits: number,
): Promise<void> {
  await dbReady();
  await db.execute({
    sql: "UPDATE users SET ai_balance_credits = ?, ai_balance_synced_at = ? WHERE id = ?",
    args: [credits, Date.now(), userId],
  });
}

/** Atomic — concurrent trial requests can't lose each other's spend. */
export async function addAiTrialUsage(
  userId: string,
  credits: number,
): Promise<void> {
  await dbReady();
  await db.execute({
    sql: "UPDATE users SET ai_trial_used = ai_trial_used + ? WHERE id = ?",
    args: [credits, userId],
  });
}

/** Atomic relative adjustment — safe against concurrent chat requests. */
export async function adjustAiBalance(
  userId: string,
  delta: number,
): Promise<void> {
  await dbReady();
  await db.execute({
    sql: "UPDATE users SET ai_balance_credits = COALESCE(ai_balance_credits, 0) + ? WHERE id = ?",
    args: [delta, userId],
  });
}

export async function setAiPeriodStart(
  userId: string,
  periodStart: number,
): Promise<void> {
  await dbReady();
  await db.execute({
    sql: "UPDATE users SET ai_period_start = ? WHERE id = ?",
    args: [periodStart, userId],
  });
}

/** Inserts a billable-usage outbox row; the id is the Stripe meter-event identifier. */
export async function insertAiUsageEvent(
  input: AiUsageEventInput,
): Promise<string> {
  await dbReady();
  const id = newId();
  await db.execute({
    sql: `INSERT INTO ai_usage_events
            (id, user_id, stripe_customer_id, credits, cost_usd, prompt_tokens,
             completion_tokens, model, source, created_at, reported_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      input.userId,
      input.stripeCustomerId,
      input.credits,
      input.costUsd,
      input.promptTokens,
      input.completionTokens,
      input.model,
      input.source,
      Date.now(),
      // Zero-credit usage (free models) has nothing to report.
      input.credits === 0 ? Date.now() : null,
    ],
  });
  return id;
}

export async function markAiUsageReported(id: string): Promise<void> {
  await dbReady();
  await db.execute({
    sql: "UPDATE ai_usage_events SET reported_at = ? WHERE id = ?",
    args: [Date.now(), id],
  });
}

export async function markAiUsageAttempt(
  id: string,
  error: string,
): Promise<void> {
  await dbReady();
  await db.execute({
    sql: "UPDATE ai_usage_events SET attempts = attempts + 1, last_error = ? WHERE id = ?",
    args: [error.slice(0, 500), id],
  });
}

/** Unreported usage old enough to retry (skip rows a live request is still sending). */
export async function listUnreportedAiUsage(
  olderThanMs: number,
  maxAttempts: number,
  limit: number,
): Promise<AiUsageOutboxRow[]> {
  await dbReady();
  const rs = await db.execute({
    sql: `SELECT id, user_id, stripe_customer_id, credits, attempts FROM ai_usage_events
          WHERE reported_at IS NULL AND created_at < ? AND attempts < ?
          ORDER BY created_at LIMIT ?`,
    args: [Date.now() - olderThanMs, maxAttempts, limit],
  });
  return rs.rows.map((r: any) => ({
    id: r.id,
    userId: r.user_id,
    stripeCustomerId: r.stripe_customer_id ?? null,
    credits: Number(r.credits),
    attempts: Number(r.attempts ?? 0),
  }));
}

/** Total credits consumed since `sinceMs` (Stripe only settles usage at invoice time). */
export async function sumAiUsageSince(
  userId: string,
  sinceMs: number,
): Promise<number> {
  await dbReady();
  const rs = await db.execute({
    sql: `SELECT COALESCE(SUM(credits), 0) AS total FROM ai_usage_events
          WHERE user_id = ? AND created_at >= ?`,
    args: [userId, sinceMs],
  });
  return Number((rs.rows[0] as any)?.total ?? 0);
}

/**
 * Records a grant locally before the Stripe grant is created. Returns the
 * row id when this call inserted it, null when source_ref already exists —
 * that's what collapses the webhook/confirm race to a single grant.
 */
export async function insertAiCreditGrant(
  userId: string,
  kind: AiGrantKind,
  sourceRef: string,
  credits: number,
  expiresAt: number | null,
): Promise<string | null> {
  await dbReady();
  const id = newId();
  const rs = await db.execute({
    sql: `INSERT INTO ai_credit_grants (id, user_id, kind, source_ref, credits, expires_at, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(source_ref) DO NOTHING`,
    args: [id, userId, kind, sourceRef, credits, expiresAt, Date.now()],
  });
  return rs.rowsAffected > 0 ? id : null;
}

/** Honor allowances issued before included grants shared one cycle key. */
export async function hasIncludedCreditGrant(
  userId: string,
  expiresAt: number,
): Promise<boolean> {
  await dbReady();
  const result = await db.execute({
    sql: "SELECT id FROM ai_credit_grants WHERE user_id = ? AND kind IN ('initial', 'monthly') AND expires_at = ? LIMIT 1",
    args: [userId, expiresAt],
  });
  return result.rows.length > 0;
}

/**
 * Included grants from periods that ended at or before `periodStart`, still
 * holding a Stripe id, not yet expired by us, and young enough that Stripe's
 * buffered expiry hasn't done it already.
 */
export async function listExpirableIncludedGrants(
  userId: string,
  periodStart: number,
  expiresAfter: number,
): Promise<{ id: string; stripeGrantId: string }[]> {
  await dbReady();
  const result = await db.execute({
    sql: `SELECT id, stripe_grant_id FROM ai_credit_grants
          WHERE user_id = ? AND kind IN ('initial', 'monthly')
            AND stripe_grant_id IS NOT NULL AND expired_at IS NULL
            AND expires_at <= ? AND expires_at > ?`,
    args: [userId, periodStart, expiresAfter],
  });
  return result.rows.map((r: any) => ({
    id: r.id,
    stripeGrantId: r.stripe_grant_id,
  }));
}

export async function markAiGrantExpired(id: string): Promise<void> {
  await dbReady();
  await db.execute({
    sql: "UPDATE ai_credit_grants SET expired_at = ? WHERE id = ?",
    args: [Date.now(), id],
  });
}

export async function setAiGrantStripeId(
  id: string,
  stripeGrantId: string,
): Promise<void> {
  await dbReady();
  await db.execute({
    sql: "UPDATE ai_credit_grants SET stripe_grant_id = ? WHERE id = ?",
    args: [stripeGrantId, id],
  });
}

export type AiGrantRepairRow = {
  id: string;
  userId: string;
  kind: AiGrantKind;
  sourceRef: string;
  credits: number;
  expiresAt: number | null;
};

/** Grants recorded locally whose Stripe grant creation failed (sweeper repairs). */
export async function listUnsyncedAiGrants(
  limit: number,
): Promise<AiGrantRepairRow[]> {
  await dbReady();
  const rs = await db.execute({
    sql: `SELECT id, user_id, kind, source_ref, credits, expires_at FROM ai_credit_grants
          WHERE stripe_grant_id IS NULL ORDER BY created_at LIMIT ?`,
    args: [limit],
  });
  return rs.rows.map((r: any) => ({
    id: r.id,
    userId: r.user_id,
    kind: r.kind as AiGrantKind,
    sourceRef: r.source_ref,
    credits: Number(r.credits),
    expiresAt: r.expires_at == null ? null : Number(r.expires_at),
  }));
}

/* ---------------------------- households ---------------------------- */

export async function renameHousehold(
  householdId: string,
  name: string,
): Promise<void> {
  await dbReady();
  await db.execute({
    sql: "UPDATE households SET name = ? WHERE id = ?",
    args: [name, householdId],
  });
}

/** How many titles a household holds — what a member leaves behind by switching. */
export async function countTitles(householdId: string): Promise<number> {
  await dbReady();
  const rs = await db.execute({
    sql: "SELECT COUNT(*) AS n FROM titles WHERE household_id = ?",
    args: [householdId],
  });
  return Number((rs.rows[0] as any)?.n ?? 0);
}

export async function listMembers(householdId: string): Promise<Member[]> {
  await dbReady();
  const rs = await db.execute({
    sql: "SELECT id, name, email, role FROM users WHERE household_id = ? ORDER BY created_at",
    args: [householdId],
  });
  return rs.rows.map((r: any) => ({
    id: r.id,
    name: r.name ?? null,
    email: r.email,
    role: r.role === "owner" ? "owner" : "member",
  }));
}

async function promoteOwnerIfNeeded(householdId: string): Promise<void> {
  const rs = await db.execute({
    sql: "SELECT COUNT(*) AS n FROM users WHERE household_id = ? AND role = 'owner'",
    args: [householdId],
  });
  if (Number((rs.rows[0] as any).n) > 0) return;
  await db.execute({
    sql: `UPDATE users SET role = 'owner'
          WHERE id = (SELECT id FROM users WHERE household_id = ? ORDER BY created_at LIMIT 1)`,
    args: [householdId],
  });
}

/** Moves a user out of their household into a fresh one of their own. */
export async function detachUserToOwnHousehold(user: DbUser): Promise<void> {
  await dbReady();
  const now = Date.now();
  const newHouseholdId = newId();
  const first = (user.name || user.email.split("@")[0] || "My")
    .trim()
    .split(/\s+/)[0];
  await db.execute({
    sql: "INSERT INTO households (id, name, created_at) VALUES (?, ?, ?)",
    args: [newHouseholdId, `${first}'s Watchlist`, now],
  });
  await db.execute({
    sql: "UPDATE users SET household_id = ?, role = 'owner' WHERE id = ?",
    args: [newHouseholdId, user.id],
  });
  await promoteOwnerIfNeeded(user.householdId);
}

/* ------------------------------ invites ------------------------------ */

export async function createInvite(
  email: string,
  householdId: string,
  invitedBy: string,
): Promise<Invite> {
  await dbReady();
  const id = newId();
  await db.execute({
    sql: `INSERT INTO invites (id, email, household_id, invited_by, created_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(email, household_id) DO NOTHING`,
    args: [id, email.toLowerCase(), householdId, invitedBy, Date.now()],
  });
  const rs = await db.execute({
    sql: "SELECT * FROM invites WHERE email = ? AND household_id = ?",
    args: [email.toLowerCase(), householdId],
  });
  const r: any = rs.rows[0];
  return {
    id: r.id,
    email: r.email,
    householdId: r.household_id,
    invitedBy: r.invited_by,
    createdAt: Number(r.created_at),
  };
}

export async function getInvite(id: string): Promise<Invite | null> {
  await dbReady();
  const rs = await db.execute({
    sql: "SELECT * FROM invites WHERE id = ?",
    args: [id],
  });
  const r: any = rs.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    email: r.email,
    householdId: r.household_id,
    invitedBy: r.invited_by,
    createdAt: Number(r.created_at),
  };
}

export async function deleteInvite(id: string): Promise<void> {
  await dbReady();
  await db.execute({ sql: "DELETE FROM invites WHERE id = ?", args: [id] });
}

export async function listInvitesForHousehold(
  householdId: string,
): Promise<Invite[]> {
  await dbReady();
  const rs = await db.execute({
    sql: `SELECT i.*, u.name AS inviter_name FROM invites i
          LEFT JOIN users u ON u.id = i.invited_by
          WHERE i.household_id = ? ORDER BY i.created_at DESC`,
    args: [householdId],
  });
  return rs.rows.map((r: any) => ({
    id: r.id,
    email: r.email,
    householdId: r.household_id,
    invitedBy: r.invited_by,
    invitedByName: r.inviter_name ?? null,
    createdAt: Number(r.created_at),
  }));
}

export async function listInvitesForEmail(email: string): Promise<Invite[]> {
  await dbReady();
  const rs = await db.execute({
    sql: `SELECT i.*, h.name AS household_name, u.name AS inviter_name, u.email AS inviter_email
          FROM invites i
          JOIN households h ON h.id = i.household_id
          LEFT JOIN users u ON u.id = i.invited_by
          WHERE i.email = ? ORDER BY i.created_at DESC`,
    args: [email.toLowerCase()],
  });
  return rs.rows.map((r: any) => ({
    id: r.id,
    email: r.email,
    householdId: r.household_id,
    householdName: r.household_name,
    invitedBy: r.invited_by,
    invitedByName: r.inviter_name ?? r.inviter_email ?? null,
    createdAt: Number(r.created_at),
  }));
}

/**
 * Joins the inviting household. With `bringTitles`, the user's current list
 * comes along — only when nobody else is in the old household (otherwise it
 * is their list too). Titles the new household already has (same IMDb id or
 * same name) stay behind rather than duplicating. Returns how many moved.
 */
export async function acceptInvite(
  user: DbUser,
  invite: Invite,
  options: { bringTitles?: boolean } = {},
): Promise<{ movedTitles: number }> {
  if (
    !user.emailVerifiedAt ||
    user.email.toLowerCase() !== invite.email.toLowerCase()
  )
    throw new Error("Verify your email before accepting an invitation.");
  await dbReady();
  const oldHouseholdId = user.householdId;
  if (oldHouseholdId === invite.householdId) {
    await db.execute({ sql: "DELETE FROM invites WHERE id = ?", args: [invite.id] });
    return { movedTitles: 0 };
  }
  return transaction(async (tx) => {
    let movedTitles = 0;
    if (options.bringTitles) {
      const others = await tx.execute({
        sql: "SELECT COUNT(*) AS n FROM users WHERE household_id = ? AND id <> ?",
        args: [oldHouseholdId, user.id],
      });
      if (Number((others.rows[0] as any).n) === 0) {
        const moved = await tx.execute({
          sql: `UPDATE titles SET household_id = ?, updated_at = ?
                WHERE household_id = ?
                  AND NOT EXISTS (
                    SELECT 1 FROM titles t2
                    WHERE t2.household_id = ?
                      AND ((t2.imdb_id IS NOT NULL AND t2.imdb_id = titles.imdb_id)
                           OR lower(t2.title) = lower(titles.title))
                  )`,
          args: [invite.householdId, Date.now(), oldHouseholdId, invite.householdId],
        });
        movedTitles = moved.rowsAffected;
      }
    }
    await tx.execute({
      sql: "UPDATE users SET household_id = ?, role = 'member' WHERE id = ?",
      args: [invite.householdId, user.id],
    });
    await tx.execute({
      sql: "DELETE FROM invites WHERE id = ?",
      args: [invite.id],
    });
    return { movedTitles };
  }).then(async (result) => {
    await promoteOwnerIfNeeded(oldHouseholdId);
    return result;
  });
}

/* ----------------------------- settings ----------------------------- */

export async function getSetting(key: string): Promise<string | null> {
  await dbReady();
  const rs = await db.execute({
    sql: "SELECT value FROM app_settings WHERE key = ?",
    args: [key],
  });
  const r: any = rs.rows[0];
  return r ? String(r.value) : null;
}

export async function setSetting(
  key: string,
  value: string,
  updatedBy: string | null,
): Promise<void> {
  await setSettings([[key, value]], updatedBy);
}

/** Several settings in one transaction — a provider never lands without its model. */
export async function setSettings(
  entries: [key: string, value: string][],
  updatedBy: string | null,
): Promise<void> {
  await transaction(async (tx) => {
    const now = Date.now();
    for (const [key, value] of entries) {
      await tx.execute({
        sql: `INSERT INTO app_settings (key, value, updated_at, updated_by)
              VALUES (?, ?, ?, ?)
              ON CONFLICT(key) DO UPDATE SET value = excluded.value,
                updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
        args: [key, value, now, updatedBy],
      });
    }
  });
}

/* --------------------------- customization --------------------------- */

export type CustomizationVersionMeta = {
  id: string;
  version: number;
  description: string;
  createdByName: string | null;
  createdAt: number;
  active: boolean;
};

function parseCustomizationConfig(raw: unknown): CustomizationConfig {
  try {
    const parsed = customizationSchema.safeParse(JSON.parse(String(raw)));
    if (parsed.success) return parsed.data;
  } catch {
    /* corrupt/legacy row — fall back to the default look */
  }
  return DEFAULT_CUSTOMIZATION;
}

/** The household's live look. Version 0 means "never customized" (default). */
export async function getActiveCustomization(
  householdId: string,
): Promise<{ config: CustomizationConfig; version: number }> {
  await dbReady();
  const rs = await db.execute({
    sql: `SELECT cv.config, cv.version FROM households h
          JOIN customization_versions cv
            ON cv.household_id = h.id AND cv.version = h.active_customization_version
          WHERE h.id = ?`,
    args: [householdId],
  });
  const r: any = rs.rows[0];
  if (!r) return { config: DEFAULT_CUSTOMIZATION, version: 0 };
  return {
    config: parseCustomizationConfig(r.config),
    version: Number(r.version),
  };
}

export async function listCustomizationVersions(
  householdId: string,
): Promise<CustomizationVersionMeta[]> {
  await dbReady();
  const rs = await db.execute({
    sql: `SELECT cv.id, cv.version, cv.description, cv.created_at,
                 u.name AS created_by_name, u.email AS created_by_email,
                 (cv.version = h.active_customization_version) AS active
          FROM customization_versions cv
          JOIN households h ON h.id = cv.household_id
          LEFT JOIN users u ON u.id = cv.created_by
          WHERE cv.household_id = ?
          ORDER BY cv.version DESC`,
    args: [householdId],
  });
  return rs.rows.map((r: any) => ({
    id: r.id,
    version: Number(r.version),
    description: String(r.description),
    createdByName: r.created_by_name ?? r.created_by_email ?? null,
    createdAt: Number(r.created_at),
    active: Boolean(r.active),
  }));
}

export async function getCustomizationVersion(
  id: string,
  householdId: string,
): Promise<{
  id: string;
  version: number;
  description: string;
  config: CustomizationConfig;
} | null> {
  await dbReady();
  const rs = await db.execute({
    sql: "SELECT * FROM customization_versions WHERE id = ? AND household_id = ?",
    args: [id, householdId],
  });
  const r: any = rs.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    version: Number(r.version),
    description: String(r.description),
    config: parseCustomizationConfig(r.config),
  };
}

export async function getCustomizationVersionByNumber(
  version: number,
  householdId: string,
): Promise<{
  id: string;
  version: number;
  description: string;
  config: CustomizationConfig;
} | null> {
  await dbReady();
  const rs = await db.execute({
    sql: "SELECT * FROM customization_versions WHERE household_id = ? AND version = ?",
    args: [householdId, version],
  });
  const r: any = rs.rows[0];
  if (!r) return null;
  return {
    id: r.id,
    version: Number(r.version),
    description: String(r.description),
    config: parseCustomizationConfig(r.config),
  };
}

/**
 * Appends a new version and makes it live. History is append-only — restores
 * copy an old config forward as a fresh version so the timeline stays linear.
 */
export async function saveCustomizationVersion(
  householdId: string,
  createdBy: string | null,
  config: CustomizationConfig,
  description: string,
): Promise<{ version: number }> {
  await dbReady();
  const rs = await db.execute({
    sql: `INSERT INTO customization_versions (id, household_id, version, config, description, created_by, created_at)
          VALUES (?, ?, (SELECT COALESCE(MAX(version), 0) + 1 FROM customization_versions WHERE household_id = ?), ?, ?, ?, ?)
          RETURNING version`,
    args: [
      newId(),
      householdId,
      householdId,
      JSON.stringify(config),
      description.slice(0, 200),
      createdBy,
      Date.now(),
    ],
  });
  const version = Number((rs.rows[0] as any).version);
  await db.execute({
    sql: "UPDATE households SET active_customization_version = ? WHERE id = ?",
    args: [version, householdId],
  });
  return { version };
}

export async function restoreCustomizationVersion(
  id: string,
  householdId: string,
  userId: string | null,
): Promise<{ version: number } | null> {
  const target = await getCustomizationVersion(id, householdId);
  if (!target) return null;
  return saveCustomizationVersion(
    householdId,
    userId,
    target.config,
    `Back to version ${target.version}: ${target.description}`,
  );
}

export async function resetCustomization(
  householdId: string,
  userId: string | null,
): Promise<{ version: number }> {
  return saveCustomizationVersion(
    householdId,
    userId,
    DEFAULT_CUSTOMIZATION,
    "Reset to the original look",
  );
}

/* ------------------------------ titles ------------------------------ */

const TITLE_SELECT = `SELECT t.*, u.name AS added_by_name FROM titles t
  LEFT JOIN users u ON u.id = t.added_by`;

export async function listTitles(householdId: string): Promise<Title[]> {
  await dbReady();
  const rs = await db.execute({
    sql: `${TITLE_SELECT} WHERE t.household_id = ? ORDER BY COALESCE(t.sort_order, t.created_at) DESC`,
    args: [householdId],
  });
  return attachSeasons(rs.rows.map((r) => rowToTitle(r)));
}

export async function getTitle(
  id: string,
  householdId: string,
): Promise<Title | null> {
  await dbReady();
  const rs = await db.execute({
    sql: `${TITLE_SELECT} WHERE t.id = ? AND t.household_id = ?`,
    args: [id, householdId],
  });
  if (!rs.rows[0]) return null;
  const title = rowToTitle(rs.rows[0]);
  if (!isEpisodic(title)) return title;
  const seasons = await listSeasons(id);
  return { ...title, seasons };
}

export async function createTitle(
  householdId: string,
  addedBy: string | null,
  data: TitleCreateInput & { enrichedAt?: number },
): Promise<Title> {
  await dbReady();
  const id = newId();
  const now = Date.now();
  const imdbUrl =
    data.imdbUrl ??
    (data.imdbId ? `https://www.imdb.com/title/${data.imdbId}/` : null);
  await db.execute({
    sql: `INSERT INTO titles (
            id, household_id, title, description, type, status, rating,
            imdb_id, imdb_url, imdb_rating, poster_url, trailer_key, release_date, year, genres,
            watch_providers, notes, external_id, added_by, sort_order, enriched_at, created_at, updated_at, status_changed_at
          ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      householdId,
      data.title,
      data.description ?? null,
      data.type,
      data.status,
      data.imdbId ?? null,
      imdbUrl,
      data.imdbRating ?? null,
      data.posterUrl ?? null,
      data.trailerKey ?? null,
      data.releaseDate ?? null,
      data.year ?? null,
      data.genres ?? null,
      data.watchProviders ?? null,
      data.notes ?? null,
      null,
      addedBy,
      now,
      data.enrichedAt ?? null,
      now,
      now,
      now,
    ],
  });
  return (await getTitle(id, householdId))!;
}

/** `enrichedAt`/`seasonsCheckedAt` are server-set only — the zod schemas keep them out of client patches. */
export type TitlePatch = TitleUpdateInput & {
  enrichedAt?: number;
  seasonsCheckedAt?: number;
};

export async function updateTitle(
  id: string,
  householdId: string,
  patch: TitlePatch,
): Promise<Title | null> {
  const existing = await getTitle(id, householdId);
  if (!existing) return null;

  const now = Date.now();
  const sets: string[] = ["updated_at = ?"];
  const args: unknown[] = [now];

  const map: Array<[keyof TitlePatch, string]> = [
    ["title", "title"],
    ["type", "type"],
    ["description", "description"],
    ["imdbId", "imdb_id"],
    ["imdbUrl", "imdb_url"],
    ["imdbRating", "imdb_rating"],
    ["posterUrl", "poster_url"],
    ["trailerKey", "trailer_key"],
    ["releaseDate", "release_date"],
    ["year", "year"],
    ["genres", "genres"],
    ["watchProviders", "watch_providers"],
    ["notes", "notes"],
    ["rating", "rating"],
    ["sortOrder", "sort_order"],
    ["enrichedAt", "enriched_at"],
    ["seasonsCheckedAt", "seasons_checked_at"],
    ["readyWhenOverride", "ready_when_override"],
  ];
  for (const [key, col] of map) {
    if (patch[key] !== undefined) {
      sets.push(`${col} = ?`);
      args.push(patch[key] as unknown);
    }
  }
  if (patch.status !== undefined && patch.status !== existing.status) {
    sets.push("status = ?", "status_changed_at = ?");
    args.push(patch.status, now);
  }

  args.push(id, householdId);
  await db.execute({
    sql: `UPDATE titles SET ${sets.join(", ")} WHERE id = ? AND household_id = ?`,
    args: args as any,
  });
  return getTitle(id, householdId);
}

export async function deleteTitle(
  id: string,
  householdId: string,
): Promise<boolean> {
  await dbReady();
  const rs = await db.execute({
    sql: "DELETE FROM titles WHERE id = ? AND household_id = ?",
    args: [id, householdId],
  });
  return rs.rowsAffected > 0;
}

/** A partial update touches only this user's preferences, independently of household. */
export async function updateAppearance(
  userId: string,
  patch: Partial<Appearance>,
): Promise<Appearance> {
  await dbReady();
  const result = await db.execute({
    sql: "UPDATE users SET layout = COALESCE(?, layout), color_mode = COALESCE(?, color_mode) WHERE id = ? RETURNING layout, color_mode",
    args: [patch.layout ?? null, patch.colorMode ?? null, userId],
  });
  if (!result.rows[0]) throw new Error("Account not found.");
  return readAppearance(result.rows[0]);
}
