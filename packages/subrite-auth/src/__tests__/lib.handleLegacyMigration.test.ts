import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { handleLegacyMigration } from '../lib/handleLegacyMigration';

jest.mock('../lib/getProfile', () => ({
  getProfileDataWithRetry: jest.fn(),
}));
jest.mock('../lib/getRefreshToken', () => ({
  getRefreshToken: jest.fn(),
}));
jest.mock('../lib/tokenFormatValidation', () => ({
  validateMigratedToken: jest.fn(),
  detectTokenFormat: jest.fn(() => ({
    format: 'legacy',
    hasLegacyData: true,
    hasUserData: false,
    timestampFormat: 'milliseconds',
    issues: [],
  })),
}));

import { getProfileDataWithRetry } from '../lib/getProfile';
import { getRefreshToken } from '../lib/getRefreshToken';
import { validateMigratedToken, detectTokenFormat } from '../lib/tokenFormatValidation';

const mockGetProfile = getProfileDataWithRetry as jest.MockedFunction<
  typeof getProfileDataWithRetry
>;
const mockGetRefresh = getRefreshToken as jest.MockedFunction<typeof getRefreshToken>;
const mockValidateMigratedToken = validateMigratedToken as jest.MockedFunction<
  typeof validateMigratedToken
>;
const mockDetectTokenFormat = detectTokenFormat as jest.MockedFunction<typeof detectTokenFormat>;

describe('handleLegacyMigration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Default mock implementation for detectTokenFormat
    mockDetectTokenFormat.mockReturnValue({
      format: 'legacy',
      hasLegacyData: true,
      hasUserData: false,
      timestampFormat: 'milliseconds',
      issues: [],
    });
  });

  it('returns token as-is when no legacy data', async () => {
    const token: any = { user: { id: 'x' } };
    const result = await handleLegacyMigration(token);
    expect(result).toBe(token);
  });

  it('migrates legacy token, refreshes and attaches profile', async () => {
    const legacy: any = {
      data: { accessToken: 'legacy-a', refreshToken: 'legacy-r', accessTokenExpires: 123 },
    };
    const refreshed = {
      needsRefresh: true,
      user: { accessToken: 'new-a', refreshToken: 'new-r', accessTokenExpires: 456 },
    } as any;
    mockGetRefresh.mockResolvedValue(refreshed);
    mockGetProfile.mockResolvedValue({ email: 'updated@example.com' } as any);
    mockValidateMigratedToken.mockReturnValue(true);

    const result = await handleLegacyMigration(legacy);
    expect((result as any).data).toBeUndefined();
    expect((result as any).user).toMatchObject({ accessToken: 'new-a', tokenVersion: 1 });
  });

  it('clears token when migration fails', async () => {
    const legacy: any = {
      data: { accessToken: 'legacy-a', refreshToken: 'legacy-r', accessTokenExpires: 123 },
    };
    mockGetRefresh.mockRejectedValue(new Error('fail'));

    const result = await handleLegacyMigration(legacy);
    expect((result as any).data).toBeUndefined();
    expect((result as any).user).toBeUndefined();
  });
});
