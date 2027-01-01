interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();

export function getCached<T>(key: string): T | null {
  const hit = memoryCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return hit.value as T;
}

export function setCached<T>(key: string, value: T, ttlMs: number): void {
  // Prevent unbounded growth in long-lived server processes
  if (memoryCache.size > 500) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

class RequestQueue {
  private chain: Promise<void> = Promise.resolve();
  private lastRun = 0;

  constructor(private readonly minIntervalMs: number) {}

  schedule<T>(fn: () => Promise<T>): Promise<T> {
    const run = async (): Promise<T> => {
      const wait = Math.max(0, this.minIntervalMs - (Date.now() - this.lastRun));
      if (wait > 0) {
        await new Promise((resolve) => setTimeout(resolve, wait));
      }
      this.lastRun = Date.now();
      return fn();
    };

    const next = this.chain.then(run, run);
    this.chain = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }
}

// AniList allows ~90 req/min; 300ms spacing keeps bursts responsive while staying safe
export const anilistQueue = new RequestQueue(300);
// Jikan v4 allows 3 req/sec; queue at 350ms spacing
export const jikanQueue = new RequestQueue(350);

export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  retries = 1
): Promise<Response> {
  let attempt = 0;
  while (true) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(url, {
        ...init,
        signal: init.signal ?? controller.signal,
      });
      if ((res.status === 429 || res.status === 503) && attempt < retries) {
        attempt++;
        const retryAfter = Number(res.headers.get("retry-after"));
        const delayMs = !Number.isNaN(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 2000)
          : 900 * attempt;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      return res;
    } finally {
      clearTimeout(timer);
    }
  }
}
