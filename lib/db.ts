import { Pool, type PoolClient } from "pg";
import tls from "node:tls";
import { SUPABASE_CA } from "@/lib/supabase-ca";

/**
 * Postgres (Supabase) data layer.
 *
 * Exposes a tiny `db.execute()` shim whose shape matches the subset of the
 * libSQL client the app used before: it accepts either a raw SQL string or
 * `{ sql, args }`, translates `?` placeholders to Postgres `$1..$n`, and
 * returns `{ rows, rowsAffected }`. That keeps lib/repo.ts unchanged.
 */

const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS households (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at BIGINT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT,
    image TEXT,
    password_hash TEXT,
    household_id TEXT NOT NULL REFERENCES households(id),
    role TEXT NOT NULL DEFAULT 'member',
    is_admin INTEGER NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS invites (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    household_id TEXT NOT NULL REFERENCES households(id),
    invited_by TEXT NOT NULL,
    created_at BIGINT NOT NULL,
    UNIQUE(email, household_id)
  )`,
  `CREATE TABLE IF NOT EXISTS titles (
    id TEXT PRIMARY KEY,
    household_id TEXT NOT NULL REFERENCES households(id),
    title TEXT NOT NULL,
    description TEXT,
    type TEXT NOT NULL DEFAULT 'unknown',
    status TEXT NOT NULL DEFAULT 'ready',
    rating TEXT,
    imdb_id TEXT,
    imdb_url TEXT,
    imdb_rating DOUBLE PRECISION,
    poster_url TEXT,
    trailer_key TEXT,
    release_date TEXT,
    year TEXT,
    genres TEXT,
    watch_providers TEXT,
    notes TEXT,
    external_id TEXT,
    added_by TEXT,
    sort_order DOUBLE PRECISION,
    enriched_at BIGINT,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    status_changed_at BIGINT NOT NULL
  )`,
  // Migration for databases created before the metadata-fetch stamp existed.
  `ALTER TABLE titles ADD COLUMN IF NOT EXISTS enriched_at BIGINT`,
  // Migration for databases created before genres were stored.
  `ALTER TABLE titles ADD COLUMN IF NOT EXISTS genres TEXT`,
  // Migration for databases created before streaming providers were stored.
  `ALTER TABLE titles ADD COLUMN IF NOT EXISTS watch_providers TEXT`,
  // Billing (Stripe subscriptions). plan: 'free' | 'plus' | 'premium';
  // plan_expires_at is the entitlement horizon (period end + grace) so a
  // missed cancellation webhook can't leave someone entitled forever.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'free'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS plan_expires_at BIGINT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT`,
  // Account display choices are independent of household customization.
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS layout TEXT NOT NULL DEFAULT 'classic'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS color_mode TEXT NOT NULL DEFAULT 'household'`,
  `ALTER TABLE users ALTER COLUMN color_mode SET DEFAULT 'system'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at BIGINT`,
  `CREATE TABLE IF NOT EXISTS email_verifications (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at BIGINT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_stripe_customer ON users(stripe_customer_id)`,
  `CREATE INDEX IF NOT EXISTS idx_titles_household ON titles(household_id)`,
  `CREATE INDEX IF NOT EXISTS idx_invites_email ON invites(email)`,
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at BIGINT NOT NULL,
    updated_by TEXT
  )`,
  // "Vibe customization": every AI/user appearance change is a new immutable
  // version; households.active_customization_version points at the live one.
  `CREATE TABLE IF NOT EXISTS customization_versions (
    id TEXT PRIMARY KEY,
    household_id TEXT NOT NULL REFERENCES households(id),
    version INTEGER NOT NULL,
    config TEXT NOT NULL,
    description TEXT NOT NULL,
    created_by TEXT,
    created_at BIGINT NOT NULL,
    UNIQUE(household_id, version)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_customization_household ON customization_versions(household_id)`,
  `ALTER TABLE households ADD COLUMN IF NOT EXISTS active_customization_version INTEGER`,
  // Household watch behavior (series auto-move + readiness taste).
  `ALTER TABLE households ADD COLUMN IF NOT EXISTS auto_move TEXT NOT NULL DEFAULT 'all'`,
  `ALTER TABLE households ADD COLUMN IF NOT EXISTS ready_when TEXT NOT NULL DEFAULT 'binge'`,
  `CREATE TABLE IF NOT EXISTS title_seasons (
    id TEXT PRIMARY KEY,
    title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
    season_number INTEGER NOT NULL,
    episode_count INTEGER,
    aired_episodes INTEGER NOT NULL DEFAULT 0,
    premiere_date TEXT,
    finale_date TEXT,
    status TEXT NOT NULL DEFAULT 'staging',
    rating TEXT,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    status_changed_at BIGINT NOT NULL,
    UNIQUE(title_id, season_number)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_title_seasons_title ON title_seasons(title_id)`,
  // 'auto' rows may be re-placed by reconciliation; 'user' rows never are.
  `ALTER TABLE title_seasons ADD COLUMN IF NOT EXISTS status_source TEXT NOT NULL DEFAULT 'auto'`,
  // Last season-availability fetch attempt (even if it found nothing) — drives
  // refresh staleness and stops unmatched titles from retrying on every load.
  `ALTER TABLE titles ADD COLUMN IF NOT EXISTS seasons_checked_at BIGINT`,
  // Per-show override of the household ready_when setting (NULL = use default).
  `ALTER TABLE titles ADD COLUMN IF NOT EXISTS ready_when_override TEXT`,
  // AI metering (Stripe billing meters + credit grants are the source of
  // truth; these columns are a locally cached balance for hot-path
  // enforcement in the chat route). ai_usage_item_id is the subscription
  // item id of the metered price (NULL = not ensured yet).
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_balance_credits BIGINT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_balance_synced_at BIGINT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_period_start BIGINT`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_usage_item_id TEXT`,
  // Credits spent from the one-time free trial (allowance = AI_CREDITS_TRIAL).
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_trial_used BIGINT NOT NULL DEFAULT 0`,
  // Outbox of billable AI usage; the row id doubles as the Stripe
  // meter-event identifier so retries can never double-count within
  // Stripe's dedup window.
  `CREATE TABLE IF NOT EXISTS ai_usage_events (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stripe_customer_id TEXT,
    credits BIGINT NOT NULL,
    cost_usd DOUBLE PRECISION,
    prompt_tokens BIGINT,
    completion_tokens BIGINT,
    model TEXT,
    source TEXT NOT NULL DEFAULT 'openrouter',
    created_at BIGINT NOT NULL,
    reported_at BIGINT,
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ai_usage_user_created ON ai_usage_events(user_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_ai_usage_unreported ON ai_usage_events(created_at) WHERE reported_at IS NULL`,
  // Local idempotency record for credit grants: source_ref (invoice id,
  // checkout session id, …) is UNIQUE so webhook/confirm races collapse to
  // one grant. stripe_grant_id stays NULL until the Stripe grant exists.
  `CREATE TABLE IF NOT EXISTS ai_credit_grants (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    source_ref TEXT NOT NULL UNIQUE,
    credits BIGINT NOT NULL,
    stripe_grant_id TEXT,
    expires_at BIGINT,
    created_at BIGINT NOT NULL
  )`,
  // When we expired the grant on Stripe ourselves (previous period's leftover).
  `ALTER TABLE ai_credit_grants ADD COLUMN IF NOT EXISTS expired_at BIGINT`,
];

type ExecuteArg = string | { sql: string; args?: unknown[] };
type ExecuteResult = { rows: Record<string, unknown>[]; rowsAffected: number };

// Translate libSQL-style `?` placeholders into Postgres `$1..$n`.
function toPg(sql: string): string {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

function makePool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || connectionString.startsWith("file:")) {
    throw new Error(
      "DATABASE_URL must be a Postgres connection string (postgresql://…). " +
        "Set it in your environment / Vercel project settings.",
    );
  }
  return new Pool({
    connectionString,
    // Verified TLS: trust the default public roots plus Supabase's private
    // root CA (its pooler cert chains to the latter). Passing `ca` replaces
    // Node's bundle, so the defaults are re-included for non-Supabase
    // Postgres hosts. DATABASE_SSL_NO_VERIFY=1 is the escape hatch for
    // servers with self-signed certs outside either set.
    ssl: process.env.DATABASE_SSL_NO_VERIFY
      ? { rejectUnauthorized: false }
      : {
          ca: [...tls.rootCertificates, SUPABASE_CA],
          rejectUnauthorized: true,
        },
    max: 3,
    idleTimeoutMillis: 10_000,
  });
}

// Survive Next.js dev-server HMR / serverless warm reuse without piling up pools.
const g = globalThis as unknown as {
  __wlPool?: Pool;
  __wlDbReady?: Promise<void>;
};

const pool: Pool = g.__wlPool ?? (g.__wlPool = makePool());

export const db = {
  async execute(arg: ExecuteArg): Promise<ExecuteResult> {
    const sql = typeof arg === "string" ? arg : arg.sql;
    const args = typeof arg === "string" ? [] : (arg.args ?? []);
    const res = await pool.query(toPg(sql), args as unknown[]);
    return { rows: res.rows ?? [], rowsAffected: res.rowCount ?? 0 };
  },
};

export type DbExecutor = typeof db;

/** For the few operations that must share a transaction/lock. */
export async function transaction<T>(
  work: (tx: DbExecutor) => Promise<T>,
): Promise<T> {
  await dbReady();
  const client = await pool.connect();
  const tx: DbExecutor = {
    async execute(arg) {
      const result = await client.query(
        toPg(typeof arg === "string" ? arg : arg.sql),
        typeof arg === "string" ? [] : (arg.args ?? []),
      );
      return { rows: result.rows ?? [], rowsAffected: result.rowCount ?? 0 };
    },
  };
  try {
    await client.query("BEGIN");
    const result = await work(tx);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export function dbReady(): Promise<void> {
  if (!g.__wlDbReady) {
    g.__wlDbReady = (async () => {
      const client: PoolClient = await pool.connect();
      try {
        for (const stmt of SCHEMA) await client.query(stmt);
      } finally {
        client.release();
      }
    })().catch((error) => {
      // A temporary connection/DDL error must not poison a warm instance.
      g.__wlDbReady = undefined;
      throw error;
    });
  }
  return g.__wlDbReady;
}

export function newId(): string {
  return crypto.randomUUID();
}
