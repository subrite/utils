import type { JWT } from 'next-auth/jwt';
import { logger } from './logger';

export type TokenFormat = 'legacy' | 'new' | 'invalid' | 'empty';

export interface TokenFormatInfo {
  format: TokenFormat;
  version?: number;
  hasLegacyData: boolean;
  hasUserData: boolean;
  timestampFormat?: 'seconds' | 'milliseconds' | 'invalid';
  issues: string[];
}

/**
 * Detect the format of a JWT token and identify potential issues
 */
export function detectTokenFormat(token: JWT): TokenFormatInfo {
  const issues: string[] = [];

  // Check for empty token
  if (!token || typeof token !== 'object') {
    return {
      format: 'empty',
      hasLegacyData: false,
      hasUserData: false,
      issues: ['Token is null or not an object'],
    };
  }

  const hasLegacyData = !!(token as any).data;
  const hasUserData = !!(token as any).user;
  const tokenVersion = (token as any).user?.tokenVersion;

  // Analyze timestamp format
  let timestampFormat: 'seconds' | 'milliseconds' | 'invalid' | undefined;
  let accessTokenExpires: number | undefined;

  if (hasLegacyData) {
    accessTokenExpires = (token as any).data?.accessTokenExpires;
  } else if (hasUserData) {
    accessTokenExpires = (token as any).user?.accessTokenExpires;
  }

  if (typeof accessTokenExpires === 'number') {
    const now = Date.now();
    const nowSeconds = Math.floor(now / 1000);

    // Check if timestamp is in a reasonable range for seconds (after 2000, before 2100)
    // Unix timestamp for Jan 1, 2000: 946684800
    // Unix timestamp for Jan 1, 2100: 4102444800
    
    // First check if it's definitely milliseconds (too large to be seconds)
    if (accessTokenExpires > 4102444800) {
      // Must be milliseconds (or invalid if too large)
      if (accessTokenExpires <= 4102444800000) {
        timestampFormat = 'milliseconds';
      } else {
        timestampFormat = 'invalid';
        issues.push(`Access token expiry timestamp appears invalid: ${accessTokenExpires}`);
      }
    } else if (accessTokenExpires >= 946684800) {
      // Could be seconds - this is the expected format for legacy tokens
      timestampFormat = 'seconds';
    } else {
      // Too small to be a valid timestamp
      timestampFormat = 'invalid';
      issues.push(`Access token expiry timestamp appears invalid: ${accessTokenExpires}`);
    }
  }

  // Determine format
  let format: TokenFormat;

  if (hasLegacyData && !hasUserData) {
    format = 'legacy';
    // Legacy tokens can have either format due to migration issues
    // Just log it as informational, not an error
    if (timestampFormat === 'milliseconds') {
      issues.push('Legacy token has timestamp in milliseconds (expected seconds) - will handle appropriately');
    }
  } else if (!hasLegacyData && hasUserData) {
    if (tokenVersion === 1) {
      format = 'new';
      if (timestampFormat === 'seconds') {
        issues.push('New token has timestamp in seconds (expected milliseconds)');
      }
    } else {
      format = 'invalid';
      issues.push(`New token format but missing or invalid tokenVersion: ${tokenVersion}`);
    }
  } else if (hasLegacyData && hasUserData) {
    format = 'invalid';
    issues.push('Token has both legacy data and user data (conflicting formats)');
  } else {
    format = 'empty';
    issues.push('Token has no legacy data or user data');
  }

  return {
    format,
    version: tokenVersion,
    hasLegacyData,
    hasUserData,
    timestampFormat,
    issues,
  };
}

/**
 * Validate a token's format and log any issues
 */
export function validateTokenFormat(token: JWT, context: string): boolean {
  const info = detectTokenFormat(token);

  if (info.issues.length > 0) {
    logger.warn(`Token format issues in ${context}:`, {
      format: info.format,
      version: info.version,
      timestampFormat: info.timestampFormat,
      issues: info.issues,
    });

    // Only consider it invalid if format is 'invalid'
    return info.format !== 'invalid';
  }

  logger.debug(`Token format validated in ${context}:`, {
    format: info.format,
    version: info.version,
    timestampFormat: info.timestampFormat,
  });

  return true;
}

/**
 * Check if a token needs migration from legacy to new format
 */
export function needsLegacyMigration(token: JWT): boolean {
  const info = detectTokenFormat(token);
  return info.format === 'legacy' && info.hasLegacyData;
}

/**
 * Validate that a migrated token is in the correct new format
 */
export function validateMigratedToken(token: JWT): boolean {
  const info = detectTokenFormat(token);

  if (info.format !== 'new') {
    logger.error('Token migration failed: result is not in new format', {
      format: info.format,
      issues: info.issues,
    });
    return false;
  }

  if (info.timestampFormat !== 'milliseconds') {
    logger.error('Token migration failed: timestamp not converted to milliseconds', {
      timestampFormat: info.timestampFormat,
      issues: info.issues,
    });
    return false;
  }

  return true;
}
