import { describe, it, expect, beforeEach } from '@jest/globals';

import { useLogOutUrl } from '../hooks/useLogOutUrl';

describe('useLogOutUrl', () => {
  beforeEach(() => {
    (process.env as any).NEXT_PUBLIC_SUBRITE_URL = 'https://subrite.example.com';
    (process.env as any).NEXT_PUBLIC_SUBRITE_CLIENT_ID = 'client-123';
    (process.env as any).NEXT_PUBLIC_NEXTAUTH_URL = 'https://app.example.com';
  });

  it('builds logout URL with client_id and default post_logout_redirect_uri', () => {
    const url = new URL(useLogOutUrl());
    expect(url.origin + url.pathname).toBe('https://subrite.example.com/api/oidc/session/end');
    expect(url.searchParams.get('client_id')).toBe('client-123');
    const redirect = url.searchParams.get('post_logout_redirect_uri') as string;
    expect(redirect).toBe('https://app.example.com/auth-check/signout');
  });

  it('accepts custom callbackUrl', () => {
    const url = new URL(useLogOutUrl('/bye'));
    expect(url.searchParams.get('post_logout_redirect_uri')).toBe('https://app.example.com/bye');
  });
});
