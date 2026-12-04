import crypto from "crypto";

export const PASSWORD_MAX_ATTEMPTS = 5;
export const PASSWORD_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
export const MAX_RATE_LIMIT_ENTRIES = 1000;

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const passwordAttemptStore = new Map<string, RateLimitEntry>();

function pruneExpiredEntries(now: number): void {
  for (const [key, entry] of passwordAttemptStore.entries()) {
    if (entry.resetAt <= now) {
      passwordAttemptStore.delete(key);
    }
  }
}

function setBoundedEntry(key: string, entry: RateLimitEntry, now: number): void {
  if (!passwordAttemptStore.has(key) && passwordAttemptStore.size >= MAX_RATE_LIMIT_ENTRIES) {
    pruneExpiredEntries(now);
    while (passwordAttemptStore.size >= MAX_RATE_LIMIT_ENTRIES) {
      const oldestKey = passwordAttemptStore.keys().next().value;
      if (!oldestKey) break;
      passwordAttemptStore.delete(oldestKey);
    }
  }
  passwordAttemptStore.set(key, entry);
}

/**
 * Extracts client IP and hashed stage token keys for password attempt throttling.
 */
export function buildPasswordRateLimitKeys(
  headers: Headers,
  stageToken: string
): string[] {
  const realIp = headers.get("x-real-ip")?.trim();
  const forwardedFor = headers.get("x-forwarded-for")?.split(",")[0].trim();
  const clientIp = realIp || forwardedFor || "unknown";
  const stageFingerprint = crypto
    .createHash("sha256")
    .update(stageToken, "utf8")
    .digest("hex")
    .slice(0, 24);

  return [`ip:${clientIp}`, `stage:${stageFingerprint}`];
}

export function checkPasswordRateLimit(
  keys: string[],
  now = Date.now()
): { limited: boolean; retryAfterSeconds: number } {
  let maxResetAt = 0;
  let limited = false;

  for (const key of keys) {
    const entry = passwordAttemptStore.get(key);
    if (!entry) continue;
    if (entry.resetAt <= now) {
      passwordAttemptStore.delete(key);
      continue;
    }
    if (entry.count >= PASSWORD_MAX_ATTEMPTS) {
      limited = true;
      if (entry.resetAt > maxResetAt) {
        maxResetAt = entry.resetAt;
      }
    }
  }

  return {
    limited,
    retryAfterSeconds: limited
      ? Math.max(1, Math.ceil((maxResetAt - now) / 1000))
      : 0,
  };
}

export function recordPasswordFailure(
  keys: string[],
  now = Date.now()
): { attempts: number; reachedMax: boolean; retryAfterSeconds: number } {
  let highestAttempts = 0;
  let maxResetAt = now + PASSWORD_WINDOW_MS;

  for (const key of keys) {
    const existing = passwordAttemptStore.get(key);
    const active =
      existing && existing.resetAt > now
        ? existing
        : { count: 0, resetAt: now + PASSWORD_WINDOW_MS };

    const updated: RateLimitEntry = {
      count: active.count + 1,
      resetAt: active.resetAt,
    };
    setBoundedEntry(key, updated, now);

    if (updated.count > highestAttempts) {
      highestAttempts = updated.count;
    }
    if (updated.resetAt > maxResetAt) {
      maxResetAt = updated.resetAt;
    }
  }

  return {
    attempts: highestAttempts,
    reachedMax: highestAttempts >= PASSWORD_MAX_ATTEMPTS,
    retryAfterSeconds: Math.max(1, Math.ceil((maxResetAt - now) / 1000)),
  };
}

export function resetPasswordRateLimit(keys: string[]): void {
  for (const key of keys) {
    passwordAttemptStore.delete(key);
  }
}

export function clearAllPasswordRateLimits(): void {
  passwordAttemptStore.clear();
}
