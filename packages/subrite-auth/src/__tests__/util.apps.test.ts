import { describe, it, expect, beforeEach, jest } from '@jest/globals';

jest.mock('../lib/getProfile', () => ({
  __esModule: true,
  getProfileData: jest.fn(),
}));

jest.mock('../lib/logger', () => ({
  __esModule: true,
  logger: { error: jest.fn(), warn: jest.fn(), debug: jest.fn() },
}));

import { getProfileData } from '../lib/getProfile';
const mockedGetProfileData = getProfileData as unknown as jest.MockedFunction<
  (token: string) => Promise<any>
>;

// We load the module via CommonJS require inside isolateModules to avoid ESM dynamic import issues
function loadApps() {
  let mod: any;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    mod = require('../util/apps');
  });
  return mod as typeof import('../util/apps');
}

describe('apps util', () => {
  beforeEach(() => {
    mockedGetProfileData.mockReset();
  });

  describe('isInApp', () => {
    it('returns true when x-in-app header is true (case-insensitive)', async () => {
      const { isInApp } = loadApps();
      const headers = new Headers([['x-in-app', 'TrUe']]);
      expect(isInApp(headers)).toBe(true);
    });

    it('returns false when x-in-app header missing or not true', async () => {
      const { isInApp } = loadApps();
      expect(isInApp(new Headers())).toBe(false);
      expect(isInApp(new Headers([['x-in-app', 'false']]))).toBe(false);
      expect(isInApp(new Headers([['x-in-app', '']]))).toBe(false);
    });
  });

  describe('createAppSession', () => {
    it('throws when missing Authorization header', async () => {
      const { createAppSession } = loadApps();
      await expect(createAppSession(new Headers())).rejects.toThrow(
        'Failed to get app access token',
      );
    });

    it('throws when user profile cannot be fetched', async () => {
      const { createAppSession } = loadApps();
      mockedGetProfileData.mockResolvedValue(null as any);
      const headers = new Headers([['authorization', 'Bearer token123']]);
      await expect(createAppSession(headers)).rejects.toThrow('Failed to get user data');
    });

    it('returns session when profile is fetched', async () => {
      const { createAppSession } = loadApps();
      mockedGetProfileData.mockResolvedValue({ id: 'u1' } as any);
      const headers = new Headers([['authorization', 'Bearer token123']]);
      const session = await createAppSession(headers as any);
      expect(session.user?.accessToken).toBe('token123');
      expect(session.user?.refreshToken).toBe('');
      expect(session.sessionVersion).toBe(1);
    });
  });
});
