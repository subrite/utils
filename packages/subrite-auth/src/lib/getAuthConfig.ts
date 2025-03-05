import { NextAuthOptions, Session } from 'next-auth';
import Subrite from '@subrite/next-auth-provider';
import { getProfileDataWithRetry } from './getProfile';
import { getRefreshToken } from './getRefreshToken';
import { getSubriteConfig } from './getSubriteConfig';
import { compatibilityMode } from '../util/compatibilityMode';

type Options = {
  extraProviders?: [];
};

export function getAuthConfig(options: Options = {}) {
  const { extraProviders = [] } = options;

  const subrite = Subrite(getSubriteConfig());
  const providers = [subrite, ...extraProviders];

  const sessionUpdateAge = process.env?.AUTH_SESSION_UPDATE_AGE
    ? Number(process.env?.AUTH_SESSION_UPDATE_AGE)
    : 6 * 60 * 60; // 6 hours

  const sessionMaxAge = process.env?.AUTH_SESSION_MAX_AGE
    ? Number(process.env?.AUTH_SESSION_MAX_AGE)
    : 60 * 60 * 24 * 30; // 30 days

  const jwtMaxAge = process.env?.AUTH_JWT_MAX_AGE
    ? Number(process.env?.AUTH_JWT_MAX_AGE)
    : 24 * 60 * 60; // 24 hours

  const authDebug = process.env?.AUTH_DEBUG === 'true';

  if (!Number.isInteger(sessionUpdateAge)) {
    throw new Error('AUTH_SESSION_UPDATE_AGE must be an integer');
  }
  if (!Number.isInteger(sessionMaxAge)) {
    throw new Error('AUTH_SESSION_MAX_AGE must be an integer');
  }
  if (!Number.isInteger(jwtMaxAge)) {
    throw new Error('AUTH_JWT_MAX_AGE must be an integer');
  }

  return {
    debug: authDebug, // enable to debug auth

    // Configure one or more authentication providers
    providers,
    jwt: {
      maxAge: jwtMaxAge,
    },
    session: {
      maxAge: sessionMaxAge,
      updateAge: sessionUpdateAge,
    },
    callbacks: {
      async signIn() {
        return true;
      },
      jwt: async ({ token, user, account }) => {
        if (account && user) {
          const member = await getProfileDataWithRetry({
            accessToken: user.accessToken,
            accessTokenExpires: user.accessTokenExpires,
          });
          token.user = {
            ...user,
            ...member,
            tokenVersion: 1, // This is used to track the library version
          };
          return token;
        }
        return token;
      },

      session: async ({ token, session }) => {
        try {
          await compatibilityMode(session, token);
        } catch (err) {
          console.error('Failed to migrate session', err);
          // If we can't migrate the session, we can't use it, regarded as invalid
          return {} as Session;
        }
        if (token?.user) {
          try {
            await getRefreshToken(token); // pass by mutable reference
          } catch (err) {
            console.error('Failed to refresh token, invalid session', err);
            return {} as Session;
          }
          const member = await getProfileDataWithRetry({
            accessToken: token.user.accessToken,
            accessTokenExpires: token.user.accessTokenExpires,
          });
          session.user = {
            ...token.user,
            ...member,
          };
          // This is used to track the library version
          // If this package makes breaking changes to the session
          // We can increment this number and add migration logic to the compatibilityMode function
          session.sessionVersion = 1;
        }
        return session;
      },

      async redirect({ url, baseUrl }) {
        // Allows relative callback URLs
        if (url.startsWith('/')) {
          return `${baseUrl}${url}`;
        } else if (
          // Need to redirect to subrite. @todo: Must be documented.
          new URL(url).origin === new URL(process.env.NEXT_PUBLIC_SUBRITE_URL as string).origin
        ) {
          return url;
        } else if (new URL(url).origin === baseUrl) {
          return url;
        }
        return baseUrl;
      },
    },
    pages: {
      signOut: '/auth/signout',
      error: '/auth/error',
    },
    useSecureCookies: process.env.NODE_ENV === 'production',
  } as NextAuthOptions;
}
