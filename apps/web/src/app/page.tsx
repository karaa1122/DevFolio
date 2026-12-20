import Link from 'next/link';
import type { Metadata } from 'next';
import { ProofTemplate, VerifiedSkills } from '@devfolio/renderer';
import { getPortfolioTemplate, PORTFOLIO_TEMPLATES, PortfolioSchema, type GithubEvidence } from '@devfolio/shared';
import { DemoResumePreview } from '@/components/DemoResumePreview';
import { Logo } from '@/components/Logo';
import { PublicNav } from '@/components/PublicNav';
import { UsernameForm } from '@/components/build/UsernameForm';
import { TemplatePreview } from '@/components/templates/TemplatePreview';
import { DEMO_RESUMES } from '@/lib/demo-data';

export const metadata: Metadata = {
  title: { absolute: 'DevFolio: a developer portfolio built from your GitHub' },
  alternates: { canonical: '/' },
};

const SORTED = [
  { repo: 'tide-tables', why: '312 commits, a live site and a thorough README', kept: true },
  { repo: 'ferry-queue', why: '188 commits, pushed last week', kept: true },
  { repo: 'react-todo-tutorial', why: 'follows a tutorial', kept: false },
  { repo: 'vscode', why: 'a fork', kept: false },
  { repo: 'tiny-raft', why: '41 stars, 96 commits, design notes in the README', kept: true },
  { repo: 'test-repo-2', why: 'three commits and no README', kept: false },
];

const AFTER = [
  ['Edit everything', 'Rewrite a case study, swap a screenshot, reorder sections. The page updates as you type.'],
  ['Use your own domain', 'Point a domain at your portfolio, or keep the DevFolio address.'],
  ['Take it with you', 'Download the whole site as plain HTML and host it anywhere.'],
  ['See who reads it', 'Views, time on each section and project clicks.'],
];

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const EVIDENCE: GithubEvidence = {
  login: 'example',
  syncedAt: daysAgo(0.2),
  repos: [
    { name: 'tide-tables', url: '', commits: 312, lastCommitAt: daysAgo(2) },
    { name: 'ferry-queue', url: '', commits: 188, lastCommitAt: daysAgo(7) },
    { name: 'tiny-raft', url: '', commits: 96, lastCommitAt: daysAgo(150) },
  ],
  skills: [
    { name: 'Rust', kind: 'language', repos: ['tide-tables', 'tiny-raft'] },
    { name: 'TypeScript', kind: 'language', repos: ['tide-tables'] },
    { name: 'Go', kind: 'language', repos: ['ferry-queue'] },
    { name: 'PostgreSQL', kind: 'tool', repos: ['ferry-queue'] },
    { name: 'Tokio', kind: 'tool', repos: ['tiny-raft'] },
  ],
};

const EXAMPLE = PortfolioSchema.parse({
  id: '00000000-0000-4000-8000-000000000000',
  userId: '00000000-0000-4000-8000-000000000000',
  slug: 'example',
  template: 'proof',
  theme: { ...getPortfolioTemplate('proof').suggestedTheme, spacing: 'compact' },
  metadata: {},
  github: EVIDENCE,
  layout: { sectionsOrder: ['hero', 'projects'] },
  sections: [
    {
      id: 'hero',
      type: 'hero',
      data: { name: 'Mira Voss', title: 'Builds small tools for people who work on the water', location: 'Bergen' },
    },
    {
      id: 'projects',
      type: 'projects',
      data: {
        heading: 'Selected work',
        items: [
          {
            id: 'tide-tables',
            title: 'tide-tables',
            description: 'Tide times for small harbours, worked out in the browser so the page also opens offline.',
            challenge: 'Predictions drifted over a year, so the model is refitted whenever new readings come in.',
            tags: ['TypeScript', 'Rust', 'WebAssembly'],
          },
          {
            id: 'ferry-queue',
            title: 'ferry-queue',
            description: 'Shows how long the line is before you drive to the ferry.',
            tags: ['Go', 'PostgreSQL'],
          },
        ],
      },
    },
  ],
});

