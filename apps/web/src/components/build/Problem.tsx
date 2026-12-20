import Link from 'next/link';
import { PublicNav } from '@/components/PublicNav';
import { BUILD_PROBLEMS, type BuildProblem } from '@/lib/build';
import { UsernameForm } from './UsernameForm';

/** Full-page explanation when a portfolio can't be built, with the way forward. */
export function Problem({
  problem,
  username,
  detail,
}: {
  problem: BuildProblem;
  username: string;
  /** Replaces the standard text, e.g. with the limit the server reported. */
  detail?: string;
}) {
  const { title, body, retry, startBlank } = BUILD_PROBLEMS[problem];
  return (
    <div className="min-h-screen">
      <PublicNav />
      <main className="mx-auto max-w-6xl px-6 py-16 md:py-24" role="alert">
        <h1 className="max-w-3xl text-5xl font-extrabold leading-[0.95] md:text-7xl">{title(username)}</h1>
        <p className="mt-5 max-w-xl text-lg text-content-muted">{detail || body}</p>
        {(retry || startBlank) && (
          <div className="mt-8">
            {retry && (
              <a href={`/build?u=${encodeURIComponent(username)}`} className="df-btn df-btn-primary px-6 py-3">
                Try @{username} again
              </a>
            )}
            {startBlank && (
              <Link href="/register" className="df-btn df-btn-ghost px-6 py-3">
                Start from an empty page
              </Link>
            )}
          </div>
        )}
        <div className="mt-12 border-t border-line pt-10">
          <UsernameForm id="username" defaultValue={problem === 'INVALID' ? username : undefined} />
        </div>
      </main>
    </div>
  );
}
