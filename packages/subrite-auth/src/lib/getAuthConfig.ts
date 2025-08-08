import { NextAuthOptions, Session } from 'next-auth';
import { JWT } from 'next-auth/jwt';
import Subrite from '@subrite/next-auth-provider';
import { getProfileDataWithRetry } from './getProfile';
import { getRefreshToken } from './getRefreshToken';
import { getSubriteOAuthConfig, getConfig } from './config';
import { validateTokenStructure, isTokenExpired } from './tokenUtils';
import { AuthErrorHandler } from './errorHandler';

type Options = {
  extraProviders?: [];
};

// Helper function to safely parse URL
function safeParseUrl(url: string | undefined): URL | null {
  if (!url) return null;
  try {
    return new URL(url);
  } catch (err) {
    console.error('Invalid URL provided:', err);
    return null;
  }
}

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
        const now = Date.now();
        const getFailState = (): { count: number; firstAt: number } => ({
          count: token.refreshFailCount ?? 0,
          firstAt: token.refreshFailFirstAt ?? now,
        });

        // Helper to create new token with fail state
        const withFailState = (baseToken: JWT, count?: number, firstAt?: number) => {
          const newToken = { ...baseToken };
          if (count !== undefined && firstAt !== undefined) {
            newToken.refreshFailCount = count;
            newToken.refreshFailFirstAt = firstAt;
          } else {
            delete newToken.refreshFailCount;
            delete newToken.refreshFailFirstAt;
          }
          return newToken;
        };

        const bumpFailState = (baseToken: JWT) => {
          const { count, firstAt } = getFailState();
          if (now - firstAt > config.refreshFailWindowMs) {
            return withFailState(baseToken, 1, now);
          } else {
            return withFailState(baseToken, count + 1, firstAt);
          }
        };

        if (account && user) {
          try {
            // Validate user data on initial sign-in
            const validation = validateTokenStructure(user);
            if (!validation.valid) {
              const authError = AuthErrorHandler.handle(
                new Error(validation.error || 'Invalid user data'),
                { action: 'signIn' },
              );
              console.error('Invalid user data received during sign-in:', authError.message);
              return {}; // Return empty token to prevent sign-in
            }

            const member = await getProfileDataWithRetry({
              accessToken: user.accessToken,
              accessTokenExpires: user.accessTokenExpires,
            });
            return withFailState({
              ...token,
              user: {
                ...user,
                ...(member ?? {}),
                tokenVersion: 1, // This is used to track the library version
              },
            });
          } catch (err) {
            const authError = AuthErrorHandler.handle(err, {
              action: 'signInProfileFetch',
            });
            console.error('Failed to fetch profile during sign-in:', authError.message);
            // Still allow sign-in but with basic user data
            return withFailState({
              ...token,
              user: {
                ...user,
                tokenVersion: 1,
              },
            });
          }
        }

        // Handle legacy token format: token.data
        const legacy = token.data as
          | { accessToken: string; refreshToken: string; accessTokenExpires: number }
          | undefined;
        if (legacy) {
          const migratedUser = {
            accessToken: legacy.accessToken,
            refreshToken: legacy.refreshToken,
            accessTokenExpires: legacy.accessTokenExpires,
          };

          try {
            // Attempt to refresh immediately to ensure validity
            const refreshResult = await getRefreshToken({ user: migratedUser });
            const userToUse = refreshResult.user || migratedUser;

            const member = await getProfileDataWithRetry({
              accessToken: userToUse.accessToken,
              accessTokenExpires: userToUse.accessTokenExpires,
            });

            // Create new token without legacy data
            const newToken = { ...token };
            delete newToken.data;

            return withFailState({
              ...newToken,
              user: {
                ...userToUse,
                ...(member ?? {}),
                tokenVersion: 1,
              } as any, // token.user typing comes from next-auth
              refreshCooldownUntil: refreshResult.refreshCooldownUntil,
            });
          } catch (err) {
            const authError = AuthErrorHandler.handle(err, {
              action: 'legacyTokenMigration',
            });
            console.error('Failed to migrate legacy token, clearing JWT:', authError.message);
            // Return clean token to force re-authentication
            const cleanToken = { ...token };
            delete cleanToken.data;
            delete cleanToken.user;
            delete (cleanToken as { accessToken?: string }).accessToken;
            delete (cleanToken as { refreshToken?: string }).refreshToken;
            delete (cleanToken as { accessTokenExpires?: number }).accessTokenExpires;
            return withFailState(cleanToken);
          }
        }

        // Refresh and persist token updates here so the JWT cookie is updated
        if (token?.user) {
          try {
            // Check if token needs refresh
            const refreshResult = await getRefreshToken(token);

            if (refreshResult.needsRefresh && refreshResult.user) {
              // Fetch updated profile after successful refresh
              const member = await getProfileDataWithRetry({
                accessToken: refreshResult.user.accessToken,
                accessTokenExpires: refreshResult.user.accessTokenExpires,
              });

              // Return new token with updated user and cleared fail state
              return withFailState({
                ...token,
                user: {
                  ...refreshResult.user,
                  ...(member ?? {}),
                },
                refreshCooldownUntil: refreshResult.refreshCooldownUntil,
              });
            } else if (refreshResult.error) {
              // Handle refresh error
              const newToken = bumpFailState(token);
              const count = newToken.refreshFailCount ?? 0;

              if (count >= config.refreshFailThreshold) {
                console.warn(
                  `Refresh failed ${count} times within window; clearing JWT to force sign-out`,
                );
                // Return clean token to force re-authentication
                const cleanToken = { ...newToken };
                delete cleanToken.user;
                delete (cleanToken as { accessToken?: string }).accessToken;
                delete (cleanToken as { refreshToken?: string }).refreshToken;
                delete (cleanToken as { accessTokenExpires?: number }).accessTokenExpires;
                return withFailState(cleanToken);
              }

              // Return token with updated fail state and cooldown
              return {
                ...newToken,
                refreshCooldownUntil: refreshResult.refreshCooldownUntil,
              };
            } else {
              // No refresh needed, return token with cooldown if any
              return refreshResult.refreshCooldownUntil
                ? { ...token, refreshCooldownUntil: refreshResult.refreshCooldownUntil }
                : token;
            }
          } catch (err) {
            const authError = AuthErrorHandler.handle(err, {
              action: 'tokenRefreshUnexpected',
            });
            console.error('Unexpected error during token refresh:', authError.message);
            // Bump fail state and return
            return bumpFailState(token);
          }
        }
        return token;
      },

      session: async ({ token, session }) => {
        if (!token?.user) {
          return {} as Session;
        }

        try {
          // Only fetch profile if the token is not expired
          if (!isTokenExpired(token.user.accessTokenExpires, 0)) {
            const member = await getProfileDataWithRetry({
              accessToken: token.user.accessToken,
              accessTokenExpires: token.user.accessTokenExpires,
            });
            session.user = {
              ...token.user,
              ...(member ?? {}),
            };
          } else {
            // Token is expired, use cached data from JWT
            session.user = token.user;
          }
        } catch (err) {
          const authError = AuthErrorHandler.handle(err, {
            action: 'sessionProfileFetch',
          });
          console.error('Failed to fetch profile in session callback:', authError.message);
          // Fallback to token data if profile fetch fails
          session.user = token.user;
        }

        // This is used to track the library version
        // If this package makes breaking changes to the session
        // We can increment this number and add migration logic to the JWT callback
        session.sessionVersion = 1;

        return session;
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
          console.error('Error parsing redirect URL:', authError.message);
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
