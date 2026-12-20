import http from 'node:http';
import type { Browser } from 'playwright';
import { closeBrowser, getBrowser } from '../pdf/browser';
import { startGuardProxy } from './guard';

/**
 * Screenshots the live sites repos link to. These are strangers' pages, so this
 * runs as its own container, with no secrets and no route to the database.
 */
export interface Shots {
  /** False when the site answered with an error, so it should not be linked. */
  live: boolean;
  desktop?: string;
  mobile?: string;
}

const PORT = 4000;
const MAX_SITES = 4;
const NAVIGATION_TIMEOUT_MS = 8_000;

const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 390, height: 844 };
// Generous, because a busy server draws slowly and the costly part, loading the site, is done by then.
const SCREENSHOT = { type: 'jpeg', quality: 78, animations: 'disabled', timeout: 10_000 } as const;

let active = 0;
const waiting: (() => void)[] = [];
/** Runs a few at a time. Work that is no longer wanted when its turn comes is skipped, not done late. */
export async function withSlot<T>(work: () => Promise<T>, wanted: () => boolean): Promise<T> {
  if (active >= MAX_SITES) await new Promise<void>((resolve) => waiting.push(resolve));
  else active++;
  try {
    if (!wanted()) throw new Error('the caller gave up waiting');
    return await work();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active--;
  }
}

/** True when nobody could open the site: bad certificate, no such host, refused. A slow site may still be fine. */
export const isBroken = (err: unknown) =>
  /net::ERR_(CERT|SSL|NAME|ADDRESS|CONNECTION_(REFUSED|RESET|CLOSED)|TUNNEL|EMPTY_RESPONSE|TOO_MANY_REDIRECTS)/.test(String(err));

/** Loads a site once and photographs it at two sizes; a second load would double the work. */
async function capture(browser: Browser, url: string): Promise<Shots> {
  const context = await browser.newContext({ viewport: DESKTOP, acceptDownloads: false, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: NAVIGATION_TIMEOUT_MS });
    if (response && response.status() >= 400) return { live: false };
    // Busy pages never go idle, so give images and fonts a moment and then shoot anyway.
    await page.waitForLoadState('networkidle', { timeout: 2_500 }).catch(() => undefined);
    const desktop = await page.screenshot(SCREENSHOT);
    const mobile = await page
      .setViewportSize(PHONE)
      .then(() => page.waitForTimeout(300)) // menus and carousels lay themselves out again
      .then(() => page.screenshot(SCREENSHOT))
      .catch(() => undefined);
    return { live: true, desktop: desktop.toString('base64'), mobile: mobile?.toString('base64') };
  } catch (err) {
    if (!isBroken(err)) throw err;
    console.warn(`[Capture] ${url} is broken: ${String(err).split('\n')[0]}`);
    return { live: false };
  } finally {
    await context.close();
  }
}

async function main() {
  const proxy = await startGuardProxy();
  const launch = {
    // Chromium skips proxies for loopback unless told otherwise.
    proxy: { server: proxy.url, bypass: '<-loopback>' },
    args: ['--force-webrtc-ip-handling-policy=disable_non_proxied_udp'],
  };
  await getBrowser(launch);

  http
    .createServer(async (req, res) => {
      if (req.url === '/health') return void res.end('ok');
      try {
        const url = new URL(new URL(req.url ?? '', 'http://capture').searchParams.get('url') ?? '');
        if (!/^https?:$/.test(url.protocol)) throw new Error('only http and https');
        const shots = await withSlot(
          async () => capture(await getBrowser(launch), url.toString()),
          () => !res.destroyed,
        );
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(shots));
      } catch (err) {
        console.warn(`[Capture] ${req.url}: ${(err as Error).message.split('\n')[0]}`);
        res.writeHead(502).end();
      }
    })
    .listen(PORT, () => console.log(`[Capture] Listening on ${PORT}`));

  const stop = () => void closeBrowser().finally(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

if (require.main === module) void main();
