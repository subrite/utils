import { describe, it, expect } from '@jest/globals';
import { AuthErrorHandler } from '../lib/errorHandler';
import { AuthError } from '../types';

describe('AuthErrorHandler', () => {
  describe('handle', () => {
    it('should return AuthError if input is already an AuthError', () => {
      const originalError = new AuthError('INVALID_TOKEN', 'Test error');
      const result = AuthErrorHandler.handle(originalError);

      expect(result).toBe(originalError);
    });

    it('should categorize invalid token errors', () => {
      const error = new Error('invalid token structure');
      const result = AuthErrorHandler.handle(error, { action: 'test' });

      expect(result).toBeInstanceOf(AuthError);
      expect(result.code).toBe('INVALID_TOKEN');
      expect(result.message).toBe('invalid token structure'); // Preserves original validation message
    });

    it('should categorize malformed token errors', () => {
      const error = new Error('malformed token data');
      const result = AuthErrorHandler.handle(error);

      expect(result.code).toBe('INVALID_TOKEN');
    });

    it('should categorize expired token errors', () => {
      const error = new Error('token has expired');
      const result = AuthErrorHandler.handle(error);

      expect(result.code).toBe('EXPIRED_TOKEN');
      expect(result.message).toBe('Your session has expired. Please sign in again.');
    });

    it('should categorize expiry-related errors', () => {
      const error = new Error('expiry timestamp is invalid');
      const result = AuthErrorHandler.handle(error);

      expect(result.code).toBe('EXPIRED_TOKEN');
    });

    it('should categorize refresh errors', () => {
      const error = new Error('failed to refresh token');
      const result = AuthErrorHandler.handle(error);

      expect(result.code).toBe('REFRESH_FAILED');
      expect(result.message).toBe('Failed to refresh your session. Please sign in again.');
    });

    it('should categorize invalid or malformed refresh token errors specifically', () => {
      const invalid = new Error('refresh token invalid');
      const malformed = new Error('refresh token malformed');

      const resInvalid = AuthErrorHandler.handle(invalid);
      const resMalformed = AuthErrorHandler.handle(malformed);

      expect(resInvalid.code).toBe('INVALID_TOKEN');
      expect(resInvalid.message).toBe('Your refresh token is invalid. Please sign in again.');
      expect(resMalformed.code).toBe('INVALID_TOKEN');
      expect(resMalformed.message).toBe('Your refresh token is invalid. Please sign in again.');
    });

    it('should categorize expired refresh token errors specifically', () => {
      const error = new Error('refresh token expired');
      const result = AuthErrorHandler.handle(error);

      expect(result.code).toBe('EXPIRED_TOKEN');
      expect(result.message).toBe('Your refresh token has expired. Please sign in again.');
    });

    it('should categorize rotation-related refresh errors specifically', () => {
      const rotated = new Error('refresh token rotated');
      const rotation = new Error('refresh token rotation failed');

      const resRotated = AuthErrorHandler.handle(rotated);
      const resRotation = AuthErrorHandler.handle(rotation);

      expect(resRotated.code).toBe('REFRESH_FAILED');
      expect(resRotated.message).toBe('Token rotation failed. Please sign in again.');
      expect(resRotation.code).toBe('REFRESH_FAILED');
      expect(resRotation.message).toBe('Token rotation failed. Please sign in again.');
    });

    it('should categorize network errors', () => {
      const networkError = new Error('network timeout occurred');
      const result = AuthErrorHandler.handle(networkError);

      expect(result.code).toBe('NETWORK_ERROR');
      expect(result.message).toBe('Connection error. Please check your internet and try again.');
    });

    it('should categorize fetch errors', () => {
      const fetchError = new Error('fetch failed to connect');
      const result = AuthErrorHandler.handle(fetchError);

      expect(result.code).toBe('NETWORK_ERROR');
    });

    it('should categorize connection errors', () => {
      const connectionError = new Error('connection refused');
      const result = AuthErrorHandler.handle(connectionError);

      expect(result.code).toBe('NETWORK_ERROR');
    });

    it('should categorize config errors', () => {
      const configError = new Error('config variable not set');
      const result = AuthErrorHandler.handle(configError);

      expect(result.code).toBe('CONFIG_ERROR');
      expect(result.message).toBe('config variable not set');
    });

    it('should categorize required but not set errors', () => {
      const envError = new Error('AUTH_URL is required but not set');
      const result = AuthErrorHandler.handle(envError);

      expect(result.code).toBe('CONFIG_ERROR');
    });

    it('should categorize URL validation errors', () => {
      const urlError = new Error('SUBRITE_URL is not a valid URL');
      const result = AuthErrorHandler.handle(urlError);

      expect(result.code).toBe('CONFIG_ERROR');
    });

    it('should handle unknown Error objects', () => {
      const unknownError = new Error('some unexpected error');
      const result = AuthErrorHandler.handle(unknownError);

      expect(result.code).toBe('UNKNOWN_ERROR');
      expect(result.message).toBe('An unexpected error occurred. Please try again.');
    });

    it('should handle non-Error objects', () => {
      const stringError = 'string error';
      const result = AuthErrorHandler.handle(stringError);

      expect(result.code).toBe('UNKNOWN_ERROR');
      expect(result.message).toBe('An unexpected error occurred. Please try again.');
    });

    it('should handle null/undefined errors', () => {
      const nullResult = AuthErrorHandler.handle(null);
      const undefinedResult = AuthErrorHandler.handle(undefined);

      expect(nullResult.code).toBe('UNKNOWN_ERROR');
      expect(undefinedResult.code).toBe('UNKNOWN_ERROR');
    });
  });

  describe('requiresUserAction', () => {
    it('should identify errors requiring user action', () => {
      const invalidError = new AuthError('INVALID_TOKEN', 'Test');
      const expiredError = new AuthError('EXPIRED_TOKEN', 'Test');
      const refreshError = new AuthError('REFRESH_FAILED', 'Test');

      expect(AuthErrorHandler.requiresUserAction(invalidError)).toBe(true);
      expect(AuthErrorHandler.requiresUserAction(expiredError)).toBe(true);
      expect(AuthErrorHandler.requiresUserAction(refreshError)).toBe(true);
    });

    it('should identify errors not requiring user action', () => {
      const networkError = new AuthError('NETWORK_ERROR', 'Test');
      const configError = new AuthError('CONFIG_ERROR', 'Test');
      const unknownError = new AuthError('UNKNOWN_ERROR', 'Test');

      expect(AuthErrorHandler.requiresUserAction(networkError)).toBe(false);
      expect(AuthErrorHandler.requiresUserAction(configError)).toBe(false);
      expect(AuthErrorHandler.requiresUserAction(unknownError)).toBe(false);
    });
  });

  describe('error message patterns', () => {
    it('should handle case-insensitive error matching', () => {
      const upperCaseError = new Error('INVALID TOKEN DETECTED');
      const result = AuthErrorHandler.handle(upperCaseError);

      expect(result.code).toBe('INVALID_TOKEN');
    });

    it('should handle mixed case error messages', () => {
      const mixedCaseError = new Error('Token Has Expired');
      const result = AuthErrorHandler.handle(mixedCaseError);

      expect(result.code).toBe('EXPIRED_TOKEN');
    });

    it('should prioritize more specific matches', () => {
      // Test that 'invalid token' is matched before falling back to 'unknown'
      const specificError = new Error('invalid token with extra text');
      const result = AuthErrorHandler.handle(specificError);

      expect(result.code).toBe('INVALID_TOKEN');
    });
  });

  describe('edge cases', () => {
    it('should handle errors with empty messages', () => {
      const emptyError = new Error('');
      const result = AuthErrorHandler.handle(emptyError);

      expect(result.code).toBe('UNKNOWN_ERROR');
    });

    it('should handle errors with only whitespace messages', () => {
      const whitespaceError = new Error('   ');
      const result = AuthErrorHandler.handle(whitespaceError);

      expect(result.code).toBe('UNKNOWN_ERROR');
    });

    it('should handle complex error objects', () => {
      const complexError = {
        message: 'invalid token',
        stack: 'error stack',
        name: 'CustomError',
      };

      const result = AuthErrorHandler.handle(complexError);
      expect(result.code).toBe('UNKNOWN_ERROR'); // Not an Error instance
    });
  });
});
