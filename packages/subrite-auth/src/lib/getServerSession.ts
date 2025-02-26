import { getServerSession as getCookieSession, Session } from 'next-auth';
import { getAuthConfig } from './getAuthConfig';
import { headers, draftMode } from 'next/headers';
import isGoogleBot from './isGoogleBot';
import { createAppSession, isInApp } from '../util/apps';

export async function getServerSession(): Promise<Session | null> {
  // We can get the session from the server from the cookie
  try {
    const headersMap = await headers();
    const googleBot = await isGoogleBot(headersMap);
    const session = await getCookieSession(getAuthConfig());
    const mode = await draftMode();
    const isApp = isInApp(headersMap);

    if (isApp) {
      try {
        const appSession = await createAppSession(headersMap);
        return appSession as Session;
      } catch (e) {
        console.error('Error while creating temporary app session', e);
        return null;
      }
    }

    if (googleBot) {
      return {
        ...session,
        googlebot: true,
      } as Session;
    }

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
    console.error('Error while getting session', e);
    return null;
  }
}
