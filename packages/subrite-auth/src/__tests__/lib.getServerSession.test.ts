import { describe, it, expect, beforeEach, jest } from '@jest/globals';

jest.mock('next/headers', () => ({
  headers: jest.fn(async () => ({ get: () => null }) as any),
  draftMode: jest.fn(async () => ({ isEnabled: false })),
}));
jest.mock('../lib/isGoogleBot', () => ({ __esModule: true, default: jest.fn(async () => false) }));
jest.mock('../lib/getAuthConfig', () => ({ getAuthConfig: jest.fn(() => ({})) }));
jest.mock('../util/apps', () => ({ isInApp: jest.fn(() => false), createAppSession: jest.fn() }));
jest.mock('react', () => ({ cache: (fn: any) => fn }));
jest.mock('next-auth', () => ({ getServerSession: jest.fn(async () => ({ user: { id: 'u' } })) }));

// require after mocks are in place due to cache()
const { getServerSession } = require('../lib/getServerSession');
const apps = require('../util/apps');
const nextAuth = require('next-auth');
import isGoogleBot from '../lib/isGoogleBot';

describe('getServerSession', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns app session when in-app', async () => {
    (isGoogleBot as jest.Mock).mockResolvedValue(false);
    apps.isInApp.mockReturnValue(true);
    apps.createAppSession.mockResolvedValue({ user: { id: 'u' } });
    const session = await getServerSession();
    expect(session?.user?.id).toBe('u');
  });

  it('returns null on unexpected errors when debug off', async () => {
    nextAuth.getServerSession.mockRejectedValueOnce(new Error('boom'));
    const session = await getServerSession();
    expect(session).toBeNull();
  });

  it('returns googlebot bypass session when enabled', async () => {
    (isGoogleBot as jest.Mock).mockResolvedValue(true);
    const session = await getServerSession();
    expect((session as any).googlebot).toBe(true);
  });

  it('returns null when in-app session creation fails (no cookie fallback)', async () => {
    (isGoogleBot as jest.Mock).mockResolvedValue(false);
    apps.isInApp.mockReturnValue(true);
    apps.createAppSession.mockRejectedValueOnce(new Error('no app session'));
    const session = await getServerSession();
    expect(session).toBeNull();
  });

  it('sets draftMode flag on cookie session', async () => {
    const { draftMode } = require('next/headers');
    draftMode.mockResolvedValueOnce({ isEnabled: true });
    nextAuth.getServerSession.mockResolvedValueOnce({ user: { id: 'cookie' } });
    const session = await getServerSession();
    expect(session?.draftMode).toBe(true);
  });
});
