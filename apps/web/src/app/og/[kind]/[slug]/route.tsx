import { ImageResponse } from 'next/og';
import type { Portfolio } from '@devfolio/shared';
import { serverApiBase } from '@/lib/api-server';
import { getDemoProfile } from '@/lib/demo-data';

export const runtime = 'edge';

// Archivo Condensed ExtraBold, SIL Open Font License 1.1.
const font = fetch(new URL('./archivo-condensed-800.ttf', import.meta.url)).then((res) => res.arrayBuffer());

const PAPER = '#eef0f2';
const INK = '#12161b';
const INKS = ['#00a0dc', '#d1006a', '#ffd900', INK];

interface Card {
  name: string;
  line: string;
  work: string[];
  address: string;
}

async function loadCard(kind: string, slug: string): Promise<Card | null> {
  const host = new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://devfolioapp.cloud').host;
  if (kind === 'site') {
    return { name: 'Your GitHub, as a portfolio', line: 'Type a username. Get case studies, screenshots and a resume.', work: [], address: host };
  }

  let portfolio: Portfolio | undefined;
  if (kind === 'demo') portfolio = getDemoProfile(slug)?.portfolio;
  if (kind === 'p' || kind === 's') {
    const path = kind === 'p' ? `builds/${slug}` : `portfolios/by-slug/${slug}`;
    const res = await fetch(`${serverApiBase()}/api/v1/${path}`, { cache: 'no-store' }).catch(() => null);
    const body = res?.ok ? (await res.json()).data : null;
    portfolio = kind === 'p' ? body?.portfolio : body?.data;
  }
  const hero = portfolio?.sections.find((s) => s.type === 'hero');
  if (hero?.type !== 'hero') return null;
  const projects = portfolio?.sections.find((s) => s.type === 'projects' && s.visible);
  const prefix = { p: 'p/', demo: 'showcase/' }[kind] ?? '';
  return {
    name: hero.data.name,
    line: hero.data.title,
    work: projects?.type === 'projects' ? projects.data.items.slice(0, 4).map((p) => p.title) : [],
    address: `${host}/${prefix}${slug}`,
  };
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

export async function GET(_req: Request, { params }: { params: { kind: string; slug: string } }) {
  const card = await loadCard(params.kind, encodeURIComponent(decodeURIComponent(params.slug)));
  if (!card) return new Response('Not found', { status: 404 });

  const name = clip(card.name, 42);
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  const size = Math.min(name.length > 16 ? 150 : name.length > 7 ? 210 : 300, 1060 / (longest * 0.47));
  const title = { position: 'absolute', left: 0, top: 0, width: 1080, fontSize: size, lineHeight: 0.92, letterSpacing: -2 } as const;

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: PAPER, color: INK, padding: '54px 60px', fontFamily: 'Archivo' }}>
        <div style={{ display: 'flex', position: 'relative', height: 300, width: 1080 }}>
          <div style={{ ...title, left: -9, top: 4, color: INKS[0] }}>{name}</div>
          <div style={{ ...title, left: 9, top: -4, color: INKS[1] }}>{name}</div>
          <div style={{ ...title, color: INK }}>{name}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 46, lineHeight: 1.1 }}>{clip(card.line, 90)}</div>
          {card.work.length > 0 && (
            <div style={{ fontSize: 30, marginTop: 16, color: '#505862' }}>{clip(card.work.join('   /   '), 88)}</div>
          )}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: `3px solid ${INK}`, paddingTop: 22, fontSize: 30 }}>
          <div>{card.address}</div>
          <div style={{ display: 'flex' }}>
            {INKS.map((ink) => (
              <div key={ink} style={{ width: 46, height: 26, background: ink }} />
            ))}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [{ name: 'Archivo', data: await font, weight: 800, style: 'normal' }],
      headers: { 'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400' },
    },
  );
}
