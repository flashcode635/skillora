# Phase 1 repository notes

- npm is used in the README. The initial checkout has no lockfile. Next.js is pinned to 16.4.6 and the checkout has no App Router pages or route handlers.
- `src/lib/github.ts` exports `analyze(username: string): Promise<Profile>`. It returns a complete profile. Chunking is Phase 2 work.
- `src/lib/skills.ts` exports `canonicalSkill(raw: string): CanonicalSkill | null` and `normalizeEvidence(repos: { name: string; topics: string[]; languages: { name: string; bytes: number }[] }[]): NormalizedSkill[]`.
- `src/lib/jobs.ts` exports `jobRequirements(job: StoredJob): JobRequirement[]` and `matchJob(job: StoredJob, skills: SkillInput[]): JobMatch | null`. The latter needs each skill's `topicOnly` flag.
- Jobs are stored by `src/lib/jobs.ts` in `${SKILLORA_DATA_DIR}/skillora.sqlite` or `data/skillora.sqlite`. Receipts are stored by `src/lib/store.ts` in `data/skillora.sqlite`. There is no SQLite file at the default path or a custom location configured in the local environment.
- Receipt rows contain a SHA-256 session hash and counts. There is no GitHub identifier or account mapping in the receipt schema. Imported receipts must remain private unless a verified mapping is supplied.

## Phase 1 local setup

1. Install with `npm ci` on Node 24 and run `npm run db:generate`.
2. In the ignored `.env`, set `DATABASE_URL` to the pooled Neon connection string and `DATABASE_URL_UNPOOLED` to the direct connection string for the same development database. Use a separate database for preview and production.
3. Set `BETTER_AUTH_URL=http://localhost:3000`, a random `BETTER_AUTH_SECRET`, and the GitHub App's `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`. Register `http://localhost:3000/api/auth/callback/github` and the corresponding preview callback for the environments you test. Give the GitHub App read-only access to email addresses.
4. Run `npm run db:deploy` against the development database before `npm run dev`.

## Legacy import rehearsal

Use a consistent copy of the SQLite database, including a SQLite backup of any active WAL database. Run `node scripts/inspect-sqlite.mjs /path/to/skillora.sqlite` to check integrity and counts. Run `npm run db:import-sqlite -- /path/to/skillora.sqlite` against a development database, then repeat it. The first run reports source and inserted counts. A repeat must report zero insertions. Each run compares every imported row against PostgreSQL inside the transaction. If jobs and receipts originated in separate database files, run the command once per file. Keep the SQLite source for cutover recovery.

## Phase 2 scan setup

Use the server-side `GITHUB_TOKEN` for public repository reads and set `CRON_SECRET` in the ignored local environment and in each Vercel environment. Deploy the new Prisma migration before enabling the scan routes. The migration adds a handwritten PostgreSQL partial unique index to enforce one active scan per user.

The queue scans 10 repository records per GraphQL page and follows GitHub pagination until it reaches the end. Forks and archived repositories are excluded before storage. Progress shows the number of stored eligible repositories. The total becomes known when pagination finishes. A failed rescan leaves the previous successful skill profile available.

Vercel Queues runs the worker. For local queue testing, link the Vercel project and use `vercel env pull` to refresh the local OIDC credentials. The maintenance cron retries pending queue publishes and marks expired inactive scans as failed. Verify the configured queue trigger on a Vercel preview.

Live verification remains pending for a full scan, interrupted processing, repeated delivery, rate-limit waits, owner isolation, and callback access.

The Phase 2 npm audit reported transitive advisories through the queue SDK and Prisma. Its proposed direct-package fixes require downgrades, so review compatible updates before preview.

## Phase 3 job search

Apply the job search migration before opening the jobs page. Job preferences are
stored per authenticated user. A completed scan with at least one detected skill
unlocks the preferences form.

The jobs API shares a six-hour pool by normalized role and location. Redis caches
ordered listing IDs and a timestamp in 256 slots of at most 2 KiB each. Slot
collisions are cache misses and each entry expires with the underlying search.
PostgreSQL is authoritative for search membership, the refresh
lease, and the atomic per-page budget. Existing job listings stay available when
the provider fails. The Phase 3 results view displays source listings. Experience
eligibility, GitHub skill ranking, and results pagination are Phase 4 work.

Set REDIS_URL, SERPAPI_KEY, and SERPAPI_MONTHLY_CAP using SECRETS-SETUP.txt.

## Phase 4 eligibility and ranking

The authenticated jobs API filters out listings when a recognized required
experience minimum exceeds the user's years. Unspecified and ambiguous wording
stays eligible. The existing evidence-weighted matcher orders eligible listings.
The results UI offers location, minimum match, and best-effort fresher filters,
plus 10 listings per page. A changed result revision resets paging.

Neo4j holds a rebuildable projection of listing-to-skill relationships. Skill
hints count distinct recent listings. GitHub account and repository details stay
in PostgreSQL. A refresh projects new listings and the maintenance cron
reconciles the graph. Run `npm run graph:rebuild` to reconcile it on demand.
Without Neo4j credentials or when the graph is unavailable, jobs still work
without hints.

## Local workspace recovery and scans

The authenticated workspace repairs a missing profile using the linked GitHub
account ID and GitHub's public identity endpoint. This does not list repositories.
The scan still starts only after the user presses Start scan.

With regular `next dev` outside Vercel and no Vercel OIDC token, the open scan
page advances the same database-backed worker one chunk at a time. Reopening
the page resumes from the saved cursor. Vercel deployments continue to dispatch
through Vercel Queues.
