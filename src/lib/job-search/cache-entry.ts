import { createHash } from 'node:crypto';

export const searchFreshnessMs = 6 * 60 * 60 * 1000;
const maxEntryBytes = 2048;
const maxListings = 30;
const namespace = 'skillora:search-cache:v2:';

type CacheAddress = { slot: string; fingerprint: string };

export function searchCacheAddress(searchKey: string, databaseUrl?: string): CacheAddress {
  const database = URL.parse(databaseUrl ?? '');
  const scope = database
    ? [database.host, database.pathname, database.searchParams.get('schema') ?? 'public']
    : [];
  const fingerprint = createHash('sha256').update(JSON.stringify([scope, searchKey])).digest('hex');

  // One byte of the hash limits this namespace to 256 disposable Redis keys.
  return { slot: namespace + fingerprint.slice(0, 2), fingerprint };
}

export function encodeSearchCache(address: CacheAddress, ids: string[], refreshedAt: Date) {
  if (ids.length > maxListings) return null;
  const refreshedAtMs = refreshedAt.getTime();
  const ttl = Math.ceil((refreshedAtMs + searchFreshnessMs - Date.now()) / 1000);
  if (!Number.isFinite(ttl) || ttl <= 0 || ttl > searchFreshnessMs / 1000) return null;
  const value = JSON.stringify([address.fingerprint, refreshedAtMs, ids]);
  if (Buffer.byteLength(value) > maxEntryBytes) return null;

  return { ttl, value };
}

export function decodeSearchCache(address: CacheAddress, value: string) {
  if (Buffer.byteLength(value) > maxEntryBytes) return null;
  try {
    const entry: unknown = JSON.parse(value);
    if (!Array.isArray(entry) || entry.length !== 3) return null;
    const [fingerprint, refreshedAtMs, ids] = entry;
    if (fingerprint !== address.fingerprint || typeof refreshedAtMs !== 'number'
      || !Number.isSafeInteger(refreshedAtMs) || !Array.isArray(ids) || ids.length > maxListings
      || ids.some(id => typeof id !== 'string' || !id) || new Set(ids).size !== ids.length) return null;

    const age = Date.now() - refreshedAtMs;
    if (age < 0 || age >= searchFreshnessMs) return null;
    return { ids: ids as string[], lastRefreshedAt: new Date(refreshedAtMs) };
  } catch {
    return null;
  }
}
