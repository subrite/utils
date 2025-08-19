import { describe, it, expect, beforeEach } from '@jest/globals';
import { transformSession } from '../util/transformSession';

describe('transformSession', () => {
  beforeEach(() => {
    delete (process.env as any).NEXT_PUBLIC_SUBRITE_ADMIN_DISABLED;
  });

  it('returns logged out shape when null session', () => {
    const res = transformSession(null);
    expect(res.isLoggedIn).toBe(false);
    expect(res.hasAccess).toBe(false);
    // call checkers to cover returned functions
    expect(res.checkPackage(1)).toBe(false);
    expect(res.checkProduct(1)).toBe(false);
    expect(res.checkProducts([1, 2, 3])).toBe(false);
    expect(res.checkChannel(1)).toBe(false);
    expect(res.checkPodcast(1)).toBe(false);
    expect(res.checkConsent(1)).toBe(false);
  });

  it('grants limited access for googlebot', () => {
    const res = transformSession({ googlebot: true } as any);
    expect(res.hasAccess).toBe(true);
    expect(res.hasLimitedAccess).toBe(true);
    // call checkers to cover returned functions
    expect(res.checkPackage(1)).toBe(true);
    expect(res.checkProduct(1)).toBe(true);
    expect(res.checkProducts([1, 2, 3])).toBe(true);
    expect(res.checkChannel(1)).toBe(true);
    expect(res.checkPodcast(1)).toBe(true);
    expect(res.checkConsent(1)).toBe(true);
  });

  it('computes access flags and checkers from user data', () => {
    const session: any = {
      user: {
        userType: 'admin',
        subscriptions: [{ status: 'active', packageId: 1, subscriptionProducts: [{ id: 10 }] }],
        contentChannels: [{ id: 99 }],
        podcasts: [{ id: 7 }],
        consents: [{ id: 5, consentStatus: 'accepted' }],
      },
    };

    const res = transformSession(session);
    expect(res.isLoggedIn).toBe(true);
    expect(res.isAdmin).toBe(true);
    expect(res.isActiveSubscriber).toBe(true);
    expect(res.checkPackage(1)).toBe(true);
    expect(res.checkProduct(10)).toBe(true);
    expect(res.checkProducts([10, 20, 30])).toBe(true);
    expect(res.checkProducts([20, 30, 40])).toBe(true); // Admin has access to all products
    expect(res.checkChannel(99)).toBe(true);
    expect(res.checkPodcast(7)).toBe(true);
    expect(res.checkConsent(5)).toBe(true);
  });

  it('checkProducts works correctly for non-admin users', () => {
    const session: any = {
      user: {
        userType: 'member',
        subscriptions: [
          { status: 'active', packageId: 1, subscriptionProducts: [{ id: 10 }, { id: 15 }] },
        ],
        contentChannels: [{ id: 99 }],
        podcasts: [{ id: 7 }],
        consents: [{ id: 5, consentStatus: 'accepted' }],
      },
    };

    const res = transformSession(session);
    expect(res.isLoggedIn).toBe(true);
    expect(res.isAdmin).toBe(false);
    expect(res.isActiveSubscriber).toBe(true);
    expect(res.checkProduct(10)).toBe(true);
    expect(res.checkProduct(15)).toBe(true);
    expect(res.checkProduct(20)).toBe(false);
    expect(res.checkProducts([10, 20, 30])).toBe(true); // Has access to product 10
    expect(res.checkProducts([15, 25, 35])).toBe(true); // Has access to product 15
    expect(res.checkProducts([20, 30, 40])).toBe(false); // No access to any of these products
  });

  it('respects NEXT_PUBLIC_SUBRITE_ADMIN_DISABLED when set', () => {
    (process.env as any).NEXT_PUBLIC_SUBRITE_ADMIN_DISABLED = 'true';
    const session: any = {
      user: {
        userType: 'admin',
        subscriptions: [],
      },
    };
    const res = transformSession(session);
    expect(res.isAdmin).toBe(false);
    expect(res.hasAccess).toBe(false);
    expect(res.hasLimitedAccess).toBe(true);
  });

  it('returns limited access only for logged-in non-subscriber', () => {
    const session: any = {
      user: {
        userType: 'member',
        subscriptions: [],
      },
    };
    const res = transformSession(session);
    expect(res.isLoggedIn).toBe(true);
    expect(res.isActiveSubscriber).toBe(false);
    expect(res.hasAccess).toBe(false);
    expect(res.hasLimitedAccess).toBe(true);
    expect(res.checkPackage(123)).toBe(false);
    expect(res.checkProduct(999)).toBe(false);
    expect(res.checkProducts([999, 888, 777])).toBe(false);
    expect(res.checkChannel(9)).toBe(false);
    expect(res.checkPodcast(3)).toBe(false);
    expect(res.checkConsent(11)).toBe(false);
  });

  it('draftMode yields limited access and checkers true', () => {
    const res = transformSession({ draftMode: true } as any);
    expect(res.isLoggedIn).toBe(false);
    expect(res.hasLimitedAccess).toBe(true);
    expect(res.checkPackage(1)).toBe(true);
    expect(res.checkProduct(1)).toBe(true);
    expect(res.checkProducts([1, 2, 3])).toBe(true);
    expect(res.checkChannel(1)).toBe(true);
    expect(res.checkPodcast(1)).toBe(true);
    expect(res.checkConsent(1)).toBe(true);
  });
});
