import { describe, it, expect, beforeEach, jest } from '@jest/globals';

jest.mock('next/navigation', () => ({
  useSearchParams: jest.fn(),
  usePathname: jest.fn(),
}));

import { useLoginUrl } from '../hooks/useLoginUrl';
import { useSearchParams, usePathname } from 'next/navigation';

const mockUseSearchParams = useSearchParams as jest.MockedFunction<typeof useSearchParams>;
const mockUsePathname = usePathname as jest.MockedFunction<typeof usePathname>;

describe('useLoginUrl', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (process.env as any).NEXT_PUBLIC_NEXTAUTH_URL = 'https://app.example.com';
  });

  function mockSearchParams(map: Record<string, string | undefined>) {
    const get = (key: string) => (map[key] !== undefined ? (map[key] as string) : null);
    return { get } as any;
  }

  it('builds login URL using pathname when reference is not provided', () => {
    mockUseSearchParams.mockReturnValue(mockSearchParams({}));
    mockUsePathname.mockReturnValue('/article/abc');

    const url = useLoginUrl('/auth-check');
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe('https://app.example.com/auth-check');
    expect(parsed.searchParams.get('reference')).toBe('/article/abc');
  });

  it('uses existing reference from search params', () => {
    mockUseSearchParams.mockReturnValue(mockSearchParams({ reference: '/from-query' }));
    mockUsePathname.mockReturnValue('/ignored');

    const url = useLoginUrl('/auth-check');
    const parsed = new URL(url);
    expect(parsed.searchParams.get('reference')).toBe('/from-query');
  });

  it('uses default /auth-check when no argument is provided', () => {
    mockUseSearchParams.mockReturnValue(mockSearchParams({}));
    mockUsePathname.mockReturnValue('/p/1');

    const url = useLoginUrl();
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe('https://app.example.com/auth-check');
    expect(parsed.searchParams.get('reference')).toBe('/p/1');
  });
});
