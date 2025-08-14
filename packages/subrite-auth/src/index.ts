export { getServerAuth } from './lib/getServerAuth';
export { getAuthConfig } from './lib/getAuthConfig';
export { getProfileDataWithRetry, getProfileData } from './lib/getProfile';
export { getChannels } from './util/getChannels';

// Utilities
export {
  isTokenExpired,
  validateTokenStructure,
  getTokenTimeRemaining,
  formatAuthError,
  canAttemptRefresh,
} from './lib/tokenUtils';
export { AuthErrorHandler } from './lib/errorHandler';
export { logger } from './lib/logger';
export {
  getConfig,
  getSubriteOAuthConfig,
  getApiUrl,
  isDebugMode,
  isProduction,
  clearConfigCache,
} from './lib/config';

// Types
export type { SubriteUser, AuthErrorCode, SubriteJWT } from './types';
export { AuthError } from './types';
export type { RefreshTokenResult } from './lib/getRefreshToken';
export type { AuthConfig } from './lib/config';
export type { Session } from 'next-auth';
export type { JWT } from 'next-auth/jwt';
