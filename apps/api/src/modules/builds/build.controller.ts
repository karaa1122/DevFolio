import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import * as path from 'path';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import type { User } from '../../database/entities/user.entity';
import { BuildService } from './build.service';
import { StartBuildDto } from './dto/start-build.dto';

const UPLOADS_DIR = process.env.STORAGE_LOCAL_PATH ?? path.join(process.cwd(), 'uploads');
const POLL_MS = 200;
const KEEPALIVE_MS = 15_000;
const MAX_STREAM_MS = 10 * 60 * 1000;

@ApiTags('builds')
@Controller({ path: 'builds', version: '1' })
export class BuildController {
  constructor(private readonly buildService: BuildService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Build a portfolio from a GitHub username, or return the one in progress' })
  start(@Body() dto: StartBuildDto, @Req() req: Request) {
    return this.buildService.start(dto.username, req.ip ?? 'unknown');
  }

  @SkipThrottle()
  @Get(':username')
  @ApiOperation({ summary: 'Get the current preview for a GitHub username' })
  get(@Param('username') username: string) {
    return this.buildService.get(username);
  }

  @Post(':username/claim')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Claim a preview built from your own GitHub account' })
  claim(@Param('username') username: string, @CurrentUser() user: User) {
    return this.buildService.claim(username, user);
  }

  @SkipThrottle()
  @Get(':buildId/events')
  @ApiOperation({ summary: 'Stream build progress (server-sent events)' })
  async events(
    @Param('buildId', ParseUUIDPipe) buildId: string,
    @Headers('last-event-id') lastEventId: string | undefined,
    @Res() res: Response,
  ) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      // Nginx would otherwise hold events back until its buffer fills.
      'X-Accel-Buffering': 'no',
    });

    // A browser that reconnects sends the last id it saw and misses nothing.
    let last = /^\d+-\d+$/.test(lastEventId ?? '') ? lastEventId! : '0-0';
    const started = Date.now();
    let lastWrite = started;
    let open = true;
    res.on('close', () => (open = false));

    while (open && Date.now() - started < MAX_STREAM_MS) {
      const events = await this.buildService.eventsAfter(buildId, last).catch(() => []);
      for (const { id, data } of events) {
        res.write(`id: ${id}\ndata: ${data}\n\n`);
        last = id;
        lastWrite = Date.now();
        if (/^\{"type":"(done|error)"/.test(data)) return void res.end();
      }
      if (Date.now() - lastWrite > KEEPALIVE_MS) {
        res.write(': waiting\n\n');
        lastWrite = Date.now();
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
    res.end();
  }

  @SkipThrottle()
  @Get('files/:buildId/:file')
  @ApiOperation({ summary: 'Screenshots and the resume PDF of a build' })
  file(
    @Param('buildId', ParseUUIDPipe) buildId: string,
    @Param('file') file: string,
    @Res() res: Response,
  ) {
    if (!/^(\d-(desktop|mobile)\.jpg|resume\.pdf)$/.test(file)) throw new NotFoundException();
    res.sendFile(
      path.resolve(UPLOADS_DIR, 'builds', buildId, file),
      {
        maxAge: '7d',
        immutable: true,
        // Portfolios also show these on custom domains.
        headers: { 'Cross-Origin-Resource-Policy': 'cross-origin' },
      },
      (err) => {
        if (err && !res.headersSent) res.status(404).end();
      },
    );
  }
}
