import 'dotenv/config';
import {
  getCloudSqlCounts,
  migrateSeedDataToPostgres,
} from '../src/db/repository.ts';

async function main() {
  const migrated = await migrateSeedDataToPostgres();
  const counts = await getCloudSqlCounts();
  console.log('Cloud SQL migration complete:');
  console.log(JSON.stringify({ migrated, counts }, null, 2));
  process.exit(0);
}

main().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
