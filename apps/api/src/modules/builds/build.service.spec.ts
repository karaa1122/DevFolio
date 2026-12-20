import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PortfolioSchema } from '@devfolio/shared';
import { BuildService } from './build.service';

const portfolio = PortfolioSchema.parse({
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'octocat',
  userId: '00000000-0000-0000-0000-000000000000',
  layout: {},
});
const done = {
  id: 'build-1', username: 'octocat', githubId: '583231', status: 'done', portfolio, resume: null,
  createdAt: new Date(), expiresAt: new Date(Date.now() + 1000),
};

function setup(build: object | null, owned: object[] = []) {
  const tx = { create: jest.fn((_, v) => v), save: jest.fn(), update: jest.fn(), countBy: jest.fn() };
  const service = new BuildService(
    { findOne: jest.fn().mockResolvedValue(build) } as never,
    {} as never,
    { findByUserId: jest.fn().mockResolvedValue(owned), findFreeSlug: jest.fn((s) => s) } as never,
    { transaction: (run: (t: typeof tx) => unknown) => run(tx) } as never,
  );
  return { service, tx };
}
const user = (githubId?: string) =>
  ({ id: '22222222-2222-4222-8222-222222222222', email: 'o@x.dev', githubId }) as never;

describe('BuildService.claim', () => {
  it('refuses anyone but the owner of the GitHub account', async () => {
    for (const other of [user('999'), user(undefined)]) {
      const { service, tx } = setup(done);
      await expect(service.claim('octocat', other)).rejects.toThrow(ForbiddenException);
      expect(tx.save).not.toHaveBeenCalled();
    }
  });

  it('refuses a user without a GitHub account even if the build has no owner id', async () => {
    const { service } = setup({ ...done, githubId: undefined });
    await expect(service.claim('octocat', user(undefined))).rejects.toThrow(ForbiddenException);
  });

  it('gives the owner a published portfolio whose data matches its row', async () => {
    const { service, tx } = setup(done);
    const { portfolioId, slug } = await service.claim('@OctoCat', user('583231'));
    const saved = tx.save.mock.calls[0][0];
    expect(slug).toBe('octocat');
    expect(saved).toMatchObject({ id: portfolioId, isPublished: true });
    expect(saved.data).toMatchObject({ id: portfolioId, userId: '22222222-2222-4222-8222-222222222222' });
    expect(tx.update).toHaveBeenCalledWith(expect.anything(), 'build-1', { claimedAt: expect.any(Date) });
  });

  it('never replaces a portfolio the user already has', async () => {
    const { service, tx } = setup(done, [{ id: 'existing' }]);
    await expect(service.claim('octocat', user('583231'))).rejects.toThrow(ConflictException);
    expect(tx.save).not.toHaveBeenCalled();
  });

  it('says so when the preview is gone', async () => {
    const { service } = setup(null);
    await expect(service.claim('octocat', user('583231'))).rejects.toThrow(NotFoundException);
  });
});
