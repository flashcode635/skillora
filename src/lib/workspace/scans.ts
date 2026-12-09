import { getDatabase } from '@/lib/db';

export const scanSummaryFields = {
  id: true, status: true, errorCode: true, doneRepos: true, createdAt: true, finishedAt: true,
  dispatchPending: true, _count: { select: { skills: true } },
} as const;

export async function getWorkspaceScans(userId: string) {
  const scans = getDatabase().scan;
  const [latest, evidence] = await Promise.all([
    scans.findFirst({ where: { userId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], select: scanSummaryFields }),
    scans.findFirst({
      where: { userId, status: 'DONE', skills: { some: {} } },
      orderBy: [{ finishedAt: 'desc' }, { id: 'desc' }],
      select: {
        ...scanSummaryFields,
        skills: { orderBy: [{ score: 'desc' }, { skill: 'asc' }], take: 5, select: { skill: true } },
      },
    }),
  ]);
  return { latest, evidence };
}
