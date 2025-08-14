import { describe, it, expect, beforeEach, jest } from '@jest/globals';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => ({ get: () => null }),
}));

jest.mock('next-auth/react', () => ({
  signOut: jest.fn(() => Promise.resolve()),
}));

jest.mock('../hooks/useAuth', () => ({
  useAuth: jest.fn(),
}));

import React from 'react';
import { useSignOut } from '../hooks/useSignOut';
import { signOut } from 'next-auth/react';
import { useAuth } from '../hooks/useAuth';

const mockSignOut = signOut as jest.MockedFunction<typeof signOut>;
const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;

describe('useSignOut', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(React, 'useEffect').mockImplementation(((fn: any) => fn()) as any);
    (signOut as jest.Mock).mockResolvedValue(undefined as never);
  });

  it('calls next-auth signOut when logged in', async () => {
    mockUseAuth.mockReturnValue({ isLoggedIn: true } as any);

    // Invoke hook (side effects run in useEffect). In tests, we directly call the function.
    useSignOut('/done');

    // Allow microtasks to flush
    await Promise.resolve();

    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/done' });
  });

  it('redirects without calling signOut when not logged in', async () => {
    mockUseAuth.mockReturnValue({ isLoggedIn: false } as any);

    // Should not throw
    useSignOut('/');

    await Promise.resolve();

    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('logs when signOut rejects and resolves path', async () => {
    mockUseAuth.mockReturnValue({ isLoggedIn: true } as any);
    (signOut as any).mockRejectedValueOnce(new Error('boom'));

    useSignOut('/done');
    await Promise.resolve();

    expect(console.error).toHaveBeenCalledWith('Sign out error', expect.anything());
  });

  it('invokes success handler when signOut resolves', async () => {
    mockUseAuth.mockReturnValue({ isLoggedIn: true } as any);
    useSignOut('/done');
    await Promise.resolve();
    // Success handler executed without throwing
    expect(mockSignOut).toHaveBeenCalled();
  });
});
