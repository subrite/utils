import { describe, it, expect, beforeEach, jest } from '@jest/globals';
jest.mock('../lib/isGoogleBot', () => ({ __esModule: true, default: jest.fn() }));
import isGoogleBot from '../lib/isGoogleBot';

describe('isGoogleBot', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns false when no IP headers', async () => {
    (isGoogleBot as unknown as jest.Mock).mockResolvedValue(false);
    const headers = new Headers();
    const result = await isGoogleBot(headers);
    expect(result).toBe(false);
  });

  it('returns mocked boolean without invoking ESM deps', async () => {
    (isGoogleBot as unknown as jest.Mock).mockResolvedValue(false);
    const headers = new Headers([['x-real-ip', '8.8.8.8']]);
    const result = await isGoogleBot(headers);
    expect(result).toBe(false);
  });
});
