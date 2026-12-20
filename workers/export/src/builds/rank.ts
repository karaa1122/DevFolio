import type { Repo } from './github';

const TUTORIAL =
  /\b(tutorials?|course(work)?|bootcamp|homework|assignments?|exercises?|practice|playground|learn(ing)?|hello[-_ ]?world|todo([-_ ]?(app|list))?|clone|freecodecamp|odin[-_ ]project|leetcode|advent[-_ ]of[-_ ]code|kata|boilerplate|starter|examples?|sample)\b/i;
const PERSONAL_CONFIG = /^\.?(dotfiles?|configs?|nvim|vimrc|.*\.github\.io)$/i;

const MONTH = 30 * 24 * 60 * 60 * 1000;

/** 0-15: a README that explains the project, not just one that exists. */
export function readmeQuality(readme: string): number {
  if (!readme) return 0;
  const length = Math.min(readme.length / 2000, 1) * 6;
  const headings = Math.min((readme.match(/^#{1,3} /gm) ?? []).length, 4);
  const code = /```/.test(readme) ? 3 : 0;
  const images = /!\[[^\]]*\]\(|<img /i.test(readme) ? 2 : 0;
  return length + headings + code + images;
}

export function isTutorial(repo: Pick<Repo, 'name' | 'description'>): boolean {
  // "react_todo_app" has no word boundaries until the separators are spaces.
  return TUTORIAL.test(`${repo.name} ${repo.description}`.replace(/[-_]/g, ' '));
}

export function scoreRepo(repo: Repo, now = Date.now()): number {
  const lastWorked = Date.parse(repo.myLastCommitAt ?? repo.pushedAt);
  const months = Math.max(0, (now - lastWorked) / MONTH);

  let score = Math.min(Math.log10(repo.stars + 1) * 8, 30);
  score += 20 * Math.exp(-months / 18);
  score += Math.min(Math.log2(repo.myCommits + 1) * 2.5, 20);
  score += readmeQuality(repo.readme);
  if (repo.homepage) score += 10;
  if (repo.description) score += 3;

  if (isTutorial(repo)) score -= 30;
  if (PERSONAL_CONFIG.test(repo.name)) score -= 20;
  if (repo.isTemplate) score -= 10;
  if (repo.isArchived) score -= 5;
  return score;
}

// Details are the costly part of reading GitHub, so only this many repos get them.
const READ = 40;
const NEWEST = 5;

/** Own repos worth reading in full: the most promising, and always the latest work. */
export function worthReading(repos: Repo[], now = Date.now()): Repo[] {
  const own = repos.filter((r) => !r.isFork);
  const newest = [...own].sort((a, b) => Date.parse(b.pushedAt) - Date.parse(a.pushedAt)).slice(0, NEWEST);
  const promising = [...own].sort((a, b) => scoreRepo(b, now) - scoreRepo(a, now));
  return [...new Set([...newest, ...promising])].slice(0, READ);
}

const MIN_PICKS = 4;
const MAX_PICKS = 6;

/**
 * The best 4-6 repos, best first. The fifth and sixth have to hold up next to the
 * leader, so a thin profile is not padded with filler.
 */
export function pickBest(repos: Repo[], login: string, now = Date.now()): Repo[] {
  const ranked = repos
    // A repo named after the user is their GitHub profile README, not a project.
    .filter((r) => !r.isFork && r.name.toLowerCase() !== login.toLowerCase())
    .map((repo) => ({ repo, score: scoreRepo(repo, now) }))
    .sort((a, b) => b.score - a.score);

  const bar = (ranked[0]?.score ?? 0) * 0.5;
  return ranked
    .slice(0, MAX_PICKS)
    .filter(({ score }, i) => i < MIN_PICKS || score >= bar)
    .map(({ repo }) => repo);
}
