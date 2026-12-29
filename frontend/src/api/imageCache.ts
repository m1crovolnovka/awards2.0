import { getToken, apiBase } from './client';

const MEMORY = new Map<string, string>();
const INFLIGHT = new Map<string, Promise<string | null>>();
const CACHE_NAME = 'ga-media-v2';

function resolveUrl(path: string): string {
  if (path.startsWith('http')) return path;
  return `${apiBase()}${path}`;
}

/** Instant hit from in-memory object URLs (same session / navigation). */
export function peekCachedImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return MEMORY.get(path) ?? null;
}

async function readFromCacheApi(fullUrl: string): Promise<Blob | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(fullUrl);
    if (!hit || !hit.ok) return null;
    return await hit.blob();
  } catch {
    return null;
  }
}

async function writeToCacheApi(fullUrl: string, response: Response): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(fullUrl, response);
  } catch {
    /* private mode / quota */
  }
}

async function loadImage(path: string): Promise<string | null> {
  const mem = MEMORY.get(path);
  if (mem) return mem;

  const fullUrl = resolveUrl(path);

  const cachedBlob = await readFromCacheApi(fullUrl);
  if (cachedBlob) {
    const url = URL.createObjectURL(cachedBlob);
    MEMORY.set(path, url);
    return url;
  }

  const token = getToken();
  try {
    const res = await fetch(fullUrl, {
      // Respect Cache-Control; URLs include ?v= so updates stay correct
      cache: 'default',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return null;

    await writeToCacheApi(fullUrl, res.clone());
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    MEMORY.set(path, url);
    return url;
  } catch {
    return null;
  }
}

/** Shared fetch with memory + Cache API + HTTP cache. Do not revoke returned URLs. */
export function getCachedImageUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return Promise.resolve(null);

  const mem = MEMORY.get(path);
  if (mem) return Promise.resolve(mem);

  const pending = INFLIGHT.get(path);
  if (pending) return pending;

  const promise = loadImage(path).finally(() => {
    INFLIGHT.delete(path);
  });
  INFLIGHT.set(path, promise);
  return promise;
}

/** Warm cache in background (home → nomination navigations feel instant). */
export function prefetchImages(paths: Array<string | null | undefined>): void {
  for (const path of paths) {
    if (path && !MEMORY.has(path) && !INFLIGHT.has(path)) {
      void getCachedImageUrl(path);
    }
  }
}
