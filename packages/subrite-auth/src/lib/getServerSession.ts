import { getServerSession as getCookieSession, Session } from 'next-auth';
import { getAuthConfig } from './getAuthConfig';
import { headers, draftMode } from 'next/headers';
import isGoogleBot from './isGoogleBot';
import { createAppSession, isInApp } from '../util/apps';

const authDebug = process.env?.AUTH_DEBUG === 'true';

async function getSession() {
  return getCookieSession(getAuthConfig());
}

export async function getServerSession(): Promise<Session | null> {
  // We can get the session from the server from the cookie
  try {
    const headersMap = await headers();
    const isApp = isInApp(headersMap);
    const googleBot = await isGoogleBot(headersMap);

    if (googleBot) {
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
