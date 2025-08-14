import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { AuthError } from '../types';

describe('Config Utility - edge cases', () => {
  const envBackup = { ...process.env };

  beforeEach(() => {
    jest.resetModules();
    for (const key of Object.keys(process.env)) {
      delete (process.env as any)[key];
    }
    (process.env as any).NEXT_PUBLIC_SUBRITE_CLIENT_ID = 'test-client-id';
    (process.env as any).SUBRITE_CLIENT_SECRET = 'test-client-secret';
    (process.env as any).NEXT_PUBLIC_SUBRITE_URL = 'https://test.subrite.com';
    (process.env as any).SUBRITE_API_URL = 'https://api.test.subrite.com';
  });

  afterEach(() => {
    process.env = { ...envBackup };
    jest.clearAllMocks();
    jest.resetModules();
  });

  it('should throw when SUBRITE_API_URL is invalid', () => {
    (process.env as any).SUBRITE_API_URL = 'invalid-url';

    const { clearConfigCache, getConfig } = require('../lib/config');
    clearConfigCache();

    expect(() => getConfig()).toThrow('SUBRITE_API_URL is not a valid URL');
  });

  it('wraps unknown thrown values via AuthErrorHandler in outer catch', () => {
    // Force the inner validation to produce a thrown non-Error value
    (process.env as any).NEXT_PUBLIC_SUBRITE_URL = 'not-a-url';

    jest.doMock('../lib/errorHandler', () => {
      return {
        AuthErrorHandler: {
          handle: jest
            .fn()
            // First call (inner catch) returns a non-Error to be thrown
            .mockImplementationOnce(() => 'non-error-throw')
            // Second call (outer catch) returns an AuthError instance
            .mockImplementationOnce(
              (err: unknown) => new AuthError('CONFIG_ERROR', 'wrapped-error'),
            ),
        },
      };
    });

    jest.isolateModules(() => {
      const { clearConfigCache, getConfig } = require('../lib/config');
      clearConfigCache();
      try {
        getConfig();
        // Should not reach
        expect(true).toBe(false);
      } catch (e: any) {
        expect(e).toBeInstanceOf(AuthError);
        expect(e.code).toBe('CONFIG_ERROR');
        expect(e.message).toBe('wrapped-error');
      }
    });
  });
});
