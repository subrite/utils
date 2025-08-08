import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { getAuthConfig } from '../lib/getAuthConfig';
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
}));

jest.mock('../lib/getProfile', () => ({
  getProfileDataWithRetry: jest.fn(),
}));

jest.mock('../lib/getRefreshToken', () => ({
  getRefreshToken: jest.fn(),
}));

import { getProfileDataWithRetry } from '../lib/getProfile';
import { getRefreshToken } from '../lib/getRefreshToken';

const mockGetProfileDataWithRetry = getProfileDataWithRetry as jest.MockedFunction<
  typeof getProfileDataWithRetry
>;
const mockGetRefreshToken = getRefreshToken as jest.MockedFunction<typeof getRefreshToken>;

describe('getAuthConfig', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearConfigCache();
    setValidTestEnv();
  });

  describe('NextAuth configuration structure', () => {
    it('should return valid NextAuth configuration', () => {
      const config = getAuthConfig();

      expect(config).toMatchObject({
        providers: expect.any(Array),
        jwt: {
          maxAge: expect.any(Number),
        },
        session: {
          maxAge: expect.any(Number),
          updateAge: expect.any(Number),
        },
        pages: {
          signOut: '/auth/signout',
          error: '/auth/error',
        },
        callbacks: expect.objectContaining({
          jwt: expect.any(Function),
          session: expect.any(Function),
          redirect: expect.any(Function),
          signIn: expect.any(Function),
        }),
      });
    });

    it('should include extra providers when provided', () => {
      const extraProvider = {
        id: 'github',
        name: 'GitHub',
        type: 'oauth',
      };

      const config = getAuthConfig({
        extraProviders: [extraProvider] as any,
      });

      expect(config.providers).toHaveLength(2);
      expect(config.providers).toContainEqual(extraProvider);
    });
  });

  describe('JWT callback', () => {
    it('should handle initial sign-in', async () => {
      const config = getAuthConfig();
      const mockUser = createMockSubriteUser();
      const mockAccount = { provider: 'subrite', type: 'oauth' };

      mockGetProfileDataWithRetry.mockResolvedValue(mockUser);

      const result = await config.callbacks!.jwt!({
        token: {},
        user: mockUser,
        account: mockAccount,
      } as any);

      expect(result).toMatchObject({
        user: expect.objectContaining({
          ...mockUser,
          tokenVersion: 1,
        }),
      });

      expect(mockGetProfileDataWithRetry).toHaveBeenCalledWith({
        accessToken: mockUser.accessToken,
        accessTokenExpires: mockUser.accessTokenExpires,
      });
    });

    it('should reject invalid user data during sign-in', async () => {
      const config = getAuthConfig();
      const invalidUser = {
        accessToken: '', // Invalid
        refreshToken: 'valid-refresh',
        accessTokenExpires: Date.now() + 60000,
      };
      const mockAccount = { provider: 'subrite', type: 'oauth' };

      const result = await config.callbacks!.jwt!({
        token: {},
        user: invalidUser,
        account: mockAccount,
      } as any);

      expect(result).toEqual({});
      expect(console.error).toHaveBeenCalledWith(
        'Invalid user data received during sign-in:',
        expect.stringContaining('Your session is invalid'),
      );
    });

    it('should handle profile fetch failure during sign-in gracefully', async () => {
      const config = getAuthConfig();
      const mockUser = createMockSubriteUser();
      const mockAccount = { provider: 'subrite', type: 'oauth' };

      mockGetProfileDataWithRetry.mockRejectedValue(new Error('Profile service down'));

      const result = await config.callbacks!.jwt!({
        token: {},
        user: mockUser,
        account: mockAccount,
      } as any);

      expect(result.user).toMatchObject({
        accessToken: mockUser.accessToken,
        refreshToken: mockUser.refreshToken,
        tokenVersion: 1,
      });

      expect(console.error).toHaveBeenCalledWith(
        'Failed to fetch profile during sign-in:',
        expect.any(String),
      );
    });

    it('should handle token refresh when needed', async () => {
      const config = getAuthConfig();
      const mockUser = createMockSubriteUser();
      const token = { user: mockUser };

      const refreshResult = {
        needsRefresh: true,
        user: {
          ...mockUser,
          accessToken: 'new-access-token',
        },
      };

      mockGetRefreshToken.mockResolvedValue(refreshResult);
      mockGetProfileDataWithRetry.mockResolvedValue(refreshResult.user);

      const result = await config.callbacks!.jwt!({
        token,
      } as any);

      expect(result.user?.accessToken).toBe('new-access-token');
      expect(mockGetRefreshToken).toHaveBeenCalledWith(token);
    });

    it('should handle refresh failure and increment fail count', async () => {
      const config = getAuthConfig();
      const mockUser = createMockSubriteUser();
      const token = { user: mockUser };

      const refreshResult = {
        needsRefresh: false,
        error: createMockAuthError('NETWORK_ERROR', 'Network failed'),
      };

      mockGetRefreshToken.mockResolvedValue(refreshResult);

      const result = await config.callbacks!.jwt!({
        token,
      } as any);

      expect(result.refreshFailCount).toBe(1);
      expect(result.refreshFailFirstAt).toBeDefined();
    });

    it('should clear token after threshold failures', async () => {
      const config = getAuthConfig();
      const mockUser = createMockSubriteUser();

      // Start with a token that has already failed twice
      const token = {
        user: mockUser,
        refreshFailCount: 2,
        refreshFailFirstAt: Date.now() - 1000,
      };

      const refreshResult = {
        needsRefresh: false,
        error: createMockAuthError('NETWORK_ERROR', 'Network failed'),
      };

      mockGetRefreshToken.mockResolvedValue(refreshResult);

      const result = await config.callbacks!.jwt!({
        token,
      } as any);

      expect(result.user).toBeUndefined();
      expect(result.refreshFailCount).toBeUndefined();
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Refresh failed 3 times within window'),
      );
    });

    it('should reset fail count after window expires', async () => {
      const config = getAuthConfig();
      const mockUser = createMockSubriteUser();

      // Token failed 1 time, but outside the window (6 minutes ago)
      const token = {
        user: mockUser,
        refreshFailCount: 1,
        refreshFailFirstAt: Date.now() - 6 * 60 * 1000,
      };

      const refreshResult = {
        needsRefresh: false,
        error: createMockAuthError('NETWORK_ERROR', 'Network failed'),
      };

      mockGetRefreshToken.mockResolvedValue(refreshResult);

      const result = await config.callbacks!.jwt!({
        token,
      } as any);

      // Should restart count at 1 (not increment to 2)
      expect(result.refreshFailCount).toBe(1);
      expect(result.refreshFailFirstAt).toBeGreaterThan(token.refreshFailFirstAt);
    });

    it('should handle unexpected errors in JWT callback', async () => {
      const config = getAuthConfig();
      const mockUser = createMockSubriteUser();
      const token = { user: mockUser };

      mockGetRefreshToken.mockRejectedValue(new Error('Unexpected error'));

      const result = await config.callbacks!.jwt!({
        token,
      } as any);

      expect(result.refreshFailCount).toBe(1);
      expect(console.error).toHaveBeenCalledWith(
        'Unexpected error during token refresh:',
        expect.any(String),
      );
    });

    it('should handle legacy token migration', async () => {
      const config = getAuthConfig();

      const legacyToken = {
        data: {
          accessToken: 'legacy-access-token',
          refreshToken: 'legacy-refresh-token',
          accessTokenExpires: Date.now() + 60000,
        },
      };

      const refreshResult = {
        needsRefresh: true,
        user: {
          accessToken: 'migrated-access-token',
          refreshToken: 'migrated-refresh-token',
          accessTokenExpires: Date.now() + 3600000,
        },
      };

      mockGetRefreshToken.mockResolvedValue(refreshResult);
      mockGetProfileDataWithRetry.mockResolvedValue(refreshResult.user);

      const result = await config.callbacks!.jwt!({
        token: legacyToken,
      } as any);

      expect(result.data).toBeUndefined();
      expect(result.user).toMatchObject({
        accessToken: 'migrated-access-token',
        tokenVersion: 1,
      });
    });

    it('should clear legacy token on migration failure', async () => {
      const config = getAuthConfig();

      const legacyToken = {
        data: {
          accessToken: 'legacy-access-token',
          refreshToken: 'legacy-refresh-token',
          accessTokenExpires: Date.now() + 60000,
        },
      };

      mockGetRefreshToken.mockRejectedValue(new Error('Migration failed'));

      const result = await config.callbacks!.jwt!({
        token: legacyToken,
      } as any);

      expect(result.data).toBeUndefined();
      expect(result.user).toBeUndefined();
      expect(console.error).toHaveBeenCalledWith(
        'Failed to migrate legacy token, clearing JWT:',
        expect.any(String),
      );
    });
  });

  describe('session callback', () => {
    it('should return empty session when no user in token', async () => {
      const config = getAuthConfig();

      const result = await config.callbacks!.session!({
        token: {},
        session: {} as any,
        user: createMockAdapterUser(),
        newSession: {} as any,
        trigger: 'update',
      } as any);

      expect(result).toEqual({});
    });

    it('should fetch fresh profile data for valid tokens', async () => {
      const config = getAuthConfig();
      const mockUser = createMockSubriteUser({
        accessTokenExpires: Date.now() + 60000, // Valid for 1 minute
      });

      const updatedProfile = { ...mockUser, email: 'updated@example.com' };
      mockGetProfileDataWithRetry.mockResolvedValue(updatedProfile);

      const result = await config.callbacks!.session!({
        token: { user: mockUser },
        session: {} as any,
        user: createMockAdapterUser(),
        newSession: {} as any,
        trigger: 'update',
      } as any);

      expect(result).toMatchObject({
        user: updatedProfile,
        sessionVersion: 1,
      });
    });

    it('should use cached data for expired tokens', async () => {
      const config = getAuthConfig();
      const mockUser = createMockSubriteUser({
        accessTokenExpires: Date.now() - 1000, // Expired
      });

      const result = await config.callbacks!.session!({
        token: { user: mockUser },
        session: {} as any,
        user: createMockAdapterUser(),
        newSession: {} as any,
        trigger: 'update',
      } as any);

      expect(result.user).toEqual(mockUser);
      expect(mockGetProfileDataWithRetry).not.toHaveBeenCalled();
    });

    it('should handle profile fetch failure gracefully', async () => {
      const config = getAuthConfig();
      const mockUser = createMockSubriteUser({
        accessTokenExpires: Date.now() + 60000,
      });

      mockGetProfileDataWithRetry.mockRejectedValue(new Error('Profile fetch failed'));

      const result = await config.callbacks!.session!({
        token: { user: mockUser },
        session: {} as any,
        user: createMockAdapterUser(),
        newSession: {} as any,
        trigger: 'update',
      } as any);

      expect(result.user).toEqual(mockUser);
      expect(console.error).toHaveBeenCalledWith(
        'Failed to fetch profile in session callback:',
        expect.any(String),
      );
    });
  });

  describe('redirect callback', () => {
    it('should allow relative URLs', async () => {
      const config = getAuthConfig();

      const result = await config.callbacks!.redirect!({
        url: '/dashboard',
        baseUrl: 'https://app.example.com',
      });

      expect(result).toBe('https://app.example.com/dashboard');
    });

    it('should allow redirects to Subrite URL', async () => {
      const config = getAuthConfig();

      const result = await config.callbacks!.redirect!({
        url: 'https://test.subrite.com/oauth/callback',
        baseUrl: 'https://app.example.com',
      });

      expect(result).toBe('https://test.subrite.com/oauth/callback');
    });

    it('should allow redirects to same origin', async () => {
      const config = getAuthConfig();

      const result = await config.callbacks!.redirect!({
        url: 'https://app.example.com/profile',
        baseUrl: 'https://app.example.com',
      });

      expect(result).toBe('https://app.example.com/profile');
    });

    it('should reject redirects to external sites', async () => {
      const config = getAuthConfig();

      const result = await config.callbacks!.redirect!({
        url: 'https://malicious-site.com/steal-data',
        baseUrl: 'https://app.example.com',
      });

      expect(result).toBe('https://app.example.com');
    });

    it('should handle invalid URLs gracefully', async () => {
      const config = getAuthConfig();

      const result = await config.callbacks!.redirect!({
        url: 'not-a-valid-url',
        baseUrl: 'https://app.example.com',
      });

      expect(result).toBe('https://app.example.com');
      expect(console.error).toHaveBeenCalledWith(
        'Invalid URL provided:',
        expect.objectContaining({
          name: 'TypeError',
          message: expect.any(String),
        }),
      );
    });

    it('should handle malformed Subrite URL in config', async () => {
      process.env.NEXT_PUBLIC_SUBRITE_URL = 'not-a-url';
      clearConfigCache();

      expect(() => getAuthConfig()).toThrow();
    });
  });

  describe('signIn callback', () => {
    it('should always return true', async () => {
      const config = getAuthConfig();

      const result = await config.callbacks!.signIn!({} as any);

      expect(result).toBe(true);
    });
  });

  describe('configuration edge cases', () => {
    it('should handle empty extra providers array', () => {
      const config = getAuthConfig({ extraProviders: [] });

      expect(config.providers).toHaveLength(1); // Only Subrite provider
    });
  });
});
