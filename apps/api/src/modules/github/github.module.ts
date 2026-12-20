import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GITHUB_SYNC_QUEUE } from '@devfolio/shared';
import { GithubService } from './github.service';
import { GithubController } from './github.controller';
import { EncryptionService } from '../../common/services/encryption.service';
import { User } from '../../database/entities/user.entity';
import { Portfolio } from '../../database/entities/portfolio.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Portfolio]),
    BullModule.registerQueue({ name: GITHUB_SYNC_QUEUE }),
  ],
  controllers: [GithubController],
  providers: [GithubService, EncryptionService],
  exports: [GithubService],
})
export class GithubModule {}
