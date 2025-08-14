import { describe, it, expect } from '@jest/globals';

describe('hooks/index re-exports', () => {
  it('exports expected hooks', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const hooks = require('../hooks');
    expect(typeof hooks.useAuth).toBe('function');
    expect(typeof hooks.useAuthCheck).toBe('function');
    expect(typeof hooks.useCheckoutParams).toBe('function');
    expect(typeof hooks.useLoginUrl).toBe('function');
    expect(typeof hooks.useLogOutUrl).toBe('function');
    expect(typeof hooks.useSignOut).toBe('function');
    expect(typeof hooks.useSignupUrl).toBe('function');
  });
});
