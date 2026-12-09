import { getDatabase } from '../db';
import { ScanError, scanRepositoryPage } from '../github';
import { normalizeEvidence } from '../skills';
import type { Repo } from '../types';
import { activeStatuses, dispatchScan, type ScanMessage } from './queue';

export class RetryScan extends Error {
  constructor(public readonly afterSeconds: number) {
    super('Retry scan');
  }
}

export async function processScan(message: ScanMessage) {
  const database = getDatabase();
  const scan = await database.scan.findFirst({
    where: { id: message.scanId, status: { in: [...activeStatuses] } },
    include: { user: { select: { profile: { select: { githubId: true } } } } },
  });
  if (!scan) return;
  if (message.step !== scan.cursor) {
    await dispatchScan(scan.id);
    return;
  }

  if (scan.nextAttemptAt && scan.nextAttemptAt.getTime() > Date.now()) {
    throw new RetryScan(Math.ceil((scan.nextAttemptAt.getTime() - Date.now()) / 1000));
  }

  const current = { id: scan.id, cursor: scan.cursor, status: { in: [...activeStatuses] } };
  const started = await database.scan.updateMany({
    where: current,
    data: { status: 'RUNNING', startedAt: scan.startedAt ?? new Date(), dispatchPending: false },
  });
  if (!started.count) return;

  const githubId = scan.user.profile?.githubId;
  if (!githubId) {
    await database.scan.updateMany({
      where: current,
      data: { status: 'FAILED', errorCode: 'INTERNAL', finishedAt: new Date() },
    });
    return;
  }

  let page: Awaited<ReturnType<typeof scanRepositoryPage>>;
  try {
    page = await scanRepositoryPage(githubId, scan.githubNodeId, scan.githubCursor);
  } catch (error) {
    const code = error instanceof ScanError ? error.code : 'unavailable';
    const rateLimited = code === 'rate_limit';
    const attempts = scan.attempts + 1;
    const terminal = code === 'configuration' || code === 'not_found' || attempts >= (rateLimited ? 8 : 5);
    const backoff = rateLimited ? Math.min(3600, 60 * 2 ** (attempts - 1)) : Math.min(300, 15 * 2 ** attempts);
    const retryAfter = error instanceof ScanError ? error.retryAfterSeconds ?? 0 : 0;
    const afterSeconds = Math.max(retryAfter, backoff);
    const errorCode = {
      not_found: 'NOT_FOUND', configuration: 'INTERNAL',
      rate_limit: terminal ? 'RATE_LIMIT_EXHAUSTED' : 'RATE_LIMIT',
    }[code] ?? 'GITHUB_DOWN';
    const updated = await database.scan.updateMany({
      where: { ...current, attempts: scan.attempts, nextAttemptAt: scan.nextAttemptAt },
      data: {
        attempts,
        errorCode,
        status: terminal ? 'FAILED' : 'RUNNING',
        finishedAt: terminal ? new Date() : null,
        nextAttemptAt: terminal ? null : new Date(Date.now() + afterSeconds * 1000),
      },
    });
    if (updated.count && !terminal) throw new RetryScan(afterSeconds);
    if (!updated.count) throw new RetryScan(15);
    return;
  }

  await database.$transaction(async tx => {
    const updated = await tx.scan.updateMany({
      where: current,
      data: {
        cursor: { increment: 1 },
        githubNodeId: page.nodeId,
        githubCursor: page.nextCursor,
        dispatchPending: page.nextCursor !== null,
        nextAttemptAt: null,
        attempts: 0,
        errorCode: null,
      },
    });
    if (!updated.count) return;

    if (page.repos.length) {
      await tx.scanRepository.createMany({
        data: page.repos.map(repo => ({ scanId: scan.id, name: repo.name, detail: repo })),
        skipDuplicates: true,
      });
    }

    const doneRepos = await tx.scanRepository.count({ where: { scanId: scan.id } });
    if (page.nextCursor) {
      await tx.scan.update({ where: { id: scan.id }, data: { doneRepos } });
      return;
    }

    const stored = await tx.scanRepository.findMany({
      where: { scanId: scan.id },
      select: { detail: true },
    });
    const repos = stored.map(({ detail }) => detail as unknown as Repo);
    const skills = normalizeEvidence(repos);
    const repoByName = new Map(repos.map(repo => [repo.name, repo]));
    if (skills.length) {
      await tx.scanSkill.createMany({
        data: skills.map(skill => ({
          scanId: scan.id, skill: skill.name, score: new Set(skill.repos).size,
          topicOnly: skill.topicOnly, bytes: BigInt(skill.bytes),
        })),
      });
      await tx.repoEvidence.createMany({
        data: skills.flatMap(skill => [...new Set(skill.repos)].map(repoName => ({
          scanId: scan.id, skill: skill.name, repoName,
          detail: { url: repoByName.get(repoName)?.url ?? null },
        }))),
      });
    }
    await tx.user.update({
      where: { id: scan.userId },
      data: { githubLogin: page.login },
    });
    await tx.userProfile.update({
      where: { userId: scan.userId },
      data: { githubLogin: page.login },
    });
    await tx.scan.update({
      where: { id: scan.id },
      data: {
        status: 'DONE', doneRepos, totalRepos: doneRepos, finishedAt: new Date(),
        errorCode: doneRepos === 0 ? 'EMPTY' : skills.length === 0 ? 'NO_SKILLS' : null,
      },
    });
  }, { timeout: 30_000 });

  await dispatchScan(scan.id);
}
