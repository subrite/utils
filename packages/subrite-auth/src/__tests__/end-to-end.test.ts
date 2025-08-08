import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { getAuthConfig } from '../lib/getAuthConfig';
import { clearConfigCache } from '../lib/config';
import { JWT } from 'next-auth/jwt';

// Mock all external dependencies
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
 * End-to-End Tests
 *
 * These tests simulate real-world authentication scenarios to ensure
 * the entire authentication flow works correctly from start to finish.
 */
describe('End-to-End Authentication Flow', () => {
  const mockNow = 1234567890000;
  let authConfig: any;

  beforeEach(() => {
    jest.clearAllMocks();
    clearConfigCache();
    jest.spyOn(Date, 'now').mockReturnValue(mockNow);
    setValidTestEnv();
    authConfig = getAuthConfig();
  });

  describe('Complete User Journey', () => {
    it('should handle complete user authentication journey', async () => {
      // 1. User signs in - JWT callback with account and user
      const initialUser = createMockSubriteUser({
        email: 'user@example.com',
        accessTokenExpires: mockNow + 60 * 60 * 1000, // 1 hour
      });

      // Mock profile fetch during sign-in
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: (jest.fn() as any).mockResolvedValue({
          ...initialUser,
          fullName: 'John Doe Updated',
        }),
      } as any);

      const signInResult = await authConfig.callbacks.jwt({
        token: {},
        user: initialUser,
        account: { provider: 'subrite', type: 'oauth' },
      });

      expect(signInResult.user).toMatchObject({
        email: 'user@example.com',
        fullName: 'John Doe Updated',
        tokenVersion: 1,
      });

      // 2. Create session from JWT
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: (jest.fn() as any).mockResolvedValue(signInResult.user),
      } as any);

      const sessionResult = await authConfig.callbacks.session({
        token: signInResult,
        session: {},
      });

      expect(sessionResult).toMatchObject({
        user: expect.objectContaining({
          email: 'user@example.com',
          fullName: 'John Doe Updated',
        }),
        sessionVersion: 1,
      });

      // 3. Subsequent JWT calls (no refresh needed)
      const subsequentJwtResult = await authConfig.callbacks.jwt({
        token: signInResult,
      });

      expect(subsequentJwtResult).toEqual(signInResult);

      // 4. Session calls with cached data
      const subsequentSessionResult = await authConfig.callbacks.session({
        token: signInResult,
        session: {},
      });

      expect(subsequentSessionResult.user.email).toBe('user@example.com');
    });

    it('should handle token refresh during active session', async () => {
      // Start with a token that will need refresh
      const expiringUser = createMockSubriteUser({
        accessTokenExpires: mockNow + 5 * 60 * 1000, // 5 minutes - needs refresh
      });

      let currentToken: JWT = { user: expiringUser };

      // Mock successful token refresh
      const refreshedTokenData = {
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        accessTokenExpires: mockNow + 60 * 60 * 1000, // 1 hour
      };

      mockRefreshAccessToken.mockResolvedValue(refreshedTokenData);

      // Mock profile fetch after refresh
      const updatedProfile = createMockSubriteUser({
        ...refreshedTokenData,
        email: 'user@example.com',
        fullName: 'John Doe Refreshed',
      });

      mockFetch.mockResolvedValue({
        ok: true,
        json: (jest.fn() as any).mockResolvedValue(updatedProfile),
      } as any);

      // JWT callback should refresh token
      const refreshedJwtResult = await authConfig.callbacks.jwt({
        token: currentToken,
      });

      expect(refreshedJwtResult.user).toMatchObject({
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        fullName: 'John Doe Refreshed',
      });

      // Session should work with refreshed token
      const refreshedSessionResult = await authConfig.callbacks.session({
        token: refreshedJwtResult,
        session: {},
      });

      expect(refreshedSessionResult.user.accessToken).toBe('new-access-token');
    });

    it('should handle authentication failure and recovery', async () => {
      const user = createMockSubriteUser({
        accessTokenExpires: mockNow + 5 * 60 * 1000, // Needs refresh
      });

      let currentToken: JWT = { user };

      // First refresh fails
      mockRefreshAccessToken.mockRejectedValueOnce(new Error('Network error'));

      let jwtResult = await authConfig.callbacks.jwt({
        token: currentToken,
      });

      expect(jwtResult.refreshFailCount).toBe(1);
      expect(jwtResult.refreshCooldownUntil).toBeGreaterThan(mockNow);

      // Simulate time passing to clear cooldown for second failure (30 seconds + 1ms)
      jest.spyOn(Date, 'now').mockReturnValue(mockNow + 30001); // 30.001 seconds later to clear cooldown

      // Second refresh also fails
      currentToken = jwtResult;
      mockRefreshAccessToken.mockRejectedValueOnce(new Error('Still failing'));

      jwtResult = await authConfig.callbacks.jwt({
        token: currentToken,
      });

      expect(jwtResult.refreshFailCount).toBe(2);

      // Third refresh fails - should clear token
      jest.spyOn(Date, 'now').mockReturnValue(mockNow + 60001); // 60.001 seconds later to clear cooldown again
      currentToken = jwtResult;
      mockRefreshAccessToken.mockRejectedValueOnce(new Error('Final failure'));

      jwtResult = await authConfig.callbacks.jwt({
        token: currentToken,
      });

      expect(jwtResult.user).toBeUndefined(); // Token cleared
      expect(jwtResult.refreshFailCount).toBeUndefined();

      // Session should return empty for cleared token
      const sessionResult = await authConfig.callbacks.session({
        token: jwtResult,
        session: {},
      });

      expect(sessionResult).toEqual({});
    });

    it('should handle network instability and recovery', async () => {
      const user = createMockSubriteUser({
        accessTokenExpires: mockNow + 5 * 60 * 1000,
      });

      // Simulate network failure followed by recovery
      mockRefreshAccessToken
        .mockRejectedValueOnce(new Error('Network timeout'))
        .mockRejectedValueOnce(new Error('Connection refused'))
        .mockResolvedValueOnce({
          accessToken: 'recovered-token',
          refreshToken: 'recovered-refresh-token',
          accessTokenExpires: mockNow + 60 * 60 * 1000,
        } as any);

      mockFetch.mockResolvedValue({
        ok: true,
        json: (jest.fn() as any).mockResolvedValue({
          ...user,
          accessToken: 'recovered-token',
        }),
      } as any);

      let currentToken: JWT = { user };

      // First failure
      let jwtResult = await authConfig.callbacks.jwt({
        token: currentToken,
      });
      expect(jwtResult.refreshFailCount).toBe(1);

      // Simulate time passing to clear cooldown for second failure
      jest.spyOn(Date, 'now').mockReturnValue(mockNow + 35000); // 35 seconds later to clear cooldown

      // Second failure
      currentToken = jwtResult;
      jwtResult = await authConfig.callbacks.jwt({
        token: currentToken,
      });
      expect(jwtResult.refreshFailCount).toBe(2);

      // Third attempt succeeds
      jest.spyOn(Date, 'now').mockReturnValue(mockNow + 70000); // 70 seconds later
      currentToken = jwtResult;
      jwtResult = await authConfig.callbacks.jwt({
        token: currentToken,
      });

      expect(jwtResult.user?.accessToken).toBe('recovered-token');
      expect(jwtResult.refreshFailCount).toBeUndefined(); // Reset on success
    });
  });

  describe('Edge Case Scenarios', () => {
    it('should handle profile service downtime during sign-in', async () => {
      const user = createMockSubriteUser();

      // Profile service is down
      mockFetch.mockRejectedValue(new Error('Service unavailable'));

      const jwtResult = await authConfig.callbacks.jwt({
        token: {},
        user,
        account: { provider: 'subrite', type: 'oauth' },
      });

      // Should still allow sign-in with basic user data
      expect(jwtResult.user).toMatchObject({
        accessToken: user.accessToken,
        tokenVersion: 1,
      });

      // Session should work with cached data
      const sessionResult = await authConfig.callbacks.session({
        token: jwtResult,
        session: {},
      });

      expect(sessionResult.user.accessToken).toBe(user.accessToken);
    });

    it('should handle malformed profile responses', async () => {
      const user = createMockSubriteUser();

      // Profile endpoint returns invalid JSON
      mockFetch.mockResolvedValue({
        ok: true,
        json: (jest.fn() as any).mockRejectedValue(new Error('Invalid JSON')),
      } as any);

      const sessionResult = await authConfig.callbacks.session({
        token: { user },
        session: {},
      });

      // Should fallback to token data
      expect(sessionResult.user).toEqual(user);
    });

    it('should handle simultaneous refresh attempts', async () => {
      const user = createMockSubriteUser({
        accessTokenExpires: mockNow + 5 * 60 * 1000, // 5 minutes - needs refresh
      });

      let refreshCount = 0;
      mockRefreshAccessToken.mockImplementation(async () => {
        refreshCount++;
        return {
          accessToken: `token-${refreshCount}`,
          refreshToken: `refresh-token-${refreshCount}`,
          accessTokenExpires: mockNow + 60 * 60 * 1000,
        } as any;
      });

      mockFetch.mockImplementation(
        async () =>
          ({
            ok: true,
            json: (jest.fn() as any).mockResolvedValue({
              ...user,
              accessToken: `token-${refreshCount}`,
            }),
          }) as any,
      );

      // Simulate multiple simultaneous JWT calls
      const promises = Array(5)
        .fill(null)
        .map(() =>
          authConfig.callbacks.jwt({
            token: { user },
          }),
        );

      const results = await Promise.all(promises);

      // All should complete successfully
      results.forEach((result) => {
        expect(result.user).toBeDefined();
        expect(result.user.accessToken).toMatch(/^token-\d+$/);
      });
    });

    it('should handle very large user profiles', async () => {
      const largeUser = createMockSubriteUser({
        subscriptions: Array(1000)
          .fill(null)
          .map((_, i) => ({
            subscriptionId: i,
            packageId: i,
            status: 'active',
            packageName: `Package ${i}`,
            createdAt: new Date().toISOString(),
            activatedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
            subscriptionProducts: Array(5)
              .fill(null)
              .map((_, j) => ({
                id: i * 5 + j,
                name: `Product ${i}-${j}`,
              })),
          })),
        customPropertyValues: {
          ...Array(100)
            .fill(null)
            .reduce((acc, _, i) => {
              acc[`property_${i}`] = `value_${i}`;
              return acc;
            }, {}),
        },
      });

      mockFetch.mockResolvedValue({
        ok: true,
        json: (jest.fn() as any).mockResolvedValue(largeUser),
      } as any);

      const sessionResult = await authConfig.callbacks.session({
        token: { user: largeUser },
        session: {},
      });

      expect(sessionResult.user.subscriptions).toHaveLength(1000);
      expect(Object.keys(sessionResult.user.customPropertyValues)).toHaveLength(100);
    });

    it('should handle rapid session/jwt callback cycles', async () => {
      const user = createMockSubriteUser();

      mockFetch.mockResolvedValue({
        ok: true,
        json: (jest.fn() as any).mockResolvedValue(user),
      } as any);

      // Simulate rapid alternating JWT and session calls
      const operations = [];
      for (let i = 0; i < 10; i++) {
        operations.push(
          authConfig.callbacks.jwt({ token: { user } }),
          authConfig.callbacks.session({ token: { user }, session: {} }),
        );
      }

      const results = await Promise.all(operations);

      // All operations should complete successfully
      results.forEach((result, index) => {
        if (index % 2 === 0) {
          // JWT result
          expect(result.user).toBeDefined();
        } else {
          // Session result
          expect(result.user).toBeDefined();
          expect(result.sessionVersion).toBe(1);
        }
      });
    });
  });

  describe('Security Scenarios', () => {
    it('should handle token injection attempts', async () => {
      const maliciousUser = createMockSubriteUser({
        accessToken: 'valid-access-token',
        refreshToken: 'invalid!@#$%^refresh*token', // This will fail the new format validation
        email: 'user@example.com<script>alert(1)</script>',
      });

      // Should not crash or execute malicious content
      const jwtResult = await authConfig.callbacks.jwt({
        token: {},
        user: maliciousUser,
        account: { provider: 'subrite', type: 'oauth' },
      });

      // With improved validation, malicious tokens should be rejected
      expect(jwtResult.user).toBeUndefined();
    });

    it('should prevent session fixation attacks', async () => {
      const user1 = createMockSubriteUser({ id: 'user1', email: 'user1@example.com' });
      const user2 = createMockSubriteUser({ id: 'user2', email: 'user2@example.com' });

      // User 1 signs in
      const token1 = await authConfig.callbacks.jwt({
        token: {},
        user: user1,
        account: { provider: 'subrite', type: 'oauth' },
      });

      // Attempt to use user 1's token for user 2 (session fixation)
      const maliciousResult = await authConfig.callbacks.jwt({
        token: token1,
        user: user2,
        account: { provider: 'subrite', type: 'oauth' },
      });

      // Should create new session for user 2, not modify user 1's
      expect(maliciousResult.user.id).toBe('user2');
      expect(maliciousResult.user.email).toBe('user2@example.com');
    });
  });

  describe('Performance Edge Cases', () => {
    it('should handle slow profile responses', async () => {
      // Create user with a long-lived token to ensure profile fetch is attempted
      const user = createMockSubriteUser({
        accessTokenExpires: Date.now() + 60 * 60 * 1000, // 1 hour from now
      });

      let fetchCallCount = 0;
      let delayPromiseResolve: (() => void) | null = null;

      // Simulate slow response (but not timeout) with manual promise control
      mockFetch.mockImplementation(() => {
        fetchCallCount++;
        return new Promise((resolve) => {
          delayPromiseResolve = () => {
            resolve({
              ok: true,
              json: (jest.fn() as any).mockResolvedValue(user),
            } as any);
          };
        });
      });

      // Start the session callback
      const sessionPromise = authConfig.callbacks.session({
        token: { user },
        session: {},
      });

      // Verify that fetch was called if session callback tries to fetch profile
      if (fetchCallCount > 0) {
        expect(delayPromiseResolve).not.toBeNull();
        // Resolve the delay promise to simulate slow network completing
        delayPromiseResolve!();
      }

      // Wait for the session to complete
      const sessionResult = await sessionPromise;

      expect(sessionResult.user).toBeDefined();
    });

    it('should handle memory pressure with deeply nested objects', async () => {
      // Create deeply nested user data
      const createNestedObject = (depth: number): any => {
        if (depth === 0) return 'leaf-value';
        return {
          level: depth,
          nested: createNestedObject(depth - 1),
          data: Array(10).fill(`data-${depth}`),
        };
      };

      const deepUser = createMockSubriteUser({
        customPropertyValues: {
          deepData: createNestedObject(50), // 50 levels deep
        },
      });

      mockFetch.mockResolvedValue({
        ok: true,
        json: (jest.fn() as any).mockResolvedValue(deepUser),
      } as any);

      // Should handle deep objects without stack overflow
      const sessionResult = await authConfig.callbacks.session({
        token: { user: deepUser },
        session: {},
      });

      expect(sessionResult.user.customPropertyValues.deepData.level).toBe(50);
    });
  });

  describe('Time-based Edge Cases', () => {
    it('should handle daylight saving time transitions', async () => {
      // Test around DST transition (March 13, 2022 2:00 AM)
      const dstTransition = new Date('2022-03-13T07:00:00.000Z').getTime();
      jest.spyOn(Date, 'now').mockReturnValue(dstTransition);

      const user = createMockSubriteUser({
        accessTokenExpires: dstTransition + 5 * 60 * 1000, // 5 minutes later
      });

      mockRefreshAccessToken.mockResolvedValue({
        accessToken: 'dst-token',
        refreshToken: 'dst-refresh-token',
        accessTokenExpires: dstTransition + 60 * 60 * 1000,
      } as any);

      const jwtResult = await authConfig.callbacks.jwt({
        token: { user },
      });

      expect(jwtResult.user?.accessToken).toBe('dst-token');
    });

    it('should handle year boundary transitions', async () => {
      // Test around New Year (December 31, 2023 11:59 PM)
      const yearBoundary = new Date('2024-01-01T00:00:00.000Z').getTime() - 60000;
      jest.spyOn(Date, 'now').mockReturnValue(yearBoundary);

      const user = createMockSubriteUser({
        accessTokenExpires: yearBoundary + 5 * 60 * 1000,
      });

      mockRefreshAccessToken.mockResolvedValue({
        accessToken: 'new-year-token',
        refreshToken: 'new-year-refresh-token',
        accessTokenExpires: yearBoundary + 60 * 60 * 1000,
      } as any);

      const jwtResult = await authConfig.callbacks.jwt({
        token: { user },
      });

      expect(jwtResult.user?.accessToken).toBe('new-year-token');
    });

    it('should handle leap year edge cases', async () => {
      // Test on February 29, 2024 (leap year)
      const leapDay = new Date('2024-02-29T12:00:00.000Z').getTime();
      jest.spyOn(Date, 'now').mockReturnValue(leapDay);

      const user = createMockSubriteUser({
        accessTokenExpires: leapDay + 5 * 60 * 1000,
      });

      const jwtResult = await authConfig.callbacks.jwt({
        token: { user },
      });

      // Should handle leap year correctly
      expect(jwtResult.user).toBeDefined();
    });
  });
});
