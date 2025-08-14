import { describe, it, expect, beforeEach, jest } from '@jest/globals';

jest.mock('next/navigation', () => ({
  useSearchParams: jest.fn(),
  usePathname: jest.fn(),
}));

import { useSignupUrl } from '../hooks/useSignupUrl';
import { useSearchParams, usePathname } from 'next/navigation';

const mockUseSearchParams = useSearchParams as jest.MockedFunction<typeof useSearchParams>;
const mockUsePathname = usePathname as jest.MockedFunction<typeof usePathname>;

describe('useSignupUrl', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (process.env as any).NEXT_PUBLIC_NEXTAUTH_URL = 'https://app.example.com';
  });

  function mockSearchParams(map: Record<string, string | undefined>) {
    const get = (key: string) => (map[key] !== undefined ? (map[key] as string) : null);
    return { get } as any;
  }

  it('builds signup URL with signup=true and pathname reference', () => {
    mockUseSearchParams.mockReturnValue(mockSearchParams({}));
    mockUsePathname.mockReturnValue('/story/xyz');

    const url = useSignupUrl('/auth-check');
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe('https://app.example.com/auth-check');
    expect(parsed.searchParams.get('reference')).toBe('/story/xyz');
    expect(parsed.searchParams.get('signup')).toBe('true');
  });

  it('uses existing reference param', () => {
    mockUseSearchParams.mockReturnValue(mockSearchParams({ reference: '/from-query' }));
    mockUsePathname.mockReturnValue('/ignored');

    const url = useSignupUrl('/auth-check');
    const parsed = new URL(url);
    expect(parsed.searchParams.get('reference')).toBe('/from-query');
    expect(parsed.searchParams.get('signup')).toBe('true');
  });
});
