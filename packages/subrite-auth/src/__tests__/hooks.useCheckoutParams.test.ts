import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// Next/navigation hooks are client-only; we'll mock them
jest.mock('next/navigation', () => ({
  useSearchParams: jest.fn(),
  usePathname: jest.fn(),
}));

import { useCheckoutParams } from '../hooks/useCheckoutParams';
import { useSearchParams, usePathname } from 'next/navigation';

const mockUseSearchParams = useSearchParams as jest.MockedFunction<typeof useSearchParams>;
const mockUsePathname = usePathname as jest.MockedFunction<typeof usePathname>;

describe('useCheckoutParams', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    (process.env as any).NEXT_PUBLIC_SUBRITE_URL = 'https://subrite.example.com';
    (process.env as any).NEXT_PUBLIC_NEXTAUTH_URL = 'https://app.example.com';
    delete (process.env as any).NEXT_PUBLIC_CHECKOUT_REFERENCE_FALLBACK;
  });

  function mockSearchParams(map: Record<string, string | undefined>) {
    const get = (key: string) => (map[key] !== undefined ? (map[key] as string) : null);
    return { get } as any;
  }

  it("uses explicit fallbackReference when pathname is '/' and no reference param", () => {
    mockUseSearchParams.mockReturnValue(mockSearchParams({}));
    mockUsePathname.mockReturnValue('/');

    const params = useCheckoutParams('/auth-check', '/fallback');
    const url = new URL('https://subrite.example.com');
    url.search = params;

    expect(url.searchParams.get('reference')).toBe('/fallback');
    const onCompleted = new URL(url.searchParams.get('onCheckoutCompletedUrl') as string);
    expect(onCompleted.searchParams.get('reference')).toBe('/fallback');
  });

  it("uses env fallback when pathname is '/' and fallbackReference arg is not provided", () => {
    (process.env as any).NEXT_PUBLIC_CHECKOUT_REFERENCE_FALLBACK = '/env-home';
    mockUseSearchParams.mockReturnValue(mockSearchParams({}));
    mockUsePathname.mockReturnValue('/');

    const params = useCheckoutParams('/auth-check');
    const url = new URL('https://subrite.example.com');
    url.search = params;

    expect(url.searchParams.get('reference')).toBe('/env-home');
  });

  it('falls back to default when neither arg nor env is provided', () => {
    mockUseSearchParams.mockReturnValue(mockSearchParams({}));
    mockUsePathname.mockReturnValue('/');

    const params = useCheckoutParams('/auth-check');
    const url = new URL('https://subrite.example.com');
    url.search = params;

    expect(url.searchParams.get('reference')).toBe('/hjem');
  });

  it('uses existing reference param when present', () => {
    mockUseSearchParams.mockReturnValue(mockSearchParams({ reference: '/from-query' }));
    mockUsePathname.mockReturnValue('/');

    const params = useCheckoutParams('/auth-check', '/ignored');
    const url = new URL('https://subrite.example.com');
    url.search = params;

    expect(url.searchParams.get('reference')).toBe('/from-query');
  });

  it('uses pathname when not root', () => {
    mockUseSearchParams.mockReturnValue(mockSearchParams({}));
    mockUsePathname.mockReturnValue('/article/123');

    const params = useCheckoutParams();
    const url = new URL('https://subrite.example.com');
    url.search = params;

    expect(url.searchParams.get('reference')).toBe('/article/123');
  });

  it('throws when required env vars are missing', () => {
    delete (process.env as any).NEXT_PUBLIC_SUBRITE_URL;
    mockUseSearchParams.mockReturnValue(mockSearchParams({}));
    mockUsePathname.mockReturnValue('/');

    expect(() => useCheckoutParams()).toThrow('NEXT_PUBLIC_SUBRITE_URL is not configured');
  });

  it('throws when NEXT_PUBLIC_NEXTAUTH_URL is missing', () => {
    (process.env as any).NEXT_PUBLIC_SUBRITE_URL = 'https://subrite.example.com';
    delete (process.env as any).NEXT_PUBLIC_NEXTAUTH_URL;
    mockUseSearchParams.mockReturnValue(mockSearchParams({}));
    mockUsePathname.mockReturnValue('/');

    expect(() => useCheckoutParams()).toThrow('NEXT_PUBLIC_NEXTAUTH_URL is not configured');
  });
});
