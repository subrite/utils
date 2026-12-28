import { refreshAccessToken } from '@subrite/next-auth-provider';
import { JWT } from 'next-auth/jwt';
import { getSubriteOAuthConfig, getConfig } from './config';
import {
  isTokenExpired,
  validateTokenStructure,
  formatAuthError,
  canAttemptRefresh,
} from './tokenUtils';
import { AuthErrorHandler } from './errorHandler';
import { AuthError, SubriteJWT } from '../types';
import { logger } from './logger';

// Types
type TokenRefreshResult = {
  accessToken: string;
  refreshToken?: string;
  accessTokenExpires: number;
  error?: string | null;
};

interface SubriteJWTUser extends SubriteJWT {
  id?: string;
}

export type RefreshTokenResult = {
  user?: SubriteJWTUser;
  refreshCooldownUntil?: number;
  needsRefresh: boolean;
  error?: AuthError;
};

// Coalesce concurrent refresh attempts per refresh token to avoid duplicate calls
// Now stores normalized promises that always return RefreshTokenResult (never throw)
const inFlightRefreshes = new Map<string, Promise<RefreshTokenResult>>();

// Export for testing purposes
export { inFlightRefreshes };

// Coalescing control - can be overridden for testing
let shouldCoalesce = typeof process !== 'undefined' && process.env.NODE_ENV !== 'test';

// Export for testing
export function setShouldCoalesce(value: boolean): void {
  shouldCoalesce = value;
}

function getRefreshKey(user: SubriteJWTUser): string {
  // Include user identifier to prevent cross-user token coalescing
  const userIdentifier = user.id || 'anonymous';
  const tokenIdentifier = user.refreshToken || user.accessToken;
  return `${userIdentifier}:${tokenIdentifier}`;
}

// Small helpers
function isBlank(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length === 0;
}

function validateUser(user: SubriteJWTUser): void {
  const validation = validateTokenStructure(user);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid token structure');
  }
}

function validateRefreshConfig(): void {
  const cfg = getSubriteOAuthConfig();
  if (
    typeof cfg.clientId !== 'string' ||
    typeof cfg.clientSecret !== 'string' ||
    typeof cfg.subriteUrl !== 'string' ||
    isBlank(cfg.clientId) ||
    isBlank(cfg.clientSecret) ||
    isBlank(cfg.subriteUrl)
  ) {
    throw new Error('invalid subrite config: blank values');
  }
}

function shouldRefresh(accessTokenExpires: number): boolean {
  const config = getConfig();
  return isTokenExpired(accessTokenExpires, config.refreshAheadMinutes);
}

/**
 * Creates a normalized promise that always returns RefreshTokenResult and never throws.
 * This ensures consistent error handling between coalesced and direct calls.
 * Also guarantees Map cleanup even if errors occur.
 */
function createNormalizedRefreshPromise(
  key: string,
  factory: () => Promise<RefreshTokenResult>,
): Promise<RefreshTokenResult> {
  return factory()
    .catch((error): RefreshTokenResult => {
      // Convert all errors to RefreshTokenResult format (no throwing)
      // This ensures all callers get the same result format
      const config = getConfig();
      const authError = AuthErrorHandler.handle(error, { action: 'tokenRefresh' });
      logger.error('Token refresh failed:', authError.message);
      return {
        needsRefresh: false,
        refreshCooldownUntil: Date.now() + config.refreshFailureCooldownMs,
        error: authError,
      };
    })
    .finally(() => {
      // Guaranteed cleanup - this will always run regardless of success/failure
      inFlightRefreshes.delete(key);
    });
}

