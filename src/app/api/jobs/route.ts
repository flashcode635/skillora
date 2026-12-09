import { createHash } from 'node:crypto';
import { after } from 'next/server';
import { getDatabase } from '@/lib/db';
import { findRelatedSkills, projectListings } from '@/lib/job-search/graph';
import { getJobPool, JobPoolUnavailable } from '@/lib/job-search/pool';
import { parsePreferences, preferenceFields } from '@/lib/job-search/preferences';
import { filterListings, paginateListings, rankEligibleListings } from '@/lib/job-search/rank';
import { getSession } from '@/lib/session';

export const maxDuration = 60;
const noStore = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'UNAUTHENTICATED' }, { status: 401 });

  const database = getDatabase();
  const userId = session.user.id;
  const [profile, scan] = await Promise.all([
    database.userProfile.findUnique({ where: { userId }, select: preferenceFields }),
    database.scan.findFirst({
      where: { userId, status: 'DONE', skills: { some: {} } },
      orderBy: [{ finishedAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        skills: { select: { skill: true, topicOnly: true } },
        evidence: { orderBy: { repoName: 'asc' }, select: { skill: true, repoName: true } },
      },
    }),
  ]);
  if (!profile || !scan) return Response.json({ error: 'NO_PROFILE' }, { status: 409 });
  const preferences = parsePreferences(profile);
  if (!preferences) return Response.json({ error: 'NO_PREFERENCES' }, { status: 409 });

  const { searchParams } = new URL(request.url);
  const inputPage = Number(searchParams.get('page') ?? 1);
  const requestedPage = Number.isSafeInteger(inputPage) ? Math.max(1, inputPage) : 1;
  const inputMatch = Number(searchParams.get('minMatch') ?? 0);
  const filters = {
    location: (searchParams.get('location') ?? '').trim().slice(0, 80),
    minMatch: Number.isFinite(inputMatch) ? Math.min(100, Math.max(0, Math.round(inputMatch))) : 0,
    fresher: searchParams.get('fresher') === 'true',
  };

  try {
    const pool = await getJobPool(preferences.targetRole, preferences.targetLocation);
    if (pool.freshlyFetched) {
      after(() => projectListings(pool.items).catch(() => { console.error('Unable to project job skills'); }));
    }

    const skills = scan.skills.map(({ skill, topicOnly }) => ({ name: skill, topicOnly }));
    const eligible = rankEligibleListings(pool.items, skills, scan.evidence, preferences.experienceYears);
    const filtered = filterListings(eligible, filters);
    const revision = createHash('sha256').update(JSON.stringify([
      pool.lastRefreshedAt.toISOString(), filtered.map(({ id }) => id),
      scan.id, preferences.targetRole, preferences.targetLocation, preferences.experienceYears,
    ])).digest('hex');
    const previousRevision = searchParams.get('revision');
    const { items, ...pagination } = paginateListings(
      filtered, requestedPage, !!previousRevision && previousRevision !== revision,
    );
    const missing = [...new Set(items.flatMap(item => item.missingSkills))];
    const related = await findRelatedSkills(skills.map(skill => skill.name), missing);

    return Response.json({
      items: items.map(item => ({
        ...item,
        relatedSkills: related?.filter(hint => item.missingSkills.includes(hint.missing)) ?? null,
      })),
      ...pagination, sourceTotal: pool.items.length, eligibleTotal: eligible.length, revision,
      lastRefreshedAt: pool.lastRefreshedAt, stale: pool.stale,
    }, { headers: noStore });
  } catch (error) {
    if (!(error instanceof JobPoolUnavailable)) throw error;
    const headers: Record<string, string> = { ...noStore };
    if (error.code === 'REFRESHING') headers['Retry-After'] = '2';
    return Response.json({ error: error.code }, { status: 503, headers });
  }
}
