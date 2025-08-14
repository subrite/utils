import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { getAuthConfig } from '../lib/getAuthConfig';
import { clearConfigCache } from '../lib/config';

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

const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>;

describe('E2E (sanity) - Happy path only', () => {
  const mockNow = 1234567890000;
  let authConfig: any;

  beforeEach(() => {
    jest.clearAllMocks();
    clearConfigCache();
    jest.spyOn(Date, 'now').mockReturnValue(mockNow);
    setValidTestEnv();
    authConfig = getAuthConfig();
  });

  it('sign-in → session → subsequent callbacks are stable', async () => {
    const initialUser = createMockSubriteUser({
      email: 'user@example.com',
      accessTokenExpires: mockNow + 60 * 60 * 1000,
    });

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

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: (jest.fn() as any).mockResolvedValue(signInResult.user),
    } as any);

    const sessionResult = await authConfig.callbacks.session({
      token: signInResult,
      session: {},
    });

    expect(sessionResult).toMatchObject({
      user: expect.objectContaining({ email: 'user@example.com' }),
      sessionVersion: 1,
    });

    const subsequentJwt = await authConfig.callbacks.jwt({ token: signInResult });
    expect(subsequentJwt).toEqual(signInResult);
  });
});
