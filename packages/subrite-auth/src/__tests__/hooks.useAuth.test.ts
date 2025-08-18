import { describe, it, expect, beforeEach, jest } from '@jest/globals';

jest.mock('next-auth/react', () => ({
  useSession: jest.fn(),
}));

import { useAuth } from '../hooks/useAuth';
import { useSession } from 'next-auth/react';

const mockUseSession = useSession as jest.MockedFunction<typeof useSession>;

describe('useAuth', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns logged-out state when no session', () => {
    mockUseSession.mockReturnValue({ data: null } as any);
    const auth = useAuth();

    expect(auth.isLoggedIn).toBe(false);
    expect(auth.hasAccess).toBe(false);
    expect(auth.user).toBeUndefined();
  });

  it('returns transformed session with access checks', () => {
    mockUseSession.mockReturnValue({
      data: {
        user: {
          subscriptions: [{ status: 'active', packageId: 1, subscriptionProducts: [{ id: 10 }] }],
          contentChannels: [{ id: 99, name: 'x', description: null, tenantId: 1, createdAt: '' }],
          podcasts: [{ id: 7, podcastUrlSignature: '', imageUrl: '', name: '' }],
          consents: [
            {
              id: 5,
              consentStatus: 'accepted',
              title: '',
              description: '',
              image: '',
              showOnCheckoutPage: false,
              showOnMyPage: false,
              status: true,
              frequency: '',
              purpose: '',
            },
          ],
        },
      },
    } as any);

    const auth = useAuth();
    expect(auth.isLoggedIn).toBe(true);
    expect(auth.isActiveSubscriber).toBe(true);
    expect(auth.checkPackage(1)).toBe(true);
    expect(auth.checkProduct(10)).toBe(true);
    expect(auth.checkProducts([10, 20])).toBe(true);
    expect(auth.checkProducts([20, 30])).toBe(false);
    expect(auth.checkChannel(99)).toBe(true);
    expect(auth.checkPodcast(7)).toBe(true);
    expect(auth.checkConsent(5)).toBe(true);
  });
});
