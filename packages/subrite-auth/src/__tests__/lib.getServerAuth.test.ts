import { describe, it, expect, jest, beforeEach } from '@jest/globals';

jest.mock('react', () => ({ cache: (fn: any) => fn }));
jest.mock('../lib/getServerSession', () => ({
  getServerSession: jest.fn(async () => ({ user: { id: 'u' } })),
}));
jest.mock('../util/transformSession', () => ({
  transformSession: jest.fn(() => ({ isLoggedIn: true, user: { id: 'u' } })),
}));

describe('getServerAuth', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  it('returns transformed session data', async () => {
    const mockResult = { isLoggedIn: true, user: { id: 'u' } } as any;

    jest.doMock('react', () => ({ cache: (fn: any) => fn }));
    jest.doMock('../lib/getServerSession', () => ({
      getServerSession: jest.fn(async () => ({ user: { id: 'u' } })),
    }));
    jest.doMock('../util/transformSession', () => ({
      transformSession: jest.fn(() => mockResult),
    }));

    const { getServerAuth } = require('../lib/getServerAuth');
    const { getServerSession } = require('../lib/getServerSession');
    const { transformSession } = require('../util/transformSession');

    const result = await getServerAuth();
    expect(getServerSession).toHaveBeenCalled();
    expect(transformSession).toHaveBeenCalled();
    expect(result).toBe(mockResult);
  });
});
