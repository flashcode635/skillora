# Skillora

Skillora matches job listings to skills you can demonstrate in your public GitHub repositories. Sign in with GitHub, scan your projects, and choose a role, location, and experience level. Each job card shows the skills you matched, the repositories behind those matches, and the skills you could build next.

## Using the workspace

| Screen | What you can do |
| --- | --- |
| Dashboard · `/dashboard` | Check scan progress, preview your top skills, and revisit your job preferences. |
| GitHub scan · `/scan` | Start a scan of public repositories you own. Skillora skips forks and archived repositories and saves its progress between batches. |
| Skill profile · `/dashboard/skills` | Expand a skill to see the repositories that support it, their languages and topics, and links to the projects on GitHub. |
| Preferences · `/onboarding` | After a scan finds at least one recognized skill, choose your target role, location, and years of experience. Enter `0` for your first role. |
| Jobs · `/jobs` | Review ranked listings, filter by location, minimum match, or fresher-friendly roles, and open an employer’s listing when an application link is available. |

## How a repository becomes a job match

**Collect evidence.** The scan worker requests ten repositories at a time through GitHub’s GraphQL API. It reads repository metadata, topics, and language byte counts. A language contributes evidence when it accounts for more than 5% of the repository’s reported language bytes. Recognized topic aliases count too, so a project tagged `reactjs` can support React even when GitHub lists TypeScript as its language. The count beside a skill is the number of distinct repositories supporting it. [GitHub collector](src/lib/github.ts) · [Skill dictionary](src/lib/skills.ts) · [Scan worker](src/lib/scans/worker.ts)

**Find eligible listings.** Skillora searches Google Jobs through SerpAPI for the saved role and location. People searching for the same normalized role and location can reuse the same listings for six hours. Each user’s experience and skill evidence are applied separately. For example, with two years of experience you can see a role asking for “2–4 years,” while one explicitly requiring three years is filtered out. A listing with an unspecified minimum remains eligible. [Search pool](src/lib/job-search/pool.ts) · [Experience rules](src/lib/job-search/experience.ts)

**Explain the score.** The matcher extracts requirements from the job title, tags, and description. Language evidence earns full credit, topic-only evidence earns 0.75, and related technologies can earn partial credit. A direct match on a title requirement can add a bonus. Listings with no recognized requirements display **Match unavailable**. The job card separates direct matches, inferred skills, and gaps. [Matcher](src/lib/job-search/matcher.ts) · [Ranking and filters](src/lib/job-search/rank.ts)

For example, take a listing titled *Developer* whose description asks for **TypeScript, React and Rust**. A profile with TypeScript language evidence, a React topic, and no Rust evidence earns **58%**, calculated as `(1 + 0.75 + 0) / 3`, rounded to a percentage. The React and TypeScript matches each point back to a repository. Rust appears under **Skills to build**.

## Run locally

Use **Node.js 24**, npm, a Neon PostgreSQL development database, and a GitHub OAuth client. The scan worker also needs a server-side GitHub token. Fetching fresh job listings requires a SerpAPI key.

```bash
git clone https://github.com/flashcode635/skillora.git
cd skillora
npm ci
```

Create a `.env` file in the project root. Use the pooled and direct connection strings for the **same** development database. In your GitHub OAuth settings, register `http://localhost:3000/api/auth/callback/github` as the callback URL. Generate the Better Auth secret with `openssl rand -base64 32`.

```dotenv
DATABASE_URL="<pooled Neon connection string>"
DATABASE_URL_UNPOOLED="<direct Neon connection string>"

BETTER_AUTH_URL="http://localhost:3000"
BETTER_AUTH_SECRET="<generated secret>"
GITHUB_CLIENT_ID="<GitHub OAuth client ID>"
GITHUB_CLIENT_SECRET="<GitHub OAuth client secret>"

GITHUB_TOKEN="<server token for public GitHub API reads>"
SERPAPI_KEY="<SerpAPI key for Google Jobs>"
```

Generate the Prisma client, apply the migrations, and start the development server.

```bash
npm run db:generate -- --config prisma7.config.ts
npm run db:deploy -- --config prisma7.config.ts
npm run dev
```

Open [Skillora on localhost](http://localhost:3000). During local development the scan page advances the worker, so keep it open or return to it to resume. After a completed scan, wait one hour before starting another. While a new scan runs, the workspace continues to use the last completed scan that found skills.

## Development and deployment

The UI uses Next.js App Router, React, and Tailwind CSS. Better Auth handles GitHub sign-in and encrypts stored OAuth tokens. Prisma and PostgreSQL store account and session records, preferences, scan progress, repository evidence, and job listings. [App routes](src/app) · [Authentication](src/lib/auth.ts) · [Database schema](prisma/schema.prisma)

| Command | Purpose |
| --- | --- |
| `npm run test:jobs` | Run fixture-based tests for experience parsing, ranking, filters, pagination, and cache behavior. |
| `npm run typecheck` | Check TypeScript after generating the Prisma client. |
| `npm run build` | Generate the Prisma client and build the production app. |
| `npm start` | Serve the production build on port 3000. |

For a Vercel deployment, configure the production origin in `BETTER_AUTH_URL` and register its GitHub callback. Apply the migrations to the deployment database. Production scans use the Vercel `scan` queue. Set `CRON_SECRET` for the daily maintenance route, which retries pending scan deliveries and removes listings last seen more than 30 days ago. [Queue and cron configuration](vercel.json)

| Optional setting | What it enables |
| --- | --- |
| `SERPAPI_MONTHLY_CAP` | An app-wide limit on provider pages. The default is 200 pages per month. One search refresh can request up to three pages. |
| `REDIS_URL` | A faster lookup of cached listing IDs. The listings themselves live in PostgreSQL. |
| `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD` | Job cards can show when a missing skill often appears in listings alongside one of your skills. Use `NEO4J_DATABASE` to choose a database. |

## Troubleshooting

- **Sign-in works but scans fail.** Check the server’s `GITHUB_TOKEN`. Sign-in uses the OAuth client credentials, while the scan worker uses this separate token to query GitHub.
- **Preferences or jobs are locked.** Open the skill profile. Saving preferences requires a completed scan with recognized skills. Job search also requires saved preferences.
- **Results show an older refresh time.** Skillora can serve saved listings when a provider refresh fails or the monthly budget is exhausted. The jobs page shows when those listings were last refreshed.
