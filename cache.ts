type Entry<T> = { value: T; storedAt: number; ttl: number };

const store = new Map<string, Entry<unknown>>();
const lastGood = new Map<string, Entry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

/**
 * Cache with request de-duplication and a "last good value" fallback.
 * If the loader throws and a previous value exists, the previous value is
 * returned and flagged as stale — never silently replaced by fake data.
 */
export async function cached<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<{ value: T; storedAt: number; stale: boolean }> {
  const now = Date.now();
  const hit = store.get(key) as Entry<T> | undefined;
  if (hit && now - hit.storedAt < hit.ttl * 1000) {
    return { value: hit.value, storedAt: hit.storedAt, stale: false };
  }

  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) {
    const value = await running;
    const stored = store.get(key) as Entry<T> | undefined;
    return { value, storedAt: stored?.storedAt ?? now, stale: false };
  }

  const promise = (async () => {
    const value = await loader();
    const entry: Entry<T> = { value, storedAt: Date.now(), ttl: ttlSeconds };
    store.set(key, entry);
    lastGood.set(key, entry);
    return value;
  })();

  inflight.set(key, promise);
  try {
    const value = await promise;
    return { value, storedAt: Date.now(), stale: false };
  } catch (error) {
    const fallback = lastGood.get(key) as Entry<T> | undefined;
    if (fallback) {
      return { value: fallback.value, storedAt: fallback.storedAt, stale: true };
    }
    throw error;
  } finally {
    inflight.delete(key);
  }
}

export function peekLastGood<T>(key: string): { value: T; storedAt: number } | null {
  const entry = lastGood.get(key) as Entry<T> | undefined;
  return entry ? { value: entry.value, storedAt: entry.storedAt } : null;
}

export function clearCache() {
  store.clear();
  inflight.clear();
}
