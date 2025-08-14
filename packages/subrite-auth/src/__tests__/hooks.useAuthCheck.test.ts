import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// Share a single replace mock instance between the hook and the test assertions
const replaceMock = jest.fn();
jest.mock('next/navigation', () => {
  const mod = {
    useRouter: () => ({ replace: replaceMock }),
    useSearchParams: jest.fn(),
  } as any;
  // Expose for tests to assert against the same function instance
  mod.__replaceMock = replaceMock;
  return mod;
});

jest.mock('next-auth/react', () => ({
  signIn: jest.fn(),
}));

jest.mock('../hooks/useAuth', () => ({
  useAuth: jest.fn(),
}));

import React from 'react';
import { useAuthCheck } from '../hooks/useAuthCheck';
import { useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useAuth } from '../hooks/useAuth';

const mockUseSearchParams = useSearchParams as jest.MockedFunction<typeof useSearchParams>;
const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;

describe('useAuthCheck', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (process.env as any).NEXT_PUBLIC_SUBRITE_URL = 'https://subrite.example.com';
    (process.env as any).NEXT_PUBLIC_NEXTAUTH_URL = 'https://app.example.com';
    // Install a writable location.href on the real JSDOM window
    let hrefStore = '';
    Object.defineProperty(window, 'location', {
      value: {
        get href() {
          return hrefStore;
        },
        set href(v: string) {
          hrefStore = v;
        },
      },
      writable: true,
    });
    jest.spyOn(React, 'useEffect').mockImplementation(((fn: any) => fn()) as any);
  });

  function mockSearch(map: Record<string, string | undefined>) {
    const get = (key: string) => (map[key] !== undefined ? (map[key] as string) : null);
    return {
      get,
      toString: () =>
        new URLSearchParams(
          Object.entries(map).filter(([, v]) => v !== undefined) as any,
        ).toString(),
    } as any;
  }

  it('triggers signIn when not logged in and no signup', () => {
    mockUseAuth.mockReturnValue({ isLoggedIn: false } as any);
    mockUseSearchParams.mockReturnValue(mockSearch({ ref: undefined }));

    useAuthCheck();

    expect(mockSignIn).toHaveBeenCalledWith(
      'subrite',
      expect.objectContaining({ callbackUrl: expect.stringContaining('/auth-check?') }),
    );
  });

  it('redirects to signup when signup=true', () => {
    mockUseAuth.mockReturnValue({ isLoggedIn: false } as any);
    mockUseSearchParams.mockReturnValue(mockSearch({ signup: 'true', reference: '/x' }));

    useAuthCheck();

    const href = (window as any).location.href as string;
    expect(href.startsWith('https://subrite.example.com/auth/signup')).toBe(true);
    expect(href).toContain('callbackUrl=');
  });

  it('replaces route when already logged in', () => {
    mockUseAuth.mockReturnValue({ isLoggedIn: true } as any);
    mockUseSearchParams.mockReturnValue(mockSearch({ reference: '/home' }));

    useAuthCheck();

    const { __replaceMock } = require('next/navigation') as any;
    expect(__replaceMock).toHaveBeenCalledWith('/home');
  });

  it('replaces to root when no reference present', () => {
    mockUseAuth.mockReturnValue({ isLoggedIn: true } as any);
    mockUseSearchParams.mockReturnValue(mockSearch({}));

    useAuthCheck();

    const { __replaceMock } = require('next/navigation') as any;
    expect(__replaceMock).toHaveBeenCalledWith('/');
  });

  it('logs error if signup redirect URL construction fails', () => {
    mockUseAuth.mockReturnValue({ isLoggedIn: false } as any);
    // Force invalid env to trigger URL constructor failure
    (process.env as any).NEXT_PUBLIC_SUBRITE_URL = 'not-a-valid-url';
    mockUseSearchParams.mockReturnValue(mockSearch({ signup: 'true' }));

    useAuthCheck();

    expect(console.error).toHaveBeenCalledWith('AuthCheck redirect error', expect.anything());
  });
});
