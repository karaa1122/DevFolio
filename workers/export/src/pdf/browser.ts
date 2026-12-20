import { chromium, type Browser, type LaunchOptions } from 'playwright';

/**
 * Playwright browser singleton. We launch one Chromium per worker process and
 * reuse it across PDF jobs, opening a fresh context per job to isolate state.
 * Closing the browser on graceful shutdown is the caller's responsibility.
 */
let browser: Browser | null = null;
let launching: Promise<Browser> | null = null;

export async function getBrowser(options: LaunchOptions = {}): Promise<Browser> {
  if (browser) return browser;
  if (launching) return launching;

  launching = chromium
    .launch({
      headless: true,
      ...options,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        ...(options.args ?? []),
      ],
    })
    .then((b) => {
      browser = b;
      // A crashed Chromium must not be handed to the next job.
      b.on('disconnected', () => {
        if (browser === b) browser = null;
      });
      return b;
    })
    .finally(() => {
      launching = null;
    });

  return launching;
}

export async function closeBrowser(): Promise<void> {
  if (browser) {
    const b = browser;
    browser = null;
    await b.close();
  }
}
