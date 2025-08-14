'use server';
import { Session } from 'next-auth';
import { getProfileData } from '../lib/getProfile';
import { logger } from '../lib/logger';

function getAppAccessToken(headersMap: Headers) {
  const auth = headersMap.get('authorization');
  const accessToken = auth && auth?.split(' ')?.length > 0 ? auth?.split(' ')[1] : null;
  return accessToken;
}

export function isInApp(headersMap: Headers) {
  try {
    const isApp = headersMap?.get('x-in-app')?.toLowerCase();
    if (isApp === 'true') {
      return true;
    } else {
      return false;
    }
  } catch (error) {
    logger.error('Failed to check if in app', error);
    return false;
  }
}

export async function createAppSession(headersMap: Headers) {
  const appAccessToken = getAppAccessToken(headersMap);
  if (!appAccessToken) {
    throw new Error('Failed to get app access token');
  }
  const user = await getProfileData(appAccessToken);

  if (!user) {
    throw new Error('Failed to get user data');
  }
  const expires = new Date().getTime() + 1000 * 60 * 60 * 24 * 30;
  return {
    user: {
      ...user,
      accessToken: appAccessToken,
      refreshToken: '', // not used
      accessTokenExpires: expires, // not used
    },
    expires: new Date(expires).toISOString(),
    sessionVersion: 1,
  } as Session;
}
