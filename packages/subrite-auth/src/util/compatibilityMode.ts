import { headers } from 'next/headers';
import { Session } from 'next-auth';
import { JWT } from 'next-auth/jwt';

import { isInApp } from './apps';
import { getProfileDataWithRetry } from '../lib/getProfile';

// This function is used to migrate the session from the old formats to the new format
export async function compatibilityMode(session: Session, token: JWT) {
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
  const isIncompatibleSession = !!token?.data; // check if the token is in the old format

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

  const userData = await getProfileDataWithRetry({
    accessToken: data.accessToken,
    accessTokenExpires: data.accessTokenExpires,
  });

  token.user = {
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    accessTokenExpires: data.accessTokenExpires,
    ...userData,
  };
}
