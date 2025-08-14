import { describe, it, expect } from '@jest/globals';
import { bumpFailState, getFailState, withFailState } from '../lib/jwtFailState';
import type { JWT } from 'next-auth/jwt';

function makeToken(partial: Partial<JWT> = {}): JWT {
  return { ...partial } as unknown as JWT;
}

describe('jwtFailState utilities', () => {
  it('getFailState should default to count=0 and firstAt=now when absent', () => {
    const now = 1000;
    const token = makeToken();
    const state = getFailState(token, now);
    expect(state).toEqual({ count: 0, firstAt: now });
  });

  it('withFailState should set and clear fail state', () => {
    const token = makeToken();
    const withSet = withFailState(token, 2, 5000) as JWT & {
      refreshFailCount?: number;
      refreshFailFirstAt?: number;
    };
    expect(withSet.refreshFailCount).toBe(2);
    expect(withSet.refreshFailFirstAt).toBe(5000);

    const cleared = withFailState(withSet) as JWT & {
      refreshFailCount?: number;
      refreshFailFirstAt?: number;
    };
    expect(cleared.refreshFailCount).toBeUndefined();
    expect(cleared.refreshFailFirstAt).toBeUndefined();
  });

  it('bumpFailState should reset when outside window', () => {
    const windowMs = 60000; // 1 min
    const firstAt = 1000;
    const token = withFailState(makeToken(), 1, firstAt);
    const now = firstAt + windowMs + 1; // outside window
    const bumped = bumpFailState(token, now, windowMs) as JWT & {
      refreshFailCount?: number;
      refreshFailFirstAt?: number;
    };
    expect(bumped.refreshFailCount).toBe(1);
    expect(bumped.refreshFailFirstAt).toBe(now);
  });

  it('bumpFailState should increment within window', () => {
    const windowMs = 60000; // 1 min
    const firstAt = 1000;
    const token = withFailState(makeToken(), 1, firstAt);
    const now = firstAt + 30_000; // within window
    const bumped = bumpFailState(token, now, windowMs) as JWT & {
      refreshFailCount?: number;
      refreshFailFirstAt?: number;
    };
    expect(bumped.refreshFailCount).toBe(2);
    expect(bumped.refreshFailFirstAt).toBe(firstAt);
  });
});