export async function getRefreshToken(token: JWT): Promise<RefreshTokenResult> {
  if (!token.user) {
    // Return early if no user in token
    return { needsRefresh: false };
  }

  const user = token.user as SubriteJWTUser;
  try {
    validateUser(user);
  } catch (err) {
    const authError = AuthErrorHandler.handle(err, { action: 'validateUser' });
    return {
      needsRefresh: false,
      error: authError,
    };
  }

  try {
    validateRefreshConfig();
  } catch (err) {
    // avoid repeated attempts when config is invalid
    const config = getConfig();
    const authError = AuthErrorHandler.handle(err, { action: 'validateRefreshConfig' });
    return {
      needsRefresh: false,
      refreshCooldownUntil: Date.now() + config.refreshFailureCooldownMs,
      error: authError,
    };
  }

  const tokenCooldownUntil = (token as JWT & { refreshCooldownUntil?: number })
    .refreshCooldownUntil;
  if (!canAttemptRefresh(tokenCooldownUntil)) {
    // Still in cooldown period, skip refresh
    logger.debug('Refresh skipped due to cooldown', {
      cooldownUntil: tokenCooldownUntil ? new Date(tokenCooldownUntil).toISOString() : undefined,
      remainingMs: tokenCooldownUntil ? tokenCooldownUntil - Date.now() : 0,
    });
    return { needsRefresh: false };
  }

  if (!shouldRefresh(user.accessTokenExpires)) {
    // Token doesn't need refresh yet
    return { needsRefresh: false };
  }

  const cfg = getSubriteOAuthConfig();

  const runRefresh = async (): Promise<RefreshTokenResult> => {
    logger.debug('running refresh');
    const refreshedToken = (await refreshAccessToken(
      {
        accessToken: user.accessToken,
        refreshToken: user.refreshToken,
        accessTokenExpires: user.accessTokenExpires,
      },
      cfg,
    )) as TokenRefreshResult;

    if (!refreshedToken?.accessToken || !refreshedToken?.accessTokenExpires) {
      throw new Error('Failed to refresh token: Invalid response from server');
    }

    // From 0.3.0 the provider returns the token unchanged, without an error, when Subrite could not
    // be reached. The refresh token may still be good, so this must not count towards sign-out.
    if (refreshedToken.accessToken === user.accessToken && !refreshedToken.error) {
      return {
        needsRefresh: false,
        refreshCooldownUntil: Date.now() + getConfig().refreshFailureCooldownMs,
        error: new AuthError('NETWORK_ERROR', 'Token not refreshed yet, will try again'),
      };
    }

    // Validate the new token expiry is reasonable (not in the past, not too far in future)
    const now = Date.now();
    // Minimum 60 seconds ahead to avoid race conditions
    const minFutureExpiry = now + 60 * 1000;
    // Tie max to configured JWT max age plus a small buffer (5 minutes). If jwtMaxAge is missing, default to 24h.
    const config = getConfig();
    const jwtMaxAgeSec = Number.isFinite((config as any).jwtMaxAge)
      ? ((config as any).jwtMaxAge as number)
      : 24 * 60 * 60;
    const maxFutureExpiry = now + (jwtMaxAgeSec + 5 * 60) * 1000;
    if (
      refreshedToken.accessTokenExpires <= minFutureExpiry ||
      refreshedToken.accessTokenExpires > maxFutureExpiry
    ) {
      throw new Error(
        `Refreshed token has invalid expiry timestamp: ${new Date(
          refreshedToken.accessTokenExpires,
        ).toISOString()}`,
      );
    }

    // Handle refresh token rotation - if server provides new refresh token, use it
    // Otherwise keep the existing one (some OAuth providers don't rotate refresh tokens)
    const newRefreshToken = refreshedToken.refreshToken ?? user.refreshToken;

    // Validate the new refresh token if it was rotated
    if (refreshedToken.refreshToken && refreshedToken.refreshToken !== user.refreshToken) {
      const refreshTokenValidation = validateTokenStructure({
        ...user,
        refreshToken: refreshedToken.refreshToken,
      });
      if (!refreshTokenValidation.valid) {
        // Treat rotated token format mismatch as a configuration/provider issue, not user action
        return {
          needsRefresh: false,
          refreshCooldownUntil: Date.now() + config.refreshFailureCooldownMs,
          error: new AuthError('CONFIG_ERROR', 'Invalid rotated refresh token format'),
        };
      }
    }

    // Return new user object with updated tokens
    const updatedUser: SubriteJWTUser = {
      ...user,
      accessToken: refreshedToken.accessToken,
      accessTokenExpires: refreshedToken.accessTokenExpires,
      refreshToken: newRefreshToken as string,
    };

    // Validate the complete updated user object
    const finalValidation = validateTokenStructure(updatedUser);
    if (!finalValidation.valid) {
      throw new Error(`Invalid refreshed token structure: ${finalValidation.error}`);
    }

    // Return success result without explicit cooldown property (clear by omission)
    return {
      user: updatedUser,
      needsRefresh: true,
    };
  };

  if (!shouldCoalesce) {
    // Even without coalescing, use normalized promise for consistent error handling
    return await createNormalizedRefreshPromise('direct', runRefresh);
  }

  const key = getRefreshKey(user);
  if (inFlightRefreshes.has(key)) {
    return await inFlightRefreshes.get(key)!;
  }

  // Create normalized promise that never throws, ensuring consistent error handling
  const promise = createNormalizedRefreshPromise(key, runRefresh);
  inFlightRefreshes.set(key, promise);
  return await promise;
}
