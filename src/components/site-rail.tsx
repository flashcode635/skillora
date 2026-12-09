'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BriefcaseBusiness, ChartNoAxesColumn, CodeXml, LayoutDashboard, ScanLine, Settings2 } from 'lucide-react';
import { Button } from './ui/button';

const workspaceLinks = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/scan', label: 'GitHub scan', icon: ScanLine },
  { href: '/dashboard/skills', label: 'Skill profile', icon: ChartNoAxesColumn },
  { href: '/jobs', label: 'Jobs', icon: BriefcaseBusiness },
  { href: '/onboarding', label: 'Preferences', icon: Settings2 },
];

export function SiteRail() {
  const pathname = usePathname();
  const isWorkspace = pathname.startsWith('/dashboard') || ['/scan', '/onboarding', '/jobs'].includes(pathname);
  if (!isWorkspace) return null;

  return (
    <aside data-ui="site-rail" className="box-border fixed z-3 inset-y-0 start-0 flex w-[var(--rail-width)] flex-col items-center gap-6.75 py-4.25
      border-e border-solid border-border bg-background [&_a]:box-border [&_a]:w-9.5 [&_a]:min-h-9.5 [&_a]:p-0
      [&_a]:text-quiet [&_a]:no-underline [&_a[aria-current]]:bg-mint [&_a[aria-current]]:text-green-ink
      hover:[&_a[data-slot=button]:hover]:bg-foreground hover:[&_a[data-slot=button]:hover]:text-background max-[720px]:gap-5.25 max-[720px]:py-3.5
      max-[720px]:[&_a]:w-8 max-[720px]:[&_a]:min-h-9" aria-label="Skillora sidebar">
      <Button asChild variant="ghost" className="[[data-ui=site-rail]_&]:bg-mint [[data-ui=site-rail]_&]:text-green-ink">
        <Link href="/" aria-label="Skillora home" title="Skillora home"><CodeXml size={21} aria-hidden="true" /></Link>
      </Button>
      <nav className="grid gap-2" aria-label="Site navigation">
        {workspaceLinks.map(({ href, icon: Icon, label }) => {
          const active = pathname === href;

          return (
            <Button key={href} asChild variant="ghost" className="site-rail-link">
              <Link
                href={href}
                prefetch={false}
                title={label}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={19} aria-hidden="true" />
              </Link>
            </Button>
          );
        })}
      </nav>
    </aside>
  );
}
