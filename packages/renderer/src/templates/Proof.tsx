import React from 'react';
import type { GithubEvidence, Portfolio, Project, Section, Theme } from '@devfolio/shared';
import { Css, FONT_FAMILY, FooterCredit, visibleSections, type TemplateProps } from './_chrome';
import { radiusMap } from '../sections/_shared';
import { LastShipped, VerifiedSkills } from '../sections/VerifiedSkills';

const ARCHIVO_URL =
  'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap';

const SPACE: Record<Theme['spacing'], string> = { compact: '3.5rem', normal: '5rem', relaxed: '7rem' };

const SOCIALS = [
  ['github', 'GitHub'],
  ['linkedin', 'LinkedIn'],
  ['twitter', 'X'],
  ['website', 'Website'],
  ['youtube', 'YouTube'],
  ['devto', 'DEV'],
] as const;

/** Length of the longest piece that stays on one line, so large type can be sized to fit. */
const longest = (pieces: string[]) => Math.max(4, ...pieces.map((piece) => [...piece].length));

/** Where a repo name may wrap: after punctuation and between camelCase words. */
const namePieces = (name: string) => name.split(/(?<=[-_.\s])|(?<=[a-z])(?=[A-Z])/);

/**
 * Proof: a press proof sheet. Condensed headlines, case studies beside their
 * screenshots, and, for projects with nothing to photograph, the name itself
 * overprinted in three inks.
 *
 * `data-arrive` names each block that can finish on its own. The live build
 * screen animates them as they appear; everywhere else the attribute is inert.
 */
export function ProofTemplate({ portfolio, isExport = false }: TemplateProps) {
  const { theme } = portfolio;
  return (
    <div
      data-portfolio-id={portfolio.id}
      className="pr"
      style={{
        fontFamily: FONT_FAMILY[theme.font],
        backgroundColor: theme.colors.background,
        color: theme.colors.foreground,
        minHeight: '100vh',
      }}
    >
      {isExport && <link rel="stylesheet" href={ARCHIVO_URL} />}
      <Css css={proofCss(theme)} />
      {visibleSections(portfolio).map((section) => (
        <ProofSection key={section.id} section={section} github={portfolio.github} />
      ))}
      <footer className="pr-wrap pr-foot">
        <span className="pr-bar" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </span>
        {!isExport && (
          <span>
            <FooterCredit color="inherit" />
          </span>
        )}
      </footer>
    </div>
  );
}

