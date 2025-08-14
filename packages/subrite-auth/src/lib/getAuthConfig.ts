import { NextAuthOptions, Session } from 'next-auth';
import Subrite from '@subrite/next-auth-provider';
import { getSubriteOAuthConfig, getConfig } from './config';
import { AuthErrorHandler } from './errorHandler';
import { logger } from './logger';
import { handleInitialSignIn } from './handleInitialSignIn';
import { handleLegacyMigration } from './handleLegacyMigration';
import { handleRefreshFlow } from './handleRefreshFlow';
import { safeParseUrl } from '../util/safeParseUrl';
import { getProfileDataWithRetry } from './getProfile';

type Options = {
  extraProviders?: [];
};

export function getAuthConfig(options: Options = {}) {
  const { extraProviders = [] } = options;
  const config = getConfig();

  const subrite = Subrite(getSubriteOAuthConfig());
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
        logger.debug('jwt callback triggered', {
          hasToken: !!token,
          hasUser: !!user,
          hasAccount: !!account,
          tokenExp: token?.exp,
        });
        const now = Date.now();

        if (account && user) {
          return handleInitialSignIn({ token, user: user as any });
        }

        // Handle legacy token format: token.data
        if ((token as any).data) {
          return handleLegacyMigration(token);
        }

        // Refresh and persist token updates here so the JWT cookie is updated
        if ((token as any)?.user) {
          return handleRefreshFlow(token, now, config);
        }
        return token;
      },

      session: async ({ token, session }) => {
        // Log session callback without sensitive data
        logger.debug('session callback triggered', {
          hasToken: !!token,
          hasUser: !!token?.user,
          sessionUser: !!session?.user,
          sessionVersion: session?.sessionVersion,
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

        return {
          ...session,
          user: {
            ...token.user,
          },
          sessionVersion: 1,
        };
      },

      async redirect({ url, baseUrl }) {
        // Allows relative callback URLs
        if (url.startsWith('/')) {
          return `${baseUrl}${url}`;
        }

        try {
          const urlObj = safeParseUrl(url);
          const subriteUrlObj = safeParseUrl(config.subriteUrl);

          if (urlObj) {
            // Need to redirect to subrite. @todo: Must be documented.
            if (subriteUrlObj && urlObj.origin === subriteUrlObj.origin) {
              return url;
            }

            if (urlObj.origin === baseUrl) {
              return url;
            }
          }
        } catch (err) {
          const authError = AuthErrorHandler.handle(err, {
            action: 'redirectUrlParsing',
          });
          logger.error('Error parsing redirect URL:', authError.message);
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
