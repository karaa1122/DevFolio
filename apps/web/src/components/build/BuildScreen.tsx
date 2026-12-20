'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
// The package index would bring every template along.
import { ProofTemplate } from '@devfolio/renderer/proof';
import type { BuildEvent, BuildStage, Portfolio } from '@devfolio/shared';
import { Logo } from '@/components/Logo';
import { ApiError, buildsApi } from '@/lib/api';
import type { BuildProblem } from '@/lib/build';
import { ClaimActions } from './ClaimActions';
import { Problem } from './Problem';

type Repos = Extract<BuildEvent, { type: 'repos' }>['repos'];
type Step = { stage: BuildStage; message: string; at: number };

const STAGES: { id: BuildStage; label: string; patch: string }[] = [
  { id: 'profile', label: 'Profile', patch: 'rgb(var(--cyan))' },
  { id: 'repos', label: 'Repos', patch: 'rgb(var(--magenta))' },
  { id: 'write', label: 'Writing', patch: 'rgb(var(--yellow))' },
  { id: 'capture', label: 'Photos', patch: 'rgb(var(--text))' },
  { id: 'resume', label: 'Resume', patch: 'rgb(var(--accent-2))' },
];

const QUIET_MS = 20_000;
const CAMERA_MS = 900;

/**
 * Shows a portfolio being made. The sheet is the real page, rendered from each
 * event; blocks that are new since the last one land with a press animation and
 * the view follows them until the visitor takes over the scrolling.
 */
export function BuildScreen({ username, blank }: { username: string; blank: Portfolio }) {
  const [portfolio, setPortfolio] = useState(blank);
  const [steps, setSteps] = useState<Step[]>([]);
  const [repos, setRepos] = useState<Repos>([]);
  const [done, setDone] = useState<{ ms: number; resumeUrl: string } | null>(null);
  const [problem, setProblem] = useState<{ code: BuildProblem; detail?: string } | null>(null);
  const started = useRef(0);

  useEffect(() => {
    let source: EventSource | undefined;
    let quiet: ReturnType<typeof setTimeout>;
    let closed = false;
    started.current = performance.now();

    const stop = () => {
      closed = true;
      source?.close();
      clearTimeout(quiet);
    };
    const fail = (code: BuildProblem, detail?: string) => {
      if (closed) return;
      stop();
      setProblem({ code, detail });
    };

    // The stream resumes by itself after a dropped connection. If it stays
    // silent, ask the server directly whether this build still exists.
    const listenForSilence = () => {
      clearTimeout(quiet);
      quiet = setTimeout(async () => {
        const build = await buildsApi.get(username).catch((err) => err as Error);
        if (closed) return;
        if (build instanceof Error) return fail(build instanceof ApiError ? 'BUILD_FAILED' : 'OFFLINE');
        if (build.status === 'done') return window.location.replace(`/p/${username}`);
        listenForSilence();
      }, QUIET_MS);
    };

    const follow = (buildId: string, resumeUrl: string) => {
      source = new EventSource(buildsApi.eventsUrl(buildId));
      source.onmessage = ({ data }) => {
        listenForSilence();
        const event = JSON.parse(data) as BuildEvent;
        if (event.type === 'step') {
          const at = performance.now() - started.current;
          setSteps((all) => [...all, { stage: event.stage, message: event.message, at }]);
        } else if (event.type === 'portfolio') {
          setPortfolio(event.portfolio);
        } else if (event.type === 'repos') {
          setRepos(event.repos);
        } else if (event.type === 'error') {
          fail(event.code);
        } else {
          stop();
          setDone({ ms: event.ms, resumeUrl });
          // A refresh or a copied link opens the finished page.
          window.history.replaceState(null, '', `/p/${username}`);
        }
      };
    };

    listenForSilence();
    buildsApi
      .start(username)
      .then((build) => {
        if (closed) return;
        if (build.status === 'done') return window.location.replace(`/p/${username}`);
        follow(build.id, `/api/v1/builds/files/${build.id}/resume.pdf`);
      })
      .catch((err) => {
        if (!(err instanceof ApiError)) return fail('OFFLINE');
        if (err.status === 400) return fail('INVALID');
        fail(err.status === 429 || err.status === 503 ? 'LIMIT' : 'BUILD_FAILED', err.message);
      });
    return stop;
  }, [username]);

  if (problem) return <Problem problem={problem.code} username={username} detail={problem.detail} />;

  const latest = steps[steps.length - 1];
  return (
    <div className="flex h-dvh flex-col lg:flex-row">
      <aside className="shrink-0 border-b border-line bg-surface px-5 py-4 lg:flex lg:w-[23rem] lg:flex-col lg:border-b-0 lg:border-r lg:px-7 lg:py-6">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="DevFolio home">
            <Logo withWordmark />
          </Link>
          <Clock started={started} stoppedAt={done?.ms} />
        </div>
        <h1 className="mt-3 truncate text-2xl font-extrabold lg:mt-10 lg:whitespace-normal lg:text-5xl lg:leading-[0.92]">
          {done ? `@${username}, ready` : `Building @${username}`}
        </h1>
        <Stages steps={steps} done={!!done} />
        {done ? (
          <div className="mt-4 lg:mt-8">
            <p className="mb-4 hidden text-content-muted lg:block">
              Only @{username} can claim this page. Unclaimed, it disappears in 24 hours.
            </p>
            <ClaimActions username={username} resumeUrl={done.resumeUrl} stacked />
          </div>
        ) : (
          <p className="mt-3 truncate text-sm text-content-muted lg:hidden">{latest?.message}</p>
        )}
        <Log steps={steps} />
      </aside>
      <Bed
        portfolio={portfolio}
        repos={repos}
        done={!!done}
        working={latest?.message ?? `Opening github.com/${username}`}
      />
    </div>
  );
}

