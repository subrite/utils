import { getServerSession as getCookieSession, Session } from 'next-auth';
import { getAuthConfig } from './getAuthConfig';
import { headers, draftMode } from 'next/headers';
import isGoogleBot from './isGoogleBot';
import { createAppSession, isInApp } from '../util/apps';
import { cache } from 'react';

const authDebug = process.env?.AUTH_DEBUG === 'true';
const googleBotBypass = process.env?.ENABLE_GOOGLEBOT_BYPASS !== 'false';

async function getSession() {
  return getCookieSession(getAuthConfig());
}

async function uncachedGetServerSession(): Promise<Session | null> {
  // We can get the session from the server from the cookie
  try {
    const headersMap = await headers();
    const isApp = isInApp(headersMap);
    const googleBot = await isGoogleBot(headersMap);

    if (googleBot && googleBotBypass) {
      return {
        googlebot: true,
      } as Session;
    }

    if (isApp) {
      try {
        const appSession = await createAppSession(headersMap);
        return appSession;
      } catch (e) {
        if (authDebug) console.log('app session creation failed', e);
        // Fallback to cookie session
        const session = await getSession();
        return session;
      }
    }

    const { isEnabled } = await draftMode();
    const session = await getSession();

    if (!session) {
      return null;
    }
    session.draftMode = isEnabled;
    return session;
  } catch (e) {
    if (authDebug) console.log('Error while getting session', e);
    return null;
  }
}

export const getServerSession = cache(uncachedGetServerSession);
