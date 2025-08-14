import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// Mock range_check to avoid pulling ESM-only transitive deps from node_modules
jest.mock('range_check', () => ({ inRange: jest.fn() }));
import { inRange } from 'range_check';
// Load actual module; we'll mock fetch
import isGoogleBot from '../lib/isGoogleBot';

describe('isGoogleBot (integration, mocked fetch)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (global as any).fetch = jest.fn();
  });

  it('returns false when no IP headers present', async () => {
    const headers = new Headers();
    const result = await isGoogleBot(headers);
    expect(result).toBe(false);
  });

  it('returns true when IP matches a returned CIDR', async () => {
    (inRange as unknown as jest.Mock).mockReturnValue(true);
    (global as any).fetch.mockResolvedValue({
      json: async () => ({
        prefixes: [{ ipv4Prefix: '8.8.8.0/24', ipv6Prefix: '' }],
      }),
    });
    const headers = new Headers([['x-real-ip', '8.8.8.8']]);
    const result = await isGoogleBot(headers);
    expect(result).toBe(true);
  });

  it('returns false when IP does not match any CIDR', async () => {
    (inRange as unknown as jest.Mock).mockReturnValue(false);
    (global as any).fetch.mockResolvedValue({
      json: async () => ({ prefixes: [{ ipv4Prefix: '10.0.0.0/8', ipv6Prefix: '' }] }),
    });
    const headers = new Headers([['x-forwarded-for', '203.0.113.10']]);
    const result = await isGoogleBot(headers);
    expect(result).toBe(false);
  });
});
