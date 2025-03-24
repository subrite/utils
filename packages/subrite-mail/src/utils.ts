export function getConfig() {
  if (global?.subriteMailSDKConfig) {
    return global.subriteMailSDKConfig;
  }

  const m2mToken = process.env.SUBRITE_M2M_TOKEN;
  let baseUrl = process.env.SUBRITE_API_URL;

  if (!m2mToken) {
    throw new Error('SUBRITE_M2M_TOKEN is required');
  }
  if (!baseUrl || baseUrl === '' || !baseUrl.startsWith('http')) {
    if (process.env.SUBRITE_API_URL_WARNING !== 'false') {
      console.warn('SUBRITE_API_URL is not set or invalid. Defaulting to https://api.subrite.no');
    }
    baseUrl = 'https://api.subrite.no';
  }

  global.subriteMailSDKConfig = {
    m2mToken,
    baseUrl,
    headers: {
      Authorization: `Bearer ${m2mToken}`,
      'Content-Type': 'application/json',
    },
  };
  return global.subriteMailSDKConfig;
}
