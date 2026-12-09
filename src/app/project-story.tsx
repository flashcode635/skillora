'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, BriefcaseBusiness, CircleCheck, FolderGit2, GitBranch, ScanLine, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

const chapters = [
  {
    id: 'connect-github',
    icon: GitBranch,
    label: 'Connect',
    title: 'Start with the code you’ve shipped.',
    description: 'Sign in with GitHub, then choose when to scan your public repositories. Skillora reads repository metadata, languages, and topics.',
    preview: 'Public repositories',
    rows: [
      { label: 'developer-portfolio', detail: 'TypeScript · React' },
      { label: 'project-tracker', detail: 'TypeScript · PostgreSQL' },
    ],
  },
  {
    id: 'review-skills',
    icon: ScanLine,
    label: 'Review skills',
    title: 'See the evidence behind each skill.',
    description: 'Review the skills found across your projects. Each skill links back to the repositories, languages, or topics that helped identify it.',
    preview: 'Skills with evidence',
    rows: [
      { label: 'TypeScript', detail: 'developer-portfolio · project-tracker' },
      { label: 'PostgreSQL', detail: 'project-tracker' },
    ],
  },
  {
    id: 'find-roles',
    icon: Target,
    label: 'Find roles',
    title: 'Focus on roles you’re eligible for.',
    description: 'Choose a role and location, then enter your years of experience. Skillora filters out jobs above your experience level and ranks eligible listings by skill match.',
    preview: 'Job match',
    rows: [
      { label: 'Frontend Developer', detail: 'Meets experience requirement' },
    ],
  },
] as const;

