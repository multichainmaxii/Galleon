/** A small in-memory memo so a page and its share card do not both query the chain. */
type Entry = { at: number; value: Promise<unknown> };
// Pages and route handlers are bundled apart, so the store hangs off the
// process rather than this module: one lookup then serves both.
const shared = globalThis as typeof globalThis & { __galleonCache?: Map<string, Entry> };
const store = (shared.__galleonCache ??= new Map<string, Entry>());

export function remember<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
  /** Results that fail this test are returned but not kept. */
  keep: (value: T) => boolean = () => true,
): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && now - hit.at < ttlMs) return hit.value as Promise<T>;
  const value = load();
  store.set(key, { at: now, value });
  const forget = () => {
    if (store.get(key)?.value === value) store.delete(key);
  };
  value.then((result) => {
    if (!keep(result)) forget();
  }, forget);
  if (store.size > 500) {
    for (const [k, entry] of store) if (now - entry.at > ttlMs) store.delete(k);
  }
  return value;
}
