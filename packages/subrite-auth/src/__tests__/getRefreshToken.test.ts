import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { getRefreshToken, type RefreshTokenResult } from '../lib/getRefreshToken';
import { JWT } from 'next-auth/jwt';
import { clearConfigCache } from '../lib/config';

// Mock dependencies
jest.mock('@subrite/next-auth-provider', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    id: 'subrite',
    name: 'Subrite',
    type: 'oauth',
    clientId: 'test-client-id',
    clientSecret: 'test-client-secret',
  })),
  refreshAccessToken: jest.fn(),
}));

jest.mock('../lib/config', () => {
  const actual = jest.requireActual('../lib/config') as any;
  return {
    ...actual,
    getConfig: jest.fn(),
    getSubriteOAuthConfig: jest.fn(),
  };
});

import { refreshAccessToken } from '@subrite/next-auth-provider';
import { getConfig, getSubriteOAuthConfig } from '../lib/config';

const mockRefreshAccessToken = refreshAccessToken as jest.MockedFunction<typeof refreshAccessToken>;
const mockGetConfig = getConfig as jest.MockedFunction<typeof getConfig>;
const mockGetSubriteOAuthConfig = getSubriteOAuthConfig as jest.MockedFunction<
  typeof getSubriteOAuthConfig
>;

