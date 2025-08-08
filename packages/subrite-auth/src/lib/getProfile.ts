import { SubriteUser } from '../types';
import { getSubriteAPIUrl } from './getSubriteConfig';
import { createHash } from 'crypto';

const authDebug = process.env?.AUTH_DEBUG === 'true';
const revalidateTime = process.env?.SUBRITE_PROFILE_INFO_REVALIDATE;

export async function getProfileData(accessToken: string) {
  if (!accessToken) {
    throw new Error('Access token is missing');
  }

  const revalidate = revalidateTime ? Number(revalidateTime) : 60;

  const result = await fetch(getSubriteAPIUrl('/api/v1/members/profile/info-with-content-access'), {
    next: {
      revalidate,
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

  const resultJson: SubriteUser = await result.json();

  if (authDebug) {
    console.log(resultJson);
  }

  if (!result.ok) {
    // Don't log potentially sensitive response data
    console.error('Error fetching member data', result.status);
    throw new Error(`Failed to fetch member data: ${result.status}`);
  }

  return resultJson;
}

export async function getProfileDataWithRetry(
  { accessToken, accessTokenExpires }: { accessToken: string; accessTokenExpires: number },
  max = 2,
  retryDelayInSec = 1,
) {
  if (!accessToken || !accessTokenExpires || accessTokenExpires < Date.now()) {
    return null;
  }
  let retries = 0;
  let member;
  while (retries < max) {
    try {
      member = await getProfileData(accessToken);
      break;
    } catch (err) {
      console.error(`session callback error, retrying after ${retryDelayInSec} seconds`, err);
      await new Promise((resolve) => setTimeout(resolve, 1000 * retryDelayInSec));
      retries++;
    }
  }
  if (!member) {
    return null;
  }
  return member;
}
