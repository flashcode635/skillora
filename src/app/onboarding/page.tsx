import { redirect } from 'next/navigation';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { getJobAccess } from '@/lib/job-search/preferences';
import { getSession } from '@/lib/session';
import { WorkspacePage, WorkspacePrerequisite } from '@/components/workspace/page';
import { PreferencesForm } from './preferences-form';

export default async function Onboarding() {
  const session = await getSession();
  if (!session) redirect('/');

  const { hasProfile, preferences } = await getJobAccess(session.user.id);
  if (!hasProfile || !preferences) {
    return (
      <WorkspacePage title="Job preferences">
        <WorkspacePrerequisite title="Build your skill profile first"
          description="A GitHub scan with recognized skills unlocks job preferences and matching."
          href="/scan" action="Open GitHub scan" />
      </WorkspacePage>
    );
  }

  return (
    <WorkspacePage title="Job preferences">
      <Card className="workspace-card border-solid max-w-147.5">
        <CardHeader>
          <h2>Choose what you’re looking for</h2>
          <p>Set a target role and city, and tell us how much relevant work experience you have.</p>
        </CardHeader>
        <CardContent><PreferencesForm preferences={preferences} /></CardContent>
      </Card>
    </WorkspacePage>
  );
}
