export function getConfig() {
  if (global?.subriteMailSDKConfig) {
    return global.subriteMailSDKConfig;
  }

  const m2mToken = process.env.SUBRITE_M2M_TOKEN;
  const baseUrl = process.env.SUBRITE_API_URL;

  if (!m2mToken) {
    throw new Error('SUBRITE_M2M_TOKEN is required');
  }
  if (!baseUrl) {
    console.warn('SUBRITE_API_URL is not set. Defaulting to https://api.subrite.no');
  }

  global.subriteMailSDKConfig = {
    m2mToken,
    baseUrl: baseUrl ?? 'https://api.subrite.no',
    headers: {
      Authorization: `Bearer ${m2mToken}`,
    },
  };
  return global.subriteMailSDKConfig;
}
