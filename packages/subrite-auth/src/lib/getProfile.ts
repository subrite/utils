import { SubriteUser } from '../types';
import { getApiUrl, getConfig } from './config';
import { createHash } from 'crypto';
import { isTokenExpired, validateTokenStructure } from './tokenUtils';
import { AuthErrorHandler } from './errorHandler';
import { logger } from './logger';

export async function getProfileData(accessToken: string) {
  if (!accessToken || typeof accessToken !== 'string' || accessToken.trim() === '') {
    const authError = AuthErrorHandler.handle(new Error('Invalid or missing access token'), {
      action: 'getProfileData',
    });
    throw authError;
  }

  const config = getConfig();
  const revalidate = config.profileInfoRevalidate;

  let result: Response;
  try {
    result = await fetch(getApiUrl('/api/v1/members/profile/info-with-content-access'), {
      next: {
        revalidate: revalidate,
        tags: [
          `profile-${createHash('sha256').update(accessToken).digest('hex')}`,
          'member-profile',
          'subrite',
        ],
      },
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`, // Include the access token in the "Authorization" header
        'Content-Type': 'application/json', // Set the content type as needed
      },
    });
  } catch (err) {
    const authError = AuthErrorHandler.handle(err, {
      action: 'profileNetworkRequest',
    });
    logger.error('Network error while fetching profile:', authError.message);
    throw authError;
  }

  if (!result.ok) {
    // Don't log potentially sensitive response data
    logger.error('Error fetching member data:', {
      status: result.status,
      statusText: result.statusText,
    });

    // Handle specific error codes with proper error types
    let error: Error;
    if (result.status === 401) {
      error = new Error('Authentication failed: Invalid or expired token');
    } else if (result.status === 403) {
      error = new Error('Access denied: Insufficient permissions');
    } else if (result.status >= 500) {
      error = new Error('Server error: Please try again later');
    } else {
      error = new Error(`Failed to fetch member data: ${result.status}`);
    }

    const authError = AuthErrorHandler.handle(error, {
      action: 'profileResponseError',
    });
    throw authError;
  }

  let resultJson: SubriteUser;
  try {
    resultJson = await result.json();
  } catch (err) {
    const authError = AuthErrorHandler.handle(err, {
      action: 'profileResponseParsing',
    });
    logger.error('Failed to parse profile response:', authError.message);
    throw authError;
  }

  // Handle edge cases where API doesn't return a valid user object
  if (!resultJson || typeof resultJson !== 'object') {
    return resultJson;
  }

  if (config.authDebug) {
    // Redact sensitive data before logging
    logger.debug('Profile data:', {
      fullName: resultJson.fullName,
      email: resultJson.email,
      nickName: resultJson.nickName,
      id: resultJson.id,
    });
  }

  return {
    ...resultJson,
    profileLastUpdated: Date.now(),
  };
}

// Module-scoped cache to avoid global namespace pollution
const inFlightProfileRequests = new Map<string, Promise<SubriteUser | null>>();

export async function getProfileDataWithRetry(
  { accessToken, accessTokenExpires }: { accessToken: string; accessTokenExpires: number },
  max = 2,
  retryDelayInSec = 1,
): Promise<SubriteUser | null> {
  // Coalesce concurrent profile fetches by access token within this process
  // Avoids duplicate calls when multiple components/pages request session simultaneously
  const inFlightKey = createHash('sha256').update(accessToken).digest('hex');

  // Validate inputs using tokenUtils
  const validation = validateTokenStructure({
    accessToken,
    refreshToken: 'dummy',
    accessTokenExpires,
  });
  if (!validation.valid) {
    logger.warn('Invalid token data provided to getProfileDataWithRetry:', validation.error);
    return null;
  }

  // Don't attempt if token is already expired
  if (isTokenExpired(accessTokenExpires, 0)) {
    logger.warn('Token is already expired, skipping profile fetch');
    return null;
  }

  let retries = 0;
  let lastError: Error | null = null;

  while (retries < max) {
    try {
      if (inFlightProfileRequests.has(inFlightKey)) {
        return await inFlightProfileRequests.get(inFlightKey)!;
      }
      const promise = getProfileData(accessToken);
      inFlightProfileRequests.set(inFlightKey, promise);
      const member = await promise;
      inFlightProfileRequests.delete(inFlightKey);
      return member;
    } catch (err) {
      inFlightProfileRequests.delete(inFlightKey);
      const authError = AuthErrorHandler.handle(err, {
        action: 'profileRetryAttempt',
      });
      lastError = authError;

      // Don't retry on authentication errors
      if (AuthErrorHandler.requiresUserAction(authError)) {
        logger.error('Profile fetch failed with auth error, not retrying:', authError.message);
        return null;
      }

      retries++;
      if (retries < max) {
        logger.warn(
          `Profile fetch attempt ${retries} failed, retrying after ${retryDelayInSec} seconds`,
        );
        await new Promise((resolve) => setTimeout(resolve, 1000 * retryDelayInSec));
      }
    }
  }

  logger.error(`Failed to fetch profile after ${max} attempts:`, lastError?.message);
  return null;
}
