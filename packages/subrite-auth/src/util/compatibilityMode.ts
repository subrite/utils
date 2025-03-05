import { headers } from 'next/headers';
import { Session } from 'next-auth';
import { JWT } from 'next-auth/jwt';

import { isInApp } from './apps';
import { getProfileData } from '../lib/getProfile';
import { getRefreshToken } from '../lib/getRefreshToken';

// This function is used to migrate the session from the old formats to the new format
export async function compatibilityMode(
  session: Session,
  token: JWT & {
    data?: {
      accessToken: string;
      refreshToken: string;
      accessTokenExpires: number;
    };
  },
) {
  const compatibilityMode = process?.env?.NEXT_PUBLIC_AUTH_COMPATIBILITY_MODE === 'true';
  if (!compatibilityMode) {
    return;
  }

  const headersList = await headers();
  const isApp = isInApp(headersList);
  // If the request is from the app, we don't need to migrate the session
  if (isApp) {
    return;
  }

  // In future we can just compare the token or session version
  // check if the token is in the old format
  if (!token?.data) {
    return;
  }

  console.warn('incompatible session detected');
  console.warn('migration session', session);

  const newToken = {
    user: {
      accessToken: token.data?.accessToken as string,
      refreshToken: token.data?.refreshToken as string,
      accessTokenExpires: token.data?.accessTokenExpires as number,
    },
  } as JWT;

  // Refresh the new token
  await getRefreshToken(newToken);

  const userData = await getProfileData(newToken.user?.accessToken as string);

  if (!userData) {
    // If we can't get the user data, we can't migrate the session
    throw new Error('Failed to get user data');
  }

  token = {
    ...token,
    user: {
      ...newToken.user,
      ...userData,
      tokenVersion: 1,
    },
  };
}
