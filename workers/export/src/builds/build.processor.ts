import fs from 'node:fs/promises';
import path from 'node:path';
import type IORedis from 'ioredis';
import type { Pool } from 'pg';
import { buildEventsKey, type BuildEvent, type BuildStage } from '@devfolio/shared';
import type { Shots } from '../capture/server';
import { processResumePdfExport } from '../processors/resume-pdf.processor';
import { toPortfolio, toResume, type BuildState } from './assemble';
import { BuildError, fetchDetails, fetchNestedManifests, fetchProfile, fetchRepos, type Repo } from './github';
import { pickBest, worthReading } from './rank';
import { computeEvidence } from './skills';
import { aiConfigured, plainCaseStudy, plainIntro, writeCaseStudy, writeIntro } from './write';

const UPLOADS_DIR = process.env.STORAGE_LOCAL_PATH ?? path.join(process.cwd(), 'uploads');
const CAPTURE_URL = process.env.CAPTURE_URL ?? 'http://localhost:4000';
const PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
// Photos take about two seconds of CPU each, so several builds at once have to queue for them.
// The rest of a build needs about 7 s, which keeps the whole under 30.
const CAPTURE_TIMEOUT_MS = 18_000;
const EVENTS_TTL_SECONDS = 3600;

// Every AI build costs money and needs no account, so a flood of them has a ceiling.
// Past it, builds still work and use the repos' own descriptions.
const AI_BUILDS_PER_DAY = Number(process.env.AI_BUILDS_PER_DAY ?? 300);

export interface BuildJobData {
  buildId: string;
  username: string;
}

const buildDir = (buildId: string) => path.join(UPLOADS_DIR, 'builds', buildId);

async function aiAllowed(redis: IORedis): Promise<boolean> {
  if (!aiConfigured) return false;
  const key = `build:ai:${new Date().toISOString().slice(0, 10)}`;
  const used = await redis.incr(key);
  if (used === 1) await redis.expire(key, 2 * 86_400);
  if (used === AI_BUILDS_PER_DAY + 1) console.warn('[Build] AI_BUILDS_PER_DAY reached, writing without AI');
  return used <= AI_BUILDS_PER_DAY;
}

