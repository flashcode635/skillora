import { getDatabase } from '@/lib/db';
import { getJobAccess, parsePreferences, preferenceFields } from '@/lib/job-search/preferences';
import { getSession } from '@/lib/session';

const noStore = { 'Cache-Control': 'no-store' };

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: 'UNAUTHENTICATED' }, { status: 401 });

  const preferences = await getDatabase().userProfile.findUnique({
    where: { userId: session.user.id },
    select: preferenceFields,
  });
  if (!preferences) return Response.json({ error: 'NO_PROFILE' }, { status: 409 });

  return Response.json(preferences, { headers: noStore });
}

export async function PUT(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'UNAUTHENTICATED' }, { status: 401 });

  const preferences = parsePreferences(await request.json().catch(() => null));
  if (!preferences) return Response.json({ error: 'INVALID_INPUT' }, { status: 400 });

  const userId = session.user.id;
  const access = await getJobAccess(userId);
  if (!access.hasProfile) return Response.json({ error: 'NO_PROFILE' }, { status: 409 });

  const saved = await getDatabase().userProfile.update({
    where: { userId },
    data: preferences,
    select: preferenceFields,
  });
  return Response.json(saved, { headers: noStore });
}
