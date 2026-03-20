import { inRange } from 'range_check';

export type BotResponse = {
  creationTime: string;
  prefixes: Array<{ ipv4Prefix: string; ipv6Prefix: string }>;
};

export default async function isGoogleBot(headers: Headers) {
  // Get IP from headers - note: these can be spoofed
  // In production, ensure your reverse proxy sets these correctly
  const xRealIp = headers.get('x-real-ip');
  const xForwardedFor = headers.get('x-forwarded-for');

  // Use the first IP from x-forwarded-for if it exists (leftmost = original client)
  const ip = xRealIp || (xForwardedFor ? xForwardedFor.split(',')[0].trim() : '') || '';

  if (!ip) {
    return false;
  }

  const response = await fetch(
    'https://developers.google.com/static/crawling/ipranges/common-crawlers.json',
    {
      next: {
        tags: ['googlebot', 'system'],
        revalidate: 60 * 60 * 24,
      },
    },
  );

  const ips = (await response.json()) as BotResponse;
  return ips.prefixes.some((ipv) => inRange(ip, ipv.ipv4Prefix || ipv.ipv6Prefix));
}
