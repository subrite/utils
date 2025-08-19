import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import {
  getConfig,
  getSubriteOAuthConfig,
  getApiUrl,
  isDebugMode,
  isProduction,
  clearConfigCache,
  type AuthConfig,
} from '../lib/config';

describe('Config Utility', () => {
  beforeEach(() => {
    clearConfigCache();
  });

  describe('getConfig', () => {
    it('should load valid configuration with all required env vars', () => {
      setValidTestEnv();

      const config = getConfig();

      expect(config).toMatchObject({
        subriteClientId: 'test-client-id',
        subriteClientSecret: 'test-client-secret',
        subriteUrl: 'https://test.subrite.com',
        subriteApiUrl: 'https://api.test.subrite.com',
        sessionUpdateAge: 7200, // 2 hours default (updated)
        sessionMaxAge: 604800, // 7 days default (updated)
        jwtMaxAge: 691200, // 8 days default (updated)
        refreshFailThreshold: 2,
        refreshFailWindowMs: 300000, // 5 minutes default (updated)
        refreshFailureCooldownMs: 15000, // 15 seconds default (updated)
        refreshAheadMinutes: 15, // 15 minutes default (updated)
        profileInfoRevalidate: 60,
        authDebug: false,
        authLogErrors: true,
        authLogLevel: 'error',
        nodeEnv: 'development',
        useSecureCookies: false,
      });
    });

    it('should throw error when required env vars are missing', () => {
      expect(() => getConfig()).toThrow(
        'NEXT_PUBLIC_SUBRITE_CLIENT_ID is required but not set or empty',
      );
    });

    it('should throw error for invalid URLs', () => {
      process.env.NEXT_PUBLIC_SUBRITE_CLIENT_ID = 'test-client-id';
      process.env.SUBRITE_CLIENT_SECRET = 'test-client-secret';
      process.env.NEXT_PUBLIC_SUBRITE_URL = 'invalid-url';
      process.env.SUBRITE_API_URL = 'https://api.test.subrite.com';

      expect(() => getConfig()).toThrow('NEXT_PUBLIC_SUBRITE_URL is not a valid URL');
    });

    it('should cache configuration after first load', () => {
      setValidTestEnv();

      const config1 = getConfig();
      const config2 = getConfig();

      expect(config1).toBe(config2); // Same object reference
    });

    it('should use custom numeric environment variables', () => {
      setValidTestEnv();
      process.env.AUTH_SESSION_UPDATE_AGE = '7200'; // 2 hours
      process.env.AUTH_SESSION_MAX_AGE = '604800'; // 7 days
      process.env.AUTH_JWT_MAX_AGE = '43200'; // 12 hours
      process.env.SUBRITE_REFRESH_AHEAD_MINUTES = '5';

      const config = getConfig();

      expect(config.sessionUpdateAge).toBe(7200);
      expect(config.sessionMaxAge).toBe(604800);
      expect(config.jwtMaxAge).toBe(691200);
      expect(config.refreshAheadMinutes).toBe(5);
    });

    it('should validate numeric ranges and use defaults for invalid values', () => {
      setValidTestEnv();
      process.env.AUTH_SESSION_UPDATE_AGE = '30'; // Below minimum of 60
      process.env.AUTH_REFRESH_FAIL_THRESHOLD = '15'; // Above maximum of 10
      process.env.SUBRITE_REFRESH_AHEAD_MINUTES = '0'; // Below minimum of 1

      const config = getConfig();

      expect(config.sessionUpdateAge).toBe(7200); // Default (updated)
      expect(config.refreshFailThreshold).toBe(2); // Default
      expect(config.refreshAheadMinutes).toBe(15); // Default (updated)
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('AUTH_SESSION_UPDATE_AGE value 30 is below minimum 900'),
      );
    });

    it('should parse boolean environment variables correctly', () => {
      setValidTestEnv();
      process.env.AUTH_DEBUG = 'true';
      process.env.AUTH_LOG_ERRORS = 'false';

      const config = getConfig();

      expect(config.authDebug).toBe(true);
      expect(config.authLogErrors).toBe(false);
    });

    it('should handle various boolean formats', () => {
      setValidTestEnv();

      // Test 'true' variations
      process.env.AUTH_DEBUG = '1';
      clearConfigCache();
      expect(getConfig().authDebug).toBe(true);

      // Test 'false' variations
      process.env.AUTH_DEBUG = '0';
      clearConfigCache();
      expect(getConfig().authDebug).toBe(false);

      // Test invalid boolean with warning
      process.env.AUTH_DEBUG = 'maybe';
      clearConfigCache();
      expect(getConfig().authDebug).toBe(false); // Default
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Invalid boolean for AUTH_DEBUG'),
      );
    });

    it('should parse log level correctly', () => {
      setValidTestEnv();

      process.env.AUTH_LOG_LEVEL = 'debug';
      clearConfigCache();
      expect(getConfig().authLogLevel).toBe('debug');

      process.env.AUTH_LOG_LEVEL = 'info';
      clearConfigCache();
      expect(getConfig().authLogLevel).toBe('info');

      process.env.AUTH_LOG_LEVEL = 'warn';
      clearConfigCache();
      expect(getConfig().authLogLevel).toBe('warn');

      // Invalid log level should default to 'error'
      process.env.AUTH_LOG_LEVEL = 'verbose';
      clearConfigCache();
      expect(getConfig().authLogLevel).toBe('error');
      expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('Invalid log level'));
    });

    it('should set useSecureCookies based on NODE_ENV', () => {
      setValidTestEnv();

      (process.env as any).NODE_ENV = 'production';
      clearConfigCache();
      expect(getConfig().useSecureCookies).toBe(true);

      (process.env as any).NODE_ENV = 'development';
      clearConfigCache();
      expect(getConfig().useSecureCookies).toBe(false);
    });
  });

  describe('clearConfigCache', () => {
    it('should clear cached configuration', () => {
      setValidTestEnv();

      const config1 = getConfig();
      clearConfigCache();

      process.env.AUTH_DEBUG = 'true';
      const config2 = getConfig();

      expect(config1.authDebug).toBe(false);
      expect(config2.authDebug).toBe(true);
    });
  });

  describe('getSubriteOAuthConfig', () => {
    it('should return OAuth configuration object', () => {
      setValidTestEnv();

      const oauthConfig = getSubriteOAuthConfig();

      expect(oauthConfig).toEqual({
        clientId: 'test-client-id',
        clientSecret: 'test-client-secret',
        subriteUrl: 'https://test.subrite.com',
      });
    });
  });

  describe('getApiUrl', () => {
    beforeEach(() => {
      setValidTestEnv();
    });

    it('should build API URL with path', () => {
      const url = getApiUrl('/api/v1/members/profile');
      expect(url).toBe('https://api.test.subrite.com/api/v1/members/profile');
    });

    it('should handle path without leading slash', () => {
      const url = getApiUrl('api/v1/members/profile');
      expect(url).toBe('https://api.test.subrite.com/api/v1/members/profile');
    });

    it('should handle base URL with trailing slash', () => {
      process.env.SUBRITE_API_URL = 'https://api.test.subrite.com/';
      clearConfigCache();

      const url = getApiUrl('/api/v1/members/profile');
      expect(url).toBe('https://api.test.subrite.com/api/v1/members/profile');
    });

    it('should handle empty path', () => {
      const url = getApiUrl('');
      expect(url).toBe('https://api.test.subrite.com/');
    });
  });

  describe('isDebugMode', () => {
    it('should return debug mode status', () => {
      setValidTestEnv();
      expect(isDebugMode()).toBe(false);

      process.env.AUTH_DEBUG = 'true';
      clearConfigCache();
      expect(isDebugMode()).toBe(true);
    });
  });

  describe('isProduction', () => {
    it('should return production environment status', () => {
      setValidTestEnv();
      expect(isProduction()).toBe(false);

      (process.env as any).NODE_ENV = 'production';
      clearConfigCache();
      expect(isProduction()).toBe(true);
    });
  });

  describe('Error handling', () => {
    it('should handle missing SUBRITE_CLIENT_SECRET', () => {
      process.env.NEXT_PUBLIC_SUBRITE_CLIENT_ID = 'test-client-id';
      process.env.NEXT_PUBLIC_SUBRITE_URL = 'https://test.subrite.com';
      process.env.SUBRITE_API_URL = 'https://api.test.subrite.com';
      // Missing SUBRITE_CLIENT_SECRET

      expect(() => getConfig()).toThrow('SUBRITE_CLIENT_SECRET is required but not set or empty');
    });

    it('should handle empty string environment variables', () => {
      process.env.NEXT_PUBLIC_SUBRITE_CLIENT_ID = '';
      process.env.SUBRITE_CLIENT_SECRET = 'test-client-secret';
      process.env.NEXT_PUBLIC_SUBRITE_URL = 'https://test.subrite.com';
      process.env.SUBRITE_API_URL = 'https://api.test.subrite.com';

      expect(() => getConfig()).toThrow(
        'NEXT_PUBLIC_SUBRITE_CLIENT_ID is required but not set or empty',
      );
    });

    it('should handle whitespace-only environment variables', () => {
      process.env.NEXT_PUBLIC_SUBRITE_CLIENT_ID = '   ';
      process.env.SUBRITE_CLIENT_SECRET = 'test-client-secret';
      process.env.NEXT_PUBLIC_SUBRITE_URL = 'https://test.subrite.com';
      process.env.SUBRITE_API_URL = 'https://api.test.subrite.com';

      expect(() => getConfig()).toThrow(
        'NEXT_PUBLIC_SUBRITE_CLIENT_ID is required but not set or empty',
      );
    });

    it('should handle non-finite numeric values', () => {
      setValidTestEnv();
      process.env.AUTH_SESSION_UPDATE_AGE = 'invalid';

      const config = getConfig();
      expect(config.sessionUpdateAge).toBe(7200); // Default value (updated)
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Invalid number for AUTH_SESSION_UPDATE_AGE'),
      );
    });
  });

  describe('Type safety', () => {
    it('should return properly typed configuration', () => {
      setValidTestEnv();

      const config: AuthConfig = getConfig();

      // TypeScript compilation ensures these types are correct
      expect(typeof config.subriteClientId).toBe('string');
      expect(typeof config.sessionUpdateAge).toBe('number');
      expect(typeof config.authDebug).toBe('boolean');
      expect(['error', 'warn', 'info', 'debug']).toContain(config.authLogLevel);
    });
  });
});
