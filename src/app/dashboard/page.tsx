import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, BriefcaseBusiness, ChartNoAxesColumn, GitBranch, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ProfileRecovery } from '@/components/workspace/recovery';
import { WorkspaceTime } from '@/components/workspace/page';
import { parsePreferences } from '@/lib/job-search/preferences';
import { getSession } from '@/lib/session';
import { ensureWorkspaceProfile } from '@/lib/workspace/profile';
import { scanMessages } from '@/lib/workspace/scan-messages';
import { getWorkspaceScans } from '@/lib/workspace/scans';
import { AuthButton } from '../auth-button';

export default async function Dashboard() {
  const session = await getSession();
  if (!session) redirect('/');

  const [identity, { latest, evidence }] = await Promise.all([
    ensureWorkspaceProfile(session.user.id),
    getWorkspaceScans(session.user.id),
  ]);
  const preferences = identity.status === 'ready' ? parsePreferences(identity.profile) : null;
  const active = latest?.status === 'QUEUED' || latest?.status === 'RUNNING';
  const usePrevious = !!evidence && latest?.id !== evidence.id;
  const reviewLatest = latest?.status === 'DONE' && !!latest.errorCode;
  const next = active
    ? { href: '/scan', label: 'Continue scan', title: 'Follow your GitHub scan', text: 'See progress as Skillora reads your public repositories.' }
    : latest?.status === 'FAILED'
      ? { href: '/scan', label: 'Review and retry', title: 'Your scan needs another try', text: scanMessages[latest.errorCode ?? 'INTERNAL'] }
      : !latest || reviewLatest || !evidence
        ? { href: '/scan', label: latest ? 'Review scan' : 'Open scan consent', title: 'Build your GitHub skill profile',
          text: reviewLatest ? scanMessages[latest.errorCode!]
            : 'Choose when to scan your public repositories. Skillora uses languages and topics to show the evidence behind your skills.' }
        : !preferences
          ? { href: '/onboarding', label: 'Set job preferences', title: 'Tell us what work you want', text: 'Choose a role, location, and experience level to find eligible jobs.' }
          : { href: '/jobs', label: 'Find matches', title: 'Find jobs that fit your skills', text: 'See listings ranked by evidence from your latest usable GitHub profile.' };

  const scanStatus = !latest ? 'Not started'
    : latest.status === 'QUEUED' ? 'Queued'
      : latest.status === 'RUNNING' ? 'In progress'
        : latest.status === 'FAILED' ? 'Needs retry'
          : latest.errorCode === 'EMPTY' ? 'No eligible repositories'
            : latest.errorCode === 'NO_SKILLS' ? 'No recognizable skills' : 'Complete';

  return (
    <main id="workspace-main" className="workspace-page">
      <header className="workspace-heading flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h1>Dashboard</h1>
          {identity.status === 'ready' && <p>GitHub connected as <strong>@{identity.profile.githubLogin}</strong></p>}
        </div>
        <div className="max-w-full sm:text-right">
          <AuthButton signOut variant="ghost" />
        </div>
      </header>

      <Card className="workspace-card mb-4 [background:linear-gradient(115deg,#f8fcf9,#eaf6ed)]
        [&_[data-slot=card-header]]:pt-5.5 [&_h2]:text-[clamp(1.35rem,3.8vw,2.15rem)] [&_h2]:leading-[1.15]
        [&_h2]:tracking-[-0.045em]">
        {identity.status !== 'ready' ? (
          <CardContent className="flex flex-1 flex-col gap-2.5"><ProfileRecovery status={identity.status} /></CardContent>
        ) : (
          <>
            <CardHeader>
              <span className="mb-1 text-green-ink text-[0.8rem] font-[750]">Next step</span>
              <h2>{next.title}</h2>
              <p className="max-w-[60ch]">{next.text}</p>
            </CardHeader>
            <CardContent>
              <Button asChild size="lg" className="w-full text-center sm:w-auto">
                <Link href={next.href} prefetch={false}>
                  {next.label} <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </Button>
            </CardContent>
          </>
        )}
      </Card>

      <div className="grid gap-3 min-[851px]:grid-cols-3">
        <Card className="workspace-card flex min-w-0 flex-col">
          <CardHeader>
            <span className="workspace-card-icon"><GitBranch size={19} aria-hidden="true" /></span>
            <h2>GitHub scan</h2>
            <p>{scanStatus}</p>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-2.5">
            {latest ? (
              <dl className="workspace-details">
                <div><dt>Repositories scanned</dt><dd>{latest.doneRepos}</dd></div>
                <div><dt>{latest.finishedAt ? 'Last finished' : 'Requested'}</dt>
                  <dd><WorkspaceTime date={latest.finishedAt ?? latest.createdAt} /></dd></div>
              </dl>
            ) : <p>Start a scan to see repository progress here.</p>}
            <div className="mt-auto pt-3">
              <Button asChild variant="outline" className="w-full text-center">
                <Link href="/scan" prefetch={false}>Open GitHub scan</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="workspace-card flex min-w-0 flex-col">
          <CardHeader>
            <span className="workspace-card-icon"><ChartNoAxesColumn size={19} aria-hidden="true" /></span>
            <h2>Skill evidence</h2>
            <p>{evidence ? `${evidence._count.skills} evidence-backed skills` : 'No skill profile yet'}</p>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-2.5">
            {evidence ? (
              <>
                <p>{usePrevious ? 'Previous successful scan' : 'Evidence from'} <WorkspaceTime date={evidence.finishedAt ?? evidence.createdAt} /></p>
                <ul className="m-0 p-0 flex flex-wrap gap-1.25 list-none
                  [&_li]:p-[4px_8px] [&_li]:rounded-full [&_li]:bg-mint [&_li]:text-green-ink [&_li]:text-[0.8rem]
                  [&_li]:font-[650]" aria-label="Skills from your repositories">
                  {evidence.skills.map(({ skill }) => <li key={skill}>{skill}</li>)}
                </ul>
              </>
            ) : <p>A completed scan with recognized skills unlocks your evidence.</p>}
            <div className="mt-auto pt-3">
              <Button asChild variant="outline" className="w-full text-center">
                <Link href="/dashboard/skills" prefetch={false}>Open skill profile</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="workspace-card flex min-w-0 flex-col">
          <CardHeader>
            <span className="workspace-card-icon"><BriefcaseBusiness size={19} aria-hidden="true" /></span>
            <h2>Jobs and preferences</h2>
            <p>{preferences ? 'Search preferences saved' : 'No search preferences yet'}</p>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-2.5">
            {preferences ? (
              <dl className="workspace-details">
                <div><dt>Role</dt><dd>{preferences.targetRole}</dd></div>
                <div><dt>Location</dt><dd>{preferences.targetLocation}</dd></div>
                <div><dt>Years of experience</dt><dd>{preferences.experienceYears}</dd></div>
              </dl>
            ) : <p>Set your role, location, and experience to unlock job matches.</p>}
            <div className="mt-auto flex flex-col gap-1 pt-3">
              <Button asChild variant="outline" className="w-full text-center">
                <Link href={preferences ? '/jobs' : '/onboarding'} prefetch={false}>
                  {preferences ? 'Browse jobs' : 'Set preferences'}
                </Link>
              </Button>
              <Button asChild variant="ghost" className="w-full text-center">
                {preferences ? (
                  <Link href="/onboarding" prefetch={false}>
                    <Settings2 size={15} aria-hidden="true" /> Edit preferences
                  </Link>
                ) : (
                  <Link href="/jobs" prefetch={false}>Browse jobs</Link>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
