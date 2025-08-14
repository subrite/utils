import { JWT } from 'next-auth/jwt';

/**
 * Derive the current refresh failure state from a JWT.
 */
export function getFailState(token: JWT, now: number): { count: number; firstAt: number } {
  const count = (token as JWT & { refreshFailCount?: number }).refreshFailCount ?? 0;
  const firstAt = (token as JWT & { refreshFailFirstAt?: number }).refreshFailFirstAt ?? now;
  return { count, firstAt };
}

/**
 * Return a new JWT with failure state set (count/firstAt) or cleared when not provided.
 */
export function withFailState(token: JWT, count?: number, firstAt?: number): JWT {
  const next: JWT = { ...token } as JWT;
  if (count !== undefined && firstAt !== undefined) {
    (next as JWT & { refreshFailCount?: number }).refreshFailCount = count;
    (next as JWT & { refreshFailFirstAt?: number }).refreshFailFirstAt = firstAt;
  } else {
    delete (next as JWT & { refreshFailCount?: number }).refreshFailCount;
    delete (next as JWT & { refreshFailFirstAt?: number }).refreshFailFirstAt;
  }
  return next;
}

/**
 * Bump the refresh failure counters. If the first failure is outside the rolling window,
 * reset to 1 and move firstAt to now; otherwise increment within the same window.
 */
export function bumpFailState(token: JWT, now: number, windowMs: number): JWT {
  const { count, firstAt } = getFailState(token, now);
  if (now - firstAt > windowMs) {
    return withFailState(token, 1, now);
  }
  return withFailState(token, count + 1, firstAt);
}
