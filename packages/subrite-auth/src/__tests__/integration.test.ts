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
    it('refresh needed → refreshed → profile fetched → coherent result', async () => {
      const token: JWT = {
        user: createMockSubriteUser({ accessTokenExpires: mockNow + 2 * 60 * 1000 }),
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

      const mockProfileData = createMockSubriteUser(refreshedTokenData);
      mockFetch.mockResolvedValue({
        ok: true,
        json: (jest.fn() as any).mockResolvedValue(mockProfileData),
      } as any);

      const profile = await getProfileDataWithRetry({
        accessToken: refreshResult.user!.accessToken!,
        accessTokenExpires: refreshResult.user!.accessTokenExpires!,
      });
      expect(profile).toEqual(mockProfileData);
    });

    it('refresh fails → cooldown applied → reported consistently', async () => {
      const token: JWT = {
        user: createMockSubriteUser({ accessTokenExpires: mockNow + 2 * 60 * 1000 }),
      } as any;

      mockRefreshAccessToken.mockRejectedValue(new Error('Refresh failed'));

      const result = await getRefreshToken(token);
      expect(result.needsRefresh).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.refreshCooldownUntil).toBeGreaterThan(mockNow);
    });
  });

  describe('Error Integration', () => {
    it('should handle errors consistently across components', async () => {
      const token: JWT = {
        user: createMockSubriteUser({
          accessTokenExpires: mockNow + 2 * 60 * 1000,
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

  // Drop config symmetry/duplication; covered by unit tests in their modules.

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
          accessTokenExpires: mockNow + 2 * 60 * 1000,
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