function Clock({ started, stoppedAt }: { started: React.RefObject<number>; stoppedAt?: number }) {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (stoppedAt !== undefined) return;
    const timer = setInterval(() => setMs(performance.now() - (started.current ?? 0)), 100);
    return () => clearInterval(timer);
  }, [started, stoppedAt]);
  return (
    <span className="font-mono text-lg tabular-nums" role="timer" aria-live="off">
      {((stoppedAt ?? ms) / 1000).toFixed(1)} s
    </span>
  );
}

/** Five ink patches. Each fills once the work behind it is really finished. */
function Stages({ steps, done }: { steps: Step[]; done: boolean }) {
  const seen = new Set(steps.map((s) => s.stage));
  const picked = steps.filter((s) => s.stage === 'repos').length > 1;
  const finished: Record<BuildStage, boolean> = {
    profile: seen.has('repos'),
    repos: picked,
    write: seen.has('resume'),
    capture: seen.has('resume'),
    resume: done,
  };
  return (
    <ol className="mt-3 grid grid-cols-5 gap-1 lg:mt-7">
      {STAGES.map(({ id, label, patch }) => {
        const state = done || finished[id] ? 'done' : seen.has(id) ? 'working' : 'waiting';
        return (
          <li key={id}>
            <span className="block h-3 overflow-hidden bg-surface-3 lg:h-7">
              <span
                className="block h-full origin-left transition-transform duration-500 ease-out"
                style={{
                  background: patch,
                  transform: `scaleX(${state === 'done' ? 1 : state === 'working' ? 0.45 : 0})`,
                }}
              />
            </span>
            <span className="mt-1.5 hidden text-xs text-content-muted lg:block">{label}</span>
            <span className="sr-only">{state}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Log({ steps }: { steps: Step[] }) {
  const end = useRef<HTMLLIElement>(null);
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, which React would call as a cleanup.
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [steps]);
  return (
    <ol
      aria-live="polite"
      className="scrollbar-thin mt-8 hidden min-h-0 flex-1 space-y-2.5 overflow-y-auto text-sm lg:block"
    >
      {steps.map((step, i) => (
        <li key={i} ref={i === steps.length - 1 ? end : undefined} className="flex gap-3">
          <span className="w-10 shrink-0 text-right font-mono text-xs leading-5 tabular-nums text-content-faint">
            {(step.at / 1000).toFixed(1)}
          </span>
          <span className={i === steps.length - 1 ? 'font-semibold' : 'text-content-muted'}>{step.message}</span>
        </li>
      ))}
    </ol>
  );
}

function Bed({
  portfolio,
  repos,
  done,
  working,
}: {
  portfolio: Portfolio;
  repos: Repos;
  done: boolean;
  working: string;
}) {
  const hasWork = portfolio.sections.some((s) => s.type === 'projects');
  const bed = useRef<HTMLDivElement>(null);
  const tray = useRef<HTMLUListElement>(null);
  const seen = useRef(new Set<string>());
  const camera = useRef<{ follow: boolean; next: HTMLElement | null; timer?: ReturnType<typeof setTimeout> }>({
    follow: true,
    next: null,
  });

  const moveTo = useCallback((top: number) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    bed.current?.scrollTo({ top, behavior: calm ? 'auto' : 'smooth' });
  }, []);

  const glide = useCallback(() => {
    const el = bed.current;
    const { next, follow } = camera.current;
    camera.current.timer = undefined;
    if (!el || !next?.isConnected || !follow) return;
    const box = next.getBoundingClientRect();
    const offset = box.top - el.getBoundingClientRect().top;
    if (offset >= 0 && offset + box.height < el.clientHeight * 0.85) return; // already in view
    moveTo(el.scrollTop + offset - el.clientHeight * 0.16);
  }, [moveTo]);

  useLayoutEffect(() => {
    const el = bed.current;
    if (!el) return;
    const fresh = [...el.querySelectorAll<HTMLElement>('[data-arrive]')].filter(
      (node) => !seen.current.has(node.dataset.arrive!),
    );
    fresh.forEach((node, i) => {
      seen.current.add(node.dataset.arrive!);
      node.style.animationDelay = `${Math.min(i, 6) * 110}ms`;
    });
    // Once there is work on the sheet, a new headline is not worth flying back up for.
    const target = fresh.find((node) => !hasWork || /^(text|plate|shot):/.test(node.dataset.arrive!));
    if (!target || !camera.current.follow) return;

    // Several sections can land within moments; glide to the newest, not to each.
    camera.current.next = target;
    camera.current.timer ??= setTimeout(glide, CAMERA_MS / 3);
  }, [portfolio, hasWork, glide]);

  // On a phone the headline fills the sheet, so the names would print out of sight.
  // Let the headline land, then move down to them.
  useEffect(() => {
    if (!repos.length) return;
    clearTimeout(camera.current.timer);
    camera.current.timer = setTimeout(() => {
      const el = bed.current;
      if (!el || !tray.current) return glide(); // the work arrived first
      camera.current.timer = undefined;
      const top = tray.current.getBoundingClientRect().top - el.getBoundingClientRect().top;
      if (camera.current.follow && top > el.clientHeight * 0.6) moveTo(el.scrollTop + top - el.clientHeight * 0.3);
    }, CAMERA_MS);
  }, [repos, glide, moveTo]);

  useEffect(() => {
    if (!done || !camera.current.follow) return;
    const timer = setTimeout(() => moveTo(0), CAMERA_MS);
    return () => clearTimeout(timer);
  }, [done, moveTo]);

  const takeOver = () => (camera.current.follow = false);

  return (
    <main className="min-h-0 flex-1 bg-surface-3 p-1 lg:p-4">
      <div className="df-sheet h-full">
        <div
          ref={bed}
          tabIndex={0}
          aria-label="Portfolio preview"
          onWheel={takeOver}
          onTouchMove={takeOver}
          onKeyDown={takeOver}
          className={`df-live h-full overflow-y-auto overflow-x-hidden ${done ? '' : '[&_.pr-foot]:hidden'}`}
        >
          <div className="flex min-h-full flex-col bg-ink">
            <ProofTemplate portfolio={portfolio} />
            {!done && !hasWork && <Tray repos={repos} listRef={tray} />}
            {!done && (
              <div className="sticky bottom-0 mt-auto bg-ink" aria-hidden>
                <p className="truncate px-5 py-3 font-display text-xl font-bold lg:px-10 lg:text-3xl">{working}</p>
                <div className="df-feed" />
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

/** The repos being weighed, printed one after another until the best are chosen. */
function Tray({ repos, listRef }: { repos: Repos; listRef: React.RefObject<HTMLUListElement> }) {
  return (
    <ul
      ref={listRef}
      aria-hidden
      className="mx-auto flex max-w-[1240px] flex-wrap gap-x-5 gap-y-1 px-5 pb-10 font-display text-xl font-bold leading-tight lg:gap-x-7 lg:px-12 lg:text-3xl"
    >
      {repos.map(({ name, fork }, i) => (
        <li
          key={name}
          style={{ animationDelay: `${i * 80}ms` }}
          className={`df-print ${fork ? 'text-content-faint line-through decoration-accent decoration-2' : ''}`}
        >
          {name}
        </li>
      ))}
    </ul>
  );
}
