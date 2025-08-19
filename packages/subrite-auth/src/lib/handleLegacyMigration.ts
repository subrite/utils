import type { JWT } from 'next-auth/jwt';
import type { SubriteUser } from '../types';
import { getRefreshToken } from './getRefreshToken';
import { getProfileDataWithRetry } from './getProfile';
import { withFailState } from './jwtFailState';
import { AuthErrorHandler } from './errorHandler';
import { logger } from './logger';
import { validateMigratedToken, detectTokenFormat } from './tokenFormatValidation';

export async function handleLegacyMigration(token: JWT): Promise<JWT> {
  const legacy = (
    token as JWT & {
      data?: { accessToken: string; refreshToken: string; accessTokenExpires: number };
    }
  ).data;
  if (!legacy) return token;

  // Validate that legacy token has required fields
  if (!legacy.accessToken || !legacy.refreshToken) {
    logger.error('Legacy token missing required fields', {
      hasAccessToken: !!legacy.accessToken,
      hasRefreshToken: !!legacy.refreshToken,
    });
    throw new Error('Legacy token is malformed - missing access or refresh token');
  }

  logger.debug('legacy token found, migrating to new format');

  // Use detectTokenFormat to determine the correct timestamp format
  const tokenInfo = detectTokenFormat(token);
  let accessTokenExpires: number;

  // Check if accessTokenExpires exists and is a valid number
  if (
    typeof legacy.accessTokenExpires !== 'number' ||
    !Number.isFinite(legacy.accessTokenExpires)
  ) {
    // Missing or invalid timestamp - use a reasonable default (4 hours from now)
    accessTokenExpires = Date.now() + 4 * 60 * 60 * 1000;
    logger.warn('Legacy token has invalid or missing timestamp, using 4-hour default', {
      original: legacy.accessTokenExpires,
      default: accessTokenExpires,
      detectedFormat: tokenInfo.timestampFormat,
    });
  } else if (tokenInfo.timestampFormat === 'seconds') {
    accessTokenExpires = legacy.accessTokenExpires * 1000; // Convert to milliseconds
    logger.debug('Converting legacy token timestamp from seconds to milliseconds', {
      original: legacy.accessTokenExpires,
      converted: accessTokenExpires,
    });
  } else if (tokenInfo.timestampFormat === 'milliseconds') {
    // Timestamp is already in milliseconds
    accessTokenExpires = legacy.accessTokenExpires;
    logger.debug('Legacy token timestamp already in milliseconds', {
      timestamp: accessTokenExpires,
    });
  } else {
    // Invalid timestamp format but number exists - use a reasonable default (4 hours from now)
    accessTokenExpires = Date.now() + 4 * 60 * 60 * 1000;
    logger.warn('Legacy token has unrecognized timestamp format, using 4-hour default', {
      original: legacy.accessTokenExpires,
      default: accessTokenExpires,
      detectedFormat: tokenInfo.timestampFormat,
    });
  }

  const migratedUser = {
    accessToken: legacy.accessToken,
    refreshToken: legacy.refreshToken,
    accessTokenExpires,
  } as SubriteUser;

  try {
    const refreshResult = await getRefreshToken({ user: migratedUser } as any);
    const userToUse = (refreshResult.user as SubriteUser) || migratedUser;

    const member = await getProfileDataWithRetry({
      accessToken: userToUse.accessToken,
      accessTokenExpires: userToUse.accessTokenExpires,
    });

    const newToken = { ...token } as JWT & { data?: unknown };
    delete newToken.data;

    // Preserve any existing user data from the original token
    const existingUser = (token as any).user || {};

    const migratedToken = withFailState({
      ...newToken,
      user: {
        ...existingUser, // Start with any existing user data
        ...userToUse, // Add token-related fields (accessToken, etc.)
        // Only spread member data if profile fetch was successful
        // This preserves any existing user data when profile fetch fails
        ...(member || {}),
        tokenVersion: 1,
      } as any,
      refreshCooldownUntil: refreshResult.refreshCooldownUntil,
    });

    // Validate the migrated token format
    if (!validateMigratedToken(migratedToken)) {
      throw new Error('Token migration validation failed');
    }

    logger.debug('Legacy token successfully migrated and validated', {
      userId: (migratedToken.user as any)?.id,
      tokenVersion: (migratedToken.user as any)?.tokenVersion,
    });

    return migratedToken;
  } catch (err) {
    const authError = AuthErrorHandler.handle(err, { action: 'legacyTokenMigration' });
    logger.error('Failed to migrate legacy token, clearing JWT:', authError.message);
    const newToken = { ...token } as JWT & { data?: unknown };
    delete newToken.data;
    // Inline clearJwt to avoid circular deps here
    delete (newToken as any).user;
    delete (newToken as any).accessToken;
    delete (newToken as any).refreshToken;
    delete (newToken as any).accessTokenExpires;
    return withFailState(newToken);
  }
}
