/**
 *
 * NEXT_PUBLIC_CONTENT_CHANNELS be like 'video:1|_type:4|default:5'
 */

const channel_cache = {
  channels: null,
} as {
  channels: Channels | null;
};

type Channels = {
  [key: string]: number;
};

const contentChannels = process.env?.NEXT_PUBLIC_CONTENT_CHANNELS;

export function getChannels(): Channels {
  if (channel_cache.channels) {
    return channel_cache.channels;
  }

  if (!contentChannels) {
    throw new Error('NEXT_PUBLIC_CONTENT_CHANNELS not set');
  }

  // Strict validation: Only allow specific format like "key:number|key:number"
  if (!contentChannels.match(/^[a-zA-Z_][a-zA-Z0-9_]*:\d+(\|[a-zA-Z_][a-zA-Z0-9_]*:\d+)*$/)) {
    throw new Error(
      'NEXT_PUBLIC_CONTENT_CHANNELS has invalid format. Expected: "key:number|key:number"',
    );
  }

  const channels: Channels = contentChannels.split('|').reduce((acc, channel) => {
    const [key, value] = channel.split(':');
    acc[key] = parseInt(value, 10);
    return acc;
  }, {} as Channels);

  channel_cache.channels = channels;

  return channels;
}
