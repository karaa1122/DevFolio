import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PortfolioRenderer } from '@devfolio/renderer';
import { parseGithubUsername } from '@devfolio/shared';
import { PublicNav } from '@/components/PublicNav';
import { ClaimActions } from '@/components/build/ClaimActions';
import { Problem } from '@/components/build/Problem';
import { fetchBuild, type ClaimResult } from '@/lib/build';

interface Props {
  params: { username: string };
  searchParams: { claim?: string };
}

const REASONS = ['wrong-account', 'has-portfolio', 'expired', 'failed'] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const username = parseGithubUsername(params.username);
  const build = username && (await fetchBuild(username));
  // Nobody has approved this page yet, so it can be shared but not indexed.
  const robots = { index: false };
  if (!build || !build.portfolio) return { title: 'Portfolio preview', robots };

  const { title, description } = build.portfolio.metadata;
  const images = [`/og/p/${username}`];
  return {
    title,
    description,
    robots,
    openGraph: { type: 'profile', url: `/p/${username}`, title, description, images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

export default async function PreviewPage({ params, searchParams }: Props) {
  const username = parseGithubUsername(decodeURIComponent(params.username));
  if (!username) return <Problem problem="INVALID" username="" />;

  const build = await fetchBuild(username);
  if (build?.claimedSlug) redirect(`/${build.claimedSlug}`);
  if (build && !build.portfolio) redirect(`/build?u=${username}`);

  if (!build?.portfolio) {
    return (
      <div className="min-h-screen">
        <PublicNav />
        <main className="mx-auto max-w-6xl px-6 py-16 md:py-24">
          <h1 className="max-w-3xl text-5xl font-extrabold leading-[0.95] md:text-7xl">
            There&rsquo;s no preview of @{username} right now
          </h1>
          <p className="mt-5 max-w-xl text-lg text-content-muted">
            Previews are removed after 24 hours unless their owner claims them.
          </p>
          <a href={`/build?u=${username}`} className="df-btn df-btn-primary mt-8 px-6 py-3">
            Build it again
          </a>
        </main>
      </div>
    );
  }

  const hours = Math.max(1, Math.round((Date.parse(build.expiresAt) - Date.now()) / 3_600_000));
  const reason = REASONS.find((r) => r === searchParams.claim) as
    | Extract<ClaimResult, { ok: false }>['reason']
    | undefined;
  return (
    <>
      <main>
        <PortfolioRenderer portfolio={build.portfolio} />
      </main>
      <aside className="sticky bottom-0 z-50 border-t-2 border-content bg-surface">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-3 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between lg:px-16">
          <p className="text-sm">
            <strong>Preview of @{username}.</strong>{' '}
            <span className="text-content-muted">
              Removed in {hours} {hours === 1 ? 'hour' : 'hours'} unless @{username} claims it.
            </span>
          </p>
          <ClaimActions username={username} resumeUrl={build.resumeUrl} initialReason={reason} />
        </div>
      </aside>
    </>
  );
}
