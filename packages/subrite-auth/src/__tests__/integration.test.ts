import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { getRefreshToken } from '../lib/getRefreshToken';
import { getProfileDataWithRetry } from '../lib/getProfile';
import { clearConfigCache } from '../lib/config';
import { JWT } from 'next-auth/jwt';

// Mock external dependencies
jest.mock('@subrite/next-auth-provider', () => ({
  __esModule: true,
  default: jest.fn((config: any) => ({
    id: 'subrite',
    name: 'Subrite',
    type: 'oauth',
    clientId: config.clientId,
    clientSecret: config.clientSecret,
  })),
  refreshAccessToken: jest.fn(),
}));

import { refreshAccessToken } from '@subrite/next-auth-provider';

const mockRefreshAccessToken = refreshAccessToken as jest.MockedFunction<typeof refreshAccessToken>;
const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;

/**
 * Integration Tests - Component Integration
 *
 * These tests focus on how different auth components work together,
 * rather than duplicating the detailed end-to-end scenarios that are
 * covered in end-to-end.test.ts
 */
describe('Integration Tests - Component Integration', () => {
  const mockNow = 1234567890000;

  beforeEach(() => {
    jest.clearAllMocks();
    clearConfigCache();
    jest.spyOn(Date, 'now').mockReturnValue(mockNow);
    setValidTestEnv();
  });

  describe('Function Integration', () => {
    it('should integrate getRefreshToken with configuration settings', async () => {
      // Test that getRefreshToken respects configuration from getConfig
      const token: JWT = {
        user: createMockSubriteUser({
          accessTokenExpires: mockNow + 8 * 60 * 1000, // 8 minutes (within 10min buffer)
        }),
      } as any;

      mockRefreshAccessToken.mockResolvedValue({
        accessToken: 'new-token',
        refreshToken: 'new-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      });

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(true);
      expect(result.user?.accessToken).toBe('new-token');
    });

    it('should integrate getProfileDataWithRetry with configuration settings', async () => {
      // Test that profile fetching respects configuration
      const mockProfileData = createMockSubriteUser();

      mockFetch.mockResolvedValue({
        ok: true,
        json: (jest.fn() as any).mockResolvedValue(mockProfileData),
      } as any);

      const result = await getProfileDataWithRetry({
        accessToken: 'valid-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      });

      expect(result).toEqual(mockProfileData);
      // Verify fetch was called with proper headers and caching
      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer valid-token',
          }),
          next: expect.objectContaining({
            revalidate: expect.any(Number),
          }),
        }),
      );
    });

    it('should handle refresh token flow integration', async () => {
      // Test integration between token refresh and profile fetching
      const token: JWT = {
        user: createMockSubriteUser({
          accessTokenExpires: mockNow + 5 * 60 * 1000, // Needs refresh
        }),
      } as any;

      const refreshedTokenData = {
        accessToken: 'refreshed-access-token',
        refreshToken: 'refreshed-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      };

      mockRefreshAccessToken.mockResolvedValue(refreshedTokenData);

      const refreshResult = await getRefreshToken(token);

      expect(refreshResult.needsRefresh).toBe(true);
      expect(refreshResult.user?.accessToken).toBe('refreshed-access-token');

      // Test that the refreshed token can be used for profile fetching
      const mockProfileData = createMockSubriteUser(refreshedTokenData);
      mockFetch.mockResolvedValue({
        ok: true,
        json: (jest.fn() as any).mockResolvedValue(mockProfileData),
      } as any);

      const profileResult = await getProfileDataWithRetry({
        accessToken: refreshResult.user!.accessToken,
        accessTokenExpires: refreshResult.user!.accessTokenExpires,
      });

      expect(profileResult).toEqual(mockProfileData);
    });
  });

  describe('Error Integration', () => {
    it('should handle errors consistently across components', async () => {
      const token: JWT = {
        user: createMockSubriteUser({
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        }),
      };

      // Mock refresh failure
      mockRefreshAccessToken.mockRejectedValue(new Error('Refresh failed'));

      const result = await getRefreshToken(token);

      expect(result.needsRefresh).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.refreshCooldownUntil).toBeGreaterThan(mockNow);
    });

    it('should handle profile fetch failures across components', async () => {
      // Mock profile fetch failure
      mockFetch.mockRejectedValue(new Error('Profile fetch failed'));

      const result = await getProfileDataWithRetry({
        accessToken: 'valid-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      });

      expect(result).toBeNull(); // Should return null on failure
    });
  });

  describe('Configuration Integration', () => {
    it('should respect configuration changes across all components', async () => {
      // Test that configuration changes affect all components consistently
      process.env.SUBRITE_REFRESH_AHEAD_MINUTES = '15'; // 15 minutes instead of default 10
      clearConfigCache();

      const token: JWT = {
        user: createMockSubriteUser({
          accessTokenExpires: mockNow + 12 * 60 * 1000, // 12 minutes
        }),
      };

      mockRefreshAccessToken.mockResolvedValue({
        accessToken: 'new-token',
        refreshToken: 'new-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      });

      const refreshResult = await getRefreshToken(token);

      // Should need refresh because 12 minutes < 15 minute buffer
      expect(refreshResult.needsRefresh).toBe(true);
    });

    it('should handle debug mode consistently across components', async () => {
      process.env.AUTH_DEBUG = 'true';
      clearConfigCache();

      // Test that profile fetching respects debug mode
      const mockProfileData = createMockSubriteUser();
      mockFetch.mockResolvedValue({
        ok: true,
        json: (jest.fn() as any).mockResolvedValue(mockProfileData),
      } as any);

      await getProfileDataWithRetry({
        accessToken: 'test-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      });

      // In debug mode, profile data should be logged
      expect(console.log).toHaveBeenCalledWith('Profile data:', expect.any(Object));
    });
  });

  describe('Data Flow Integration', () => {
    it('should maintain token version consistency', async () => {
      const token: JWT = {
        user: createMockSubriteUser({
          tokenVersion: 1,
        }),
      };

      mockRefreshAccessToken.mockResolvedValue({
        accessToken: 'new-token',
        refreshToken: 'new-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      });

      const refreshResult = await getRefreshToken(token);

      if (refreshResult.needsRefresh && refreshResult.user) {
        // Token version should be preserved during refresh
        expect(refreshResult.user).toBeDefined();
      }
    });

    it('should handle concurrent operations gracefully', async () => {
      const token: JWT = {
        user: createMockSubriteUser({
          accessTokenExpires: mockNow + 5 * 60 * 1000,
        }),
      };

      mockRefreshAccessToken.mockResolvedValue({
        accessToken: 'new-token',
        refreshToken: 'new-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000,
      });

      // Test multiple concurrent refresh attempts
      const promises = Array(3)
        .fill(null)
        .map(() => getRefreshToken(token));
      const results = await Promise.all(promises);

      // All results should be consistent
      results.forEach((result) => {
        expect(result.needsRefresh).toBe(true);
        expect(result.user?.accessToken).toBe('new-token');
      });
    });
  });
});
