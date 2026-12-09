import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getDatabase } from '@/lib/db';
import { getSession } from '@/lib/session';
import { Button } from '@/components/ui/button';
import { WorkspacePage, WorkspacePrerequisite, WorkspaceTime } from '@/components/workspace/page';
import { scanSummaryFields } from '@/lib/workspace/scans';
import type { Repo } from '@/lib/types';

export default async function SkillsPage() {
  const session = await getSession();
  if (!session) redirect('/');

  const scans = getDatabase().scan;
  const [latest, scan] = await Promise.all([
    scans.findFirst({
      where: { userId: session.user.id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: scanSummaryFields,
    }),
    scans.findFirst({
    where: { userId: session.user.id, status: 'DONE', skills: { some: {} } },
    orderBy: { finishedAt: 'desc' },
    include: {
      skills: { orderBy: [{ score: 'desc' }, { skill: 'asc' }] },
      evidence: { orderBy: { repoName: 'asc' } },
      repositories: { orderBy: { name: 'asc' } },
    },
    }),
  ]);
  if (!scan) {
    const active = latest?.status === 'QUEUED' || latest?.status === 'RUNNING';
    return (
      <WorkspacePage title="Skill profile">
        <WorkspacePrerequisite title={active ? 'Your scan is in progress' : 'No skill evidence yet'}
          description={active ? 'Follow your scan to see when your skill profile is ready.' : 'Complete a GitHub scan that finds recognizable skills to build your profile.'}
          href="/scan" action={active ? 'Continue scan' : 'Open GitHub scan'} />
      </WorkspacePage>
    );
  }

  const repoDetails = new Map(scan.repositories.map(({ name, detail }) => [name, detail as unknown as Repo]));
  const evidenceBySkill = new Map<string, string[]>();
  for (const row of scan.evidence) {
    const names = evidenceBySkill.get(row.skill) ?? [];
    names.push(row.repoName);
    evidenceBySkill.set(row.skill, names);
  }

  return (
    <WorkspacePage title="Your GitHub skills">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-3.25">
        <p>{scan.doneRepos} {scan.doneRepos === 1 ? 'repository' : 'repositories'} scanned.
          {' '}{latest?.id !== scan.id ? 'Previous successful scan' : 'Evidence from'} <WorkspaceTime date={scan.finishedAt ?? scan.createdAt} />.</p>
        <Button asChild><Link href="/jobs" prefetch={false}>Find jobs</Link></Button>
      </div>
      <ul className="m-0 p-0 grid gap-2 list-none [&_details]:p-[13px_15px] [&_details]:border [&_details]:border-solid
        [&_details]:border-border [&_details]:rounded-xl [&_details]:bg-[#fbfdfb] [&_summary]:cursor-pointer
        [&_summary]:font-[650] [&_details>p]:mt-2 [&_details>p]:text-quiet">
        {scan.skills.map(skill => (
          <li key={skill.skill}>
            <details>
              <summary>{skill.skill} · {skill.score} {skill.score === 1 ? 'repository' : 'repositories'}</summary>
              <p>{skill.topicOnly ? 'Topic evidence' : 'Language evidence'}</p>
              <ul>
                {(evidenceBySkill.get(skill.skill) ?? []).map(name => {
                  const repo = repoDetails.get(name);
                  return (
                    <li key={name}>
                      {repo ? <a href={repo.url}>{name}</a> : name}
                      {repo?.languages.length ? <span> · {repo.languages.map(language => language.name).join(', ')}</span> : null}
                      {repo?.topics.length ? <p>Topics: {repo.topics.join(', ')}</p> : null}
                    </li>
                  );
                })}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </WorkspacePage>
  );
}
