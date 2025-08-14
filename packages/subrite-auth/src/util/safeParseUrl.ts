// Helper function to safely parse URL
export function safeParseUrl(url: string | undefined): URL | null {
  if (!url) return null;
  try {
    return new URL(url);
  } catch (err) {
    console.error('Invalid URL provided:', err);
    return null;
  }
}
