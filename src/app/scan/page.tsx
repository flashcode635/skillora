import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { WorkspacePage, WorkspaceTime } from '@/components/workspace/page';
import { ProfileRecovery } from '@/components/workspace/recovery';
import { getSession } from '@/lib/session';
import { ensureWorkspaceProfile } from '@/lib/workspace/profile';
import { getWorkspaceScans } from '@/lib/workspace/scans';
import { ScanControls } from './scan-controls';

export default async function ScanPage() {
  const session = await getSession();
  if (!session) redirect('/');

  const [identity, { latest, evidence }] = await Promise.all([
    ensureWorkspaceProfile(session.user.id),
    getWorkspaceScans(session.user.id),
  ]);

  return (
    <WorkspacePage title="GitHub scan">
      <Card className="workspace-card workspace-prerequisite">
        {identity.status !== 'ready' ? (
          <CardContent><ProfileRecovery status={identity.status} /></CardContent>
        ) : (
          <>
            <CardHeader>
              <span className="workspace-card-icon"><ShieldCheck size={19} aria-hidden="true" /></span>
              <h2>Scan public repositories</h2>
              <p>With your consent, Skillora reads public repository metadata, languages, and topics from
                {' '}<strong>@{identity.profile.githubLogin}</strong>. Forks and archived repositories are skipped.</p>
            </CardHeader>
            <CardContent>
              <ScanControls initialScanId={latest?.id ?? null} />
            </CardContent>
          </>
        )}
      </Card>
      {evidence && (
        <Card className="workspace-card workspace-prerequisite">
          <CardHeader>
            <h2>{latest?.id !== evidence.id ? 'Previous skill profile' : 'Your skill profile'}</h2>
            <p>Evidence from <WorkspaceTime date={evidence.finishedAt ?? evidence.createdAt} /></p>
          </CardHeader>
          <CardContent>
            <div className="workspace-actions">
              <Button asChild variant="outline"><Link href="/dashboard/skills">View evidence</Link></Button>
              <Button asChild variant="ghost"><Link href="/jobs">Find jobs</Link></Button>
            </div>
          </CardContent>
        </Card>
      )}
    </WorkspacePage>
  );
}
