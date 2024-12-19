import { refreshAccessToken } from '@subrite/next-auth-provider';
import { JWT } from 'next-auth/jwt';
import { getSubriteConfig } from './getSubriteConfig';

export async function getRefreshToken(token?: JWT) {
  const almostExpiring = Date.now() - 60 * 1000 * 10;
  if (
    token?.user &&
    token?.user?.refreshToken &&
    token?.user?.accessTokenExpires < almostExpiring // before expiry
  ) {
    try {
      const refreshedToken = await refreshAccessToken(
        {
          accessToken: token.user.accessToken,
          refreshToken: token.user.refreshToken,
          accessTokenExpires: token.user.accessTokenExpires,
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
    } catch (err) {
      console.error('error while refreshing token', err);
      throw new Error('Failed to refresh token');
    }
  }
}
