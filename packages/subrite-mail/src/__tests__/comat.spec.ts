import { describe, expect, it } from '@jest/globals';

describe('compatibility', () => {
  it('should throw error if fetch is not in the scope', async () => {
    //@ts-expect-error global.fetch is not defined
    global.fetch = undefined;
    expect(() => require('../index')).toThrowError('fetch is not available. Please use a polyfill');
  });
});
