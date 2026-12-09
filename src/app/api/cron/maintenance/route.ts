import { timingSafeEqual } from 'node:crypto';
import { getDatabase } from '@/lib/db';
import { reconcileListingGraph } from '@/lib/job-search/graph';
import { activeStatuses, dispatchScan } from '@/lib/scans/queue';

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get('authorization');
  if (!secret || !header) return new Response(null, { status: 401 });
  const expected = Buffer.from(`Bearer ${secret}`);
  const supplied = Buffer.from(header);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    return new Response(null, { status: 401 });
  }

  const database = getDatabase();
  const now = new Date();
  const abandoned = await database.scan.updateMany({
    where: {
      status: { in: [...activeStatuses] },
      dispatchPending: false,
      updatedAt: { lt: new Date(now.getTime() - 48 * 60 * 60 * 1000) },
      OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
    },
    data: { status: 'FAILED', errorCode: 'INTERNAL', finishedAt: now },
  });
  const pruned = await database.listing.deleteMany({
    where: { lastSeenAt: { lt: new Date(now.getTime() - 30 * 86400_000) } },
  });
  const pending = await database.scan.findMany({
    where: { status: { in: [...activeStatuses] }, dispatchPending: true },
    select: { id: true },
    take: 100,
    orderBy: { updatedAt: 'asc' },
  });
  const results = await Promise.allSettled(pending.map(({ id }) => dispatchScan(id)));
  const failures = results.filter(result => result.status === 'rejected').length;
  if (failures) console.error('Unable to dispatch pending scans', { failures });
  const graph = await reconcileListingGraph(24_000).catch(() => {
    console.error('Unable to reconcile job skill graph');
    return null;
  });
  return Response.json({ graph, recovered: pending.length - failures, failures, abandoned: abandoned.count, pruned: pruned.count });
}
