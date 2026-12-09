import { getDatabase } from '../db';
import { getGraphDriver, graphConfigured, graphDatabase } from '../graph';
import type { RelatedSkill } from './rank';

const listingLifetimeMs = 30 * 86400_000;
const batchSize = 100;

type ProjectionListing = { id: string; skills: string[]; lastSeenAt: Date };
let constraints: Promise<void> | undefined;

async function ensureConstraints() {
  if (!constraints) {
    constraints = (async () => {
      const session = getGraphDriver().session({ database: graphDatabase() });
      try {
        await session.run('CREATE CONSTRAINT skillora_listing_id IF NOT EXISTS FOR (j:SkilloraListing) REQUIRE j.id IS UNIQUE', {}, { timeout: 3000 });
        await session.run('CREATE CONSTRAINT skill_name IF NOT EXISTS FOR (s:Skill) REQUIRE s.name IS UNIQUE', {}, { timeout: 3000 });
      } finally {
        await session.close();
      }
    })().catch(error => {
      constraints = undefined;
      throw error;
    });
  }
  await constraints;
}

export async function projectListings(listings: ProjectionListing[]) {
  if (!graphConfigured() || !listings.length) return;
  await ensureConstraints();

  const rows = listings.map(({ id, skills, lastSeenAt }) => ({
    id, skills: [...new Set(skills)].sort(), lastSeenAt: lastSeenAt.toISOString(),
  }));
  const session = getGraphDriver().session({ database: graphDatabase() });
  try {
    await session.run(`
      UNWIND $rows AS row
      WITH row ORDER BY row.id
      MERGE (job:SkilloraListing {id: row.id})
      SET job.id = job.id
      WITH job, row
      WHERE job.lastSeenAt IS NULL OR job.lastSeenAt < row.lastSeenAt
      SET job.lastSeenAt = row.lastSeenAt
      WITH job, row
      OPTIONAL MATCH (job)-[old:REQUIRES]->(skill:Skill)
      WHERE NOT skill.name IN row.skills
      WITH job, row, collect(old) AS outdated
      FOREACH (relationship IN outdated | DELETE relationship)
      WITH job, row
      UNWIND row.skills AS name
      MERGE (skill:Skill {name: name})
      MERGE (job)-[:REQUIRES]->(skill)
    `, { rows }, { timeout: 4000 });
  } finally {
    await session.close();
  }
}

export async function reconcileListingGraph(maxRunMs = Infinity) {
  if (!graphConfigured()) return { projected: 0, complete: true };
  const source = getDatabase();
  const cutoff = new Date(Date.now() - listingLifetimeMs);
  const deadline = Date.now() + maxRunMs;
  let afterId: string | undefined;
  let projected = 0;

  while (Date.now() < deadline) {
    const rows: ProjectionListing[] = await source.listing.findMany({
      where: { lastSeenAt: { gte: cutoff }, ...(afterId ? { id: { gt: afterId } } : {}) },
      orderBy: { id: 'asc' },
      take: batchSize,
      select: { id: true, skills: true, lastSeenAt: true },
    });
    await projectListings(rows);
    projected += rows.length;
    if (rows.length < batchSize) {
      const session = getGraphDriver().session({ database: graphDatabase() });
      try {
        await session.run(`
          MATCH (job:SkilloraListing) WHERE job.lastSeenAt < $cutoff
          DETACH DELETE job
        `, { cutoff: cutoff.toISOString() }, { timeout: 4000 });
      } finally {
        await session.close();
      }
      return { projected, complete: true };
    }
    afterId = rows.at(-1)?.id;
  }

  return { projected, complete: false };
}

async function readRelated(userSkills: string[], missingSkills: string[]): Promise<RelatedSkill[]> {
  const session = getGraphDriver().session({ database: graphDatabase() });
  try {
    const result = await session.executeRead(tx => tx.run(`
      UNWIND $missingSkills AS name
      MATCH (needed:Skill {name: name})<-[:REQUIRES]-(job:SkilloraListing)-[:REQUIRES]->(known:Skill)
      WHERE known.name IN $userSkills AND job.lastSeenAt >= $cutoff
      WITH name, known.name AS related, count(DISTINCT job) AS jobs
      ORDER BY name, jobs DESC, related ASC
      RETURN name, head(collect(related)) AS related
    `, {
      missingSkills,
      userSkills,
      cutoff: new Date(Date.now() - listingLifetimeMs).toISOString(),
    }), { timeout: 1300 });

    return result.records.map(row => ({ missing: row.get('name'), fromYourSkill: row.get('related') }));
  } finally {
    await session.close();
  }
}

export async function findRelatedSkills(userSkills: string[], missingSkills: string[]) {
  if (!graphConfigured() || !userSkills.length || !missingSkills.length) return null;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      readRelated(userSkills, missingSkills).catch(() => null),
      new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 1800); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
