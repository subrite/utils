import { SubriteUser } from '../types';

/**
 * Check if a token is expired with an optional buffer time
 * @param expiresAt - Token expiration timestamp in milliseconds
 * @param bufferMinutes - Minutes before actual expiry to consider token expired (default: 5)
 * @returns true if token is expired or will expire within buffer time
 */
export function isTokenExpired(expiresAt: number, bufferMinutes = 5): boolean {
  // Handle invalid inputs - but Infinity means never expires
  if (Number.isNaN(expiresAt) || expiresAt === -Infinity) {
    return true; // Consider invalid timestamps as expired
  }

  if (expiresAt === Infinity) {
    return false; // Infinity means never expires
  }

  const bufferMs = bufferMinutes * 60 * 1000;
  const now = Date.now();

  // If no buffer, token is expired only if it's actually past expiry time
  if (bufferMinutes === 0) {
    return expiresAt < now;
  }

  // With buffer, token is expired if it expires within the buffer time
  return expiresAt <= now + bufferMs;
}

/**
 * Validate token structure and values
 * @param token - Token object to validate
 * @returns Validation result with specific error if invalid
 */
export function validateTokenStructure(token: Partial<SubriteUser>): {
  valid: boolean;
  error?: string;
} {
  if (
    !token.accessToken ||
    typeof token.accessToken !== 'string' ||
    token.accessToken.trim() === ''
  ) {
    return { valid: false, error: 'Invalid or missing access token' };
  }

  if (
    !token.refreshToken ||
    typeof token.refreshToken !== 'string' ||
    token.refreshToken.trim() === ''
  ) {
    return { valid: false, error: 'Invalid or missing refresh token' };
  }

  // Validate refresh token format - allow opaque tokens (base64/base64url and common URL-safe chars)
  // Accepts letters, digits, dot, underscore, tilde, plus, slash, equals, and hyphen
  const refreshTokenPattern = /^[A-Za-z0-9._~+\/=\-]+$/;
  if (!refreshTokenPattern.test(token.refreshToken)) {
    return { valid: false, error: 'Refresh token has invalid format' };
  }

  if (
    token.accessTokenExpires === undefined ||
    token.accessTokenExpires === null ||
    typeof token.accessTokenExpires !== 'number' ||
    !Number.isFinite(token.accessTokenExpires)
  ) {
    return { valid: false, error: 'Invalid or missing token expiry' };
  }

  // Check if expiry is a reasonable timestamp (not too far in past or future)
  const now = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;
  const oneWeekMs = 7 * oneDayMs;
  // Subrite typically issues 4-hour tokens, but allow reasonable range
  // Allow up to 1 week in the future for flexibility, but flag clearly unrealistic times
  if (token.accessTokenExpires < now - oneDayMs || token.accessTokenExpires > now + oneWeekMs) {
    return {
      valid: false,
      error: 'Token expiry timestamp is unrealistic (expected 4-hour Subrite tokens)',
    };
  }

  return { valid: true };
}

/**
 * Calculate remaining time until token expires
 * @param expiresAt - Token expiration timestamp in milliseconds
 * @returns Object with remaining time in various units
 */
export function getTokenTimeRemaining(expiresAt: number): {
  milliseconds: number;
  seconds: number;
  minutes: number;
  hours: number;
  isExpired: boolean;
} {
  // Handle invalid inputs
  if (!Number.isFinite(expiresAt)) {
    return {
      milliseconds: 0,
      seconds: 0,
      minutes: 0,
      hours: 0,
      isExpired: true,
    };
  }

  const now = Date.now();
  const remaining = Math.max(0, expiresAt - now);

  return {
    milliseconds: remaining,
    seconds: Math.floor(remaining / 1000),
    minutes: Math.floor(remaining / (60 * 1000)),
    hours: Math.floor(remaining / (60 * 60 * 1000)),
    isExpired: remaining === 0,
  };
}

/**
 * Format error message for auth-related errors
 * @param error - The error object
 * @param context - Additional context about where the error occurred
 * @returns Formatted error message safe for logging
 */
export function formatAuthError(error: unknown, context: string): string {
  if (error instanceof Error) {
    // Avoid logging sensitive information
    const sanitizedMessage = error.message.replace(/Bearer\s+[^\s]+/gi, 'Bearer [REDACTED]');
    return `[${context}] ${sanitizedMessage}`;
  }
  return `[${context}] Unknown error occurred`;
}

/**
 * Check if we should attempt token refresh based on cooldown
 * @param cooldownUntil - Timestamp until which refresh should be avoided
 * @returns true if refresh can be attempted
 */
export function canAttemptRefresh(cooldownUntil?: number): boolean {
  if (!cooldownUntil || typeof cooldownUntil !== 'number') {
    return true;
  }
  return Date.now() >= cooldownUntil;
}

/**
 * Check if token should be refreshed proactively based on remaining lifetime
 * For short-lived tokens, we want to refresh earlier to avoid interruptions
 * @param expiresAt - Token expiration timestamp in milliseconds
 * @param bufferMinutes - Minutes before expiry to trigger refresh (default: 5)
 * @returns true if token should be refreshed soon
 */
export function shouldRefreshToken(expiresAt: number, bufferMinutes = 5): boolean {
  // For tokens with 1 hour lifetime, refresh when 5 minutes remain
  // This gives plenty of time for the refresh operation to complete
  return isTokenExpired(expiresAt, bufferMinutes);
}

/**
 * Get recommended refresh buffer time based on token lifetime
 * Optimized for Subrite's 4-hour token lifetime
 * @param tokenLifetimeMs - Token lifetime in milliseconds
 * @returns Recommended buffer time in minutes
 */
export function getRecommendedRefreshBuffer(tokenLifetimeMs: number): number {
  const lifetimeMinutes = tokenLifetimeMs / (60 * 1000);

  // For very short tokens (< 30 min), use 25% of lifetime as buffer
  if (lifetimeMinutes < 30) {
    return Math.max(1, Math.floor(lifetimeMinutes * 0.25));
  }

  // For 1-2 hour tokens, use 10 minutes
  if (lifetimeMinutes <= 120) {
    return 10;
  }

  // For 4-hour tokens (Subrite default), use 15 minutes
  if (lifetimeMinutes <= 300) {
    return 15;
  }

  // For longer tokens, use 10% of lifetime, max 30 minutes
  return Math.min(30, Math.floor(lifetimeMinutes * 0.1));
}
