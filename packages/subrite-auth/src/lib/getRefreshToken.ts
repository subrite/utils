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

// Types
type TokenRefreshResult = {
  accessToken: string;
  refreshToken?: string;
  accessTokenExpires: number;
};

type SubriteJWTUser = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpires: number;
};

export type RefreshTokenResult = {
  user?: SubriteJWTUser;
  refreshCooldownUntil?: number;
  needsRefresh: boolean;
  error?: import('../types').AuthError;
};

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
    return { needsRefresh: false };
  }

  if (!shouldRefresh(user.accessTokenExpires)) {
    // Token doesn't need refresh yet
    return { needsRefresh: false };
  }

  const cfg = getSubriteOAuthConfig();

  try {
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

    // Validate the new token expiry is reasonable (not in the past, not too far in future)
    const now = Date.now();
    const minFutureExpiry = now + 5 * 60 * 1000; // At least 5 minutes in the future
    const maxFutureExpiry = now + 24 * 60 * 60 * 1000; // 24 hours max (more restrictive)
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
        throw new Error(`Invalid rotated refresh token: ${refreshTokenValidation.error}`);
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

    // Return success result
    return {
      user: updatedUser,
      needsRefresh: true,
      refreshCooldownUntil: undefined, // Clear any existing cooldown
    };
  } catch (error) {
    // Use centralized error handling
    const authError = AuthErrorHandler.handle(error, {
      action: 'tokenRefresh',
    });

    // Return error result with cooldown
    const config = getConfig();
    return {
      needsRefresh: false,
      refreshCooldownUntil: Date.now() + config.refreshFailureCooldownMs,
      error: authError,
    };
  }
}
