import { AuthError, AuthErrorCode } from '../types';

interface ErrorContext {
  action?: string;
}

/**
 * Simple error handler for authentication-related errors
 */
export class AuthErrorHandler {
  /**
   * Handle and transform errors into AuthError instances
   * @param error - The error to handle
   * @param context - Optional context about where the error occurred
   * @returns AuthError instance with appropriate code and message
   */
  static handle(error: unknown, context?: ErrorContext): AuthError {
    // If already an AuthError, just return it
    if (error instanceof AuthError) {
      return error;
    }

    // Convert to AuthError based on simple patterns
    if (error instanceof Error) {
      const message = error.message.toLowerCase();

      // Handle specific JWT errors first
      if (message.includes('jwt')) {
        // Handle JWT expiration errors - covers multiple patterns
        if (
          message.includes('exp') &&
          (message.includes('claim') || message.includes('timestamp'))
        ) {
          return new AuthError('EXPIRED_TOKEN', 'Your session has expired. Please sign in again.');
        }

        if (message.includes('jwt_session_error')) {
          return new AuthError('INVALID_TOKEN', 'Your session is invalid. Please sign in again.');
        }
      }

      // Prioritize refresh-token specific messages first for clearer UX
      if (message.includes('refresh')) {
        // Handle specific refresh token errors
        // Preserve original validation wording when structure/format is explicitly mentioned
        if (message.includes('format') || message.includes('structure')) {
          return new AuthError('INVALID_TOKEN', error.message);
        }
        if (message.includes('invalid') || message.includes('malformed')) {
          return new AuthError(
            'INVALID_TOKEN',
            'Your refresh token is invalid. Please sign in again.',
          );
        }
        if (message.includes('expired')) {
          return new AuthError(
            'EXPIRED_TOKEN',
            'Your refresh token has expired. Please sign in again.',
          );
        }
        if (message.includes('rotated') || message.includes('rotation')) {
          return new AuthError('REFRESH_FAILED', 'Token rotation failed. Please sign in again.');
        }
        return new AuthError(
          'REFRESH_FAILED',
          'Failed to refresh your session. Please sign in again.',
        );
      }

      if (
        message.includes('token') &&
        (message.includes('invalid') || message.includes('malformed'))
      ) {
        // For validation errors, preserve the original message for debugging
        if (message.includes('format') || message.includes('structure')) {
          return new AuthError('INVALID_TOKEN', error.message);
        }
        return new AuthError('INVALID_TOKEN', 'Your session is invalid. Please sign in again.');
      }

      if (message.includes('expired') || message.includes('expiry')) {
        return new AuthError('EXPIRED_TOKEN', 'Your session has expired. Please sign in again.');
      }

      if (
        message.includes('network') ||
        message.includes('fetch') ||
        message.includes('connection')
      ) {
        return new AuthError(
          'NETWORK_ERROR',
          'Connection error. Please check your internet and try again.',
        );
      }

      if (
        message.includes('config') ||
        message.includes('required but not set') ||
        message.includes('not a valid url')
      ) {
        return new AuthError('CONFIG_ERROR', error.message);
      }
    }

    // Default to unknown error
    return new AuthError('UNKNOWN_ERROR', 'An unexpected error occurred. Please try again.');
  }

  /**
   * Check if error requires user to sign in again
   */
  static requiresUserAction(error: AuthError): boolean {
    return ['INVALID_TOKEN', 'EXPIRED_TOKEN', 'REFRESH_FAILED'].includes(error.code);
  }
}
