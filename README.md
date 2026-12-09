# Skillora

Skillora turns your public GitHub work into a skill profile and shows how it matches job listings for your target role and city. Each profile skill links back to the repositories that support it. Job results show which requirements you meet, where the evidence comes from, and which skills are missing.

## From GitHub to a job match

1. **Sign in with GitHub** and open **GitHub scan**. With your consent, Skillora reads the languages, topics, and metadata of public repositories you own. It skips forks and archived repositories.
2. **Review your skill profile** at `/dashboard/skills`. You can see which repositories contributed evidence for each skill and whether the signal came from a repository topic. Scan progress is saved between batches. After a successful scan, you can start another in one hour.
3. **Set your preferences** at `/onboarding` once a scan finds a recognized skill. Choose your target role, location, and years of relevant experience.
4. **Explore matches** at `/jobs`. Skillora fetches Google Jobs listings through SerpAPI, screens out roles whose stated minimum experience exceeds yours, and ranks the rest by skill match. Filter by location, minimum match, or entry-level roles, then open the application link when one is available.

## Run locally

Use Node.js 24 and npm. From the project root, run `npm ci`, then create a local `.env` file. Set the following values for the features you want to run.

| Feature | Environment variables | What to configure |
| --- | --- | --- |
| Database | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Pooled and direct connection strings for the same Neon PostgreSQL development database. Prisma uses the direct connection for migrations. |
| GitHub sign-in | `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Set the base URL to `http://localhost:3000`, generate a random auth secret, and register `http://localhost:3000/api/auth/callback/github` as the GitHub OAuth callback. |
| Repository scans | `GITHUB_TOKEN` | A server-side token that can read public repository metadata through the GitHub API. |
| Live job search | `SERPAPI_KEY`, optionally `SERPAPI_MONTHLY_CAP` | A SerpAPI key for Google Jobs. The default budget is 200 provider pages per month. |
| Optional services | `REDIS_URL` or Neo4j credentials, or both | Redis caches job searches. Neo4j supplies related-skill hints when `NEO4J_URI`, `NEO4J_USER`, and `NEO4J_PASSWORD` are set. |

Generate the Prisma client, apply the checked-in migrations to your development database, and start Next.js.

```bash
npm run db:generate -- --config prisma7.config.ts
npm run db:deploy -- --config prisma7.config.ts
npm run dev
```

Open [Skillora on localhost](http://localhost:3000). During local development, keep the scan page open while a scan runs. Returning to the page lets it resume from saved progress.

## Checks

```bash
npm run typecheck
npm run test:jobs
```

The job tests cover experience filtering, skill ranking, and search-cache behavior.

## Deployment and stored data

The Vercel deployment uses a queue to process scan batches and a daily maintenance job to recover pending scans and prune old listings. Set the database and feature credentials for the deployment, register its GitHub OAuth callback, and set `CRON_SECRET` for maintenance. Apply the database migrations before serving the app. [Vercel configuration](vercel.json)

PostgreSQL stores account and session records, job preferences, scan progress, and repository-level skill evidence. This lets you revisit your profile and use the most recent successful scan with recognized skills while another scan is in progress. Better Auth encrypts stored OAuth tokens. [Database schema](prisma/schema.prisma)
