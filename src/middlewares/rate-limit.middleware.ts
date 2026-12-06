import { Elysia } from "elysia";
import { apiError } from "../utils/response";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
  message?: string;
}

const MAX_BUCKETS = 10_000;
const PRUNE_EVERY_N_CHECKS = 100;

const buckets = new Map<string, RateLimitEntry>();
let checkCounter = 0;

function pruneExpiredBuckets(now: number): void {
  for (const [key, entry] of buckets) {
    if (entry.resetAt <= now) {
      buckets.delete(key);
    }
  }
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) break;
    buckets.delete(oldestKey);
  }
}

function getClientIdentifier(headers: Record<string, string | undefined>): string {
  const forwarded = headers["x-forwarded-for"];
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return headers["x-real-ip"]?.trim() || "local";
}

/**
 * Clears rate-limit buckets (useful in automated tests).
 */
export function resetRateLimitBuckets() {
  buckets.clear();
}

/**
 * Creates a fixed-window IP rate-limiting Elysia plugin returning HTTP 429 on excess requests.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const {
    windowMs,
    max,
    keyPrefix,
    message = "Terlalu banyak permintaan. Silakan coba lagi beberapa saat lagi.",
  } = options;

  return new Elysia({ name: `rate-limit-${keyPrefix}` }).onBeforeHandle(
    { as: "scoped" },
    ({ headers, set }) => {
      const now = Date.now();
      checkCounter += 1;
      if (checkCounter >= PRUNE_EVERY_N_CHECKS || buckets.size >= MAX_BUCKETS) {
        checkCounter = 0;
        pruneExpiredBuckets(now);
      }

      const clientIp = getClientIdentifier(headers);
      const bucketKey = `${keyPrefix}:${clientIp}`;

      const existing = buckets.get(bucketKey);
      if (!existing || existing.resetAt <= now) {
        buckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
        set.headers["x-ratelimit-limit"] = String(max);
        set.headers["x-ratelimit-remaining"] = String(Math.max(0, max - 1));
        return;
      }

      existing.count += 1;
      const remaining = Math.max(0, max - existing.count);
      set.headers["x-ratelimit-limit"] = String(max);
      set.headers["x-ratelimit-remaining"] = String(remaining);

      if (existing.count > max) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((existing.resetAt - now) / 1000)
        );
        set.status = 429;
        set.headers["retry-after"] = String(retryAfterSeconds);
        return apiError(message, { retryAfterSeconds });
      }
    }
  );
}
