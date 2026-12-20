import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import type { BuildErrorCode, BuildStatus, Portfolio, Resume } from '@devfolio/shared';

/** A portfolio generated from a GitHub username. Expires unless its owner claims it. */
@Entity('portfolio_builds')
export class PortfolioBuild {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column()
  username: string;

  /** GitHub's numeric id. Usernames can be renamed and reused, so claims match on this. */
  @Column({ type: 'varchar', nullable: true })
  githubId: string | null;

  @Column({ type: 'varchar', default: 'queued' })
  status: BuildStatus;

  @Column({ type: 'varchar', nullable: true })
  errorCode: BuildErrorCode | null;

  @Column({ type: 'jsonb', nullable: true })
  portfolio: Portfolio | null;

  @Column({ type: 'jsonb', nullable: true })
  resume: Resume | null;

  @Column({ type: 'jsonb', nullable: true })
  timings: Record<string, number> | null;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  claimedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
