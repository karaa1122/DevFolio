import React from 'react';
import { timeAgo, verifiedSkills, type GithubEvidence, type VerifiedSkill } from '@devfolio/shared';
import { Css } from '../templates/_chrome';

const GROUPS = [
  ['language', 'Languages'],
  ['tool', 'Frameworks and tools'],
] as const;

// Longer lists fold, unless that would hide only a row or two.
const SHOWN = 6;

const count = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

/** The server and the browser may round a moment differently, which is fine. */
function Ago({ at }: { at: string }) {
  return (
    <time dateTime={at} title={at.slice(0, 10)} suppressHydrationWarning>
      {timeAgo(at)}
    </time>
  );
}

function Tick({ label }: { label?: string }) {
  return (
    <svg className="vs-tick" viewBox="0 0 16 16" role={label && 'img'} aria-label={label} aria-hidden={!label}>
      <path d="M8 0l2 1.6 2.5-.2.7 2.4 2.1 1.4L14.4 8l.9 2.8-2.1 1.4-.7 2.4-2.5-.2L8 16l-2-1.6-2.5.2-.7-2.4L.7 10.8 1.6 8 .7 5.2l2.1-1.4.7-2.4 2.5.2z" fill="currentColor" />
      <path d="M4.7 8.3l2.2 2.2 4.4-4.7" fill="none" stroke="var(--vs-paper, #fff)" strokeWidth="1.8" />
    </svg>
  );
}

/** The landing page's made-up example has no repos to link to. */
function RepoName({ repo }: { repo: GithubEvidence['repos'][number] }) {
  if (!repo.url) return <strong>{repo.name}</strong>;
  return (
    <a href={repo.url} target="_blank" rel="noopener noreferrer">
      {repo.name}
    </a>
  );
}

/** "Last shipped: 3 days ago, in thing". Nothing until GitHub has been read. */
export function LastShipped({ github }: { github?: GithubEvidence }) {
  const latest = github?.repos[0];
  if (!latest) return null;
  return (
    <>
      Last shipped: <Ago at={latest.lastCommitAt} />, in{' '}
      <RepoName repo={latest} />
    </>
  );
}

function Row({ skill }: { skill: VerifiedSkill }) {
  return (
    <li>
      <details className="vs-row">
        <summary>
          <span className="vs-name">
            {skill.name} <Tick label="Verified from GitHub" />
          </span>
          <span className="vs-facts">
            {count(skill.commits, 'commit')} · {count(skill.repos.length, 'repo')} · last used <Ago at={skill.lastUsedAt} />
          </span>
        </summary>
        <ul className="vs-repos">
          {skill.repos.map((repo) => (
            <li key={repo.name}>
              <RepoName repo={repo} />
              <span>
                {count(repo.commits, 'commit')}, last <Ago at={repo.lastCommitAt} />
              </span>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

/** Skills counted from public repos. Every row opens to the repos behind its numbers. */
export function VerifiedSkills({ github, hidden }: { github?: GithubEvidence; hidden?: string[] }) {
  const skills = verifiedSkills(github, hidden);
  if (!github || !skills.length) return null;
  return (
    <div className="vs">
      <Css css={CSS} />
      <p className="vs-badge">
        <Tick /> Verified from GitHub
      </p>
      {GROUPS.map(([kind, label]) => {
        const group = skills.filter((s) => s.kind === kind);
        if (!group.length) return null;
        const shown = group.length > SHOWN + 2 ? SHOWN : group.length;
        return (
          <div key={kind}>
            <h3>{label}</h3>
            <ul>
              {group.slice(0, shown).map((skill) => (
                <Row key={skill.name} skill={skill} />
              ))}
            </ul>
            {group.length > shown && (
              <details className="vs-more">
                <summary>{group.length - shown} more</summary>
                <ul>
                  {group.slice(shown).map((skill) => (
                    <Row key={skill.name} skill={skill} />
                  ))}
                </ul>
              </details>
            )}
          </div>
        );
      })}
      <p className="vs-note">
        Counted from {count(github.repos.length, 'public repo')} of @{github.login}. Commits are their own, in repos that
        use the skill. Checked <Ago at={github.syncedAt} />.
      </p>
    </div>
  );
}

const CSS = `
  .vs { --vs-line: color-mix(in srgb, currentColor 22%, transparent); --vs-soft: color-mix(in srgb, currentColor 72%, transparent);
    display: grid; gap: 2rem; text-align: left; }
  .vs ul { list-style: none; margin: 0; padding: 0; }
  .vs h3 { font-size: 1rem; font-weight: 600; margin: 0 0 0.6rem; }
  .vs-badge { display: flex; align-items: center; gap: 0.5rem; font-weight: 600; margin: 0; }
  .vs-tick { width: 1em; height: 1em; flex: none; color: var(--vs-accent, currentColor); display: inline-block; vertical-align: -0.1em; }
  .vs-name .vs-tick { width: 0.65em; height: 0.65em; vertical-align: 0.05em; }
  .vs summary { cursor: pointer; list-style: none; }
  .vs summary::-webkit-details-marker { display: none; }
  .vs summary:focus-visible { outline: 3px solid var(--vs-accent, currentColor); outline-offset: 3px; }
  .vs-row > summary { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.2rem 1.5rem;
    position: relative; padding: 0.75rem 1.75rem 0.75rem 0; border-top: 1px solid var(--vs-line); }
  .vs-row > summary:hover .vs-name { text-decoration: underline; text-decoration-color: var(--vs-accent, currentColor); text-underline-offset: 0.15em; }
  .vs-name { font-size: 1.4rem; font-weight: 700; line-height: 1.15; }
  .vs-facts { color: var(--vs-soft); font-size: 0.95rem; font-variant-numeric: tabular-nums; }
  .vs-row > summary::after { content: '+'; position: absolute; right: 0; top: 0.7rem; font-size: 1.25rem; line-height: 1.3; font-weight: 700; }
  .vs-row[open] > summary::after { content: '\\2212'; }
  .vs-repos { display: grid; gap: 0.4rem; padding: 0.25rem 0 1.25rem !important; }
  .vs-repos li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 1.5rem; }
  .vs-repos a, .vs-note a { color: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 0.2em; overflow-wrap: anywhere; }
  .vs-repos span { color: var(--vs-soft); font-size: 0.9rem; font-variant-numeric: tabular-nums; }
  .vs-more > summary { display: inline-block; padding: 0.75rem 0; font-weight: 600; text-decoration: underline; text-underline-offset: 0.2em; }
  .vs-note { color: var(--vs-soft); font-size: 0.875rem; line-height: 1.55; max-width: 62ch; margin: 0; }
`;
