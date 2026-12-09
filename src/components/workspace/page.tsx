import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export function WorkspacePage({ title, description, children }: {
  title: string; description?: string; children: ReactNode;
}) {
  return (
    <main id="workspace-main" className="workspace-page">
      <header className="workspace-heading">
        <Link className="inline-flex items-center gap-1.5 mb-3.25 text-green-ink text-sm font-[650] no-underline hover:underline" href="/dashboard"><ArrowLeft size={15} aria-hidden="true" /> Dashboard</Link>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </header>
      {children}
    </main>
  );
}

export function WorkspacePrerequisite({ title, description, href, action }: {
  title: string; description: string; href: string; action: string;
}) {
  return (
    <Card className="workspace-card workspace-prerequisite">
      <CardHeader><h2>{title}</h2><p>{description}</p></CardHeader>
      <CardContent><Button asChild><Link href={href} prefetch={false}>{action}</Link></Button></CardContent>
    </Card>
  );
}

export function WorkspaceTime({ date }: { date: Date }) {
  return (
    <time dateTime={date.toISOString()}>
      {new Intl.DateTimeFormat('en-IN', {
        day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
      }).format(date)}
    </time>
  );
}
