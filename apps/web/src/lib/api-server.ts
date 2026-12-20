/**
 * Base URL for **server-side** (SSR / server component) calls to the API.
 *
 * The browser reaches the API at `NEXT_PUBLIC_API_URL` (e.g. http://localhost:3001),
 * but server components run inside the web container, where `localhost` is the
 * web container itself — not the API. In Docker the API is reachable on the
 * compose network as `http://api:3001`, so SSR must prefer `INTERNAL_API_URL`.
 */
export function serverApiBase(): string {
  return (
    process.env.INTERNAL_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'
  );
}

/** Whether Google sign-in is set up. Email and GitHub still work if the API can't say. */
export async function googleSignInEnabled(): Promise<boolean> {
  try {
    const res = await fetch(`${serverApiBase()}/api/v1/auth/providers`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2_000),
    });
    return res.ok && (await res.json()).data.google === true;
  } catch {
    return false;
  }
}
