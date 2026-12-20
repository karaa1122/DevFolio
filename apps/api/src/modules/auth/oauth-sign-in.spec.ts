import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GithubStrategy } from './strategies/github.strategy';
import { GoogleStrategy } from './strategies/google.strategy';

const WEB = 'https://web.test';
const settings: Record<string, unknown> = {
  'frontend.url': WEB,
  'app.env': 'production',
  'google.enabled': false,
};

/** Follows no redirects and keeps its own cookies, like one visitor's browser. */
class Browser {
  private readonly cookies = new Map<string, string>();
  constructor(private readonly api: string) {}

  async go(path: string, method = 'GET') {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    const res = await fetch(this.api + path, { method, redirect: 'manual', headers: { cookie } });
    for (const line of res.headers.getSetCookie()) {
      const [name, value] = line.split(';')[0].split('=');
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    return { status: res.status, to: res.headers.get('location') ?? '', setCookie: res.headers.getSetCookie() };
  }

  has(name: string) {
    return this.cookies.has(name);
  }
}

describe.each(['github', 'google'] as const)('signing in with %s', (provider) => {
  let app: INestApplication;
  let api: string;
  let askProvider: jest.SpyInstance;

  beforeEach(async () => {
    const service = new AuthService({} as never, {} as never, {} as never, {} as never, {} as never);
    const account = { accessToken: 'access', refreshToken: 'refresh', user: { id: '1' } } as never;
    jest.spyOn(service, 'findOrCreateGithubUser').mockResolvedValue(account);
    jest.spyOn(service, 'findOrCreateGoogleUser').mockResolvedValue(account);

    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        GithubStrategy,
        GoogleStrategy,
        { provide: AuthService, useValue: service },
        { provide: ConfigService, useValue: { get: (key: string) => settings[key] ?? 'set' } },
      ],
    }).compile();

    // The provider itself is the only part that is faked.
    const strategy = module.get<any>(provider === 'github' ? GithubStrategy : GoogleStrategy);
    askProvider = jest
      .spyOn(strategy._oauth2, 'getOAuthAccessToken')
      .mockImplementation((...args: unknown[]) => (args[2] as (...a: unknown[]) => void)(null, 'token', '', {}));
    strategy.userProfile = (_token: string, done: (err: null, profile: object) => void) =>
      done(null, { id: '1', username: 'octo', displayName: 'Octo', emails: [], photos: [] });

    app = module.createNestApplication({ logger: false });
    app.use(cookieParser());
    await app.listen(0);
    api = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/auth`;
  });

  afterEach(() => app.close());

  const start = async (browser: Browser) => {
    const { to, setCookie } = await browser.go(`/${provider}`);
    return { state: new URL(to).searchParams.get('state'), setCookie };
  };
  const comeBack = (browser: Browser, state: string | null) =>
    browser.go(`/${provider}/callback?code=from-provider&state=${state}`);

  it('signs in the browser that started', async () => {
    const browser = new Browser(api);
    const { state } = await start(browser);
    const back = await comeBack(browser, state);
    expect(back.to).toMatch(new RegExp(`^${WEB}/auth/callback\\?code=[0-9a-f]{64}$`));

    const done = await browser.go(`/github/exchange${new URL(back.to).search}`, 'POST');
    expect(done.status).toBe(200);
    expect(browser.has('access_token')).toBe(true);
    expect(browser.has('oauth_state')).toBe(false);
  });

  it('sends an unguessable state that scripts cannot read', async () => {
    const first = await start(new Browser(api));
    const second = await start(new Browser(api));
    expect(first.state).toMatch(/^[0-9a-f]{64}$/);
    expect(second.state).not.toBe(first.state);
    expect(first.setCookie.join()).toMatch(/oauth_state=.*HttpOnly; Secure; SameSite=Lax/);
  });

  it('refuses a sign-in that another browser started', async () => {
    const { state } = await start(new Browser(api));
    const victim = new Browser(api);
    expect((await comeBack(victim, state)).to).toBe(`${WEB}/login?error=oauth_failed`);

    await start(victim);
    expect((await comeBack(victim, state)).to).toBe(`${WEB}/login?error=oauth_failed`);
    expect(askProvider).not.toHaveBeenCalled();
  });

  it('refuses the last step in another browser', async () => {
    const attacker = new Browser(api);
    const { to } = await comeBack(attacker, (await start(attacker)).state);

    const victim = new Browser(api);
    await start(victim);
    expect((await victim.go(`/github/exchange${new URL(to).search}`, 'POST')).status).toBe(401);
    expect(victim.has('access_token')).toBe(false);
  });

  it('goes back to the login page when the visitor cancels', async () => {
    const browser = new Browser(api);
    await start(browser);
    const back = await browser.go(`/${provider}/callback?error=access_denied`);
    expect(back.to).toBe(`${WEB}/login?error=oauth_failed`);
  });

  it('tells the web app whether Google is set up', async () => {
    for (const enabled of [false, true]) {
      settings['google.enabled'] = enabled;
      expect(await (await fetch(`${api}/providers`)).json()).toEqual({ google: enabled });
    }
  });
});
