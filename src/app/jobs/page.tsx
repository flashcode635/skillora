import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { getJobAccess, parsePreferences } from '@/lib/job-search/preferences';
import { getSession } from '@/lib/session';
import { getWorkspaceScans } from '@/lib/workspace/scans';
import { WorkspacePage, WorkspacePrerequisite, WorkspaceTime } from '@/components/workspace/page';
import { JobResults } from './job-results';

export default async function JobsPage() {
  const session = await getSession();
  if (!session) redirect('/');

  const [access, { latest, evidence }] = await Promise.all([
    getJobAccess(session.user.id),
    getWorkspaceScans(session.user.id),
  ]);
  if (!access.hasProfile) {
    return (
      <WorkspacePage title="Job listings">
        <WorkspacePrerequisite title="Build your skill profile first"
          description="Complete a GitHub scan with recognized skills to unlock job matching."
          href="/scan" action="Open GitHub scan" />
      </WorkspacePage>
    );
  }
  const preferences = parsePreferences(access.preferences);
  if (!preferences) {
    return (
      <WorkspacePage title="Job listings">
        <WorkspacePrerequisite title="Set your job preferences"
          description="Choose your target role, location, and experience level before searching."
          href="/onboarding" action="Set job preferences" />
      </WorkspacePage>
    );
  }

  return (
    <WorkspacePage title="Job listings">
      <header className="flex items-center flex-wrap gap-3 justify-between mb-4.75 [&_a]:no-underline [&_p]:text-quiet">
        <div>
          <p>{preferences.targetRole} · {preferences.targetLocation} · {preferences.experienceYears} years of experience</p>
          {evidence && latest?.id !== evidence.id && (
            <p>Matches use your previous successful scan from <WorkspaceTime date={evidence.finishedAt ?? evidence.createdAt} />.</p>
          )}
        </div>
        <Button asChild variant="outline"><Link href="/onboarding">Edit preferences</Link></Button>
      </header>
      <JobResults />
    </WorkspacePage>
  );
}
