import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGithubCheckedAt1700000000007 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "portfolios" ADD "githubCheckedAt" TIMESTAMPTZ`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "portfolios" DROP COLUMN "githubCheckedAt"`);
  }
}
