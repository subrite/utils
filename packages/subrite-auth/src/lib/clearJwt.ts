import type { JWT } from 'next-auth/jwt';
import { withFailState } from './jwtFailState';

/**
 * Create a clean JWT that forces re-authentication by clearing user and token fields.
 */
export function clearJwt(baseToken: JWT): JWT {
  const cleanToken = { ...baseToken } as JWT & {
    accessToken?: string;
    refreshToken?: string;
    accessTokenExpires?: number;
  };
  delete (cleanToken as any).user;
  delete cleanToken.accessToken;
  delete cleanToken.refreshToken;
  delete cleanToken.accessTokenExpires;
  return withFailState(cleanToken);
}
