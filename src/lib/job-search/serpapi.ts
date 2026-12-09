import { createHash } from 'node:crypto';
import { getDatabase } from '../db';
import { normalizeSearchText } from './normalize';
import { jobRequirements } from './requirements';

type ProviderErrorCode = 'BUDGET_EXHAUSTED' | 'SOURCE_UNAVAILABLE' | 'NOT_CONFIGURED';

export class JobProviderError extends Error {
  constructor(public readonly code: ProviderErrorCode) {
    super(code);
  }
}

function monthlyCap() {
  const configured = process.env.SERPAPI_MONTHLY_CAP?.trim();
  if (!configured) return 200;
  if (!/^\d+$/.test(configured)) throw new JobProviderError('NOT_CONFIGURED');
  const cap = Number(configured);
  if (!Number.isSafeInteger(cap) || cap > 2_147_483_647) throw new JobProviderError('NOT_CONFIGURED');
  return cap;
}

async function reservePage() {
  const cap = monthlyCap();
  const month = new Date().toISOString().slice(0, 7);
  const reserved = await getDatabase().$queryRaw<{ count: number }[]>`
    INSERT INTO "SerpApiUsage" ("month", "count")
    SELECT ${month}::text, 1 WHERE ${cap}::integer > 0
    ON CONFLICT ("month") DO UPDATE
      SET "count" = "SerpApiUsage"."count" + 1
      WHERE "SerpApiUsage"."count" < ${cap}::integer
    RETURNING "count"
  `;
  if (!reserved.length) throw new JobProviderError('BUDGET_EXHAUSTED');
}

function text(value: unknown, limit: number) {
  return typeof value === 'string' ? value.replace(/\0/g, '').trim().slice(0, limit) : '';
}

function object(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
}

function applyLink(options: unknown) {
  if (!Array.isArray(options)) return null;
  for (const option of options) {
    const value = text(object(option).link, 8192);
    const url = URL.parse(value);
    if (url && ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) {
      return url.href;
    }
  }
  return null;
}

function mapListing(value: unknown) {
  const input = object(value);
  const title = text(input.title, 500);
  if (!title) return null;
  const company = text(input.company_name, 500);
  const location = text(input.location, 500);
  const description = text(input.description, 50_000);
  const providerJobId = text(input.job_id, 8192) || null;
  const identity = providerJobId ?? JSON.stringify([title, company, location].map(normalizeSearchText));
  const stableKey = (providerJobId ? 'p:' : 'h:') + createHash('sha256').update(identity).digest('hex');
  const tags = Array.isArray(input.extensions)
    ? input.extensions.slice(0, 30).map(value => text(value, 500)).filter(Boolean)
    : [];

  return {
    stableKey, providerJobId, title, company, location, description, tags,
    applyUrl: applyLink(input.apply_options),
    skills: jobRequirements({ title, tags, description }).map(requirement => requirement.skill),
  };
}

async function fetchPage(apiKey: string, role: string, location: string, nextPage: string | null) {
  const url = new URL('https://serpapi.com/search.json');
  url.search = new URLSearchParams({ engine: 'google_jobs', q: role, location, hl: 'en', api_key: apiKey }).toString();
  if (nextPage) url.searchParams.set('next_page_token', nextPage);

  await reservePage();

  let payload: Record<string, unknown>;
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new JobProviderError('SOURCE_UNAVAILABLE');
    payload = object(await response.json());
  } catch {
    throw new JobProviderError('SOURCE_UNAVAILABLE');
  }

  const results = payload.jobs_results;
  const status = object(payload.search_metadata).status;
  const empty = results === undefined || (Array.isArray(results) && results.length === 0);
  const noResults = empty && payload.error === "Google hasn't returned any results for this query.";
  if (status !== 'Success' || (payload.error && !noResults)
    || (results !== undefined && !Array.isArray(results))) {
    throw new JobProviderError('SOURCE_UNAVAILABLE');
  }

  const items = Array.isArray(results)
    ? results.slice(0, 10).map(mapListing).filter(item => item !== null)
    : [];
  const next = object(payload.serpapi_pagination).next_page_token;
  return { items, next: typeof next === 'string' && next.length <= 8192 ? next : null };
}

export async function fetchListings(role: string, location: string) {
  const apiKey = process.env.SERPAPI_KEY?.trim();
  if (!apiKey) throw new JobProviderError('NOT_CONFIGURED');

  const listings = new Map<string, NonNullable<ReturnType<typeof mapListing>>>();
  const seenTokens = new Set<string>();
  let token: string | null = null;

  for (let index = 0; index < 3; index++) {
    const page = await fetchPage(apiKey, role, location, token);
    for (const listing of page.items) {
      if (!listings.has(listing.stableKey)) listings.set(listing.stableKey, listing);
    }
    if (!page.next || seenTokens.has(page.next)) break;
    seenTokens.add(page.next);
    token = page.next;
  }
  return [...listings.values()];
}
