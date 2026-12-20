import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import type { Queue } from 'bullmq';
import { DataSource, MoreThan, Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import {
  BUILD_QUEUE,
  buildEventsKey,
  parseGithubUsername,
  PortfolioSchema,
  ResumeSchema,
  type BuildResponse,
} from '@devfolio/shared';
import { Portfolio } from '../../database/entities/portfolio.entity';
import { PortfolioBuild } from '../../database/entities/portfolio-build.entity';
import { Resume } from '../../database/entities/resume.entity';
import type { User } from '../../database/entities/user.entity';
import { PortfolioService } from '../portfolio/portfolio.service';

const NEW_BUILDS_PER_HOUR = 10;
const MAX_WAITING = 40;
const DAY_MS = 24 * 60 * 60 * 1000;
// Long enough for a row to get its job; after that, a row without one is orphaned.
const ORPHAN_AFTER_MS = 10_000;
const UNIQUE_VIOLATION = '23505';

@Injectable()
export class BuildService {
  constructor(
    @InjectRepository(PortfolioBuild) private readonly buildRepo: Repository<PortfolioBuild>,
    @InjectQueue(BUILD_QUEUE) private readonly queue: Queue,
    private readonly portfolioService: PortfolioService,
    private readonly dataSource: DataSource,
  ) {}

  /** Returns the running or cached build for a username, or starts a new one. */
  async start(input: string, ip: string): Promise<BuildResponse> {
    const username = parseGithubUsername(input);
    if (!username) throw new BadRequestException('That does not look like a GitHub username.');

    const current = await this.findCurrent(username);
    if (current) return this.toResponse(current);

    if ((await this.queue.getWaitingCount()) >= MAX_WAITING) {
      throw new ServiceUnavailableException(
        'A lot of portfolios are being built right now. Try again in a minute.',
      );
    }
    await this.countNewBuild(ip);

    let build: PortfolioBuild;
    try {
      build = await this.buildRepo.save(
        this.buildRepo.create({ username, expiresAt: new Date(Date.now() + DAY_MS) }),
      );
    } catch (err) {
      // Someone else started the same username a moment ago: share their build.
      const other = (err as { code?: string }).code === UNIQUE_VIOLATION && (await this.findCurrent(username));
      if (!other) throw err;
      return this.toResponse(other);
    }

    await this.queue.add(
      'build',
      { buildId: build.id, username },
      { jobId: build.id, attempts: 1, removeOnComplete: true, removeOnFail: true },
    );
    return this.toResponse(build);
  }

  async get(input: string): Promise<BuildResponse> {
    const username = parseGithubUsername(input);
    const build = username && (await this.findCurrent(username));
    if (!build) throw new NotFoundException('No preview for this username');
    if (!build.claimedAt) return this.toResponse(build);

    const [portfolio] = await this.dataSource.query(
      `SELECT p.slug FROM portfolios p JOIN users u ON u.id = p."userId"
       WHERE u."githubId" = $1 AND p."isPublished" LIMIT 1`,
      [build.githubId],
    );
    return { ...this.toResponse(build), claimedSlug: portfolio?.slug ?? null };
  }

  /** Progress events after `lastId`, oldest first. */
  async eventsAfter(buildId: string, lastId: string): Promise<{ id: string; data: string }[]> {
    const redis = await this.queue.client;
    const entries = await redis.xrange(buildEventsKey(buildId), `(${lastId}`, '+');
    return entries.map(([id, fields]) => ({ id, data: fields[1] }));
  }

  /** Copies a preview into the account of the person whose GitHub profile it was built from. */
  async claim(input: string, user: User): Promise<{ portfolioId: string; slug: string }> {
    const username = parseGithubUsername(input);
    const build = username && (await this.findCurrent(username));
    if (!build || build.status !== 'done' || !build.portfolio) {
      throw new NotFoundException('This preview has expired. Build it again, then claim it.');
    }
    if (!user.githubId || user.githubId !== build.githubId) {
      throw new ForbiddenException(`Sign in with the GitHub account @${username} to claim this portfolio.`);
    }
    if ((await this.portfolioService.findByUserId(user.id)).length) {
      throw new ConflictException('You already have a portfolio. Open it from your dashboard.');
    }

    const slug = await this.portfolioService.findFreeSlug(build.portfolio.slug);
    const id = uuidv4();
    const resumeId = uuidv4();

    await this.dataSource.transaction(async (tx) => {
      await tx.save(
        tx.create(Portfolio, {
          id,
          userId: user.id,
          slug,
          // It was already public as a preview, so it stays up at its own address.
          isPublished: true,
          githubCheckedAt: new Date(),
          data: PortfolioSchema.parse({ ...build.portfolio, id, slug, userId: user.id }),
        }),
      );
      if (build.resume && !(await tx.countBy(Resume, { userId: user.id }))) {
        const sections = build.resume.sections.map((s) =>
          s.type === 'header' ? { ...s, data: { ...s.data, email: user.email } } : s,
        );
        await tx.save(
          tx.create(Resume, {
            id: resumeId,
            userId: user.id,
            slug: build.resume.slug,
            data: ResumeSchema.parse({ ...build.resume, id: resumeId, userId: user.id, sections }),
          }),
        );
      }
      await tx.update(PortfolioBuild, build.id, { claimedAt: new Date() });
    });

    return { portfolioId: id, slug };
  }

  private async findCurrent(username: string): Promise<PortfolioBuild | null> {
    const build = await this.buildRepo.findOne({
      where: { username, expiresAt: MoreThan(new Date()) },
      order: { createdAt: 'DESC' },
    });
    if (!build || build.status === 'failed') return null;

    const inFlight = build.status === 'queued' || build.status === 'running';
    if (inFlight && Date.now() - build.createdAt.getTime() > ORPHAN_AFTER_MS) {
      if (!(await this.queue.getJob(build.id))) {
        // The worker may have finished between the two reads, so only touch unfinished rows.
        await this.buildRepo.query(
          `UPDATE portfolio_builds SET status = 'failed', "errorCode" = 'BUILD_FAILED'
           WHERE id = $1 AND status IN ('queued', 'running')`,
          [build.id],
        );
        const latest = await this.buildRepo.findOneByOrFail({ id: build.id });
        return latest.status === 'done' ? latest : null;
      }
    }
    return build;
  }

  private async countNewBuild(ip: string): Promise<void> {
    const redis = await this.queue.client;
    const key = `build:ip:${ip}`;
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, 3600);
    if (count > NEW_BUILDS_PER_HOUR) {
      throw new HttpException(
        `You can build ${NEW_BUILDS_PER_HOUR} new portfolios an hour. Ones that are already built still open.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private toResponse(build: PortfolioBuild): BuildResponse {
    return {
      id: build.id,
      username: build.username,
      status: build.status,
      errorCode: build.errorCode ?? null,
      portfolio: build.portfolio ?? null,
      resumeUrl: build.status === 'done' ? `/api/v1/builds/files/${build.id}/resume.pdf` : null,
      durationMs: build.timings?.total ?? null,
      expiresAt: build.expiresAt.toISOString(),
      claimedSlug: null,
    };
  }
}
