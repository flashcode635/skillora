import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { matchJob, type JobMatch, type SkillInput, type StoredJob } from './job-search/matcher.ts';

// Phase 3: real job postings ingested from free public job-board APIs
// (Remotive and Arbeitnow). Jobs are stored with their original application
// URLs; matching is a deterministic formula over the canonical skill
// dictionary — no LLM, no invented postings.

export { jobRequirements, type JobRequirement } from './job-search/requirements.ts';
export { fresherFriendly, matchJob, type JobMatch, type SkillInput, type StoredJob } from './job-search/matcher.ts';
export type Filters = { minMatch?: number; city?: string; fresher?: boolean };

const MAX_AGE_DAYS = 30;
let db: DatabaseSync | undefined;
function database() {
  if (!db) {
    const dir = process.env.SKILLORA_DATA_DIR ?? join(process.cwd(), 'data');
    mkdirSync(dir, { recursive: true });
    db = new DatabaseSync(join(dir, 'skillora.sqlite'));
    db.exec(`CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY, source TEXT NOT NULL, title TEXT NOT NULL, company TEXT NOT NULL,
      url TEXT NOT NULL, location TEXT NOT NULL, tags TEXT NOT NULL, description TEXT NOT NULL,
      posted_at TEXT NOT NULL, ingested_at TEXT NOT NULL);
      CREATE UNIQUE INDEX IF NOT EXISTS jobs_url ON jobs(url);
      CREATE INDEX IF NOT EXISTS jobs_posted ON jobs(posted_at);`);
  }
  db.prepare('DELETE FROM jobs WHERE posted_at < ?').run(new Date(Date.now() - MAX_AGE_DAYS * 86400000).toISOString());
  return db;
}

export function saveJobs(jobs: StoredJob[]): { saved: number; skipped: number } {
  let saved = 0, skipped = 0;
  const insert = database().prepare('INSERT OR IGNORE INTO jobs VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  for (const job of jobs) {
    const result = insert.run(job.id, job.source, job.title, job.company, job.url, job.location,
      JSON.stringify(job.tags), job.description, job.posted_at, new Date().toISOString());
    if (result.changes > 0) saved += 1; else skipped += 1;
  }
  return { saved, skipped };
}

export function jobCount(): number {
  return (database().prepare('SELECT COUNT(*) AS n FROM jobs').get() as { n: number }).n;
}

export function clearJobs() {
  database().exec('DELETE FROM jobs');
}

// City aliases used by Indian job seekers.
const CITY_ALIASES: Record<string, string[]> = {
  bangalore: ['bengaluru'], bengaluru: ['bangalore'], gurgaon: ['gurugram'], gurugram: ['gurgaon'],
};
export function cityMatches(location: string, city: string): boolean {
  const haystack = location.toLowerCase();
  const needle = city.trim().toLowerCase();
  if (!needle) return true;
  if (haystack.includes(needle)) return true;
  return (CITY_ALIASES[needle] ?? []).some(alias => haystack.includes(alias));
}

export function allJobs(): StoredJob[] {
  const rows = database().prepare('SELECT id, source, title, company, url, location, tags, description, posted_at FROM jobs ORDER BY posted_at DESC').all() as (Omit<StoredJob, 'tags'> & { tags: string })[];
  return rows.map(row => ({ ...row, tags: JSON.parse(row.tags) as string[] }));
}

export function rankJobs(skills: SkillInput[], filters: Filters): { total: number; unfiltered: number; results: JobMatch[] } {
  const jobs = allJobs();
  const unfilteredMatches = jobs.map(job => matchJob(job, skills)).filter((m): m is JobMatch => m !== null);
  const minMatch = Math.max(0, Math.min(100, filters.minMatch ?? 0));
  const results = unfilteredMatches
    .filter(match => match.match_pct >= minMatch)
    .filter(match => !filters.city || cityMatches(match.location, filters.city))
    .filter(match => !filters.fresher || match.fresher_friendly)
    .sort((a, b) => b.match_pct - a.match_pct || Date.parse(b.posted_at) - Date.parse(a.posted_at) || a.title.localeCompare(b.title))
    .slice(0, 50);
  return { total: jobs.length, unfiltered: unfilteredMatches.length, results };
}
