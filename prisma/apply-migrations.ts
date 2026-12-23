import { createHash, randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from 'dotenv';
import pg from 'pg';
import { hardenAccess } from './harden-access.ts';

config({ path: ['.env.local', '.env'], quiet: true });

const MIGRATIONS_DIR = join(process.cwd(), 'prisma', 'migrations');
const SCHEMA = process.env.DATABASE_SCHEMA ?? 'public';

function listMigrations(): Array<{ name: string; sql: string; checksum: string }> {
  return readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .map((name) => {
      const sql = readFileSync(join(MIGRATIONS_DIR, name, 'migration.sql'), 'utf8');
      return { name, sql, checksum: createHash('sha256').update(sql).digest('hex') };
    });
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set.');
  const client = new pg.Client({ connectionString });
  await client.connect();

  try {
    await client.query(
      `CREATE TABLE IF NOT EXISTS "${SCHEMA}"."_prisma_migrations" (id VARCHAR(36) PRIMARY KEY, checksum VARCHAR(64) NOT NULL, finished_at TIMESTAMPTZ, migration_name VARCHAR(255) NOT NULL, logs TEXT, rolled_back_at TIMESTAMPTZ, started_at TIMESTAMPTZ NOT NULL DEFAULT now(), applied_steps_count INTEGER NOT NULL DEFAULT 0)`
    );
    const applied = await client.query<{ migration_name: string }>(
      `SELECT migration_name FROM "${SCHEMA}"."_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`
    );
    const done = new Set(applied.rows.map((row) => row.migration_name));
    const pending = listMigrations().filter((migration) => !done.has(migration.name));

    if (pending.length === 0) console.log('Database is up to date.');

    for (const migration of pending) {
      const startedAt = new Date();
      await client.query('BEGIN');
      try {
        await client.query(`SET LOCAL search_path TO "${SCHEMA}"`);
        await client.query(migration.sql);
        await client.query(
          `INSERT INTO "${SCHEMA}"."_prisma_migrations" (id, checksum, migration_name, started_at, finished_at, applied_steps_count) VALUES ($1, $2, $3, $4, now(), 1)`,
          [randomUUID(), migration.checksum, migration.name, startedAt]
        );
        await client.query('COMMIT');
        console.log(`applied  ${migration.name}`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw new Error(`${migration.name} failed and was rolled back: ${error instanceof Error ? error.message : error}`);
      }
    }

    await hardenAccess(client, SCHEMA);
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
