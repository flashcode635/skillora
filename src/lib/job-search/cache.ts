import { createClient } from 'redis';

import { decodeSearchCache, encodeSearchCache, searchCacheAddress } from './cache-entry';

export { searchFreshnessMs } from './cache-entry';

let client: ReturnType<typeof createClient> | undefined;
let connection: Promise<unknown> | undefined;
let nextConnectionAttempt = 0;

async function withRedis<T>(operation: (instance: ReturnType<typeof createClient>) => Promise<T>) {
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;

  try {
    if (!client) {
      client = createClient({
        url,
        socket: { connectTimeout: 1500, reconnectStrategy: false },
        disableOfflineQueue: true,
        commandOptions: { timeout: 800, rejectInFlight: true },
      });
      client.on('error', () => {});
    }

    if (!client.isReady) {
      if (!connection && Date.now() >= nextConnectionAttempt) {
        connection = client.connect().catch(() => {
          nextConnectionAttempt = Date.now() + 15_000;
        }).finally(() => { connection = undefined; });
      }
      await connection;
      if (!client.isReady) return null;
    }

    return await operation(client);
  } catch {
    return null;
  }
}

export async function readSearchCache(key: string) {
  const address = searchCacheAddress(key, process.env.DATABASE_URL);
  const value = await withRedis(instance => instance.get(address.slot));
  return typeof value === 'string' ? decodeSearchCache(address, value) : null;
}

export async function writeSearchCache(key: string, ids: string[], lastRefreshedAt: Date) {
  const address = searchCacheAddress(key, process.env.DATABASE_URL);
  const entry = encodeSearchCache(address, ids, lastRefreshedAt);
  if (!entry) return;

  await withRedis(instance => instance.set(address.slot, entry.value, { EX: entry.ttl }));
}
