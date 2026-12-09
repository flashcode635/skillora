import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowDown, ArrowUpRight, Braces, BriefcaseBusiness, CircleCheck, CodeXml,
  FolderGit2, Layers, ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getSession } from '@/lib/session';
import { AuthButton } from './auth-button';

import { ProjectStory } from './project-story';

const exampleSkills = [
  { label: 'TypeScript', evidence: 'developer-portfolio', bar: 4 },
  { label: 'React', evidence: 'component-library', bar: 3 },
  { label: 'PostgreSQL', evidence: 'project-tracker', bar: 2 },
];

function Brand() {
  return (
    <Link href="/" aria-label="Skillora home" className="inline-flex items-center gap-2.5 w-fit text-[1.37rem] font-[750] tracking-[-0.06em]">
      <span className="grid w-9.5 h-9.5 place-items-center rounded-xl bg-mint text-green-ink"><CodeXml aria-hidden="true" size={22} /></span>
      Skillora
    </Link>
  );
}

function ProfilePreview() {
  return (
    <figure id="example" aria-label="Example Skillora skill profile and job match" className="relative isolate p-[clamp(15px,2.4vw,33px)] overflow-hidden border border-solid border-[#e0ebe2]
      rounded-4xl [background:radial-gradient(circle,#a5c7b17d_0.7px,transparent_0.9px)_0_0/15px_15px,linear-gradient(145deg,#eef8f0,#e1f1e6_75%,#d6eadb)]
      max-[720px]:rounded-[23px] max-[410px]:p-2.25">
      <div className="overflow-hidden border border-solid border-[#d6e5da] rounded-[20px] bg-white
        [box-shadow:0_14px_42px_#28594124,0_2px_6px_#2859410d]">
        <div className="flex items-center justify-between min-h-13.25 gap-2 px-4.75 border-b border-solid border-[#e7eee8]
          bg-[#fafcfb] max-[720px]:px-3.25 max-[360px]:px-2">
          <div className="flex items-center gap-2 text-[0.81rem] font-bold [&_svg]:text-green-ink max-[410px]:text-[0.72rem]
            max-[360px]:[&_svg]:hidden"><Layers size={16} aria-hidden="true" /> Skillora workspace</div>
          <span className="preview-tag">Example profile</span>
        </div>

        <div className="p-5.25 max-[720px]:p-3.5 max-[360px]:p-2.5">
          <div className="flex items-center gap-3 [&_h2]:text-[1.2rem] [&_h2]:font-[730] [&_h2]:tracking-[-0.045em] [&_p]:mt-0.5
            [&_p]:text-quiet [&_p]:text-caption max-[410px]:[&_h2]:text-[1rem]">
            <span className="grid w-12 h-12 flex-none place-items-center rounded-[13px] bg-mint text-green-ink max-[360px]:w-9.25
              max-[360px]:h-9.25"><Braces size={24} aria-hidden="true" /></span>
            <div>
              <h2>GitHub skill profile</h2>
              <p>Repository evidence</p>
            </div>
          </div>

          <ul className="my-[17px_15px] border border-solid border-[#e2ebe4] rounded-[13px] bg-[#fbfdfb]" aria-label="Example skills">
            {exampleSkills.map(({ label, evidence, bar }) => (
              <li data-ui="skill-row" className="flex items-center justify-between gap-3 p-[11px_12px] [[data-ui=skill-row]+&]:border-t
                [[data-ui=skill-row]+&]:border-solid [[data-ui=skill-row]+&]:border-[#e7eee8] [&_strong]:block
                [&_strong]:text-[0.82rem] [&_strong]:font-bold" key={label}>
                <div>
                  <strong>{label}</strong>
                  <span className="flex items-center gap-1.25 mt-0.75 text-quiet text-[0.7rem] wrap-anywhere [&_svg]:flex-none"><FolderGit2 size={13} aria-hidden="true" /> {evidence}</span>
                </div>
                <div className="flex flex-none gap-1 [&_span]:w-[clamp(9px,1.6vw,20px)] [&_span]:h-1.25 [&_span]:rounded-full
                  [&_span]:bg-[#e0eae3] **:data-[filled=true]:bg-[#62a484]" aria-hidden="true">
                  {[1, 2, 3, 4].map(segment => <span key={segment} data-filled={segment <= bar} />)}
                </div>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-3 min-w-0 p-[13px_12px] border border-solid border-[#d2e8d9] rounded-[13px]
            bg-[#eff8f1]">
            <span className="grid w-8.75 h-8.75 flex-none place-items-center rounded-[10px] bg-white text-green-ink
              max-[410px]:hidden"><BriefcaseBusiness size={19} aria-hidden="true" /></span>
            <div className="[&_strong]:block [&_strong]:text-[0.82rem] [&_strong]:font-bold [&>span]:flex [&>span]:items-center
              [&>span]:gap-1.25 [&>span]:mt-0.75 [&>span]:text-[0.7rem]
              [&>span]:wrap-anywhere [&_svg]:flex-none [&>span]:text-green-ink">
              <strong>Frontend Developer</strong>
              <span><CircleCheck size={14} aria-hidden="true" /> Meets experience requirement</span>
            </div>
            <span className="match-score">92%<small>skill match</small></span>
          </div>
        </div>
      </div>
    </figure>
  );
}

export default async function Home() {
  if (await getSession()) redirect('/dashboard');

  return (
    <div data-ui="landing" className="min-h-screen leading-normal [:where(&)_*]:box-border [:where(&)_*::before]:box-border
      [:where(&)_*::after]:box-border [:where(&)_:where(h1,h2,h3,p,figure,ol,ul)]:m-0
      [:where(&)_:where(ol,ul)]:p-0 [:where(&)_:where(ol,ul)]:list-none [:where(&)_:where(a)]:text-inherit
      [:where(&)_:where(a)]:no-underline motion-reduce:**:duration-[0s]!
      motion-reduce:[&_*::before]:duration-[0s]! motion-reduce:[&_*::after]:duration-[0s]!">
      <a href="#main" className="fixed z-2 top-3 left-3 transform-[translateY(-150%)] p-[10px_14px] rounded-lg bg-foreground
        text-white focus:transform-[translateY(0)]">Skip to content</a>
      {/* <header className="landing-header">
        <div className="landing-shell header-inner">
          <Brand />
          <nav className="landing-nav" aria-label="Main navigation">
            <a href="#example">Example profile</a>
            <a href="#how-it-works">How it works</a>
          </nav>
          <div className="header-action"><AuthButton compact variant="outline" /></div>
        </div>
      </header> */}

      <main id="main">
        <section className="[background:radial-gradient(ellipse_at_75%_41%,#f0f8f2_0%,transparent_52%),linear-gradient(180deg,#fff_38%,#fbfdfb_100%)]" aria-labelledby="hero-title">
          <div className="landing-shell grid grid-cols-[1fr_1fr] items-center gap-[clamp(30px,4.8vw,76px)] min-h-152.5
            py-[58px_66px] max-[900px]:min-h-135 max-[900px]:gap-6.5
            max-[720px]:grid-cols-[1fr] max-[720px]:min-h-auto max-[720px]:gap-8.75
            max-[720px]:py-[47px_33px]">
            <div className="[&_h1]:max-w-155 [&_h1]:text-[clamp(3.1rem,5.7vw,4.95rem)] [&_h1]:font-[760] [&_h1]:leading-[0.99]
              [&_h1]:tracking-[-0.078em] [&_h1]:text-balance [&_h1_span]:block [&_h1_span]:text-green-ink
              max-[720px]:[&_h1]:text-[clamp(2.3rem,9.5vw,4.65rem)] max-[720px]:[&_h1]:[text-wrap:initial]
              motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-500">
              <h1 id="hero-title">Find work that fits <span>what you build.</span></h1>
              <p className="max-w-115 mt-6.5 text-quiet text-lead leading-[1.65] text-pretty
                max-[720px]:mt-4.75">
                Turn your public GitHub projects into a skill profile and discover jobs that fit
                your experience.
              </p>
              <div className="flex flex-wrap items-start gap-2.25 mt-7.25 max-[720px]:gap-1.25 max-[720px]:mt-5.25">
                <div><AuthButton size="lg" className="[box-shadow:0_5px_15px_#125a3926]" /></div>
                <Button asChild variant="ghost" size="lg" className="text-green-ink">
                  <a href="#how-it-works">See how it works <ArrowDown size={15} aria-hidden="true" /></a>
                </Button>
              </div>
              <p className="flex items-center gap-2 mt-6 text-quiet text-caption [&_svg]:shrink-0 [&_svg]:text-green-ink
                max-[720px]:mt-4.5"><ShieldCheck size={17} aria-hidden="true" /> Public repositories only, with your consent</p>
            </div>
            <div className="min-w-0 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-5
              motion-safe:duration-700">
              <ProfilePreview />
            </div>
          </div>
        </section>

        <ProjectStory />
      </main>

      <footer className="border-t border-solid border-border">
        <div className="landing-shell flex items-center justify-between min-h-19 gap-4 [&>a:last-child]:text-quiet
          [&>a:last-child]:text-[0.875rem] [&>a:last-child]:font-semibold
          [&>a:last-child]:[transition:color_160ms_ease] [&>a:last-child:hover]:text-green-ink
          [&>a:last-child]:inline-flex [&>a:last-child]:items-center [&>a:last-child]:gap-1.25">
          <Brand />
          <a href="#main">Back to top <ArrowUpRight size={15} aria-hidden="true" /></a>
        </div>
      </footer>
    </div>
  );
}
