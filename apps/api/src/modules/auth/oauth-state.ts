import { randomBytes } from 'node:crypto';
import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';

export const OAUTH_STATE_COOKIE = 'oauth_state';
// Long enough to find a password or finish two-factor sign-in at the provider.
const STATE_TTL_MS = 30 * 60 * 1000;

/**
 * Ties a GitHub or Google sign-in to the browser that started it: the same random
 * value has to come back in the link and in the cookie. Without this, a link could
 * sign a visitor in to somebody else's account.
 *
 * passport-oauth2 picks how it calls these methods by their number of arguments.
 */
export class OAuthStateStore {
  constructor(private readonly secure: boolean) {}

  store(req: Request, _meta: unknown, done: (err: Error | null, state: string) => void) {
    const state = randomBytes(32).toString('hex');
    req.res?.cookie(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      secure: this.secure,
      sameSite: 'lax',
      path: '/',
      maxAge: STATE_TTL_MS,
    });
    done(null, state);
  }

  verify(
    req: Request,
    state: string | undefined,
    _meta: unknown,
    done: (err: Error | null, ok: boolean, info?: unknown) => void,
  ) {
    const expected = oauthState(req);
    done(null, expected !== undefined && expected === state);
  }
}

/** The state of the sign-in this browser started, if any. */
export function oauthState(req: Request): string | undefined {
  return (req.cookies as Record<string, string> | undefined)?.[OAUTH_STATE_COOKIE] || undefined;
}

/** Sends a failed or cancelled sign-in back to the login page, since the visitor is looking at this URL. */
@Injectable()
@Catch()
export class OAuthFailedFilter implements ExceptionFilter {
  private readonly logger = new Logger(OAuthFailedFilter.name);

  constructor(private readonly configService: ConfigService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const path = http.getRequest<Request>().path;
    if (exception instanceof HttpException) this.logger.warn(`${path}: ${exception.message}`);
    else this.logger.error(`${path}: ${String(exception)}`, exception instanceof Error ? exception.stack : undefined);

    const frontendUrl = this.configService.get<string>('frontend.url') ?? 'http://localhost:3000';
    http.getResponse<Response>().redirect(`${frontendUrl}/login?error=oauth_failed`);
  }
}
