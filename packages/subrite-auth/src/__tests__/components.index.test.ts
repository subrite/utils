import { describe, it, expect } from '@jest/globals';

describe('components/index re-exports', () => {
  it('exports SessionContextProviders', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const components = require('../components');
    expect(typeof components.SessionContextProviders).toBe('function');
  });
});
