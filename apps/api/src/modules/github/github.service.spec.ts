import { createHmac } from 'crypto';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { GithubService } from './github.service';

const SECRET = 'webhook-secret';
const sign = (body: string, secret = SECRET) =>
  `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;

describe('GithubService webhook', () => {
  const portfolioRepo = { find: jest.fn() };
  const queue = { add: jest.fn() };
  const service = new GithubService({} as any, portfolioRepo as any, {} as any, queue as any);
  const body = Buffer.from('{"repository":{}}');

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.GITHUB_WEBHOOK_SECRET = SECRET;
  });
  afterAll(() => delete process.env.GITHUB_WEBHOOK_SECRET);

  it('accepts only bodies signed with our secret', () => {
    expect(() => service.verifySignature(body, sign(body.toString()))).not.toThrow();
    for (const bad of [undefined, '', 'sha256=', sign('{}'), sign(body.toString(), 'other'), 'sha256=é']) {
      expect(() => service.verifySignature(body, bad)).toThrow(UnauthorizedException);
    }
  });

  it('is closed while no secret is set, even to a body signed with an empty one', () => {
    process.env.GITHUB_WEBHOOK_SECRET = '';
    expect(() => service.verifySignature(body, sign(body.toString(), ''))).toThrow(NotFoundException);
  });

  it('queues one refresh for the repo owner, and none for private repos or junk', async () => {
    portfolioRepo.find.mockResolvedValue([{ id: 'p1' }]);
    await service.handlePush({ repository: { private: false, owner: { id: 42 } } });
    expect(portfolioRepo.find.mock.calls[0][0].where).toEqual({ user: { githubId: '42' } });
    expect(queue.add.mock.calls[0][2]).toMatchObject({ jobId: 'sync-p1' });

    await service.handlePush({ repository: { private: true, owner: { id: 42 } } });
    for (const junk of [null, {}, { repository: {} }, { repository: { owner: { id: '42' } } }]) {
      await service.handlePush(junk);
    }
    expect(queue.add).toHaveBeenCalledTimes(1);
  });
});
