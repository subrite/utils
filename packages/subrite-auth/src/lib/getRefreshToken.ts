import { refreshAccessToken } from '@subrite/next-auth-provider';
import { JWT } from 'next-auth/jwt';
import { getSubriteConfig } from './getSubriteConfig';

export async function getRefreshToken(token: JWT) {
  if (!token.user) {
    throw new Error('invalid token');
  }
  const { accessToken, refreshToken, accessTokenExpires } = token.user;
  if (!accessToken || !refreshToken || !accessTokenExpires) {
    throw new Error('invalid token');
  }

  // Refresh if the access token will expire within the next 10 minutes
  const willExpireSoon = Date.now() + 60 * 1000 * 10;
  if (accessTokenExpires < willExpireSoon) {
    const refreshedToken = await refreshAccessToken(
      {
        accessToken: accessToken,
        refreshToken: refreshToken,
        accessTokenExpires: accessTokenExpires,
      },
      getSubriteConfig(),
    );

    if (!refreshedToken?.accessToken) {
      throw new Error('Failed to refresh token');
    }

    // else
    token.user.accessToken = refreshedToken.accessToken;
    token.user.accessTokenExpires = refreshedToken.accessTokenExpires;
    token.user.refreshToken = refreshedToken.refreshToken; // would be the same as before
  }
}
