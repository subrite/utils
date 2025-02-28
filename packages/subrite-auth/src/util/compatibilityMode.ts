import { refreshAccessToken } from '@subrite/next-auth-provider';
import { Session } from 'next-auth';
import { JWT } from 'next-auth/jwt';
import { getSubriteConfig } from '../lib/getSubriteConfig';

// This function is used to migrate the session from the old formats to the new format
export async function compatibilityMode(session: Session, token: JWT) {
  const compatibilityMode = process?.env?.NEXT_PUBLIC_AUTH_COMPATIBILITY_MODE === 'true';
  if (!compatibilityMode) {
    return;
  }
  console.warn('session compatibility mode enabled');
  // In future we can just compare the token or session version
  const isIncompatibleSession = !!token?.data; // check if the session is in the old format

  if (!isIncompatibleSession) {
    return;
  }
  console.warn('incompatible session detected');
  console.warn('migration session', session);
  const data = token.data as {
    accessToken: string;
    refreshToken: string;
    accessTokenExpires: number;
  };
  try {
    const refreshedToken = await refreshAccessToken(
      {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        accessTokenExpires: data.accessTokenExpires,
      },
      getSubriteConfig(),
    );
    if (!refreshedToken?.accessToken) {
      console.error('Failed to refresh token');
      return {} as Session;
    }
    delete token.data;
    token.user = {
      ...token.user,
      ...refreshedToken,
    };
  } catch (err) {
    console.error('Failed to migrate session', err);
    return {} as Session;
  }
}
