import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BUILD_QUEUE } from '@devfolio/shared';
import { PortfolioBuild } from '../../database/entities/portfolio-build.entity';
import { PortfolioModule } from '../portfolio/portfolio.module';
import { BuildController } from './build.controller';
import { BuildService } from './build.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([PortfolioBuild]),
    BullModule.registerQueue({ name: BUILD_QUEUE }),
    PortfolioModule,
  ],
  controllers: [BuildController],
  providers: [BuildService],
})
export class BuildModule {}
