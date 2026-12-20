import type { BuildErrorCode } from '@devfolio/shared';

export interface Profile {
  nodeId: string;
  githubId: number;
  login: string;
  name: string;
  bio: string;
  avatar: string;
  location: string | null;
  website: string | null;
  twitter: string | null;
  repoCount: number;
  /** The latest repos by name only, which costs nothing extra to fetch. */
  latest: { name: string; fork: boolean }[];
}

export interface Repo {
  name: string;
  description: string;
  url: string;
  homepage: string | null;
  stars: number;
  isFork: boolean;
  isArchived: boolean;
  isTemplate: boolean;
  pushedAt: string;
  createdAt: string;
  language: string | null;
  languages: { name: string; size: number }[];
  topics: string[];
  // Filled in by fetchDetails.
  myCommits: number;
  myLastCommitAt: string | null;
  readme: string;
  files: string[];
  manifests: Record<string, string>;
}

export class BuildError extends Error {
  constructor(
    readonly code: BuildErrorCode,
    message: string = code,
  ) {
    super(message);
  }
}

const REQUEST_TIMEOUT_MS = 10_000;

interface GqlError {
  type?: string;
  message: string;
}

async function gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new BuildError('GITHUB_BUSY', 'GITHUB_TOKEN is not set');

  for (let attempt = 1; ; attempt++) {
    let res: Response;
    let body: { data?: T; errors?: GqlError[] };
    try {
      res = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: { Authorization: `bearer ${token}`, 'User-Agent': 'devfolio' },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (res.status >= 500) throw new Error(`GitHub answered ${res.status}`);
      body = await res.json();
    } catch (err) {
      if (attempt < 2) continue;
      throw new BuildError('GITHUB_DOWN', (err as Error).message);
    }

    const error = body.errors?.[0];
    if (!res.ok || error?.type === 'RATE_LIMITED') {
      throw new BuildError('GITHUB_BUSY', `GitHub answered ${res.status}: ${error?.message ?? 'refused'}`);
    }
    if (error?.type === 'NOT_FOUND') throw new BuildError('USER_NOT_FOUND', error.message);
    if (!body.data) throw new BuildError('GITHUB_DOWN', error?.message ?? 'empty answer');
    return body.data;
  }
}

// Code hosts, registries and stores: a page about the project, not the project.
const LISTING_SITES =
  /(^|\.)(github\.com|npmjs\.(com|org)|pypi\.org|crates\.io|docs\.rs|pkg\.go\.dev|rubygems\.org|packagist\.org|nuget\.org|hub\.docker\.com|marketplace\.visualstudio\.com|swiftpackageindex\.com|chromewebstore\.google\.com|play\.google\.com|apps\.apple\.com)$/;

