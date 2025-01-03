import { getServerSession as getCookieSession, Session } from 'next-auth';
import { getAuthConfig } from './getAuthConfig';
import { headers, draftMode } from 'next/headers';
import isGoogleBot from './isGoogleBot';

export async function getServerSession(): Promise<Session | null> {
  // We can get the session from the server from the cookie
  try {
    const session = await getCookieSession(getAuthConfig());
    const headersMap = await headers();
    const googleBot = await isGoogleBot(headersMap);
    const mode = await draftMode();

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
