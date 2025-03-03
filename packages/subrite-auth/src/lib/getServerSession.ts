import { getServerSession as getCookieSession, Session } from 'next-auth';
import { getAuthConfig } from './getAuthConfig';
import { headers, draftMode } from 'next/headers';
import isGoogleBot from './isGoogleBot';
import { createAppSession, isInApp } from '../util/apps';

const authDebug = process.env?.AUTH_DEBUG === 'true';

export async function getServerSession(): Promise<Session | null> {
  // We can get the session from the server from the cookie
  try {
    const headersMap = await headers();
    const isApp = isInApp(headersMap);
    if (isApp) {
      try {
        const appSession = await createAppSession(headersMap);
        return appSession as Session;
      } catch (e) {
        if (authDebug) console.log('app session creation failed', e);
        return null;
      }
    }
    const session = await getCookieSession(getAuthConfig());
    const googleBot = await isGoogleBot(headersMap);

    if (googleBot) {
      return {
        ...session,
        googlebot: true,
      } as Session;
    }

    const mode = await draftMode();

    if (mode.isEnabled) {
      return {
        ...session,
        draftMode: true,
      } as Session;
    }

    if (!session) {
      return null;
    }

    return session;
  } catch (e) {
    if (authDebug) console.log('Error while getting session', e);
    return null;
  }
}
