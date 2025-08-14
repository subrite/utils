import type { JWT } from 'next-auth/jwt';
import type { SubriteUser } from '../types';
import { validateTokenStructure } from './tokenUtils';
import { AuthErrorHandler } from './errorHandler';
import { getProfileDataWithRetry } from './getProfile';
import { withFailState } from './jwtFailState';
import { logger } from './logger';

export async function handleInitialSignIn({
  token,
  user,
}: {
  token: JWT;
  user: SubriteUser;
}): Promise<JWT> {
  const validation = validateTokenStructure(user);
  if (!validation.valid) {
    const authError = AuthErrorHandler.handle(new Error(validation.error || 'Invalid user data'), {
      action: 'signIn',
    });
    logger.error('Invalid user data received during sign-in:', authError.message);
    logger.debug('returning empty token because of invalid user data');
    return {} as JWT; // Prevent sign-in
  }

  try {
    const member = await getProfileDataWithRetry({
      accessToken: user.accessToken,
      accessTokenExpires: user.accessTokenExpires,
    });

    return withFailState({
      ...token,
      user: {
        ...user,
        ...(member ?? {}),
        tokenVersion: 1,
      },
    });
  } catch (err) {
    const authError = AuthErrorHandler.handle(err, { action: 'signInProfileFetch' });
    logger.error('Failed to fetch profile during sign-in:', authError.message);
    return withFailState({
      ...token,
      user: {
        ...user,
        tokenVersion: 1,
      },
    });
  }
}