describe('getRefreshToken', () => {
  const mockNow = 1234567890000;
  const oneHourFromNow = mockNow + 60 * 60 * 1000;
  const oneHourAgo = mockNow - 60 * 60 * 1000;

  beforeEach(() => {
    jest.clearAllMocks();
    clearConfigCache();
    jest.spyOn(Date, 'now').mockReturnValue(mockNow);

    // Default config mock
    mockGetConfig.mockReturnValue({
      refreshAheadMinutes: 10,
      refreshFailureCooldownMs: 30000,
    } as any);

    // Default OAuth config mock
    mockGetSubriteOAuthConfig.mockReturnValue({
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
      subriteUrl: 'https://test.subrite.com',
    });
  });

  describe('basic functionality', () => {
    it('should return needsRefresh: false when token has no user', async () => {
      const token: JWT = {};

      const result = await getRefreshToken(token);

      expect(result).toEqual({
        needsRefresh: false,
      });
    });

    it('should return error when user token is invalid', async () => {
      const token: JWT = {
        user: {
          accessToken: '', // Invalid - empty
          refreshToken: 'valid-refresh',
          accessTokenExpires: oneHourFromNow,
        } as any,
      };

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.code).toBe('INVALID_TOKEN');
    });

    it('should return needsRefresh: false when token does not need refresh', async () => {
      const token: JWT = {
        user: {
          accessToken: 'valid-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 20 * 60 * 1000, // 20 minutes from now (more than 10 min buffer)
        } as any,
      };

      const result = await getRefreshToken(token);

      expect(result).toEqual({
        needsRefresh: false,
      });
    });

    it('should return needsRefresh: false when in cooldown period', async () => {
      const token: JWT = {
        user: {
          accessToken: 'valid-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000, // 5 minutes (needs refresh)
        } as any,
        refreshCooldownUntil: mockNow + 10000, // 10 seconds in future
      };

      const result = await getRefreshToken(token);

      expect(result).toEqual({
        needsRefresh: false,
      });
    });

    it('should successfully refresh token when needed', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000, // 5 minutes (needs refresh)
        } as any,
      };

      const refreshedTokenData = {
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000, // 1 hour from now
      };

      mockRefreshAccessToken.mockResolvedValue(refreshedTokenData);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(true);
      expect(result.user).toEqual({
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      });
      expect(result.refreshCooldownUntil).toBeUndefined();
      expect(result.error).toBeUndefined();
    });

    it('should handle refresh token failure', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      const refreshError = new Error('Token refresh failed');
      mockRefreshAccessToken.mockRejectedValue(refreshError);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.code).toBe('REFRESH_FAILED');
      expect(result.refreshCooldownUntil).toBe(mockNow + 30000); // 30 second cooldown
    });
  });

  describe('token validation', () => {
    it('should validate token structure before refresh', async () => {
      const token: JWT = {
        user: {
          accessToken: 'valid-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: 'not-a-number' as any,
        } as any,
      };

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error?.code).toBe('INVALID_TOKEN');
    });

    it('should reject invalid refresh token format', async () => {
      const token: JWT = {
        user: {
          accessToken: 'valid-access-token',
          refreshToken: 'invalid!@#$%^refresh*token', // Invalid format with special chars
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error?.code).toBe('INVALID_TOKEN');
      expect(result.error?.message).toContain('invalid format');
    });

    it('should validate rotated refresh token', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      const invalidRefreshResponse = {
        accessToken: 'new-access-token',
        refreshToken: 'invalid!@#$%^new*token', // Invalid format for rotated token
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      };

      mockRefreshAccessToken.mockResolvedValue(invalidRefreshResponse as any);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.refreshCooldownUntil).toBe(mockNow + 30000);
    });
  });

  describe('configuration validation', () => {
    it('should handle invalid OAuth configuration', async () => {
      const token: JWT = {
        user: {
          accessToken: 'valid-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      mockGetSubriteOAuthConfig.mockReturnValue({
        clientId: '', // Invalid - empty
        clientSecret: 'test-secret',
        subriteUrl: 'https://test.subrite.com',
      });

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error?.code).toBe('CONFIG_ERROR');
      expect(result.refreshCooldownUntil).toBe(mockNow + 30000);
    });

    it('should handle missing OAuth configuration properties', async () => {
      const token: JWT = {
        user: {
          accessToken: 'valid-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      mockGetSubriteOAuthConfig.mockReturnValue({
        clientId: 'test-client-id',
        clientSecret: 'test-secret',
        // Missing subriteUrl
      } as any);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error?.code).toBe('CONFIG_ERROR');
    });
  });

  describe('refresh token response validation', () => {
    it('should handle missing access token in response', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      const invalidResponse = {
        // Missing accessToken
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      };

      mockRefreshAccessToken.mockResolvedValue(invalidResponse as any);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.refreshCooldownUntil).toBe(mockNow + 30000);
    });

    it('should handle missing expiry in response', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      const invalidResponse = {
        accessToken: 'new-access-token',
        // Missing accessTokenExpires
      };

      mockRefreshAccessToken.mockResolvedValue(invalidResponse as any);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle invalid expiry timestamp in response', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      const invalidResponse = {
        accessToken: 'new-access-token',
        accessTokenExpires: mockNow - 1000, // In the past
      };

      mockRefreshAccessToken.mockResolvedValue(invalidResponse as any);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle expiry too far in future', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      const invalidResponse = {
        accessToken: 'new-access-token',
        accessTokenExpires: mockNow + 25 * 60 * 60 * 1000, // 25 hours (too far)
      };

      mockRefreshAccessToken.mockResolvedValue(invalidResponse as any);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should preserve original refresh token when new one not provided', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'original-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      const refreshResponse = {
        accessToken: 'new-access-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
        // No refreshToken in response
      } as any;

      mockRefreshAccessToken.mockResolvedValue(refreshResponse);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(true);
      expect(result.user?.refreshToken).toBe('original-refresh-token');
    });

    it('should use new refresh token when provided', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'original-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      const refreshResponse = {
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      };

      mockRefreshAccessToken.mockResolvedValue(refreshResponse);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(true);
      expect(result.user?.refreshToken).toBe('new-refresh-token');
    });
  });

  describe('cooldown management', () => {
    it('should respect existing cooldown period', async () => {
      const token: JWT = {
        user: {
          accessToken: 'valid-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000, // Needs refresh
        } as any,
        refreshCooldownUntil: mockNow + 5000, // 5 seconds in future
      };

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(mockRefreshAccessToken).not.toHaveBeenCalled();
    });

    it('should allow refresh when cooldown has expired', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
        refreshCooldownUntil: mockNow - 1000, // 1 second ago
      };

      const refreshResponse = {
        accessToken: 'new-access-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
        refreshToken: 'new-refresh-token',
      };

      mockRefreshAccessToken.mockResolvedValue(refreshResponse);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(true);
      expect(mockRefreshAccessToken).toHaveBeenCalled();
    });

    it('should clear cooldown on successful refresh', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      const refreshResponse = {
        accessToken: 'new-access-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
        refreshToken: 'new-refresh-token',
      };

      mockRefreshAccessToken.mockResolvedValue(refreshResponse);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(true);
      expect(result.refreshCooldownUntil).toBeUndefined();
    });
  });

  describe('refresh timing', () => {
    it('should use configured refresh ahead minutes', async () => {
      mockGetConfig.mockReturnValue({
        refreshAheadMinutes: 15, // 15 minutes ahead
        refreshFailureCooldownMs: 30000,
      } as any);

      const token: JWT = {
        user: {
          accessToken: 'valid-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 10 * 60 * 1000, // 10 minutes from now
        } as any,
      };

      // Mock successful refresh for this test
      const refreshResponse = {
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      };
      mockRefreshAccessToken.mockResolvedValue(refreshResponse);

      const result = await getRefreshToken(token);

      // Should need refresh because 10 minutes < 15 minutes buffer
      expect(result.needsRefresh).toBe(true);
      expect(mockRefreshAccessToken).toHaveBeenCalled();
      expect(result.user?.accessToken).toBe('new-access-token');
    });
  });

  describe('error context logging', () => {
    it('should include context in error logging', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      const refreshError = new Error('Network timeout');
      mockRefreshAccessToken.mockRejectedValue(refreshError);

      const result = await getRefreshToken(token);

      // Should return error result
      expect(result.needsRefresh).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.code).toBe('NETWORK_ERROR');
    });
  });

  describe('edge cases', () => {
    it('should handle null refresh response', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      mockRefreshAccessToken.mockResolvedValue(null as any);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle undefined refresh response', async () => {
      const token: JWT = {
        user: {
          accessToken: 'old-access-token',
          refreshToken: 'valid-refresh-token',
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        } as any,
      };

      mockRefreshAccessToken.mockResolvedValue(undefined as any);

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error).toBeDefined();
    });
  });
});
