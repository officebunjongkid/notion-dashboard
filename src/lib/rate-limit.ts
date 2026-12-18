import type { NextRequest } from "next/server";

// shortcut: in-memory per-instance rate limit, upgrade to Upstash Redis if abused across serverless instances
const buckets = new Map<string, number[]>();

export function getClientIp(request: NextRequest): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const prev = buckets.get(key)?.filter((t) => t > cutoff) ?? [];

  if (prev.length >= limit) {
    const oldest = prev[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, prev);
    return { ok: false, retryAfterSec };
  }

  prev.push(now);
  buckets.set(key, prev);
  if (buckets.size > 2000) {
    for (const [k, v] of buckets.entries()) {
      if (v.length === 0 || v[v.length - 1] <= cutoff) buckets.delete(k);
    }
  }
  return { ok: true, retryAfterSec: 0 };
}
