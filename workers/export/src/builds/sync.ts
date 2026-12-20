import type { Queue } from 'bullmq';
import type { Pool } from 'pg';
import { GITHUB_SYNC_QUEUE, githubSyncJob, type GithubSyncJobData } from '@devfolio/shared';
import { fetchDetails, fetchNestedManifests, fetchProfile, fetchRepos } from './github';
import { worthReading } from './rank';
import { computeEvidence } from './skills';

// shortcut: 40 an hour keeps about 950 portfolios fresh daily and leaves most of one
// token's hourly budget to new builds; past that, add tokens or a GitHub App.
const PER_HOUR = 40;

/** Queues the portfolios whose GitHub evidence is a day old, longest waiting first. */
export async function queueDueSyncs(db: Pool, queue: Queue<GithubSyncJobData>): Promise<void> {
  const { rows } = await db.query<{ id: string }>(
    `SELECT p.id FROM portfolios p JOIN users u ON u.id = p."userId"
     WHERE u."githubId" IS NOT NULL
       AND (p."githubCheckedAt" IS NULL OR p."githubCheckedAt" < NOW() - INTERVAL '23 hours')
     ORDER BY p."githubCheckedAt" NULLS FIRST LIMIT $1`,
    [PER_HOUR],
  );
  await queue.addBulk(rows.map(({ id }) => ({ name: GITHUB_SYNC_QUEUE, data: { portfolioId: id }, opts: githubSyncJob(id) })));
}

/** Reads the owner's public repos again and replaces the evidence on their portfolio. */
export async function syncPortfolio({ portfolioId }: GithubSyncJobData, db: Pool): Promise<void> {
  // Marked before the work, so an account that always fails waits its turn like the others.
  const { rows } = await db.query<{ githubId: string; githubUsername: string }>(
    `UPDATE portfolios p SET "githubCheckedAt" = NOW() FROM users u
     WHERE p.id = $1 AND u.id = p."userId" AND u."githubId" IS NOT NULL
     RETURNING u."githubId", u."githubUsername"`,
    [portfolioId],
  );
  const owner = rows[0];
  if (!owner?.githubUsername) return;

  const profile = await fetchProfile(owner.githubUsername);
  // After a rename the old name can belong to someone else, whose work must not be shown here.
  if (String(profile.githubId) !== owner.githubId) {
    console.warn(`[Sync] portfolio ${portfolioId}: the GitHub name now belongs to another account, skipped`);
    return;
  }
  const repos = worthReading(await fetchRepos(profile.login));
  const complete = (await fetchDetails(profile, repos)) && (await fetchNestedManifests(profile, repos));
  if (!complete) throw new Error('GitHub answered only in part, keeping the last evidence');

  // Writes one key in place: the owner may be saving the rest of the document right now.
  await db.query(
    `UPDATE portfolios p SET data = jsonb_set(p.data, '{github}', $2::jsonb) FROM users u
     WHERE p.id = $1 AND u.id = p."userId" AND u."githubId" = $3`,
    [portfolioId, JSON.stringify(computeEvidence(profile.login, repos)), owner.githubId],
  );
  console.log(`[Sync] portfolio ${portfolioId}: read ${repos.length} repos`);
}
