import { randomUUID } from 'node:crypto';
import type { Listing } from '@/generated/prisma/client';
import { getDatabase } from '../db';
import { readSearchCache, searchFreshnessMs, writeSearchCache } from './cache';
import { searchIdentity } from './normalize';
import { fetchListings, JobProviderError } from './serpapi';

type JobPool = { items: Listing[]; lastRefreshedAt: Date; stale: boolean; freshlyFetched?: boolean };

export class JobPoolUnavailable extends Error {
  constructor(public readonly code: 'NO_DATA' | 'REFRESHING') {
    super(code);
  }
}

async function loadSearch(key: string) {
  return getDatabase().search.findUnique({
    where: { key },
    include: {
      listings: { orderBy: { position: 'asc' }, select: { listing: true } },
    },
  });
}

function storedPool(search: Awaited<ReturnType<typeof loadSearch>>, stale: boolean): JobPool | null {
  if (!search?.lastRefreshedAt) return null;
  return { items: search.listings.map(({ listing }) => listing), lastRefreshedAt: search.lastRefreshedAt, stale };
}

async function cachePool(key: string, pool: JobPool) {
  await writeSearchCache(key, pool.items.map(({ id }) => id), pool.lastRefreshedAt);
  return pool;
}

function recentPool(search: Awaited<ReturnType<typeof loadSearch>>) {
  const pool = storedPool(search, false);
  return pool && Date.now() - pool.lastRefreshedAt.getTime() < searchFreshnessMs ? pool : null;
}

export async function getJobPool(role: string, location: string): Promise<JobPool> {
  const database = getDatabase();
  const identity = searchIdentity(role, location);
  const { key } = identity;
  const cached = await readSearchCache(key);
  if (cached) {
    const items = await database.listing.findMany({ where: { id: { in: cached.ids } } });
    if (items.length === cached.ids.length) {
      const byId = new Map(items.map(item => [item.id, item]));
      return {
        items: cached.ids.flatMap(id => byId.get(id) ?? []),
        lastRefreshedAt: cached.lastRefreshedAt,
        stale: false,
      };
    }
  }

  const previous = await loadSearch(key);
  const fresh = recentPool(previous);
  if (fresh) return cachePool(key, fresh);
  const stale = storedPool(previous, true);

  if (!previous) await database.search.createMany({ data: identity, skipDuplicates: true });

  const now = new Date();
  const refreshToken = randomUUID();
  const lease = await database.search.updateMany({
    where: {
      key,
      AND: [
        { OR: [{ lastRefreshedAt: null }, { lastRefreshedAt: { lte: new Date(now.getTime() - searchFreshnessMs) } }] },
        { OR: [{ leaseExpiresAt: null }, { leaseExpiresAt: { lte: now } }] },
        { OR: [{ retryAfter: null }, { retryAfter: { lte: now } }] },
      ],
    },
    data: { refreshToken, leaseExpiresAt: new Date(now.getTime() + 60_000) },
  });

  if (!lease.count) {
    const current = await loadSearch(key);
    const fresh = recentPool(current);
    if (fresh) return cachePool(key, fresh);
    const saved = storedPool(current, true) ?? stale;
    if (saved) return saved;
    throw new JobPoolUnavailable(current?.leaseExpiresAt && current.leaseExpiresAt > now ? 'REFRESHING' : 'NO_DATA');
  }

  try {
    const incoming = await fetchListings(identity.role, identity.location);
    const ordered = incoming.map(item => item.stableKey);
    const lastRefreshedAt = new Date();
    const updated = await database.$transaction(async tx => {
      const claimed = await tx.search.updateMany({
        where: { key, refreshToken, leaseExpiresAt: { gt: new Date() } },
        data: { lastRefreshedAt, lastError: null, retryAfter: null, refreshToken: null, leaseExpiresAt: null },
      });
      if (!claimed.count) return null;

      const search = await tx.search.findUniqueOrThrow({ where: { key }, select: { id: true } });
      const listings = incoming.map(item => ({ ...item, id: randomUUID() }));
      const saved = listings.length ? await tx.$queryRaw<Listing[]>`
        INSERT INTO "Listing" (
          "id", "stableKey", "providerJobId", "title", "company", "location",
          "description", "applyUrl", "tags", "skills", "lastSeenAt"
        )
        SELECT
          item."id", item."stableKey", item."providerJobId", item."title", item."company", item."location",
          item."description", item."applyUrl", item."tags", item."skills", ${lastRefreshedAt}
        FROM jsonb_to_recordset(${JSON.stringify(listings)}::jsonb) AS item (
          "id" text, "stableKey" text, "providerJobId" text, "title" text, "company" text, "location" text,
          "description" text, "applyUrl" text, "tags" text[], "skills" text[]
        )
        ORDER BY item."stableKey"
        ON CONFLICT ("stableKey") DO UPDATE SET
          "providerJobId" = EXCLUDED."providerJobId", "title" = EXCLUDED."title",
          "company" = EXCLUDED."company", "location" = EXCLUDED."location",
          "description" = EXCLUDED."description", "applyUrl" = EXCLUDED."applyUrl",
          "tags" = EXCLUDED."tags", "skills" = EXCLUDED."skills",
          "lastSeenAt" = GREATEST("Listing"."lastSeenAt", EXCLUDED."lastSeenAt")
        RETURNING *
      ` : [];
      const byKey = new Map(saved.map(item => [item.stableKey, item]));
      const items = ordered.flatMap(stableKey => byKey.get(stableKey) ?? []);
      await tx.searchListing.deleteMany({ where: { searchId: search.id } });
      if (items.length) {
        await tx.searchListing.createMany({
          data: items.map((item, position) => ({ searchId: search.id, listingId: item.id, position })),
        });
      }
      return { items, lastRefreshedAt, stale: false };
    }, { timeout: 15_000 });

    if (updated) return cachePool(key, { ...updated, freshlyFetched: true });
    const current = await loadSearch(key);
    const saved = recentPool(current) ?? storedPool(current, true);
    if (saved) return saved;
    throw new JobPoolUnavailable('REFRESHING');
  } catch (error) {
    if (error instanceof JobPoolUnavailable) throw error;

    const code = error instanceof JobProviderError ? error.code : 'REFRESH_FAILED';
    const failedAt = new Date();
    const nextMonth = Date.UTC(failedAt.getUTCFullYear(), failedAt.getUTCMonth() + 1, 1);
    const retryAfter = new Date(code === 'BUDGET_EXHAUSTED'
      ? Math.min(nextMonth, failedAt.getTime() + 5 * 60_000)
      : failedAt.getTime() + 60_000);

    try {
      await database.search.updateMany({
        where: { key, refreshToken },
        data: { lastError: code, retryAfter, refreshToken: null, leaseExpiresAt: null },
      });
    } catch {
      // The lease will expire if its error or release could not be saved.
      console.error('Unable to record job refresh failure', { code });
    }
    if (stale) return stale;
    throw new JobPoolUnavailable('NO_DATA');
  }
}
