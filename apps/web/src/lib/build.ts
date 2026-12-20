import type { BuildErrorCode, BuildResponse } from '@devfolio/shared';
import { ApiError, authApi, buildsApi } from './api';
import { serverApiBase } from './api-server';

export type BuildProblem = BuildErrorCode | 'INVALID' | 'LIMIT' | 'OFFLINE';

/** What to tell people, and whether trying the same name again can help. */
export const BUILD_PROBLEMS: Record<
  BuildProblem,
  { title: (user: string) => string; body: string; retry?: boolean; startBlank?: boolean }
> = {
  INVALID: {
    title: () => 'That isn\u2019t a GitHub username',
    body: 'Usernames use letters, numbers and single hyphens. A link to the profile works too.',
  },
  USER_NOT_FOUND: {
    title: (user) => `GitHub has no person called @${user}`,
    body: 'Check the spelling. Organizations don\u2019t work here, only personal accounts.',
  },
  NO_REPOS: {
    title: (user) => `@${user} has no public work to show yet`,
    body: 'We only read public repos with code in them. Push one and come back, or start from an empty page.',
    startBlank: true,
  },
  ONLY_FORKS: {
    title: (user) => `@${user} only has forks`,
    body: 'Forks are mostly other people\u2019s work, so we leave them out. Push a repo of your own and come back, or start from an empty page.',
    startBlank: true,
  },
  GITHUB_DOWN: {
    title: () => 'GitHub isn\u2019t answering',
    body: 'We can\u2019t read the profile until it does. Give it a minute and try again.',
    retry: true,
  },
  GITHUB_BUSY: {
    title: () => 'We\u2019ve read as much as GitHub allows this hour',
    body: 'The limit resets within the hour. Portfolios that are already built still open.',
    retry: true,
  },
  BUILD_FAILED: {
    title: () => 'This build broke on our side',
    body: 'Nothing is wrong with the profile. Trying again usually works.',
    retry: true,
  },
  LIMIT: { title: () => 'The press is busy', body: '', retry: true },
  OFFLINE: {
    title: () => 'We lost the connection',
    body: 'The build may still be running. Try again to pick it up where it is.',
    retry: true,
  },
};

/** Server-side: the current preview for a username, or null when there is none. */
export async function fetchBuild(username: string): Promise<BuildResponse | null> {
  const res = await fetch(`${serverApiBase()}/api/v1/builds/${encodeURIComponent(username)}`, {
    cache: 'no-store',
  }).catch(() => null);
  return res?.ok ? ((await res.json()).data as BuildResponse) : null;
}

// ─── Claiming ────────────────────────────────────────────────────────────────

const PENDING_CLAIM = 'df-claim';

/** Goes to GitHub to sign in; the callback page finishes the claim. */
export function signInToClaim(username: string) {
  sessionStorage.setItem(PENDING_CLAIM, username);
  window.location.href = authApi.githubUrl;
}

export function takePendingClaim(): string | null {
  const username = sessionStorage.getItem(PENDING_CLAIM);
  sessionStorage.removeItem(PENDING_CLAIM);
  return username;
}

export type ClaimResult =
  | { ok: true; portfolioId: string }
  | { ok: false; reason: 'signed-out' | 'wrong-account' | 'has-portfolio' | 'expired' | 'failed' };

export async function claimPortfolio(username: string): Promise<ClaimResult> {
  try {
    return { ok: true, portfolioId: (await buildsApi.claim(username)).portfolioId };
  } catch (err) {
    const status = err instanceof ApiError ? err.status : 0;
    const reasons = { 401: 'signed-out', 403: 'wrong-account', 404: 'expired', 409: 'has-portfolio' } as const;
    return { ok: false, reason: reasons[status as keyof typeof reasons] ?? 'failed' };
  }
}