function StoryPreview({ index }: { index: number }) {
  const chapter = chapters[index];
  const isJob = chapter.id === 'find-roles';
  const Icon = isJob ? BriefcaseBusiness : FolderGit2;

  return (
    <Card className="min-w-0 overflow-hidden border-solid [box-shadow:0_14px_38px_#28594119]">
      <CardHeader className="flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[0.91rem] [&_svg]:flex-none [&_svg]:text-green-ink"><chapter.icon size={18} aria-hidden="true" /> <strong>{chapter.preview}</strong></div>
        <span className="preview-tag">Example</span>
      </CardHeader>
      <CardContent>
        <ul className="[&_li]:flex [&_li]:items-center [&_li]:gap-2.5 [&_li]:p-[12px_10px] [&_li]:border
          [&_li]:border-solid [&_li]:border-border [&_li]:rounded-[11px] [&_li]:bg-[#fbfdfb] [&_li+li]:mt-1.75">
          {chapter.rows.map(row => (
            <li key={row.label}>
              <span className="grid w-8.5 h-8.5 flex-none place-items-center rounded-[9px] text-green-ink bg-mint
                max-[720px]:[[data-ui=story-inline]_&]:hidden"><Icon size={17} aria-hidden="true" /></span>
              <span className="min-w-0 text-[0.82rem] [&>span]:flex [&>span]:items-center [&>span]:gap-1 [&>span]:text-quiet
                [&>span]:text-[0.72rem] [&>span]:wrap-anywhere [&_svg]:flex-none [&_svg]:text-green-ink">
                <strong>{row.label}</strong>
                <span>{isJob && <CircleCheck size={13} aria-hidden="true" />} {row.detail}</span>
              </span>
              {isJob && <span className="match-score">92%<small>skill match</small></span>}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export function ProjectStory() {
  const [reached, setReached] = useState(-1);
  const active = Math.max(0, reached);
  const timeline = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = timeline.current;
    if (!list) return;
    const dots = Array.from(list.querySelectorAll('[data-ui=story-dot]'));
    let frame = 0;

    function update() {
      frame = 0;
      if (!list) return;
      const marker = window.innerHeight * 0.49;
      const listTop = list.getBoundingClientRect().top;
      const centers = dots.map(dot => {
        const bounds = dot.getBoundingClientRect();
        return bounds.top + bounds.height / 2;
      });
      const first = centers[0];
      const length = centers[centers.length - 1] - first;
      const fill = length > 0 ? Math.max(0, Math.min(1, (marker - first) / length)) : 0;

      list.style.setProperty('--story-track-top', `${first - listTop}px`);
      list.style.setProperty('--story-track-length', `${Math.max(0, length)}px`);
      list.style.setProperty('--story-fill', String(fill));
      setReached(centers.findLastIndex(center => center <= marker));
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(list);
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return (
    <section id="how-it-works" className="landing-shell py-[58px_76px] scroll-mt-5 max-[720px]:py-[40px_47px]" aria-labelledby="process-title">
      <div className="[&_h2]:text-[clamp(1.9rem,3.8vw,3.25rem)] [&_h2]:font-[740] [&_h2]:leading-[1.09]
        [&_h2]:tracking-[-0.066em] [&_h2]:text-balance">
        <h2 id="process-title">From projects to opportunities</h2>
      </div>
      <div className="grid grid-cols-[minmax(0,0.87fr)_minmax(0,1.13fr)] gap-[clamp(27px,6vw,90px)] mt-8.25
        max-[720px]:block max-[720px]:mt-3.25">
        <ol className="relative [--story-track-top:0px] [--story-track-length:0px] [--story-fill:0] [--story-gutter:34px]
          [--story-dot-size:17px] [&::before]:absolute [&::before]:inset-bs-[var(--story-track-top)]
          [&::before]:start-[calc((var(--story-dot-size)-2px)/2)] [&::before]:w-0.5
          [&::before]:h-[var(--story-track-length)] [&::before]:rounded-full [&::before]:content-['']
          [&::before]:pointer-events-none [&::after]:absolute [&::after]:inset-bs-[var(--story-track-top)]
          [&::after]:start-[calc((var(--story-dot-size)-2px)/2)] [&::after]:w-0.5
          [&::after]:h-[var(--story-track-length)] [&::after]:rounded-full [&::after]:content-['']
          [&::after]:pointer-events-none [&::before]:bg-[#d7e4db] [&::after]:bg-primary
          [&::after]:transform-[scaleY(var(--story-fill))] [&::after]:origin-top
          [&::after]:[transition:transform_100ms_ease-out] max-[720px]:[--story-gutter:25px]
          max-[720px]:[--story-dot-size:15px]" ref={timeline}>
          {chapters.map(({ id, icon: Icon, label, title, description }, index) => (
            <li
              key={id}
              data-active={reached === index}
              data-reached={reached >= index}
              data-ui="story-chapter" className="grid min-h-[max(430px,56vh)] items-center py-7.75 ps-[var(--story-gutter)] max-[720px]:min-h-auto
                max-[720px]:py-5.5"
            >
              <div id={id} className="relative scroll-mt-[24vh] focus-visible:[outline:2px_solid_var(--primary)]
                focus-visible:outline-offset-[6px] focus-visible:rounded-[3px] [&_h3]:mt-3.5
                [&_h3]:text-[clamp(1.85rem,3.55vw,3.7rem)] [&_h3]:font-[740] [&_h3]:leading-[1.03]
                [&_h3]:tracking-[-0.063em] [&_h3]:text-balance [&_p]:max-w-97.5 [&_p]:mt-4 [&_p]:text-quiet
                [&_p]:text-supporting [&_p]:leading-[1.65] [&_p]:text-pretty max-[720px]:scroll-mt-3.75" tabIndex={-1}>
                <span data-ui="story-dot" className="absolute z-1 inset-bs-[3px] start-[calc(-1*var(--story-gutter))] grid
                  w-[var(--story-dot-size)] h-[var(--story-dot-size)] place-items-center border-2 border-solid
                  border-[#aec0b4] rounded-full bg-background [transition:border-color_180ms_ease,box-shadow_180ms_ease]
                  [&::after]:w-1.75 [&::after]:h-1.75 [&::after]:rounded-full [&::after]:bg-primary [&::after]:opacity-0
                  [&::after]:transform-[scale(0.6)] [&::after]:[transition:opacity_160ms_ease,transform_160ms_ease]
                  [&::after]:content-[''] [[data-ui=story-chapter][data-reached=true]_&]:border-primary
                  [[data-ui=story-chapter][data-reached=true]_&::after]:opacity-100
                  [[data-ui=story-chapter][data-reached=true]_&::after]:transform-[scale(1)]
                  [[data-ui=story-chapter][data-active=true]_&]:[box-shadow:0_0_0_5px_var(--mint)]" aria-hidden="true" />
                <span className="inline-flex items-center gap-2 text-green-ink text-[0.87rem] font-bold"><Icon size={17} aria-hidden="true" /> {label}</span>
                <h3>{title}</h3>
                <p>{description}</p>
                <div data-ui="story-inline" className="hidden max-[720px]:block max-[720px]:mt-4 max-[720px]:[&_[data-slot=card-header]]:p-[12px_10px]
                  max-[720px]:[&_[data-slot=card-content]]:p-[0_10px_10px]"><StoryPreview index={index} /></div>
              </div>
            </li>
          ))}
        </ol>
        <aside className="max-[720px]:hidden" aria-label="Walkthrough preview">
          <div className="sticky top-[max(28px,calc((100svh-410px)/2))]">
            <div className="grid min-h-87.5 items-center p-[clamp(14px,3vw,34px)] border border-solid border-[#dce9df]
              rounded-[25px]
              [background:radial-gradient(circle,#a5c7b18c_0.7px,transparent_0.9px)_0_0_/_15px_15px,linear-gradient(145deg,#f0f8f1,#e2f1e7)]">
              <div key={active} className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300">
                <StoryPreview index={active} />
              </div>
            </div>
            {/* <nav aria-label="Walkthrough chapters" className="story-nav">
              {chapters.map(({ id, label }, index) => (
                <Button key={id} asChild variant="ghost" className="story-nav-link">
                  <a href={`#${id}`} aria-current={active === index ? 'step' : undefined}>
                    {label} <ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                </Button>
              ))}
            </nav> */}
          </div>
        </aside>
      </div>
    </section>
  );
}
