import { SubriteUser } from '../types';
import { getApiUrl, getConfig } from './config';
import { createHash } from 'crypto';
import { isTokenExpired, validateTokenStructure } from './tokenUtils';
import { AuthErrorHandler } from './errorHandler';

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
    console.error('Network error while fetching profile:', authError.message);
    throw authError;
  }

  if (!result.ok) {
    // Don't log potentially sensitive response data
    console.error('Error fetching member data:', {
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
    console.error('Failed to parse profile response:', authError.message);
    throw authError;
  }

  if (config.authDebug) {
    // Redact sensitive data before logging
    const { accessToken, refreshToken, ...safeData } = resultJson;
    console.log('Profile data:', safeData.email, safeData.fullName, safeData.id);
  }

  return resultJson;
}

export async function getProfileDataWithRetry(
  { accessToken, accessTokenExpires }: { accessToken: string; accessTokenExpires: number },
  max = 2,
  retryDelayInSec = 1,
): Promise<SubriteUser | null> {
  // Validate inputs using tokenUtils
  const validation = validateTokenStructure({
    accessToken,
    refreshToken: 'dummy',
    accessTokenExpires,
  });
  if (!validation.valid) {
    console.warn('Invalid token data provided to getProfileDataWithRetry:', validation.error);
    return null;
  }

  // Don't attempt if token is already expired
  if (isTokenExpired(accessTokenExpires, 0)) {
    console.warn('Token is already expired, skipping profile fetch');
    return null;
  }

  let retries = 0;
  let lastError: Error | null = null;

  while (retries < max) {
    try {
      const member = await getProfileData(accessToken);
      return member;
    } catch (err) {
      const authError = AuthErrorHandler.handle(err, {
        action: 'profileRetryAttempt',
      });
      lastError = authError;

      // Don't retry on authentication errors
      if (AuthErrorHandler.requiresUserAction(authError)) {
        console.error('Profile fetch failed with auth error, not retrying:', authError.message);
        return null;
      }

      retries++;
      if (retries < max) {
        console.warn(
          `Profile fetch attempt ${retries} failed, retrying after ${retryDelayInSec} seconds`,
        );
        await new Promise((resolve) => setTimeout(resolve, 1000 * retryDelayInSec));
      }
    }
  }

  console.error(`Failed to fetch profile after ${max} attempts:`, lastError?.message);
  return null;
}
