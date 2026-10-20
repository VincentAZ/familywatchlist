// Minimal in-memory fixed-window rate limiter. Suited to the single-process
// deployments this app targets (Docker / VPS / `next start`); a multi-instance
// serverless deploy would need a shared store (e.g. Upstash) instead.

type Bucket = { count: number; resetAt: number };

const g = globalThis as unknown as { __wlRateBuckets?: Map<string, Bucket> };
const buckets: Map<string, Bucket> = g.__wlRateBuckets ?? (g.__wlRateBuckets = new Map());

function sweepIfLarge(now: number): void {
  if (buckets.size < 5000) return;
  for (const [key, b] of buckets) {
    if (now >= b.resetAt) buckets.delete(key);
  }
}

/** Counts a hit against `key`. Returns true while under `max` per window. */
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now >= b.resetAt) {
    sweepIfLarge(now);
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  b.count += 1;
  return b.count <= max;
}

/** Current hit count for `key` within its window (0 if expired/absent). */
export function hitCount(key: string): number {
  const b = buckets.get(key);
  return b && Date.now() < b.resetAt ? b.count : 0;
}

/** Records a hit without enforcing a limit (for failure counting). */
export function recordHit(key: string, windowMs: number): void {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now >= b.resetAt) {
    sweepIfLarge(now);
    buckets.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    b.count += 1;
  }
}

export function clearKey(key: string): void {
  buckets.delete(key);
}

/** Best-effort client IP for keying anonymous endpoints (register). */
export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

export function tooManyRequests(
  message = "Too many requests. Please wait a bit and try again."
): Response {
  return Response.json({ error: message }, { status: 429 });
}
