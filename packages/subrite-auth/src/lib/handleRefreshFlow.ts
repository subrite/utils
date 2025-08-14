import type { JWT } from 'next-auth/jwt';
import type { AuthConfig } from './config';
import { getRefreshToken } from './getRefreshToken';
import { getProfileDataWithRetry } from './getProfile';
import { bumpFailState, withFailState } from './jwtFailState';
import { AuthErrorHandler } from './errorHandler';
import { logger } from './logger';

export async function handleRefreshFlow(token: JWT, now: number, config: AuthConfig): Promise<JWT> {
  try {
    const refreshResult = await getRefreshToken(token);

    if (refreshResult.needsRefresh && refreshResult.user) {
      const member = await getProfileDataWithRetry({
        accessToken: refreshResult.user.accessToken,
        accessTokenExpires: refreshResult.user.accessTokenExpires,
      });

      const { refreshCooldownUntil: _omit, ...tokenWithoutCooldown } = token as any;
      const base = withFailState({
        ...tokenWithoutCooldown,
        user: {
          ...((token as any).user || {}),
          ...refreshResult.user,
          ...(member ?? {}),
          tokenVersion: (token as any).user?.tokenVersion ?? 1,
        },
      });
      return refreshResult.refreshCooldownUntil
        ? { ...base, refreshCooldownUntil: refreshResult.refreshCooldownUntil }
        : base;
    }

    if (refreshResult.error) {
      if (refreshResult.error.code === 'CONFIG_ERROR') {
        return refreshResult.refreshCooldownUntil
          ? { ...token, refreshCooldownUntil: refreshResult.refreshCooldownUntil }
          : token;
      }

      const newToken = bumpFailState(token, now, config.refreshFailWindowMs) as JWT & {
        refreshFailCount?: number;
      };
      const count = newToken.refreshFailCount ?? 0;
      if (count >= config.refreshFailThreshold) {
        logger.warn(`Refresh failed ${count} times within window; clearing JWT to force sign-out`);
        // Inline clearJwt to avoid import cycles
        const cleanToken = { ...newToken } as any;
        delete cleanToken.user;
        delete cleanToken.accessToken;
        delete cleanToken.refreshToken;
        delete cleanToken.accessTokenExpires;
        return withFailState(cleanToken);
      }
      return {
        ...newToken,
        refreshCooldownUntil: refreshResult.refreshCooldownUntil,
      } as JWT;
    }

    return refreshResult.refreshCooldownUntil
      ? { ...token, refreshCooldownUntil: refreshResult.refreshCooldownUntil }
      : token;
  } catch (err) {
    const authError = AuthErrorHandler.handle(err, { action: 'tokenRefreshUnexpected' });
    logger.error('Unexpected error during token refresh:', authError.message);
    return bumpFailState(token, now, config.refreshFailWindowMs);
  }
}
