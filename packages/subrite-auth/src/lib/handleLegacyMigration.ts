import type { JWT } from 'next-auth/jwt';
import type { SubriteUser } from '../types';
import { getRefreshToken } from './getRefreshToken';
import { getProfileDataWithRetry } from './getProfile';
import { withFailState } from './jwtFailState';
import { AuthErrorHandler } from './errorHandler';
import { logger } from './logger';

export async function handleLegacyMigration(token: JWT): Promise<JWT> {
  const legacy = (
    token as JWT & {
      data?: { accessToken: string; refreshToken: string; accessTokenExpires: number };
    }
  ).data;
  if (!legacy) return token;

  logger.debug('legacy token found, migrating to new format');
  const migratedUser = {
    accessToken: legacy.accessToken,
    refreshToken: legacy.refreshToken,
    accessTokenExpires: legacy.accessTokenExpires,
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

    return withFailState({
      ...newToken,
      user: {
        ...userToUse,
        ...(member ?? {}),
        tokenVersion: 1,
      } as any,
      refreshCooldownUntil: refreshResult.refreshCooldownUntil,
    });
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
