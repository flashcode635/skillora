# Skillora

Skillora helps developers answer two questions when reading a job listing: **Which requirements can I demonstrate with my public GitHub projects? Which ones still need evidence?** Sign in with GitHub, scan your repositories, and choose a role and city. Skillora ranks eligible jobs and shows the repositories behind each skill match.

## Using Skillora

1. **Scan your projects.** From the dashboard, open **GitHub scan** and start a scan. Skillora reads languages, topics, and metadata from public repositories you own. It skips forks and archived repositories.
2. **Inspect your skill profile.** Expand a skill to see the repositories that contributed it. Each entry distinguishes language evidence from a skill identified only through repository topics. A repository can support several skills.
3. **Choose the work you want.** Once the scan finds a recognized skill, set your target role, city, and years of relevant experience. Enter `0` if you are looking for your first role.
4. **Review job matches.** Skillora searches Google Jobs through SerpAPI. It filters out listings whose stated minimum experience exceeds yours, then ranks the remaining listings by skill match. You can narrow results by location, minimum match, and fresher-friendly roles, or follow a listing’s application link.

### Reading a match score

Suppose your repository uses **TypeScript**, has a **React** topic, and has no evidence of **Rust**. A listing titled *Developer* that asks for “TypeScript, React and Rust” receives a **58% skill match**. The matcher gives TypeScript one point for language evidence, React 0.75 for topic evidence, and Rust zero. That covers 1.75 of the three requirements.

The profile recognizes known skill names and aliases, including `reactjs` for React. A language counts when it represents more than 5% of a repository’s reported language bytes. Related technologies can earn partial credit, and a direct match on a skill in the job title can increase the score. If a listing contains no recognized requirements, the app displays **Match unavailable**. [Skill dictionary](src/lib/skills.ts) · [Matching rules](src/lib/job-search/matcher.ts)

## Local development

Use **Node.js 24**, npm, a Neon PostgreSQL development database, and a GitHub OAuth client. For the complete scan-to-jobs workflow, you also need a server-side GitHub token for public repository reads and a SerpAPI key for Google Jobs.

### 1. Install dependencies

```bash
git clone https://github.com/flashcode635/skillora.git
cd skillora
npm ci
```

### 2. Configure the development environment

Create a `.env` file in the project root using the template below. Replace the angle-bracketed values. For GitHub sign-in, register `http://localhost:3000/api/auth/callback/github` as the callback URL. You can generate the Better Auth secret with `openssl rand -base64 32`.

```dotenv
# Pooled and direct connections to the same development database
DATABASE_URL="<pooled Neon connection string>"
DATABASE_URL_UNPOOLED="<direct Neon connection string>"

# GitHub sign-in
BETTER_AUTH_URL="http://localhost:3000"
BETTER_AUTH_SECRET="<random secret>"
GITHUB_CLIENT_ID="<OAuth client ID>"
GITHUB_CLIENT_SECRET="<OAuth client secret>"

# Scan worker and job provider
GITHUB_TOKEN="<token for public GitHub API reads>"
SERPAPI_KEY="<SerpAPI key>"
```

### 3. Initialize the database and start the app

```bash
npm run db:generate -- --config prisma7.config.ts
npm run db:deploy -- --config prisma7.config.ts
npm run dev
```

Open [Skillora locally](http://localhost:3000), sign in, and start a scan. In local development the scan page advances the worker in batches. If you close the tab, reopen the scan page to continue. A successful scan starts a one-hour cooldown before the next scan.

### 4. Run the checks

```bash
npm run typecheck
npm run test:jobs
```

The tests exercise experience requirements, ranking and pagination, and the search cache. They use local fixtures and do not consume SerpAPI requests.

## How the app fits together

| Component | Responsibility |
| --- | --- |
| [Next.js App Router](src/app) | Serves the dashboard, scan progress, skill profiles, preferences, and job results. Better Auth handles GitHub sign-in. |
| [Scan worker](src/lib/scans/worker.ts) | Pages through the GitHub API, saves progress, and records which repositories support each skill. |
| [PostgreSQL and Prisma](prisma/schema.prisma) | Store accounts, sessions, job preferences, scan results, repository evidence, and job listings. Better Auth encrypts stored OAuth tokens. |
| [Job search](src/lib/job-search) | Fetches listings for a role and location, reuses recent results, and ranks them against the user’s latest successful scan with recognized skills. |

### Optional services and provider limits

| Setting | Effect |
| --- | --- |
| `REDIS_URL` | Adds a cache for job-search results. PostgreSQL holds the saved listings. |
| `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD` | Enable graph-based hints connecting a missing job skill to a skill the user already has. Set `NEO4J_DATABASE` to select a database. |
| `SERPAPI_MONTHLY_CAP` | Limits provider pages fetched per month. The default is 200 pages across the app. A single search refresh can fetch up to three pages. |

## Deployment

Set the environment variables for the target deployment, change `BETTER_AUTH_URL` to its public URL, and register the corresponding `/api/auth/callback/github` callback on GitHub. Apply the checked-in migrations to the target database with `npm run db:deploy -- --config prisma7.config.ts`. The production build command is `npm run build`.

On Vercel, the `scan` queue delivers scan batches in the background. Set `CRON_SECRET` for the daily maintenance endpoint, which retries pending deliveries and prunes listings last seen more than 30 days ago. [Queue and cron configuration](vercel.json)

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| GitHub sign-in returns to the wrong host | Match `BETTER_AUTH_URL` to the app’s origin and check the callback registered on GitHub. |
| Sign-in works but a local scan stalls | Reopen the scan page. Verify that the separate `GITHUB_TOKEN` can read public repositories through GitHub’s GraphQL API. |
| Job preferences are locked | Open the skill profile and check whether a completed scan found a recognized language or topic. |
| Jobs shows saved results | Check the displayed refresh time. Skillora can reuse a previous search when a refresh fails. Check the SerpAPI key and monthly cap if fresh results stay unavailable. |