async function capture(url: string): Promise<Shots | null> {
  try {
    const res = await fetch(`${CAPTURE_URL}/?url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(CAPTURE_TIMEOUT_MS),
    });
    return res.ok ? ((await res.json()) as Shots) : null;
  } catch {
    return null;
  }
}

const listNames = (repos: Repo[]) => new Intl.ListFormat('en').format(repos.map((r) => r.name));

export async function processBuild(
  { buildId, username }: BuildJobData,
  { db, redis }: { db: Pool; redis: IORedis },
): Promise<void> {
  const started = Date.now();
  const timings: Record<string, number> = {};
  const timed = async <T>(name: string, work: Promise<T>): Promise<T> => {
    const from = Date.now();
    try {
      return await work;
    } finally {
      timings[name] = Math.max(timings[name] ?? 0, Date.now() - from);
    }
  };

  const key = buildEventsKey(buildId);
  const emit = async (event: BuildEvent) => {
    await redis.multi().xadd(key, '*', 'e', JSON.stringify(event)).expire(key, EVENTS_TTL_SECONDS).exec();
  };
  const step = (stage: BuildStage, message: string) => emit({ type: 'step', stage, message });

  try {
    await db.query(`UPDATE portfolio_builds SET status = 'running' WHERE id = $1`, [buildId]);

    // ─── Read GitHub ───────────────────────────────────────────────────────
    await step('profile', `Looking up @${username}`);
    const listing = timed('github_repos', fetchRepos(username));
    listing.catch(() => undefined); // the profile error, if any, is the one to report
    const profile = await timed('github_profile', fetchProfile(username));
    if (!profile.repoCount) throw new BuildError('NO_REPOS');

    const state: BuildState = {
      id: buildId,
      username,
      profile,
      intro: plainIntro(profile, []),
      projects: [],
    };
    const show = () => emit({ type: 'portfolio', portfolio: toPortfolio(state) });

    await step('repos', `Reading ${profile.repoCount} public ${profile.repoCount === 1 ? 'repo' : 'repos'}`);
    await show();
    await emit({ type: 'repos', repos: profile.latest });

    const promising = worthReading(await listing);
    if (!promising.length) throw new BuildError('ONLY_FORKS');
    await timed('github_details', fetchDetails(profile, promising));

    const picks = pickBest(promising, profile.login);
    if (!picks.length) throw new BuildError('NO_REPOS');
    state.intro = plainIntro(profile, picks);
    state.github = computeEvidence(profile.login, promising);
    state.projects = picks.map((repo) => ({ repo, study: plainCaseStudy(repo), live: !!repo.homepage }));
    await step('repos', `Found the best work: ${listNames(picks)}`);
    await show();

    // ─── Write and capture, all at once ────────────────────────────────────
    const withAi = await aiAllowed(redis);
    const sites = state.projects.filter((p) => p.repo.homepage);
    if (withAi) await step('write', `Writing ${picks.length} case studies`);
    if (sites.length) await step('capture', `Photographing ${sites.length} live ${sites.length === 1 ? 'site' : 'sites'}`);

    const unwritten = new Set(state.projects);
    await fs.mkdir(buildDir(buildId), { recursive: true });
    const save = async (name: string, base64?: string) => {
      if (!base64) return undefined;
      await fs.writeFile(path.join(buildDir(buildId), name), Buffer.from(base64, 'base64'));
      return `${PUBLIC_API_URL}/api/v1/builds/files/${buildId}/${name}`;
    };

    await Promise.all([
      ...state.projects.map(async (project) => {
        if (!withAi) return;
        const study = await timed('write', writeCaseStudy(project.repo));
        if (!study) return;
        project.study = study;
        unwritten.delete(project);
        await step('write', `Wrote up ${project.repo.name}`);
        await show();
      }),
      ...state.projects.map(async (project, i) => {
        if (!project.repo.homepage) return;
        const shots = await timed('capture', capture(project.repo.homepage));
        if (!shots) return;
        project.live = shots.live;
        project.image = await save(`${i}-desktop.jpg`, shots.desktop);
        project.imageMobile = await save(`${i}-mobile.jpg`, shots.mobile);
        if (project.image) await step('capture', `Photographed ${new URL(project.repo.homepage).hostname}`);
        await show();
      }),
      (async () => {
        const intro = withAi && (await timed('write', writeIntro(profile, picks)));
        if (!intro) return;
        state.intro = intro;
        await show();
      })(),
      (async () => {
        // Most of what a split repo is built with is declared in its parts.
        await timed('github_nested', fetchNestedManifests(profile, promising)).catch((err) =>
          console.warn(`[Build] ${username}: nested manifests skipped: ${err.message}`),
        );
        state.github = computeEvidence(profile.login, promising);
        for (const project of unwritten) project.study = plainCaseStudy(project.repo);
        await show();
      })(),
    ]);

    // ─── Resume ────────────────────────────────────────────────────────────
    await step('resume', 'Setting the resume');
    const portfolio = toPortfolio(state);
    const resume = toResume(state);
    const pdf = await timed('resume_pdf', processResumePdfExport(resume, buildId));
    await fs.rename(pdf.filePath, path.join(buildDir(buildId), 'resume.pdf'));

    timings.total = Date.now() - started;
    await db.query(
      `UPDATE portfolio_builds
         SET status = 'done', "githubId" = $2, portfolio = $3, resume = $4, timings = $5,
             "expiresAt" = NOW() + INTERVAL '24 hours'
       WHERE id = $1`,
      [buildId, String(profile.githubId), JSON.stringify(portfolio), JSON.stringify(resume), JSON.stringify(timings)],
    );
    await emit({ type: 'portfolio', portfolio });
    await emit({ type: 'done', ms: timings.total });
    console.log(
      `[Build] ${JSON.stringify({ username, ai: withAi, repos: profile.repoCount, picks: picks.length, sites: sites.length, ...timings })}`,
    );
  } catch (err) {
    const code = err instanceof BuildError ? err.code : 'BUILD_FAILED';
    console.error(`[Build] ${username} failed (${code}): ${(err as Error).message}`);
    await fs.rm(buildDir(buildId), { recursive: true, force: true });
    await db.query(`UPDATE portfolio_builds SET status = 'failed', "errorCode" = $2 WHERE id = $1`, [buildId, code]);
    await emit({ type: 'error', code });
  }
}

/** Removes previews nobody claimed within their 24 hours, files included. */
export async function removeExpiredBuilds(db: Pool): Promise<void> {
  const { rows } = await db.query(
    `DELETE FROM portfolio_builds WHERE "claimedAt" IS NULL AND "expiresAt" < NOW() RETURNING id`,
  );
  await Promise.all(rows.map(({ id }) => fs.rm(buildDir(id), { recursive: true, force: true })));
  if (rows.length) console.log(`[Build] removed ${rows.length} expired previews`);
}
