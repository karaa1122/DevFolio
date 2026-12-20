import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPortfolioBuilds1700000000006 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "portfolio_builds" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "username" character varying NOT NULL,
        "githubId" character varying,
        "status" character varying NOT NULL DEFAULT 'queued',
        "errorCode" character varying,
        "portfolio" jsonb,
        "resume" jsonb,
        "timings" jsonb,
        "expiresAt" TIMESTAMPTZ NOT NULL,
        "claimedAt" TIMESTAMPTZ,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
    await queryRunner.query(
      `CREATE INDEX "IDX_portfolio_builds_username" ON "portfolio_builds" ("username", "createdAt" DESC)`,
    );
    // Two people submitting the same username at once share one build.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_portfolio_builds_in_flight" ON "portfolio_builds" ("username")
       WHERE "status" IN ('queued', 'running')`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "portfolio_builds"`);
  }
}
