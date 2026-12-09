import { Prisma } from '@/generated/prisma/client';
import { getDatabase } from '@/lib/db';
import { activeStatuses, dispatchScan } from '@/lib/scans/queue';
import { getSession } from '@/lib/session';
import { ensureWorkspaceProfile } from '@/lib/workspace/profile';

const cooldownMs = 60 * 60 * 1000;

export async function POST() {
  const session = await getSession();
  if (!session) return Response.json({ error: 'UNAUTHENTICATED' }, { status: 401 });

  const database = getDatabase();
  const userId = session.user.id;
  const profile = await ensureWorkspaceProfile(userId);
  if (profile.status === 'reconnect') return Response.json({ error: 'GITHUB_RECONNECT' }, { status: 409 });
  if (profile.status === 'unavailable') return Response.json({ error: 'GITHUB_UNAVAILABLE' }, { status: 503 });

  const active = await database.scan.findFirst({
    where: { userId, status: { in: [...activeStatuses] } },
    select: { id: true },
  });
  if (active) return Response.json({ error: 'SCAN_ACTIVE', scanId: active.id }, { status: 409 });

  const latest = await database.scan.findFirst({
    where: { userId, status: 'DONE' },
    orderBy: { finishedAt: 'desc' },
    select: { finishedAt: true },
  });
  const retryAfterSeconds = latest?.finishedAt
    ? Math.ceil((latest.finishedAt.getTime() + cooldownMs - Date.now()) / 1000)
    : 0;
  if (retryAfterSeconds > 0) {
    return Response.json({ error: 'COOLDOWN', retryAfterSeconds }, {
      status: 429,
      headers: { 'Retry-After': String(retryAfterSeconds) },
    });
  }

  let scanId: string;
  try {
    const scan = await database.scan.create({ data: { userId }, select: { id: true } });
    scanId = scan.id;
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
    const existing = await database.scan.findFirst({
      where: { userId, status: { in: [...activeStatuses] } },
      select: { id: true },
    });
    return Response.json({ error: 'SCAN_ACTIVE', scanId: existing?.id }, { status: 409 });
  }

  try {
    await dispatchScan(scanId);
  } catch {
    console.error('Scan dispatch pending', { scanId });
  }
  return Response.json({ scanId }, { status: 202 });
}