export default function LandingPage() {
  const resume = DEMO_RESUMES[0];
  return (
    <div className="min-h-screen overflow-x-clip">
      <PublicNav wide />
      <main>
        <section className="mx-auto grid max-w-[88rem] gap-12 px-6 pt-12 lg:h-[calc(100dvh-4rem)] lg:max-h-[56rem] lg:min-h-[38rem] lg:grid-cols-[5fr_6fr] lg:gap-16 lg:pt-0">
          <div className="self-center">
            <h1 className="text-[clamp(3.1rem,6.7vw,6.25rem)] font-extrabold leading-[0.98]">
              A developer portfolio, built from your GitHub
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-content-muted">
              We read your public repos, write up the best ones, photograph the sites that are live and set a
              resume to match. You watch it happen.
            </p>
            <div className="mt-8">
              <UsernameForm id="username" />
            </div>
            <p className="mt-4 text-sm text-content-muted">
              No signup. An unclaimed page is removed after 24 hours.
            </p>
          </div>
          <div className="df-sheet h-[30rem] lg:mt-8 lg:h-auto lg:min-h-0" aria-hidden>
            <div className="df-live pointer-events-none h-full select-none overflow-hidden border-b border-line">
              <p className="bg-ink pb-2 font-mono text-xs text-content-muted">Example page, not a real person</p>
              <div className="[zoom:0.6]" {...({ inert: '' } as object)}>
                <ProofTemplate portfolio={EXAMPLE} />
              </div>
            </div>
          </div>
        </section>

        <section className="bg-surface">
          <div className="mx-auto grid max-w-[88rem] gap-12 px-6 py-24 lg:grid-cols-[5fr_6fr] lg:gap-16 lg:py-32">
            <div>
              <h2 className="text-5xl font-extrabold leading-[0.92] lg:text-7xl">Your best repos, not your latest</h2>
              <div className="mt-6 max-w-xl space-y-4 text-lg leading-relaxed text-content-muted">
                <p>
                  Repos are ranked by your own commits, stars, how recent the work is, how good the README is and
                  whether there&rsquo;s something live to open. Forks and tutorial projects are left out.
                </p>
                <p>
                  Each write-up comes from the repo itself. A sentence containing a number the repo doesn&rsquo;t
                  mention is deleted before you see it. Where there&rsquo;s little to go on, the page says little.
                </p>
              </div>
            </div>
            <div>
              <p className="mb-3 font-mono text-xs text-content-muted">Example profile</p>
              <ul className="border-t-2 border-content">
                {SORTED.map(({ repo, why, kept }) => (
                  <li key={repo} className="grid gap-x-6 border-b border-line py-4 sm:grid-cols-[1fr_1.15fr] sm:items-baseline">
                    <span
                      className={`font-display text-3xl font-bold ${
                        kept ? '' : 'text-content-faint line-through decoration-accent decoration-[3px]'
                      }`}
                    >
                      {repo}
                    </span>
                    <span className={kept ? '' : 'text-content-muted'}>
                      {kept ? 'Kept: ' : 'Left out: '}
                      {why}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-[88rem] gap-12 px-6 py-24 lg:grid-cols-[5fr_6fr] lg:gap-16 lg:py-32">
          <div>
            <h2 className="text-5xl font-extrabold leading-[0.92] lg:text-7xl">Skills people can check</h2>
            <div className="mt-6 max-w-xl space-y-4 text-lg leading-relaxed text-content-muted">
              <p>
                Languages and frameworks are read from the code in your repos, then counted from your own commits.
                Open a row to see the repos behind it.
              </p>
              <p>
                Skills you add by hand are listed apart and never get the badge. Once you claim the page, the numbers
                are refreshed every day.
              </p>
            </div>
          </div>
          <div>
            <p className="mb-6 font-mono text-xs text-content-muted">Example profile</p>
            <div className="[--vs-accent:#d1006a] [--vs-paper:#eef0f2] [&_.vs-name]:font-display">
              <VerifiedSkills github={EVIDENCE} />
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-[88rem] items-center gap-12 px-6 py-24 lg:grid-cols-[6fr_5fr] lg:gap-16 lg:py-32">
          <div className="order-2 justify-self-center border border-line transition-colors hover:border-content lg:order-1">
            <div className="[zoom:0.62] sm:[zoom:1]">
              <DemoResumePreview resume={resume.resume} scale={0.62} href={`/resumes/${resume.slug}`} />
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <h2 className="text-5xl font-extrabold leading-[0.92] lg:text-7xl">A resume PDF from the same facts</h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-content-muted">
              Yours comes out as a single column of real text with no images, so applicant tracking systems can read
              it. After claiming, paste in a job description to see which of its terms you&rsquo;re missing.
            </p>
            <Link href="/resumes" className="df-link mt-6 inline-block py-2">
              See example resumes
            </Link>
          </div>
        </section>

        <section className="bg-surface">
          <div className="mx-auto max-w-[88rem] px-6 py-24 lg:py-32">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <h2 className="max-w-3xl text-5xl font-extrabold leading-[0.92] lg:text-7xl">
                {PORTFOLIO_TEMPLATES.length} templates, same content
              </h2>
              <Link href="/templates" className="df-link py-2">
                Browse the templates
              </Link>
            </div>
            <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-5 lg:gap-x-6">
              {PORTFOLIO_TEMPLATES.map((meta) => (
                <li key={meta.id}>
                  <Link href="/templates" className="group block">
                    <span className="block border border-line transition-colors group-hover:border-content">
                      <TemplatePreview meta={meta} className="w-full text-[8px] sm:text-[12px]" />
                    </span>
                    <span className="mt-2 block font-semibold">{meta.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto grid max-w-[88rem] gap-12 px-6 py-24 lg:grid-cols-[5fr_6fr] lg:gap-16 lg:py-32">
          <h2 className="text-5xl font-extrabold leading-[0.92] lg:text-7xl">Claim it, and it&rsquo;s yours to change</h2>
          <dl className="border-t-2 border-content">
            {AFTER.map(([title, text]) => (
              <div key={title} className="grid gap-x-6 gap-y-1 border-b border-line py-5 sm:grid-cols-[1fr_1.6fr]">
                <dt className="font-display text-2xl font-bold leading-tight">{title}</dt>
                <dd className="leading-relaxed text-content-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="bg-content text-surface [&_input]:text-content [&_.df-btn-primary]:border-accent [&_.df-btn-primary]:bg-accent">
          <div className="mx-auto max-w-[88rem] px-6 py-24 lg:py-32">
            <h2 className="mb-10 max-w-4xl text-6xl font-extrabold leading-[0.88] lg:text-8xl">
              See what yours looks like
            </h2>
            <UsernameForm id="username-again" />
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[88rem] flex-wrap items-center justify-between gap-x-8 gap-y-4 px-6 py-8 text-sm">
        <Logo withWordmark className="h-6 w-6" />
        <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Footer">
          <Link href="/showcase" className="py-2 hover:underline">Examples</Link>
          <Link href="/templates" className="py-2 hover:underline">Templates</Link>
          <Link href="/resumes" className="py-2 hover:underline">Resumes</Link>
          <a href="https://github.com/karaa1122/DevFolio" className="py-2 hover:underline">
            Source code, MIT licensed
          </a>
        </nav>
      </footer>
    </div>
  );
}
