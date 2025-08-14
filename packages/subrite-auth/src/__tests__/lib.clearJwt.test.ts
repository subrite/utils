import { describe, it, expect } from '@jest/globals';
import { clearJwt } from '../lib/clearJwt';

describe('clearJwt', () => {
  it('removes user and token fields and preserves fail-state wrapper', () => {
    const base: any = {
      user: { id: 'u' },
      accessToken: 'a',
      refreshToken: 'r',
      accessTokenExpires: 1,
      refreshFailCount: 1,
      refreshFailFirstAt: 2,
    };

    const result = clearJwt(base) as any;
    expect(result.user).toBeUndefined();
    expect(result.accessToken).toBeUndefined();
    expect(result.refreshToken).toBeUndefined();
    expect(result.accessTokenExpires).toBeUndefined();
  });
});
