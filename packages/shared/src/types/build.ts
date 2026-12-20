import type { Portfolio } from '../schema/portfolio';

// ─── GitHub username → portfolio builds ─────────────────────────────────────

export const BUILD_QUEUE = 'build-portfolio';

/** Re-reads the GitHub repos of a claimed portfolio's owner. */
export const GITHUB_SYNC_QUEUE = 'github-sync';

export interface GithubSyncJobData {
  portfolioId: string;
}

/** The fixed id turns a burst of pushes into one refresh. */
export const githubSyncJob = (portfolioId: string, delay = 0) => ({
  jobId: `sync-${portfolioId}`,
  delay,
  removeOnComplete: true,
  removeOnFail: true,
});

/** Redis stream the worker writes progress to and the API relays over SSE. */
export const buildEventsKey = (buildId: string) => `build:${buildId}:events`;

export type BuildStatus = 'queued' | 'running' | 'done' | 'failed';

export type BuildStage = 'profile' | 'repos' | 'write' | 'capture' | 'resume';

export type BuildErrorCode =
  | 'USER_NOT_FOUND'
  | 'NO_REPOS'
  | 'ONLY_FORKS'
  | 'GITHUB_DOWN'
  | 'GITHUB_BUSY'
  | 'BUILD_FAILED';

export type BuildEvent =
  | { type: 'step'; stage: BuildStage; message: string }
  /** Names to show while the repos are being weighed, newest first. */
  | { type: 'repos'; repos: { name: string; fork: boolean }[] }
  /** The whole portfolio as far as it is built; each one replaces the last. */
  | { type: 'portfolio'; portfolio: Portfolio }
  | { type: 'done'; ms: number }
  | { type: 'error'; code: BuildErrorCode };

export interface BuildResponse {
  id: string;
  username: string;
  status: BuildStatus;
  errorCode: BuildErrorCode | null;
  portfolio: Portfolio | null;
  resumeUrl: string | null;
  durationMs: number | null;
  expiresAt: string;
  /** Where the portfolio lives once its owner has claimed and published it. */
  claimedSlug: string | null;
}

const GITHUB_USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/;

/** Accepts "name", "@name" or a github.com profile URL. Null when it can't be a username. */
export function parseGithubUsername(input: string): string | null {
  const name = input
    .trim()
    .toLowerCase()
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '');
  return GITHUB_USERNAME.test(name) ? name : null;
}
