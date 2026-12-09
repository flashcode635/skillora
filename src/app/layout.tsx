import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SiteRail } from '@/components/site-rail';
import './globals.css';

export const metadata: Metadata = {
  title: 'Skillora: Find work that fits',
  description: 'Turn public GitHub projects into a skill profile and find roles that fit your skills and experience.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className="motion-safe:has-data-[ui=landing]:scroll-smooth">
      <body>
        <SiteRail />
        <div className="[[data-ui=site-rail]+&]:ms-(--rail-width)
          [&:not(:has([data-ui=landing]))]:p-[12px_20px]
          max-[480px]:[[data-ui=site-rail]+&:not(:has([data-ui=landing]))]:px-3">{children}</div>
      </body>
    </html>
  );
}
