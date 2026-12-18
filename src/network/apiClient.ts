let apiDisabled = false;

function isKnownStaticHost(): boolean {
  if (typeof window === 'undefined') return true;
  const host = (window.location.hostname || '').toLowerCase();
  if (!host) return true;
  if (
    host.endsWith('.netlify.app') ||
    host.endsWith('.netlify.live') ||
    host.endsWith('.vercel.app') ||
    host.endsWith('.github.io') ||
    host.endsWith('.pages.dev') ||
    host.endsWith('.surge.sh')
  ) {
    return true;
  }
  return false;
}

export function isBackendApiAvailable(): boolean {
  if (apiDisabled) return false;
  if (isKnownStaticHost()) {
    apiDisabled = true;
    return false;
  }
  return true;
}

export async function safeApiFetch(
  input: string,
  init?: RequestInit
): Promise<Response | null> {
  if (!isBackendApiAvailable()) return null;
  try {
    const res = await fetch(input, init);
    if (res.status === 404 || res.status === 405 || res.status === 501) {
      apiDisabled = true;
      return null;
    }
    return res;
  } catch {
    apiDisabled = true;
    return null;
  }
}
