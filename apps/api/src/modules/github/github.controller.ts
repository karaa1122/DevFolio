import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Post,
  RawBodyRequest,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsArray, IsString, IsNumber } from 'class-validator';
import { GithubService } from './github.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import type { User } from '../../database/entities/user.entity';

class SyncReposDto {
  @IsString()
  portfolioId: string;

  @IsArray()
  @IsNumber({}, { each: true })
  repoIds: number[];
}

@ApiTags('github')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'github', version: '1' })
export class GithubController {
  constructor(private readonly githubService: GithubService) {}

  @Get('status')
  @ApiOperation({ summary: 'Check GitHub connection status' })
  status(@CurrentUser() user: User) {
    return this.githubService.getConnectionStatus(user.id);
  }

  @Get('repos')
  @ApiOperation({ summary: 'Fetch GitHub repositories' })
  repos(@CurrentUser() user: User) {
    return this.githubService.fetchUserRepos(user.id);
  }

  @Post('sync')
  @ApiOperation({ summary: 'Sync selected GitHub repos to portfolio projects' })
  sync(@CurrentUser() user: User, @Body() dto: SyncReposDto) {
    return this.githubService.syncReposToPortfolio(user.id, dto.portfolioId, dto.repoIds);
  }

  // All deliveries come from GitHub's few addresses, and the signature keeps others out.
  @Public()
  @SkipThrottle()
  @Post('webhook')
  @HttpCode(202)
  @ApiOperation({ summary: 'GitHub App webhook: refresh verified skills after a push' })
  async webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-hub-signature-256') signature?: string,
    @Headers('x-github-event') event?: string,
  ) {
    this.githubService.verifySignature(req.rawBody, signature);
    if (event === 'push') await this.githubService.handlePush(req.body);
  }

  @Delete('disconnect')
  @ApiOperation({ summary: 'Disconnect GitHub account' })
  disconnect(@CurrentUser() user: User) {
    return this.githubService.disconnect(user.id);
  }
}
