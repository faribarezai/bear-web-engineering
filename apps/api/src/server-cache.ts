export interface CacheStats {
  hits: number;
  misses: number;
  upstreamCalls: number;
  invalidations: number;
  size: number;
  maxSize: number;
  ttlMs: number;
}

interface CacheEntry<V> {
  value: V;
  expiresAt: number;
}

/**
 * In-process TTL + LRU cache with request coalescing (single-flight).
 * Uses JavaScript Map insertion order for O(1) LRU eviction.
 */
export class TtlLruCache<K, V> {
  private readonly store = new Map<K, CacheEntry<V>>();
  private readonly inFlight = new Map<K, Promise<V>>();

  private hits = 0;
  private misses = 0;
  private upstreamCalls = 0;
  private invalidations = 0;

  constructor(
    private readonly maxSize: number,
    private readonly ttlMs: number
  ) {
    if (maxSize < 1) {
      throw new Error('Cache maxSize must be at least 1.');
    }
  }

  get(key: K): V | undefined {
    const entry = this.store.get(key);
    if (entry === undefined) {
      return undefined;
    }

    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }

    // Refresh LRU order: delete and re-insert as most recently used
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxSize) {
      // Evict least recently used (first entry in Map)
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  /**
   * Cache-aside lookup with request coalescing:
   * Concurrent cold requests for the same key share one single loader promise.
   */
  async getOrLoad(key: K, loader: () => Promise<V>): Promise<V> {
    const cached = this.get(key);
    if (cached !== undefined) {
      this.hits += 1;
      return cached;
    }

    this.misses += 1;

    const existingFlight = this.inFlight.get(key);
    if (existingFlight !== undefined) {
      return await existingFlight;
    }

    const loadPromise = (async (): Promise<V> => {
      this.upstreamCalls += 1;
      const value = await loader();
      this.set(key, value);
      return value;
    })();

    this.inFlight.set(key, loadPromise);

    try {
      return await loadPromise;
    } finally {
      this.inFlight.delete(key);
    }
  }

  invalidate(key: K): void {
    this.store.delete(key);
    this.invalidations += 1;
  }

  invalidateAll(): void {
    this.store.clear();
    this.invalidations += 1;
  }

  getStats(): CacheStats {
    // Purge expired entries before reporting current size
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (entry.expiresAt <= now) {
        this.store.delete(key);
      }
    }

    return {
      hits: this.hits,
      misses: this.misses,
      upstreamCalls: this.upstreamCalls,
      invalidations: this.invalidations,
      size: this.store.size,
      maxSize: this.maxSize,
      ttlMs: this.ttlMs,
    };
  }
}
