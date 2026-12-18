import 'server-only';

/**
 * Fixed-window limiter kept in memory. The store runs as a single server
 * process (the laptop), so this is enough to slow down password guessing.
 */
interface Bucket {
  count: number;
  resetAt: number;
}

const globalForLimits = globalThis as unknown as { coopLimits?: Map<string, Bucket> };
const buckets = (globalForLimits.coopLimits ??= new Map<string, Bucket>());

export function hit(key: string, max: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSec: 0 };
  }
  bucket.count += 1;
  if (bucket.count > max) return { ok: false, retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000) };
  return { ok: true, retryAfterSec: 0 };
}

export function reset(key: string): void {
  buckets.delete(key);
}
