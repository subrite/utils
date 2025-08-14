import { describe, it, expect } from '@jest/globals';
import { safeParseUrl } from '../util/safeParseUrl';

describe('safeParseUrl', () => {
  it('parses valid URL', () => {
    const url = safeParseUrl('https://example.com/x?y=1');
    expect(url?.hostname).toBe('example.com');
  });

  it('returns null for invalid URL', () => {
    const url = safeParseUrl('not-a-url');
    expect(url).toBeNull();
  });

  it('returns null when input is undefined', () => {
    const url = safeParseUrl(undefined);
    expect(url).toBeNull();
  });
});
