import { Prisma } from '@/generated/prisma/client';
import { getDatabase } from '@/lib/db';
import { resolvePublicGitHubLogin, ScanError } from '@/lib/github';

const profileFields = {
  githubId: true, githubLogin: true, targetRole: true, targetLocation: true, experienceYears: true,
} as const;

export type WorkspaceProfile = Prisma.UserProfileGetPayload<{ select: typeof profileFields }>;
type ProfileResult = { status: 'ready'; profile: WorkspaceProfile } | { status: 'reconnect' | 'unavailable' };

export async function ensureWorkspaceProfile(userId: string): Promise<ProfileResult> {
  const database = getDatabase();
  const user = await database.user.findUnique({
    where: { id: userId },
    select: {
      githubLogin: true,
      profile: { select: profileFields },
      accounts: { where: { providerId: 'github' }, select: { accountId: true }, take: 2 },
    },
  });

  if (!user || user.accounts.length !== 1) return { status: 'reconnect' };
  const githubId = user.accounts[0].accountId;
  if (!/^\d+$/.test(githubId) || (user.profile && user.profile.githubId !== githubId)) {
    return { status: 'reconnect' };
  }
  if (user.profile?.githubLogin.trim()) return { status: 'ready', profile: user.profile };

  let login = user.githubLogin?.trim();
  if (!login) {
    try {
      login = await resolvePublicGitHubLogin(githubId);
    } catch (error) {
      if (error instanceof ScanError && error.code === 'not_found') return { status: 'reconnect' };
      return { status: 'unavailable' };
    }
  }

  try {
    const profile = await database.$transaction(async tx => {
      const linked = await tx.account.findUnique({
        where: { providerId_accountId: { providerId: 'github', accountId: githubId } },
        select: { userId: true },
      });
      if (linked?.userId !== userId) return null;

      await tx.user.updateMany({ where: { id: userId, githubLogin: null }, data: { githubLogin: login } });
      const current = await tx.userProfile.findUnique({ where: { userId }, select: profileFields });
      if (current && current.githubId !== githubId) return null;
      if (current?.githubLogin.trim()) return current;
      return tx.userProfile.upsert({
        where: { userId },
        create: { userId, githubId, githubLogin: login },
        update: { githubLogin: login },
        select: profileFields,
      });
    });
    return profile ? { status: 'ready', profile } : { status: 'reconnect' };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === 'P2002' || error.code === 'P2003')) {
      const existing = await database.userProfile.findUnique({ where: { userId }, select: profileFields });
      if (existing?.githubId === githubId && existing.githubLogin.trim()) {
        return { status: 'ready', profile: existing };
      }
      return { status: 'reconnect' };
    }
    return { status: 'unavailable' };
  }
}
