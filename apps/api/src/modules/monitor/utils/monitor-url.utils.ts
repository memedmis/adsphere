export function hostnameFromMonitorUrl(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

/** Landing URL yalnızca izlenen sitenin hostname'ine aitse true döner. */
export function urlMatchesSiteHost(siteUrl: string, pageUrl: string): boolean {
  try {
    const siteHost = hostnameFromMonitorUrl(siteUrl);
    const pageHost = hostnameFromMonitorUrl(pageUrl);
    return siteHost === pageHost;
  } catch {
    return false;
  }
}

export function filterUrlsForSite(siteUrl: string, urls: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of urls) {
    if (!raw?.trim()) continue;
    if (!urlMatchesSiteHost(siteUrl, raw)) continue;
    const key = raw.replace(/\/+$/, '') || raw;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(raw);
  }

  if (result.length === 0) {
    try {
      result.push(new URL(siteUrl).toString());
    } catch {
      result.push(siteUrl);
    }
  }

  return result;
}
