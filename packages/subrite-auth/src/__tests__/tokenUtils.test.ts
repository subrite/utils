import { describe, it, expect, beforeEach } from '@jest/globals';
import {
  isTokenExpired,
  validateTokenStructure,
  getTokenTimeRemaining,
  formatAuthError,
  canAttemptRefresh,
} from '../lib/tokenUtils';

describe('Token Utils', () => {
  const mockNow = 1234567890000; // Fixed timestamp for testing

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(mockNow);
  });

  describe('isTokenExpired', () => {
    it('should return false for tokens that are not expired', () => {
      const futureTimestamp = mockNow + 60 * 60 * 1000; // 1 hour in future
      expect(isTokenExpired(futureTimestamp)).toBe(false);
    });

    it('should return true for tokens that are expired', () => {
      const pastTimestamp = mockNow - 60 * 60 * 1000; // 1 hour in past
      expect(isTokenExpired(pastTimestamp)).toBe(true);
    });

    it('should use buffer time to determine expiry', () => {
      const nearFutureTimestamp = mockNow + 3 * 60 * 1000; // 3 minutes in future

      // With default 5-minute buffer, should be considered expired
      expect(isTokenExpired(nearFutureTimestamp)).toBe(true);

      // With 2-minute buffer, should not be expired
      expect(isTokenExpired(nearFutureTimestamp, 2)).toBe(false);
    });

    it('should handle custom buffer minutes', () => {
      const timestamp = mockNow + 10 * 60 * 1000; // 10 minutes in future

      expect(isTokenExpired(timestamp, 5)).toBe(false); // 5-minute buffer
      expect(isTokenExpired(timestamp, 15)).toBe(true); // 15-minute buffer
    });

    it('should handle edge cases', () => {
      expect(isTokenExpired(mockNow)).toBe(true); // Exactly now (with 5min buffer)
      expect(isTokenExpired(mockNow, 0)).toBe(false); // Exactly now with no buffer
    });
  });

  describe('validateTokenStructure', () => {
    it('should validate a correct token structure', () => {
      const validToken = {
        accessToken: 'valid-access-token',
        refreshToken: 'valid-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      };

      const result = validateTokenStructure(validToken);
      expect(result).toEqual({ valid: true });
    });

    it('should reject token with missing access token', () => {
      const invalidToken = {
        refreshToken: 'valid-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      };

      const result = validateTokenStructure(invalidToken);
      expect(result).toEqual({
        valid: false,
        error: 'Invalid or missing access token',
      });
    });

    it('should reject token with empty access token', () => {
      const invalidToken = {
        accessToken: '',
        refreshToken: 'valid-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      };

      const result = validateTokenStructure(invalidToken);
      expect(result).toEqual({
        valid: false,
        error: 'Invalid or missing access token',
      });
    });

    it('should reject token with whitespace-only access token', () => {
      const invalidToken = {
        accessToken: '   ',
        refreshToken: 'valid-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      };

      const result = validateTokenStructure(invalidToken);
      expect(result).toEqual({
        valid: false,
        error: 'Invalid or missing access token',
      });
    });

    it('should reject token with missing refresh token', () => {
      const invalidToken = {
        accessToken: 'valid-access-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      };

      const result = validateTokenStructure(invalidToken);
      expect(result).toEqual({
        valid: false,
        error: 'Invalid or missing refresh token',
      });
    });

    it('should reject token with invalid expiry timestamp', () => {
      const invalidToken = {
        accessToken: 'valid-access-token',
        refreshToken: 'valid-refresh-token',
        accessTokenExpires: 'not-a-number' as any,
      };

      const result = validateTokenStructure(invalidToken);
      expect(result).toEqual({
        valid: false,
        error: 'Invalid or missing token expiry',
      });
    });

    it('should reject token with unrealistic expiry timestamp', () => {
      const twoYearsInFuture = mockNow + 2 * 365 * 24 * 60 * 60 * 1000;
      const invalidToken = {
        accessToken: 'valid-access-token',
        refreshToken: 'valid-refresh-token',
        accessTokenExpires: twoYearsInFuture,
      };

      const result = validateTokenStructure(invalidToken);
      expect(result).toEqual({
        valid: false,
        error: 'Token expiry timestamp is unrealistic (expected 4-hour Subrite tokens)',
      });
    });

    it('should reject token with expiry too far in the past', () => {
      const twoYearsInPast = mockNow - 2 * 365 * 24 * 60 * 60 * 1000;
      const invalidToken = {
        accessToken: 'valid-access-token',
        refreshToken: 'valid-refresh-token',
        accessTokenExpires: twoYearsInPast,
      };

      const result = validateTokenStructure(invalidToken);
      expect(result).toEqual({
        valid: false,
        error: 'Token expiry timestamp is unrealistic (expected 4-hour Subrite tokens)',
      });
    });

    it('should handle non-finite number for expiry', () => {
      const invalidToken = {
        accessToken: 'valid-access-token',
        refreshToken: 'valid-refresh-token',
        accessTokenExpires: Infinity,
      };

      const result = validateTokenStructure(invalidToken);
      expect(result).toEqual({
        valid: false,
        error: 'Invalid or missing token expiry',
      });
    });
  });

  describe('getTokenTimeRemaining', () => {
    it('should calculate remaining time correctly', () => {
      const oneHourFromNow = mockNow + 60 * 60 * 1000;

      const result = getTokenTimeRemaining(oneHourFromNow);

      expect(result).toEqual({
        milliseconds: 60 * 60 * 1000,
        seconds: 60 * 60,
        minutes: 60,
        hours: 1,
        isExpired: false,
      });
    });

    it('should handle expired tokens', () => {
      const oneHourAgo = mockNow - 60 * 60 * 1000;

      const result = getTokenTimeRemaining(oneHourAgo);

      expect(result).toEqual({
        milliseconds: 0,
        seconds: 0,
        minutes: 0,
        hours: 0,
        isExpired: true,
      });
    });

    it('should handle tokens expiring very soon', () => {
      const thirtySecondsFromNow = mockNow + 30 * 1000;

      const result = getTokenTimeRemaining(thirtySecondsFromNow);

      expect(result).toEqual({
        milliseconds: 30 * 1000,
        seconds: 30,
        minutes: 0,
        hours: 0,
        isExpired: false,
      });
    });

    it('should handle fractional time units', () => {
      const ninetySecondsFromNow = mockNow + 90 * 1000;

      const result = getTokenTimeRemaining(ninetySecondsFromNow);

      expect(result).toEqual({
        milliseconds: 90 * 1000,
        seconds: 90,
        minutes: 1, // Math.floor(90/60) = 1
        hours: 0,
        isExpired: false,
      });
    });
  });

  describe('formatAuthError', () => {
    it('should format Error objects correctly', () => {
      const error = new Error('Authentication failed with token Bearer abc123xyz');
      const context = 'tokenRefresh';

      const result = formatAuthError(error, context);

      expect(result).toBe('[tokenRefresh] Authentication failed with token Bearer [REDACTED]');
    });

    it('should redact multiple Bearer tokens', () => {
      const error = new Error('Failed: Bearer token1 and Bearer token2');
      const context = 'multipleTokens';

      const result = formatAuthError(error, context);

      expect(result).toBe('[multipleTokens] Failed: Bearer [REDACTED] and Bearer [REDACTED]');
    });

    it('should handle non-Error objects', () => {
      const error = 'Plain string error';
      const context = 'stringError';

      const result = formatAuthError(error, context);

      expect(result).toBe('[stringError] Unknown error occurred');
    });

    it('should handle null/undefined errors', () => {
      const context = 'nullError';

      expect(formatAuthError(null, context)).toBe('[nullError] Unknown error occurred');
      expect(formatAuthError(undefined, context)).toBe('[nullError] Unknown error occurred');
    });

    it('should handle errors without Bearer tokens', () => {
      const error = new Error('Simple error message');
      const context = 'simpleError';

      const result = formatAuthError(error, context);

      expect(result).toBe('[simpleError] Simple error message');
    });

    it('should be case insensitive for Bearer token redaction', () => {
      const error = new Error('Failed with bearer token123 and BEARER xyz789');
      const context = 'caseTest';

      const result = formatAuthError(error, context);

      expect(result).toBe('[caseTest] Failed with Bearer [REDACTED] and Bearer [REDACTED]');
    });
  });

  describe('canAttemptRefresh', () => {
    it('should allow refresh when no cooldown is set', () => {
      expect(canAttemptRefresh()).toBe(true);
      expect(canAttemptRefresh(undefined)).toBe(true);
      expect(canAttemptRefresh(null as any)).toBe(true);
    });

    it('should allow refresh when cooldown has expired', () => {
      const pastCooldown = mockNow - 10000; // 10 seconds ago
      expect(canAttemptRefresh(pastCooldown)).toBe(true);
    });

    it('should prevent refresh when still in cooldown', () => {
      const futureCooldown = mockNow + 10000; // 10 seconds in future
      expect(canAttemptRefresh(futureCooldown)).toBe(false);
    });

    it('should handle edge case of exact cooldown time', () => {
      expect(canAttemptRefresh(mockNow)).toBe(true);
    });

    it('should handle invalid cooldown values', () => {
      expect(canAttemptRefresh('invalid' as any)).toBe(true);
      expect(canAttemptRefresh(NaN)).toBe(true);
      expect(canAttemptRefresh(Infinity)).toBe(false);
      expect(canAttemptRefresh(-Infinity)).toBe(true);
    });
  });

  describe('Edge cases and error conditions', () => {
    it('should handle validateTokenStructure with partial tokens', () => {
      const partialToken = {
        accessToken: 'valid-token',
        // Missing other properties
      };

      const result = validateTokenStructure(partialToken);
      expect(result.valid).toBe(false);
      expect(result.error).toBeTruthy();
    });

    it('should handle getTokenTimeRemaining with invalid timestamps', () => {
      const result = getTokenTimeRemaining(NaN);

      expect(result.isExpired).toBe(true);
      expect(result.milliseconds).toBe(0);
    });

    it('should handle isTokenExpired with invalid inputs', () => {
      expect(isTokenExpired(NaN)).toBe(true);
      expect(isTokenExpired(Infinity)).toBe(false);
      expect(isTokenExpired(-Infinity)).toBe(true);
    });
  });
});
