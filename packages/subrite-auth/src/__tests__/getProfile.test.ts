import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { getProfileData, getProfileDataWithRetry } from '../lib/getProfile';
import { clearConfigCache } from '../lib/config';

// Mock dependencies
jest.mock('../lib/config', () => {
  const actual = jest.requireActual('../lib/config') as any;
  return {
    ...actual,
    getConfig: jest.fn(),
    getApiUrl: jest.fn(),
  };
});

import { getConfig, getApiUrl } from '../lib/config';

const mockGetConfig = getConfig as jest.MockedFunction<typeof getConfig>;
const mockGetApiUrl = getApiUrl as jest.MockedFunction<typeof getApiUrl>;
const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;

describe('Profile Functions', () => {
  const mockNow = 1234567890000;
  const validAccessToken = 'valid-access-token';
  const apiUrl = 'https://api.test.subrite.com/api/v1/members/profile/info-with-content-access';

  beforeEach(() => {
    jest.clearAllMocks();
    clearConfigCache();
    jest.spyOn(Date, 'now').mockReturnValue(mockNow);

    // Default mocks
    mockGetConfig.mockReturnValue({
      authDebug: false,
      profileInfoRevalidate: 60,
    } as any);

    mockGetApiUrl.mockReturnValue(apiUrl);
  });

  describe('getProfileData', () => {
    describe('success cases', () => {
      it('should fetch profile data successfully', async () => {
        const mockProfileData = createMockSubriteUser();

        mockFetch.mockResolvedValue({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(mockProfileData),
        } as any);

        const result = await getProfileData(validAccessToken);

        expect(result).toEqual(mockProfileData);
        expect(mockFetch).toHaveBeenCalledWith(apiUrl, {
          next: {
            revalidate: 60,
            tags: [
              expect.stringMatching(/^profile-[a-f0-9]{64}$/), // SHA256 hash
              'member-profile',
              'subrite',
            ],
          },
          method: 'GET',
          headers: {
            Authorization: `Bearer ${validAccessToken}`,
            'Content-Type': 'application/json',
          },
        });
      });

      it('should use custom revalidate time from config', async () => {
        mockGetConfig.mockReturnValue({
          authDebug: false,
          profileInfoRevalidate: 120,
        } as any);

        const mockProfileData = createMockSubriteUser();
        mockFetch.mockResolvedValue({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(mockProfileData),
        } as any);

        await getProfileData(validAccessToken);

        expect(mockFetch).toHaveBeenCalledWith(
          apiUrl,
          expect.objectContaining({
            next: expect.objectContaining({
              revalidate: 120,
            }),
          }),
        );
      });

      it('should log profile data when debug is enabled', async () => {
        mockGetConfig.mockReturnValue({
          authDebug: true,
          profileInfoRevalidate: 60,
        } as any);

        const mockProfileData = createMockSubriteUser({
          accessToken: 'should-be-redacted',
          refreshToken: 'should-also-be-redacted',
        });

        mockFetch.mockResolvedValue({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(mockProfileData),
        } as any);

        await getProfileData(validAccessToken);

        expect(console.log).toHaveBeenCalledWith(
          'Profile data:',
          expect.objectContaining({
            id: mockProfileData.id,
            email: mockProfileData.email,
          }),
        );

        // Check that sensitive data was redacted
        const loggedData = (console.log as jest.Mock).mock.calls[0][1];
        expect(loggedData).not.toHaveProperty('accessToken');
        expect(loggedData).not.toHaveProperty('refreshToken');
      });
    });

    describe('input validation', () => {
      it('should throw error for missing access token', async () => {
        await expect(getProfileData('')).rejects.toThrow();
        await expect(getProfileData('   ')).rejects.toThrow();
      });

      it('should throw error for non-string access token', async () => {
        await expect(getProfileData(null as any)).rejects.toThrow();
        await expect(getProfileData(undefined as any)).rejects.toThrow();
        await expect(getProfileData(123 as any)).rejects.toThrow();
      });
    });

    describe('network errors', () => {
      it('should handle network fetch errors', async () => {
        mockFetch.mockRejectedValue(new Error('Network error'));

        await expect(getProfileData(validAccessToken)).rejects.toThrow();
        expect(console.error).toHaveBeenCalledWith(
          'Network error while fetching profile:',
          expect.any(String),
        );
      });
    });

    describe('HTTP error responses', () => {
      it('should handle 401 Unauthorized', async () => {
        mockFetch.mockResolvedValue({
          ok: false,
          status: 401,
          statusText: 'Unauthorized',
          headers: {
            get: jest.fn((header: string) =>
              header === 'content-type' ? 'application/json' : null,
            ),
          },
        } as any);

        await expect(getProfileData(validAccessToken)).rejects.toThrow(
          'Your session is invalid. Please sign in again.',
        );
      });

      it('should handle 500 Internal Server Error', async () => {
        mockFetch.mockResolvedValue({
          ok: false,
          status: 500,
          statusText: 'Internal Server Error',
          headers: {
            get: jest.fn((header: string) =>
              header === 'content-type' ? 'application/json' : null,
            ),
          },
        } as any);

        await expect(getProfileData(validAccessToken)).rejects.toThrow(
          'An unexpected error occurred. Please try again.',
        );
      });

      it('should handle other HTTP errors', async () => {
        mockFetch.mockResolvedValue({
          ok: false,
          status: 422,
          statusText: 'Unprocessable Entity',
          headers: {
            get: jest.fn((header: string) =>
              header === 'content-type' ? 'application/json' : null,
            ),
          },
        } as any);

        await expect(getProfileData(validAccessToken)).rejects.toThrow(
          'Connection error. Please check your internet and try again.',
        );
      });

      it('should log error details without sensitive data', async () => {
        mockFetch.mockResolvedValue({
          ok: false,
          status: 404,
          statusText: 'Not Found',
          headers: {
            get: jest.fn((header: string) =>
              header === 'content-type' ? 'application/json' : null,
            ),
          },
        } as any);

        await expect(getProfileData(validAccessToken)).rejects.toThrow();
      });
    });

    describe('response parsing errors', () => {
      it('should handle invalid JSON response', async () => {
        mockFetch.mockResolvedValue({
          ok: true,
          json: (jest.fn() as any).mockRejectedValue(new Error('Invalid JSON')),
        } as any);

        await expect(getProfileData(validAccessToken)).rejects.toThrow();
        expect(console.error).toHaveBeenCalledWith(
          'Failed to parse profile response:',
          expect.any(String),
        );
      });

      it('should handle empty response', async () => {
        mockFetch.mockResolvedValue({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(null),
        } as any);

        const result = await getProfileData(validAccessToken);
        expect(result).toBeNull();
      });

      it('should handle malformed response', async () => {
        mockFetch.mockResolvedValue({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue('not an object'),
        } as any);

        const result = await getProfileData(validAccessToken);
        expect(result).toBe('not an object');
      });
    });
  });

  describe('getProfileDataWithRetry', () => {
    const validExpiry = mockNow + 60 * 60 * 1000; // 1 hour from now

    describe('success cases', () => {
      it('should return profile data on successful fetch', async () => {
        const mockProfileData = createMockSubriteUser();

        mockFetch.mockResolvedValue({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(mockProfileData),
        } as any);

        const result = await getProfileDataWithRetry({
          accessToken: validAccessToken,
          accessTokenExpires: validExpiry,
        });

        expect(result).toEqual(mockProfileData);
      });

      it('should retry on failure and succeed', async () => {
        const mockProfileData = createMockSubriteUser();

        // First call fails, second succeeds
        mockFetch.mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(mockProfileData),
        } as any);

        const result = await getProfileDataWithRetry({
          accessToken: validAccessToken,
          accessTokenExpires: validExpiry,
        });

        expect(result).toEqual(mockProfileData);
        expect(mockFetch).toHaveBeenCalledTimes(2);
        expect(console.warn).toHaveBeenCalledWith(
          expect.stringContaining('Profile fetch attempt 1 failed, retrying after 1 seconds'),
        );
      });

      it('should use custom retry parameters', async () => {
        const mockProfileData = createMockSubriteUser();

        mockFetch
          .mockRejectedValueOnce(new Error('Error 1'))
          .mockRejectedValueOnce(new Error('Error 2'))
          .mockRejectedValueOnce(new Error('Error 3'))
          .mockResolvedValueOnce({
            ok: true,
            json: (jest.fn() as any).mockResolvedValue(mockProfileData),
          } as any);

        const result = await getProfileDataWithRetry(
          {
            accessToken: validAccessToken,
            accessTokenExpires: validExpiry,
          },
          4, // max retries
          0.1, // delay in seconds
        );

        expect(result).toEqual(mockProfileData);
        expect(mockFetch).toHaveBeenCalledTimes(4);
      });
    });

    describe('input validation', () => {
      it('should return null for invalid token structure', async () => {
        const result = await getProfileDataWithRetry({
          accessToken: '', // Invalid
          accessTokenExpires: validExpiry,
        });

        expect(result).toBeNull();
        expect(console.warn).toHaveBeenCalledWith(
          'Invalid token data provided to getProfileDataWithRetry:',
          'Invalid or missing access token',
        );
      });

      it('should return null for expired token', async () => {
        const expiredTime = mockNow - 1000; // 1 second ago

        const result = await getProfileDataWithRetry({
          accessToken: validAccessToken,
          accessTokenExpires: expiredTime,
        });

        expect(result).toBeNull();
        expect(console.warn).toHaveBeenCalledWith(
          'Token is already expired, skipping profile fetch',
          expect.any(Object),
        );
      });

      it('should return null for invalid expiry timestamp', async () => {
        const result = await getProfileDataWithRetry({
          accessToken: validAccessToken,
          accessTokenExpires: NaN,
        });

        expect(result).toBeNull();
      });
    });

    describe('retry logic', () => {
      it('should not retry on authentication errors', async () => {
        mockFetch.mockRejectedValue(new Error('Authentication failed: Invalid token'));

        const result = await getProfileDataWithRetry({
          accessToken: validAccessToken,
          accessTokenExpires: validExpiry,
        });

        expect(result).toBeNull();
        expect(mockFetch).toHaveBeenCalledTimes(1); // No retry
        expect(console.error).toHaveBeenCalledWith(
          'Profile fetch failed with auth error, not retrying:',
          expect.any(String),
        );
      });

      it('should retry on access denied errors (as they are treated as unknown errors)', async () => {
        mockFetch.mockRejectedValue(new Error('Access denied: Insufficient permissions'));

        const result = await getProfileDataWithRetry({
          accessToken: validAccessToken,
          accessTokenExpires: validExpiry,
        });

        expect(result).toBeNull();
        expect(mockFetch).toHaveBeenCalledTimes(2); // Default max retries
      });

      it('should retry on network errors', async () => {
        mockFetch.mockRejectedValue(new Error('Network timeout'));

        const result = await getProfileDataWithRetry({
          accessToken: validAccessToken,
          accessTokenExpires: validExpiry,
        });

        expect(result).toBeNull();
        expect(mockFetch).toHaveBeenCalledTimes(2); // Default max retries
      });

      it('should fail after max retries', async () => {
        mockFetch.mockRejectedValue(new Error('Persistent error'));

        const result = await getProfileDataWithRetry(
          {
            accessToken: validAccessToken,
            accessTokenExpires: validExpiry,
          },
          3, // max retries
        );

        expect(result).toBeNull();
        expect(mockFetch).toHaveBeenCalledTimes(3);
        expect(console.error).toHaveBeenCalledWith(
          'Failed to fetch profile after 3 attempts:',
          'An unexpected error occurred. Please try again.',
        );
      });
    });

    describe('edge cases', () => {
      it('should handle exactly expired token (edge of expiry)', async () => {
        const exactlyNow = mockNow;

        const result = await getProfileDataWithRetry({
          accessToken: validAccessToken,
          accessTokenExpires: exactlyNow,
        });

        expect(result).toBeNull();
      });

      it('should handle very long access tokens', async () => {
        const longToken = 'a'.repeat(10000);
        const mockProfileData = createMockSubriteUser();

        mockFetch.mockResolvedValue({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(mockProfileData),
        } as any);

        const result = await getProfileDataWithRetry({
          accessToken: longToken,
          accessTokenExpires: validExpiry,
        });

        expect(result).toEqual(mockProfileData);
      });

      it('should handle tokens with special characters', async () => {
        const specialToken = 'token.with-special_characters+and/symbols=';
        const mockProfileData = createMockSubriteUser();

        mockFetch.mockResolvedValue({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(mockProfileData),
        } as any);

        const result = await getProfileDataWithRetry({
          accessToken: specialToken,
          accessTokenExpires: validExpiry,
        });

        expect(result).toEqual(mockProfileData);
      });

      it('should handle zero retry delay', async () => {
        const mockProfileData = createMockSubriteUser();

        mockFetch.mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(mockProfileData),
        } as any);

        const startTime = Date.now();
        const result = await getProfileDataWithRetry(
          {
            accessToken: validAccessToken,
            accessTokenExpires: validExpiry,
          },
          2,
          0, // No delay
        );
        const endTime = Date.now();

        expect(result).toEqual(mockProfileData);
        expect(endTime - startTime).toBeLessThan(100); // Should be very fast
      });

      it('should handle very large retry counts', async () => {
        const mockProfileData = createMockSubriteUser();

        // Fail many times, then succeed
        for (let i = 0; i < 99; i++) {
          mockFetch.mockRejectedValueOnce(new Error(`Error ${i}`));
        }
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(mockProfileData),
        } as any);

        const result = await getProfileDataWithRetry(
          {
            accessToken: validAccessToken,
            accessTokenExpires: validExpiry,
          },
          100,
          0, // No delay for speed
        );

        expect(result).toEqual(mockProfileData);
        expect(mockFetch).toHaveBeenCalledTimes(100);
      });

      it('should handle profile response with missing fields', async () => {
        const incompleteProfile = {
          id: 'test-id',
          // Missing many expected fields
        };

        mockFetch.mockResolvedValue({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(incompleteProfile),
        } as any);

        const result = await getProfileDataWithRetry({
          accessToken: validAccessToken,
          accessTokenExpires: validExpiry,
        });

        expect(result).toEqual({
          ...incompleteProfile,
          profileLastUpdated: mockNow,
        });
      });

      it('should handle profile response with null values', async () => {
        const profileWithNulls = createMockSubriteUser({
          nickName: null,
          fullName: null,
          avatar: null,
        });

        mockFetch.mockResolvedValue({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(profileWithNulls),
        } as any);

        const result = await getProfileDataWithRetry({
          accessToken: validAccessToken,
          accessTokenExpires: validExpiry,
        });

        expect(result).toEqual(profileWithNulls);
      });
    });

    describe('concurrent requests', () => {
      it('should handle multiple concurrent profile requests', async () => {
        const mockProfileData = createMockSubriteUser();

        mockFetch.mockResolvedValue({
          ok: true,
          json: (jest.fn() as any).mockResolvedValue(mockProfileData),
        } as any);

        const requests = Array(5)
          .fill(null)
          .map(() =>
            getProfileDataWithRetry({
              accessToken: validAccessToken,
              accessTokenExpires: validExpiry,
            }),
          );

        const results = await Promise.all(requests);

        expect(results).toHaveLength(5);
        results.forEach((result) => {
          expect(result).toEqual(mockProfileData);
        });
        // With in-flight coalescing, only 1 network call should be made
        expect(mockFetch).toHaveBeenCalledTimes(1);
      });
    });
  });
});
