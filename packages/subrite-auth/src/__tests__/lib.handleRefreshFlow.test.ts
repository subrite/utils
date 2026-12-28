import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { handleRefreshFlow } from '../lib/handleRefreshFlow';
import { type AuthConfig } from '../lib/config';

jest.mock('../lib/getRefreshToken', () => ({
  getRefreshToken: jest.fn(),
}));
jest.mock('../lib/getProfile', () => ({
  getProfileDataWithRetry: jest.fn(),
}));

import { getRefreshToken } from '../lib/getRefreshToken';
import { getProfileDataWithRetry } from '../lib/getProfile';

const mockGetRefresh = getRefreshToken as jest.MockedFunction<typeof getRefreshToken>;
const mockGetProfile = getProfileDataWithRetry as jest.MockedFunction<
  typeof getProfileDataWithRetry
>;

const cfg = (over: Partial<AuthConfig> = {}): AuthConfig => ({
  refreshFailThreshold: 2,
  refreshFailWindowMs: 10 * 60 * 1000,
  refreshAheadMinutes: 3,
  refreshFailureCooldownMs: 30_000,
  authDebug: false,
  authLogErrors: true,
  authLogLevel: 'error',
  jwtMaxAge: 86400,
  sessionMaxAge: 2592000,
  sessionUpdateAge: 21600,
  profileInfoRevalidate: 60,
  subriteApiUrl: 'https://api.example.com',
  subriteClientId: 'x',
  subriteClientSecret: 'y',
  subriteUrl: 'https://s.example.com',
  nodeEnv: 'test',
  useSecureCookies: false,
  ...over,
});

describe('handleRefreshFlow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('applies refreshed user and profile when refresh succeeds', async () => {
    const token: any = { user: createMockSubriteUser({ accessToken: 'old' }) };
    mockGetRefresh.mockResolvedValue({
      needsRefresh: true,
      user: { accessToken: 'new', accessTokenExpires: Date.now() + 3600000 },
    } as any);
    mockGetProfile.mockResolvedValue({ email: 'updated@example.com' } as any);

    const result = await handleRefreshFlow(token, Date.now(), cfg());
    expect((result as any).user.accessToken).toBe('new');
  });

  it('applies refreshed user and carries over cooldown when provided', async () => {
    const token: any = { user: createMockSubriteUser({ accessToken: 'old' }) };
    const cooldown = Date.now() + 5000;
    mockGetRefresh.mockResolvedValue({
      needsRefresh: true,
      user: { accessToken: 'new', accessTokenExpires: Date.now() + 3600000 },
      refreshCooldownUntil: cooldown,
    } as any);
    mockGetProfile.mockResolvedValue({ email: 'ok@example.com' } as any);

    const result = await handleRefreshFlow(token, Date.now(), cfg());
    expect((result as any).user.accessToken).toBe('new');
    expect((result as any).refreshCooldownUntil).toBe(cooldown);
  });

  it('removes existing cooldown on successful refresh without new cooldown', async () => {
    const token: any = {
      user: createMockSubriteUser({ accessToken: 'old' }),
      refreshCooldownUntil: Date.now() + 10000,
    };
    mockGetRefresh.mockResolvedValue({
      needsRefresh: true,
      user: { accessToken: 'new', accessTokenExpires: Date.now() + 3600000 },
    } as any);
    mockGetProfile.mockResolvedValue(null as any);

    const result = await handleRefreshFlow(token, Date.now(), cfg());
    expect((result as any).user.accessToken).toBe('new');
    expect('refreshCooldownUntil' in (result as any)).toBe(false);
  });

  it('increments fail state and clears when reaching threshold', async () => {
    const token: any = {
      user: createMockSubriteUser(),
      refreshFailCount: 1,
      refreshFailFirstAt: Date.now(),
    };
    mockGetRefresh.mockResolvedValue({
      needsRefresh: false,
      error: { code: 'REFRESH_ERROR' },
    } as any);

    const result = await handleRefreshFlow(token, Date.now(), cfg({ refreshFailThreshold: 2 }));
    expect((result as any).user).toBeUndefined();
  });

  it('propagates cooldown when error has cooldown', async () => {
    const token: any = { user: createMockSubriteUser() };
    mockGetRefresh.mockResolvedValue({
      needsRefresh: false,
      error: { code: 'NETWORK_ERROR' },
      refreshCooldownUntil: Date.now() + 1000,
    } as any);

    const result = await handleRefreshFlow(token, Date.now(), cfg());
    expect((result as any).refreshCooldownUntil).toBeGreaterThan(Date.now());
  });

  it('returns token unchanged on CONFIG_ERROR without cooldown', async () => {
    const token: any = { user: createMockSubriteUser() };
    mockGetRefresh.mockResolvedValue({
      needsRefresh: false,
      error: { code: 'CONFIG_ERROR' },
    } as any);

    const result = await handleRefreshFlow(token, Date.now(), cfg());
    expect(result).toBe(token);
  });

  it('returns token with cooldown on CONFIG_ERROR with cooldown', async () => {
    const token: any = { user: createMockSubriteUser() };
    const cooldown = Date.now() + 2000;
    mockGetRefresh.mockResolvedValue({
      needsRefresh: false,
      error: { code: 'CONFIG_ERROR' },
      refreshCooldownUntil: cooldown,
    } as any);

    const result = await handleRefreshFlow(token, Date.now(), cfg());
    expect((result as any).refreshCooldownUntil).toBe(cooldown);
    expect((result as any).user).toBe(token.user);
  });

  it('keeps the session through repeated NETWORK_ERROR results', async () => {
    const now = Date.now();
    let token: any = { user: createMockSubriteUser({ accessToken: 'old' }) };
    mockGetRefresh.mockResolvedValue({
      needsRefresh: false,
      error: { code: 'NETWORK_ERROR', message: 'not yet' },
      refreshCooldownUntil: now + 30_000,
    } as any);

    for (let i = 0; i < 5; i++) {
      token = await handleRefreshFlow(token, now + i, cfg());
    }

    expect(token.user.accessToken).toBe('old');
    expect(token.refreshFailCount).toBeUndefined();
    expect(token.refreshCooldownUntil).toBe(now + 30_000);
  });

  it('returns token with cooldown when no error but cooldown provided', async () => {
    const token: any = { user: createMockSubriteUser() };
    const cooldown = Date.now() + 3000;
    mockGetRefresh.mockResolvedValue({
      needsRefresh: false,
      refreshCooldownUntil: cooldown,
    } as any);

    const result = await handleRefreshFlow(token, Date.now(), cfg());
    expect((result as any).refreshCooldownUntil).toBe(cooldown);
  });

  it('bumps fail state on unexpected error in refresh flow', async () => {
    const token: any = { user: createMockSubriteUser() };
    mockGetRefresh.mockRejectedValue(new Error('boom'));

    const result = await handleRefreshFlow(token, Date.now(), cfg());
    expect((result as any).refreshFailCount).toBe(1);
  });
});
