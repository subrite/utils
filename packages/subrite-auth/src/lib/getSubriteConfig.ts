import type { SubriteConfig } from '@subrite/next-auth-provider';

// cache
let subriteConfig: SubriteConfig | null = null;

export function getSubriteConfig() {
  if (subriteConfig) {
    return subriteConfig;
  }
  if (!process.env.NEXT_PUBLIC_SUBRITE_CLIENT_ID) {
    throw new Error('NEXT_PUBLIC_SUBRITE_CLIENT_ID is not set');
  }

  if (!process.env.SUBRITE_CLIENT_SECRET) {
    throw new Error('SUBRITE_CLIENT_SECRET is not set');
  }

  if (!process.env.NEXT_PUBLIC_SUBRITE_URL) {
    throw new Error('NEXT_PUBLIC_SUBRITE_URL is not set');
  }

  subriteConfig = {
    clientId: process.env.NEXT_PUBLIC_SUBRITE_CLIENT_ID,
    clientSecret: process.env.SUBRITE_CLIENT_SECRET,
    subriteUrl: process.env.NEXT_PUBLIC_SUBRITE_URL,
  };
  return subriteConfig as SubriteConfig;
}

export function getSubriteAPIUrl(path: string) {
  const api = process.env.SUBRITE_API_URL;
  if (!api) {
    throw new Error('SUBRITE_API_URL is not set');
  }
  return `${api}${path}`;
}