function ProofSection({ section, github }: { section: Section; github?: GithubEvidence }) {
  switch (section.type) {
    case 'hero':
      return <Hero id={section.id} data={section.data} github={github} />;
    case 'projects': {
      const items = section.data.showFeaturedOnly
        ? section.data.items.filter((p) => p.featured)
        : section.data.items;
      return (
        <Block id={section.id} heading={section.data.heading} note={section.data.subheading} wide>
          {items.map((project) => (
            <CaseStudy key={project.id} project={project} />
          ))}
        </Block>
      );
    }
    case 'skills':
      return (
        <Block id={section.id} heading={section.data.heading} note={section.data.subheading}>
          <div className="pr-evidence" data-arrive="skills">
            <VerifiedSkills github={github} hidden={section.data.hidden} />
            {section.data.items.length > 0 && (
              <div>
                {!!github?.skills.length && <p className="pr-sub">Added by hand</p>}
                <ul className="pr-skills">
                  {section.data.items.map((skill) => (
                    <li key={skill.id}>{skill.name}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Block>
      );
    case 'about':
      return (
        <Block id={section.id} heading={section.data.heading}>
          <p className="pr-text">{section.data.bio}</p>
          <Points items={section.data.highlights} />
        </Block>
      );
    case 'experience':
      return (
        <Block id={section.id} heading={section.data.heading}>
          {section.data.items.map((job) => (
            <div key={job.id} className="pr-row">
              <span className="pr-mono">{dates(job)}</span>
              <div>
                <h3>{job.role}</h3>
                <p className="pr-sub">{[job.company, job.location].filter(Boolean).join(', ')}</p>
                {job.description && <p className="pr-text">{job.description}</p>}
                <Points items={job.highlights} />
              </div>
            </div>
          ))}
        </Block>
      );
    case 'education':
      return (
        <Block id={section.id} heading={section.data.heading}>
          {section.data.items.map((school) => (
            <div key={school.id} className="pr-row">
              <span className="pr-mono">{dates(school)}</span>
              <div>
                <h3>{[school.degree, school.field].filter(Boolean).join(', ')}</h3>
                <p className="pr-sub">{school.institution}</p>
                {school.description && <p className="pr-text">{school.description}</p>}
              </div>
            </div>
          ))}
        </Block>
      );
    case 'contact': {
      const { data } = section;
      return (
        <Block id={section.id} heading={data.heading} note={data.subheading}>
          <div className="pr-contact" data-arrive="contact">
            {data.email && (
              <a className="pr-mail" href={`mailto:${data.email}`}>
                {data.email}
              </a>
            )}
            <ul>
              {SOCIALS.map(
                ([key, label]) =>
                  data.socials?.[key] && (
                    <li key={key}>
                      <Out href={data.socials[key]!}>{label}</Out>
                    </li>
                  ),
              )}
              {data.phone && <li>{data.phone}</li>}
              {data.location && <li>{data.location}</li>}
            </ul>
          </div>
        </Block>
      );
    }
  }
}

type Data<T extends Section['type']> = Extract<Portfolio['sections'][number], { type: T }>['data'];

function Hero({ id, data, github }: { id: string; data: Data<'hero'>; github?: GithubEvidence }) {
  return (
    <header id={id} className="pr-wrap pr-hero">
      <div>
        <h1
          key={data.name}
          data-arrive={`name:${data.name}`}
          style={{ ['--n' as string]: longest(data.name.split(/\s+/)) }}
        >
          {data.name}
        </h1>
        <div key={`${data.title}${data.bio}`} data-arrive={`intro:${data.title}${data.bio}`}>
          <p className="pr-title">{data.title}</p>
          {data.subtitle && <p className="pr-text">{data.subtitle}</p>}
          {data.bio && <p className="pr-text">{data.bio}</p>}
          {(data.location || data.availableForWork) && (
            <p className="pr-mono pr-where">
              {[data.location, data.availableForWork && 'Available for work'].filter(Boolean).join(' / ')}
            </p>
          )}
          {!!github?.repos.length && (
            <p className="pr-mono pr-where">
              <LastShipped github={github} />
            </p>
          )}
          {data.cta && (
            <a className={`pr-cta pr-cta-${data.cta.variant}`} href={data.cta.href}>
              {data.cta.label}
            </a>
          )}
        </div>
      </div>
      {data.avatar && (
        <img
          key={data.avatar}
          data-arrive={`avatar:${data.avatar}`}
          className="pr-face"
          src={data.avatar}
          alt={data.name}
          width={400}
          height={400}
        />
      )}
    </header>
  );
}

function CaseStudy({ project }: { project: Project }) {
  const text = `${project.description}${project.challenge ?? ''}${project.result ?? ''}`;
  return (
    <article className="pr-case">
      <div className="pr-case-text" key={text} data-arrive={`text:${project.id}:${text}`}>
        <h3>{project.title}</h3>
        <p className="pr-text">{project.description}</p>
        {(project.challenge || project.result) && (
          <dl>
            {project.challenge && (
              <>
                <dt>The hard part</dt>
                <dd>{project.challenge}</dd>
              </>
            )}
            {project.result && (
              <>
                <dt>The result</dt>
                <dd>{project.result}</dd>
              </>
            )}
          </dl>
        )}
        <p className="pr-mono">
          {[project.tags.join(', '), project.year, project.status === 'archived' && 'archived']
            .filter(Boolean)
            .join(' / ')}
        </p>
        <p className="pr-links">
          {project.liveUrl && <Out href={project.liveUrl}>Open the site</Out>}
          {project.repoUrl && <Out href={project.repoUrl}>Read the code</Out>}
        </p>
      </div>
      <Plate key={project.image ?? 'type'} project={project} />
    </article>
  );
}

/** The project's screenshots, or its name overprinted when there is nothing to photograph. */
function Plate({ project }: { project: Project }) {
  if (!project.image) {
    const layers = ['pr-c', 'pr-m', 'pr-y'];
    const pieces = namePieces(project.title);
    return (
      <div
        className="pr-plate pr-plate-type"
        data-arrive={`plate:${project.id}`}
        style={{ ['--n' as string]: longest(pieces), ['--l' as string]: pieces.length }}
        aria-hidden
      >
        {layers.map((layer) => (
          <span key={layer} className={layer}>
            {pieces.map((part, i) => (
              <React.Fragment key={i}>
                {part}
                <wbr />
              </React.Fragment>
            ))}
          </span>
        ))}
      </div>
    );
  }
  return (
    <div className={`pr-plate ${project.imageMobile ? 'pr-plate-pair' : ''}`} data-arrive={`shot:${project.id}`}>
      <img
        src={project.image}
        alt={`${project.title} in a desktop browser`}
        width={1280}
        height={800}
        loading="lazy"
        decoding="async"
      />
      {project.imageMobile && (
        <img
          className="pr-phone"
          src={project.imageMobile}
          alt={`${project.title} on a phone`}
          width={780}
          height={1688}
          loading="lazy"
          decoding="async"
        />
      )}
    </div>
  );
}

function Block({
  id,
  heading,
  note,
  wide = false,
  children,
}: {
  id: string;
  heading: string;
  note?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`pr-wrap pr-block ${wide ? 'pr-block-wide' : ''}`}>
      <div className="pr-head">
        <h2>{heading}</h2>
        {note && <p className="pr-sub">{note}</p>}
      </div>
      <div>{children}</div>
    </section>
  );
}

function Points({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="pr-points">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function dates(item: { startDate: string; endDate?: string; current: boolean }): string {
  return [item.startDate, item.current ? 'now' : item.endDate].filter(Boolean).join(' to ');
}

function proofCss({ colors, radius, spacing }: Theme): string {
  // Container units, not viewport ones: the same page also renders inside the
  // editor canvas and the live build screen.
  return `
  .pr { container-type: inline-size; --line: ${colors.border}; --c: ${colors.secondary}; --m: ${colors.primary};
    --y: ${colors.accent}; --r: ${radiusMap[radius]}; font-size: 1rem; line-height: 1.55; -webkit-font-smoothing: antialiased; }
  .pr *, .pr *::before { box-sizing: border-box; margin: 0; padding: 0; }
  .pr img { display: block; max-width: 100%; height: auto; }
  .pr ul { list-style: none; }
  .pr h1, .pr h2, .pr h3, .pr .vs-name, .pr-title, .pr-mail, .pr-skills, .pr-plate-type {
    font-family: ${FONT_FAMILY.archivo}; font-stretch: 75%; font-weight: 800; line-height: 0.98; letter-spacing: -0.01em; text-wrap: balance; }
  .pr a { color: inherit; text-decoration-line: underline; text-decoration-thickness: 2px; text-decoration-color: var(--m);
    text-underline-offset: 0.22em; transition: text-decoration-thickness 0.15s; }
  .pr a:hover { text-decoration-thickness: 4px; }
  .pr a:focus-visible { outline: 3px solid var(--m); outline-offset: 3px; }
  .pr-wrap { max-width: 1240px; margin-inline: auto !important; padding-inline: clamp(1.25rem, 5cqi, 4rem) !important; }
  .pr-mono { font-family: ${FONT_FAMILY['jetbrains-mono']}; font-size: 0.8125rem; line-height: 1.5; color: ${colors.muted}; }
  .pr-sub { color: ${colors.muted}; }
  .pr-text { max-width: 62ch; text-wrap: pretty; overflow-wrap: anywhere; }

  .pr-hero { display: grid; gap: 2.5rem; padding-block: clamp(3rem, 8cqi, 6.5rem) !important; align-items: end; }
  .pr-hero h1 { font-size: clamp(2.75rem, calc(90cqi / (var(--n) * 0.5)), 8.5rem); line-height: 0.88; margin-bottom: 1.75rem; overflow-wrap: anywhere; }
  .pr-title { font-size: clamp(1.35rem, 3.2cqi, 2.1rem); line-height: 1.08; font-weight: 600; max-width: 30ch; margin-bottom: 1rem; text-wrap: pretty !important; }
  .pr-hero .pr-text { font-size: 1.125rem; }
  .pr-where { margin-top: 1rem; }
  .pr-face { width: min(12rem, 45cqi); aspect-ratio: 1; object-fit: cover; border-radius: var(--r); order: -1; }
  .pr-cta { display: inline-block; margin-top: 1.5rem; padding: 0.8rem 1.4rem; border: 2px solid ${colors.foreground}; border-radius: var(--r);
    font-weight: 600; text-decoration: none !important; }
  .pr-cta-primary { background: ${colors.foreground}; color: ${colors.background} !important; }

  .pr-block { padding-block: ${SPACE[spacing]} !important; display: grid; gap: 2.25rem; }
  .pr-block::before { content: ''; display: block; height: 2px; background: ${colors.foreground}; }
  .pr-head h2 { font-size: clamp(2rem, 5cqi, 3.25rem); }
  .pr-head .pr-sub { margin-top: 0.6rem; max-width: 46ch; }

  .pr-case { display: grid; gap: 1.75rem; padding-block: 2.75rem; border-top: 1px solid var(--line); }
  .pr-case:first-child { border-top: 0; padding-top: 0; }
  .pr-case h3 { font-size: clamp(1.9rem, 4cqi, 2.9rem); overflow-wrap: anywhere; margin-bottom: 0.9rem; }
  .pr-case dl { margin-top: 1.25rem; display: grid; gap: 0.2rem; max-width: 62ch; }
  .pr-case dt { font-weight: 700; }
  .pr-case dd { color: ${colors.muted}; margin-bottom: 0.7rem; overflow-wrap: anywhere; }
  .pr-case .pr-mono { margin-top: 1.1rem; }
  .pr-links { display: flex; flex-wrap: wrap; gap: 0.5rem 1.5rem; margin-top: 0.9rem !important; font-weight: 600; }
  .pr-links a { padding-block: 0.4rem; }

  .pr-plate { position: relative; align-self: start; }
  .pr-plate > img { width: 100%; aspect-ratio: 16 / 10; object-fit: cover; object-position: top; border: 1px solid var(--line); border-radius: var(--r); background: ${colors.card}; }
  .pr-plate-pair { padding: 0 7% 9% 0 !important; }
  .pr-plate .pr-phone { position: absolute; right: 0; bottom: 0; width: 21%; height: auto; aspect-ratio: 780 / 1688; border: 1px solid ${colors.foreground}; box-shadow: -6px 6px 0 0 ${colors.background}; }
  .pr-plate-type { container-type: inline-size; aspect-ratio: 16 / 10; overflow: hidden; background: ${colors.card}; border-radius: var(--r); border: 1px solid var(--line); isolation: isolate; }
  .pr-plate-type span { position: absolute; inset: 0; display: flex; flex-wrap: wrap; align-content: center; padding: 5cqi; font-size: min(calc(88cqi / (var(--n) * 0.58)), calc(52cqi / (var(--l) * 0.88)), 30cqi);
    line-height: 0.86; font-weight: 900; mix-blend-mode: multiply; overflow-wrap: anywhere; }
  .pr-plate-type .pr-c { color: var(--c); transform: translate(-1.6cqi, 0.6cqi); }
  .pr-plate-type .pr-m { color: var(--m); transform: translate(1.2cqi, -0.9cqi); }
  .pr-plate-type .pr-y { color: var(--y); transform: translate(0.4cqi, 2.2cqi); }

  .pr-skills { display: flex; flex-wrap: wrap; gap: 0.3em 0.75em; font-size: clamp(1.5rem, 3.6cqi, 2.4rem); font-weight: 600 !important; line-height: 1.1 !important; }
  .pr-evidence { display: grid; gap: 3rem; --vs-accent: var(--m); --vs-paper: ${colors.background}; }
  .pr-evidence .vs-name { font-size: clamp(1.4rem, 3cqi, 1.9rem); }
  .pr-evidence .pr-sub { margin-bottom: 0.75rem; }
  .pr-points { margin-top: 1rem !important; display: grid; gap: 0.5rem; max-width: 62ch; }
  .pr-points li { padding-left: 1.25rem; position: relative; }
  .pr-points li::before { content: ''; position: absolute; left: 0; top: 0.65em; width: 0.6rem; height: 2px; background: var(--m); }
  .pr-row { display: grid; gap: 0.5rem; padding-block: 1.5rem; border-top: 1px solid var(--line); }
  .pr-row:first-child { border-top: 0; padding-top: 0; }
  .pr-row h3 { font-size: 1.5rem; }
  .pr-row .pr-text { margin-top: 0.75rem; }
  .pr-mail { display: inline-block; font-size: clamp(1.5rem, 5cqi, 3.25rem); margin-bottom: 1.5rem; overflow-wrap: anywhere; }
  .pr-contact ul { display: flex; flex-wrap: wrap; gap: 0.5rem 2rem; font-size: 1.125rem; font-weight: 600; }
  .pr-contact li a { display: inline-block; padding-block: 0.5rem; }
  .pr-foot { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding-block: 2rem !important; font-size: 0.875rem; color: ${colors.muted}; }
  .pr-bar { display: flex; }
  .pr-bar i { width: 1.5rem; height: 0.75rem; background: var(--c); }
  .pr-bar i:nth-child(2) { background: var(--m); } .pr-bar i:nth-child(3) { background: var(--y); } .pr-bar i:nth-child(4) { background: ${colors.foreground}; }

  @container (min-width: 860px) {
    .pr-hero { grid-template-columns: minmax(0, 1fr) auto; gap: 3.5rem; }
    .pr-hero h1 { font-size: clamp(3.5rem, calc(62cqi / (var(--n) * 0.5)), 11rem); }
    .pr-face { width: 15rem; order: 0; }
    .pr-block:not(.pr-block-wide) { grid-template-columns: 4fr 8fr; column-gap: 3.5rem; }
    .pr-block:not(.pr-block-wide)::before { grid-column: 1 / -1; }
    .pr-case { grid-template-columns: 5fr 7fr; gap: 3.5rem; padding-block: 4rem; }
    .pr-row { grid-template-columns: 11rem minmax(0, 1fr); }
  }
  `;
}
