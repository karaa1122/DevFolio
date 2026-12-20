import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getPortfolioTemplate, parseGithubUsername, PortfolioSchema } from '@devfolio/shared';
import { BuildScreen } from '@/components/build/BuildScreen';
import { Problem } from '@/components/build/Problem';
import { fetchBuild } from '@/lib/build';

export const metadata: Metadata = { title: 'Building a portfolio', robots: { index: false } };

export default async function BuildPage({ searchParams }: { searchParams: { u?: string } }) {
  const input = String(searchParams.u ?? '');
  const username = parseGithubUsername(input);
  if (!username) return <Problem problem="INVALID" username={input.slice(0, 60)} />;

  // Already built: skip the show and open it.
  if ((await fetchBuild(username))?.status === 'done') redirect(`/p/${username}`);

  // All we know before GitHub answers, so the sheet is never empty.
  const blank = PortfolioSchema.parse({
    id: '00000000-0000-0000-0000-000000000000',
    slug: 'preview',
    userId: '00000000-0000-0000-0000-000000000000',
    template: 'proof',
    theme: getPortfolioTemplate('proof').suggestedTheme,
    layout: { sectionsOrder: ['hero'] },
    sections: [{ id: 'hero', type: 'hero', data: { name: username, title: `github.com/${username}` } }],
    metadata: {},
  });
  return <BuildScreen key={username} username={username} blank={blank} />;
}
