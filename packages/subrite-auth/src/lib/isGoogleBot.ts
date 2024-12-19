import { inRange } from 'range_check';

export type BotResponse = {
  creationTime: string;
  prefixes: Array<{ ipv4Prefix: string; ipv6Prefix: string }>;
};

export default async function isGoogleBot(headers: Headers) {
  const ip = headers.get('x-real-ip') || headers.get('x-forwarded-for') || '';

  const response = await fetch(
    'https://developers.google.com/static/search/apis/ipranges/googlebot.json',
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
