// In-memory Next.js cache handler (fetch cache + ISR). Keeps the container filesystem read-only at
// runtime: nothing is written to .next/cache, so ALL persistent writes go to DATA_DIR.
// The cache is per-process and resets on restart, which is fine for API-response caching.
const MAX_ENTRIES = 500;
const store = new Map();

export default class MemoryCacheHandler {
  constructor(options) {
    this.options = options;
  }
  async get(key) {
    const v = store.get(key);
    if (!v) return null;
    store.delete(key); // LRU: move to the end
    store.set(key, v);
    return v;
  }
  async set(key, data, ctx) {
    store.set(key, { value: data, lastModified: Date.now(), tags: (ctx && ctx.tags) || [] });
    while (store.size > MAX_ENTRIES) store.delete(store.keys().next().value);
  }
  async revalidateTag(tags) {
    const list = [tags].flat();
    for (const [k, v] of store) if (v.tags.some((t) => list.includes(t))) store.delete(k);
  }
  resetRequestCache() {}
}