/** Only http(s) links that lead to a site of the project's own. */
export function cleanHomepage(value: string | null): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value.trim()) ? value.trim() : `https://${value.trim()}`);
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) return null;
    if (LISTING_SITES.test(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Repo descriptions often open with emoji or ":zap:" codes, which don't belong in a portfolio. */
export const stripEmoji = (text: string) =>
  text
    .replace(/:(?:[a-z][a-z0-9_+-]*|[+-]1|100):|\p{Extended_Pictographic}|[\u{FE0F}\u{200D}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

export async function fetchProfile(login: string): Promise<Profile> {
  const { user } = await gql<{ user: any }>(
    `query($login: String!) { user(login: $login) {
      id databaseId login name bio avatarUrl(size: 400) location websiteUrl twitterUsername
      repositories(first: 50, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: { field: PUSHED_AT, direction: DESC }) {
        totalCount nodes { name isFork }
      }
    } }`,
    { login },
  );
  return {
    nodeId: user.id,
    githubId: user.databaseId,
    login: user.login,
    name: stripEmoji(user.name ?? '') || user.login,
    bio: stripEmoji(user.bio ?? ''),
    avatar: user.avatarUrl,
    location: user.location,
    website: cleanHomepage(user.websiteUrl),
    twitter: user.twitterUsername,
    repoCount: user.repositories.totalCount,
    latest: user.repositories.nodes.map((n: any) => ({ name: n.name, fork: n.isFork })),
  };
}

/** The most recently pushed and the most starred repos, so old hits are not missed. */
export async function fetchRepos(login: string): Promise<Repo[]> {
  const list = (field: 'PUSHED_AT' | 'STARGAZERS', first: number) =>
    gql<{ user: any }>(
      `query($login: String!) { user(login: $login) {
        repositories(first: ${first}, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: { field: ${field}, direction: DESC }) {
          nodes {
            name description url homepageUrl stargazerCount isFork isArchived isTemplate pushedAt createdAt
            primaryLanguage { name }
            languages(first: 8, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } }
            repositoryTopics(first: 10) { nodes { topic { name } } }
          }
        }
      } }`,
      { login },
    ).then((data) => data.user.repositories.nodes as any[]);

  const nodes = (await Promise.all([list('PUSHED_AT', 60), list('STARGAZERS', 40)])).flat();
  const byName = new Map<string, Repo>();
  for (const n of nodes) {
    byName.set(n.name, {
      name: n.name,
      description: stripEmoji(n.description ?? ''),
      url: n.url,
      homepage: cleanHomepage(n.homepageUrl),
      stars: n.stargazerCount,
      isFork: n.isFork,
      isArchived: n.isArchived,
      isTemplate: n.isTemplate,
      pushedAt: n.pushedAt ?? n.createdAt,
      createdAt: n.createdAt,
      language: n.primaryLanguage?.name ?? null,
      languages: n.languages.edges.map((e: any) => ({ name: e.node.name, size: e.size })),
      topics: n.repositoryTopics.nodes.map((t: any) => t.topic.name),
      myCommits: 0,
      myLastCommitAt: null,
      readme: '',
      files: [],
      manifests: {},
    });
  }
  return [...byName.values()];
}

export const MANIFESTS = [
  'package.json', 'requirements.txt', 'pyproject.toml', 'go.mod', 'Cargo.toml', 'Gemfile',
  'composer.json', 'pom.xml', 'build.gradle', 'pubspec.yaml', 'Dockerfile', 'docker-compose.yml',
];
const READMES = ['README.md', 'readme.md', 'Readme.md'];

// Five per request is twice as fast as ten: GitHub reads one query's repos in turn.
const BATCH = 5;

/** Adds READMEs, manifests, root files and this user's own commits to each repo. False if some are missing. */
export async function fetchDetails(profile: Profile, repos: Repo[]): Promise<boolean> {
  const blobs = (prefix: string, names: string[]) =>
    names.map((n, i) => `${prefix}${i}: object(expression: "HEAD:${n}") { ... on Blob { text } }`).join('\n');
  const fragment = `fragment Details on Repository {
    defaultBranchRef { target { ... on Commit {
      history(first: 1, author: { id: ${JSON.stringify(profile.nodeId)} }) { totalCount nodes { committedDate } }
    } } }
    root: object(expression: "HEAD:") { ... on Tree { entries { name } } }
    ${blobs('readme', READMES)}
    ${blobs('manifest', MANIFESTS)}
  }`;

  const batches: Repo[][] = [];
  for (let i = 0; i < repos.length; i += BATCH) batches.push(repos.slice(i, i + BATCH));

  const results = await Promise.allSettled(
    batches.map(async (batch) => {
      const data = await gql<Record<string, any>>(
        `query { ${batch
          .map((r, i) => `r${i}: repository(owner: ${JSON.stringify(profile.login)}, name: ${JSON.stringify(r.name)}) { ...Details }`)
          .join('\n')} } ${fragment}`,
      );
      batch.forEach((repo, i) => {
        const d = data[`r${i}`];
        if (!d) return;
        const history = d.defaultBranchRef?.target?.history;
        repo.myCommits = history?.totalCount ?? 0;
        repo.myLastCommitAt = history?.nodes[0]?.committedDate ?? null;
        repo.files = (d.root?.entries ?? []).map((e: { name: string }) => e.name);
        repo.readme = READMES.map((_, n) => d[`readme${n}`]?.text).find(Boolean) ?? '';
        MANIFESTS.forEach((name, n) => {
          const text = d[`manifest${n}`]?.text;
          if (text) repo.manifests[name] = text;
        });
      });
    }),
  );

  // One slow batch only costs its repos their details; losing all of them is an outage.
  const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failed.length && failed.length === results.length) throw failed[0].reason;
  for (const f of failed) console.warn(`[GitHub] repo details batch failed: ${f.reason}`);
  return failed.length === 0;
}
