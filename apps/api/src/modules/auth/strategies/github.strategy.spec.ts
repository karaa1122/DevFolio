import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';
import { GithubStrategy } from './github.strategy';

describe('GithubStrategy', () => {
  const findOrCreateGithubUser = jest.fn();
  const strategy = new GithubStrategy(
    { get: () => 'x' } as unknown as ConfigService,
    { findOrCreateGithubUser } as unknown as AuthService,
  );
  const emailFor = async (emails?: { value: string; primary?: boolean; verified?: boolean }[]) => {
    await strategy.validate('token', '', { id: '1', username: 'octo', displayName: 'Octo', emails, photos: [] });
    return findOrCreateGithubUser.mock.lastCall[0].email;
  };

  it('never uses an address GitHub has not verified', async () => {
    expect(await emailFor([{ value: 'victim@example.com', primary: true, verified: false }])).toBe('octo@github.local');
    expect(await emailFor(undefined)).toBe('octo@github.local');
  });

  it('prefers the verified primary address', async () => {
    expect(
      await emailFor([
        { value: 'old@example.com', verified: true },
        { value: 'me@example.com', primary: true, verified: true },
      ]),
    ).toBe('me@example.com');
  });
});
