import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { decodeSearchCache, encodeSearchCache, searchCacheAddress, searchFreshnessMs } from '../src/lib/job-search/cache-entry';

test('bounded slots reject collisions and distinguish databases', () => {
  const addresses = Array.from({ length: 1000 }, (_, index) => searchCacheAddress(`search-${index}`));
  assert.equal(new Set(addresses.map(({ slot }) => slot)).size <= 256, true);

  const first = addresses[0];
  const collision = addresses.find(address => address.slot === first.slot && address.fingerprint !== first.fingerprint);
  assert(collision);
  const entry = encodeSearchCache(first, [], new Date());
  assert(entry);
  assert.equal(decodeSearchCache(collision, entry.value), null);
  assert.deepEqual(decodeSearchCache(first, entry.value)?.ids, []);

  const prod = searchCacheAddress('same-search', 'postgresql://user:secret@prod.test/skillora');
  const dev = searchCacheAddress('same-search', 'postgresql://user:secret@dev.test/skillora');
  const rotated = searchCacheAddress('same-search', 'postgresql://user:new-password@prod.test/skillora');
  assert.notEqual(prod.fingerprint, dev.fingerprint);
  assert.deepEqual(prod, rotated);
});

test('stores ordered IDs under the payload limit without extending search freshness', () => {
  const address = searchCacheAddress('search');
  const refreshedAt = new Date(Date.now() - 120_000);
  const ids = Array.from({ length: 30 }, () => randomUUID()).reverse();
  const entry = encodeSearchCache(address, ids, refreshedAt);
  assert(entry);
  assert(entry.ttl <= 6 * 3600 - 120);
  assert(Buffer.byteLength(entry.value) < 2048);
  assert.deepEqual(decodeSearchCache(address, entry.value), { ids, lastRefreshedAt: refreshedAt });

  assert.equal(encodeSearchCache(address, [...ids, 'overflow'], refreshedAt), null);
  assert.equal(encodeSearchCache(address, ['x'.repeat(2048)], refreshedAt), null);
  assert.equal(encodeSearchCache(address, ids, new Date(Date.now() - searchFreshnessMs)), null);
  assert.equal(decodeSearchCache(address, JSON.stringify([address.fingerprint, Date.now(), ['id', 'id']])), null);
  assert.equal(decodeSearchCache(address, JSON.stringify([address.fingerprint, Date.now() - searchFreshnessMs, ids])), null);
});
