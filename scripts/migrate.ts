/**
 * Applies prisma/migrations/*\/migration.sql in order, tracking applied files in
 * the `_migrations` table. Means the repo can be deployed to Neon without the
 * Prisma CLI (whose engine download is blocked in some build sandboxes).
 *
 *   npm run db:migrate          # apply pending migrations
 *   npm run db:migrate -- --reset   # drop public schema first (destructive)
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import 'dotenv/config';
import { getDatabaseUrl, getPool, closePool } from '../server/db';

const MIGRATIONS_DIR = path.join(process.cwd(), 'prisma', 'migrations');

async function main() {
  const reset = process.argv.includes('--reset');
  if (!getDatabaseUrl()) {
    console.error('DATABASE_URL is not set. Add it to .env (see .env.example).');
    process.exit(1);
  }

  const pool = getPool();
  if (reset) {
    console.log('Dropping and recreating schema public…');
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  }

  await pool.query(`CREATE TABLE IF NOT EXISTS _migrations (
    name TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((entry) => statSync(path.join(MIGRATIONS_DIR, entry)).isDirectory())
    .sort();

  const applied = new Set((await pool.query<{ name: string }>('SELECT name FROM _migrations')).rows.map((row) => row.name));

  for (const folder of files) {
    const file = path.join(MIGRATIONS_DIR, folder, 'migration.sql');
    if (applied.has(folder)) {
      console.log(`• ${folder} already applied`);
      continue;
    }
    const sql = readFileSync(file, 'utf8');
    console.log(`→ applying ${folder}`);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO _migrations (name) VALUES ($1)', [folder]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  console.log('Migrations up to date.');
  await closePool();
}

main().catch(async (error) => {
  console.error('Migration failed:', error instanceof Error ? error.message : error);
  await closePool().catch(() => undefined);
  process.exit(1);
});
