import { getDatabase } from '@/lib/db';
import { activeStatuses, dispatchScan, usesLocalScanDelivery } from '@/lib/scans/queue';
import { processScan, RetryScan } from '@/lib/scans/worker';
import { getSession } from '@/lib/session';

const localRuns = new Map<string, Promise<void>>();

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: Context) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'UNAUTHENTICATED' }, { status: 401 });

  const { id } = await context.params;
  const scan = await getDatabase().scan.findFirst({
    where: { id, userId: session.user.id },
    select: {
      status: true, doneRepos: true, totalRepos: true, errorCode: true,
      finishedAt: true, nextAttemptAt: true, dispatchPending: true,
    },
  });
  if (!scan) return Response.json({ error: 'NOT_FOUND' }, { status: 404 });
  return Response.json({ ...scan, localDelivery: usesLocalScanDelivery() }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(_request: Request, context: Context) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'UNAUTHENTICATED' }, { status: 401 });

  const { id } = await context.params;
  const scan = await getDatabase().scan.findFirst({
    where: { id, userId: session.user.id },
    select: { dispatchPending: true, status: true, nextAttemptAt: true, cursor: true },
  });
  if (!scan) return Response.json({ error: 'NOT_FOUND' }, { status: 404 });

  if (usesLocalScanDelivery()) {
    const active = activeStatuses.some(status => status === scan.status);
    const waiting = scan.nextAttemptAt && scan.nextAttemptAt.getTime() > Date.now();
    if (!active || waiting || localRuns.has(id)) return new Response(null, { status: 204 });

    const run = processScan({ scanId: id, step: scan.cursor });
    localRuns.set(id, run);
    try {
      await run;
    } catch (error) {
      if (!(error instanceof RetryScan)) return Response.json({ error: 'DISPATCH_PENDING' }, { status: 503 });
    } finally {
      localRuns.delete(id);
    }
    return new Response(null, { status: 204 });
  }

  if (scan.dispatchPending) {
    try {
      await dispatchScan(id);
    } catch {
      return Response.json({ error: 'DISPATCH_PENDING' }, { status: 503 });
    }
  }
  return new Response(null, { status: 204 });
}
