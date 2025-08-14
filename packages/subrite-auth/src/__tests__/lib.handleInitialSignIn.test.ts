import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { handleInitialSignIn } from '../lib/handleInitialSignIn';

jest.mock('../lib/getProfile', () => ({
  getProfileDataWithRetry: jest.fn(),
}));

jest.mock('../lib/tokenUtils', () => {
  const actual = jest.requireActual('../lib/tokenUtils');
  return {
    ...actual,
    validateTokenStructure: jest.fn(actual.validateTokenStructure),
  };
});

import { getProfileDataWithRetry } from '../lib/getProfile';
import { validateTokenStructure } from '../lib/tokenUtils';

const mockGetProfileDataWithRetry = getProfileDataWithRetry as jest.MockedFunction<
  typeof getProfileDataWithRetry
>;
const mockValidate = validateTokenStructure as jest.MockedFunction<typeof validateTokenStructure>;

describe('handleInitialSignIn', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects invalid user', async () => {
    mockValidate.mockReturnValue({ valid: false, error: 'Invalid or missing access token' });

    const result = await handleInitialSignIn({ token: {} as any, user: {} as any });
    expect(result).toEqual({});
  });

  it('returns token with member data and tokenVersion on success', async () => {
    const user = createMockSubriteUser();
    mockValidate.mockReturnValue({ valid: true });
    mockGetProfileDataWithRetry.mockResolvedValue({ ...user, email: 'updated@example.com' } as any);

    const result = await handleInitialSignIn({ token: {} as any, user });
    expect((result as any).user).toMatchObject({ email: 'updated@example.com', tokenVersion: 1 });
  });

  it('gracefully handles profile fetch error and still sets tokenVersion', async () => {
    const user = createMockSubriteUser();
    mockValidate.mockReturnValue({ valid: true });
    mockGetProfileDataWithRetry.mockRejectedValue(new Error('down'));

    const result = await handleInitialSignIn({ token: {} as any, user });
    expect((result as any).user).toMatchObject({ accessToken: user.accessToken, tokenVersion: 1 });
  });
});
