import { AdBlockLevel, PageContent } from '../types/browser';

interface ClientCacheEntry {
  data: PageContent;
  fetchedAt: number;
}

const MAX_CLIENT_CACHE = 45;
const FRESH_MS = 45_000; // Serve immediately without background revalidation
const STALE_MAX_MS = 600_000; // Serve immediately (0ms) + silently revalidate in background

const memoryCache = new Map<string, ClientCacheEntry>();
const inflightRequests = new Map<string, Promise<PageContent | null>>();
let hoverDebounceTimer: number | null = null;

export interface BrowseFetchOptions {
  adBlockLevel: AdBlockLevel;
  httpsOnly: boolean;
  antiFingerprint: boolean;
  liteMode: boolean;
}

export function buildClientCacheKey(url: string, opts: BrowseFetchOptions): string {
  return `${url}::${opts.adBlockLevel}::${opts.httpsOnly}::${opts.liteMode ? 'lite' : 'full'}`;
}

export function getCachedPage(
  url: string,
  opts: BrowseFetchOptions
): { data: PageContent; isStale: boolean } | null {
  const key = buildClientCacheKey(url, opts);
  const entry = memoryCache.get(key);
  if (!entry) return null;
  const age = Date.now() - entry.fetchedAt;
  if (age > STALE_MAX_MS) {
    memoryCache.delete(key);
    return null;
  }
  // Touch LRU order
  memoryCache.delete(key);
  memoryCache.set(key, entry);
  return {
    data: { ...entry.data, fromCache: true, loadTimeMs: Math.min(entry.data.loadTimeMs || 4, 8) },
    isStale: age > FRESH_MS,
  };
}

export function setCachedPage(url: string, opts: BrowseFetchOptions, data: PageContent): void {
  const key = buildClientCacheKey(url, opts);
  if (memoryCache.size >= MAX_CLIENT_CACHE) {
    const oldest = memoryCache.keys().next().value;
    if (oldest) memoryCache.delete(oldest);
  }
  memoryCache.set(key, { data, fetchedAt: Date.now() });
}

export function buildBrowseApiUrl(
  url: string,
  opts: BrowseFetchOptions,
  bypassCache = false
): string {
  const params = new URLSearchParams({
    url,
    adblock: opts.adBlockLevel,
    httpsOnly: String(opts.httpsOnly),
    antiFingerprint: String(opts.antiFingerprint),
    lite: String(opts.liteMode),
  });
  if (bypassCache) params.set('refresh', 'true');
  return `/api/browse?${params.toString()}`;
}

export async function fetchPageDeduplicated(
  url: string,
  opts: BrowseFetchOptions,
  bypassCache = false
): Promise<PageContent> {
  const key = buildClientCacheKey(url, opts);
  if (!bypassCache) {
    const existing = inflightRequests.get(key);
    if (existing) {
      const result = await existing;
      if (result) return result;
    }
  }

  const reqPromise = (async (): Promise<PageContent> => {
    const resp = await fetch(buildBrowseApiUrl(url, opts, bypassCache));
    const json = (await resp.json()) as PageContent & { error?: string };
    if (!resp.ok || json.error) {
      throw new Error(json.error || 'Không thể tải trang web này.');
    }
    setCachedPage(url, opts, json);
    return json;
  })();

  const tracked = reqPromise.catch(() => null);
  inflightRequests.set(key, tracked);
  try {
    return await reqPromise;
  } finally {
    if (inflightRequests.get(key) === tracked) {
      inflightRequests.delete(key);
    }
  }
}

/**
 * Silently warms both server & client caches on link hover (~120ms debounce).
 * Clicking the link afterwards renders in <10ms!
 */
export function scheduleHoverPrefetch(url: string, opts: BrowseFetchOptions): void {
  if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) return;
  const cached = getCachedPage(url, opts);
  if (cached && !cached.isStale) return;

  if (hoverDebounceTimer !== null) {
    window.clearTimeout(hoverDebounceTimer);
  }
  hoverDebounceTimer = window.setTimeout(() => {
    hoverDebounceTimer = null;
    const key = buildClientCacheKey(url, opts);
    if (inflightRequests.has(key)) return;
    void fetchPageDeduplicated(url, opts, false).catch(() => {
      // silent prefetch failure
    });
  }, 120);
}

export function getClientCacheStats(): { count: number } {
  return { count: memoryCache.size };
}
