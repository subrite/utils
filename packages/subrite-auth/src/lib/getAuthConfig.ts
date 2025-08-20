import { NextAuthOptions, Session } from 'next-auth';
import Subrite, { SubriteConfig } from '@subrite/next-auth-provider';
import { getSubriteOAuthConfig, getConfig } from './config';
import { logger } from './logger';
import { handleInitialSignIn } from './handleInitialSignIn';
import { handleLegacyMigration } from './handleLegacyMigration';
import { handleRefreshFlow } from './handleRefreshFlow';
import { validateTokenFormat } from './tokenFormatValidation';
import { safeParseUrl } from '../util/safeParseUrl';
import { getProfileDataWithRetry } from './getProfile';
import { TokenUtils, SubriteUser } from '../types';

/**
 * Configuration options for auth setup
 */
type Options = {
  extraProviders?: any[];
};

export function getAuthConfig(options: Options = {}) {
  const { extraProviders = [] } = options;
  const config = getConfig();

  const subrite = Subrite({
    ...getSubriteOAuthConfig(),
  });
  const providers = [subrite, ...extraProviders];

  return {
    debug: config.authDebug, // enable to debug auth

    // Configure one or more authentication providers
    providers,
    jwt: {
      maxAge: config.jwtMaxAge,
    },
    session: {
      maxAge: config.sessionMaxAge,
      updateAge: config.sessionUpdateAge,
    },
    callbacks: {
      async signIn() {
        return true;
      },
      jwt: async ({ token, user, account }) => {
        // Log callback activity without sensitive data
        // Use type-safe token utilities
        const tokenExp = TokenUtils.getTokenExpiration(token, user as SubriteUser);
        const userId = TokenUtils.getUserId(token, user as SubriteUser);
        const email = TokenUtils.getUserEmail(token, user as SubriteUser);

        logger.debug('jwt callback triggered', {
          hasToken: !!token,
          hasUser: !!user,
          hasAccount: !!account,
          tokenExp: tokenExp,
          userId: userId,
          email: email,
        });

        // Validate token format
        validateTokenFormat(token, 'jwt-callback-entry');

        const now = Date.now();

        if (account && user) {
          return handleInitialSignIn({ token, user: user as SubriteUser });
        }

        // Handle legacy token format: token.data
        if (TokenUtils.hasLegacyData(token)) {
          return handleLegacyMigration(token);
        }

        // Refresh and persist token updates here so the JWT cookie is updated
        if (TokenUtils.hasUser(token)) {
          return handleRefreshFlow(token, now, config);
        }
        return token;
      },

      session: async ({ token, session }) => {
        const sessionVersion = 1;

        // Log session callback without sensitive data
        logger.debug('session callback triggered', {
          hasToken: !!token,
          hasUser: !!token?.user,
          sessionUser: !!session?.user,
          userId: token?.user?.id,
          tokenVersion: sessionVersion,
          profileLastUpdated: token?.user?.profileLastUpdated,
          accessTokenExpires: token?.user?.accessTokenExpires,
          email: token?.user?.email,
        });
        if (!token?.user) {
          return {} as Session;
        }

        if (
          token.user.profileLastUpdated &&
          token.user.profileLastUpdated < Date.now() - config.profileInfoRevalidate * 1000
        ) {
          const updatedUser = await getProfileDataWithRetry({
            accessToken: token.user.accessToken,
            accessTokenExpires: token.user.accessTokenExpires,
          });
          if (updatedUser) {
            token.user = updatedUser;
          }
        }

        const finalSession = {
          ...session,
          user: {
            ...token.user,
          },
          sessionVersion,
        };

        // Log final session info
        logger.debug('session created', {
          sessionVersion: finalSession.sessionVersion,
          userId: finalSession.user?.id,
          hasUser: !!finalSession.user,
        });

        return finalSession;
      },

      async redirect({ url, baseUrl }) {
        // Allows relative callback URLs
        if (url.startsWith('/')) {
          return `${baseUrl}${url}`;
        }

        let urlObj, subriteUrlObj;
        try {
          urlObj = safeParseUrl(url);
          subriteUrlObj = safeParseUrl(config.subriteUrl);
        } catch (error) {
          // If URL parsing fails, return baseUrl for security
          console.error(
            'Error parsing redirect URL:',
            error instanceof Error ? error.message : String(error),
          );
          return baseUrl;
        }

        if (urlObj) {
          // Need to redirect to subrite. @todo: Must be documented.
          if (subriteUrlObj && urlObj.origin === subriteUrlObj.origin) {
            return url;
          }
          if (urlObj.origin === baseUrl) {
            return url;
          }
        }
        return baseUrl;
      },
    },
    pages: {
      signOut: '/auth/signout',
      error: '/auth/error',
    },
    useSecureCookies: config.useSecureCookies,
  } as NextAuthOptions;
}
