import type { GithubEvidence } from './schema/portfolio';

// Each unit, its length, and how many of it read better than one of the next.
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const STEPS: [Intl.RelativeTimeFormatUnit, number, number][] = [
  ['minute', MINUTE, 60],
  ['hour', 60 * MINUTE, 24],
  ['day', DAY, 14],
  ['week', 7 * DAY, 9],
  ['month', 30.44 * DAY, 24],
  ['year', 365.25 * DAY, Infinity],
];
const relative = new Intl.RelativeTimeFormat('en');

/** "3 days ago". Never less than a minute, also when the two clocks disagree. */
export function timeAgo(iso: string, now = Date.now()): string {
  const ms = Math.max(0, now - Date.parse(iso));
  const [unit, length] = STEPS.find(([, size, limit]) => ms < size * limit)!;
  return relative.format(-Math.max(1, Math.floor(ms / length)), unit);
}

export interface VerifiedSkill {
  name: string;
  kind: 'language' | 'tool';
  /** The person's own commits in the repos below. */
  commits: number;
  lastUsedAt: string;
  repos: GithubEvidence['repos'];
}

/**
 * Computed skills, most used first. Totals are added up from the repos that are
 * listed as proof, so a number can never say more than its list does.
 */
export function verifiedSkills(github: GithubEvidence | undefined, hidden: string[] = []): VerifiedSkill[] {
  if (!github) return [];
  const byName = new Map(github.repos.map((r) => [r.name, r]));
  return github.skills
    .filter((s) => !hidden.includes(s.name))
    .map((s) => {
      const repos = s.repos
        .map((name) => byName.get(name))
        .filter((r): r is GithubEvidence['repos'][number] => !!r)
        .sort((a, b) => b.commits - a.commits);
      return {
        name: s.name,
        kind: s.kind,
        commits: repos.reduce((sum, r) => sum + r.commits, 0),
        lastUsedAt: repos.reduce((last, r) => (r.lastCommitAt > last ? r.lastCommitAt : last), ''),
        repos,
      };
    })
    .filter((s) => s.repos.length)
    .sort((a, b) => b.commits - a.commits || b.repos.length - a.repos.length);
}
