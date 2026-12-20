// Read-only: can the configured ENCRYPTION_KEY decrypt the stored GitHub tokens?
// docker compose exec -T api node < infra/check-encryption-key.js
const { Client } = require('pg');
const { EncryptionService } = require('./dist/common/services/encryption.service');

(async () => {
  const service = new EncryptionService({ get: () => process.env.ENCRYPTION_KEY });
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const { rows } = await db.query(
    `SELECT "githubAccessToken" AS token FROM users WHERE "githubAccessToken" LIKE 'enc:%'`,
  );
  await db.end();

  let failed = 0;
  for (const { token } of rows) {
    try {
      service.decrypt(token);
    } catch {
      failed++;
    }
  }
  console.log(`${rows.length} encrypted tokens, ${failed} failures`);
  process.exit(failed ? 1 : 0);
})();
