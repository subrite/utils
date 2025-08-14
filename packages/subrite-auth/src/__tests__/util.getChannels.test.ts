import { describe, it, expect, beforeEach } from '@jest/globals';

// Utility to fresh-load the module with a specific env using CommonJS require
function loadWithEnv(envValue?: string) {
  jest.resetModules();
  if (envValue === undefined) {
    delete (process.env as any).NEXT_PUBLIC_CONTENT_CHANNELS;
  } else {
    process.env.NEXT_PUBLIC_CONTENT_CHANNELS = envValue;
  }

  let mod: any;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    mod = require('../util/getChannels');
  });
  return mod as { getChannels: () => Record<string, number> };
}

describe('getChannels', () => {
  beforeEach(() => {
    jest.resetModules();
    delete (process.env as any).NEXT_PUBLIC_CONTENT_CHANNELS;
  });

  it('throws when NEXT_PUBLIC_CONTENT_CHANNELS is not set', () => {
    const { getChannels } = loadWithEnv(undefined);
    expect(() => getChannels()).toThrow('NEXT_PUBLIC_CONTENT_CHANNELS not set');
  });

  it('throws on invalid format', () => {
    const { getChannels } = loadWithEnv('video:1|bad');
    expect(() => getChannels()).toThrow(
      'NEXT_PUBLIC_CONTENT_CHANNELS has invalid format. Expected: "key:number|key:number"',
    );
  });

  it('throws when key starts with a digit', () => {
    const { getChannels } = loadWithEnv('9video:1|default:2');
    expect(() => getChannels()).toThrow(
      'NEXT_PUBLIC_CONTENT_CHANNELS has invalid format. Expected: "key:number|key:number"',
    );
  });

  it('parses valid channels string', () => {
    const { getChannels } = loadWithEnv('video:1|_type:4|default:5');
    const channels = getChannels();
    expect(channels).toEqual({ video: 1, _type: 4, default: 5 });
  });

  it('returns cached object instance on subsequent calls', () => {
    const { getChannels } = loadWithEnv('video:1|default:2');
    const a = getChannels();
    const b = getChannels();
    expect(a).toBe(b); // same object reference, indicates cache hit
  });
});
