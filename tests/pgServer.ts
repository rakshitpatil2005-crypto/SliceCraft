/**
 * Vitest global setup for the PostgreSQL suite.
 *
 * By default it boots PGlite (real PostgreSQL compiled to WASM) behind a TCP
 * socket that speaks the Postgres wire protocol, so `npm run test:pg` exercises
 * the very same `pg` driver + SQL used in production without installing Postgres.
 *
 * Set TEST_DATABASE_URL to use a real server instead (CI does this).
 */
let shutdown: (() => Promise<void>) | null = null;

export async function setup(): Promise<{ provide: { databaseUrl: string } }> {
  const existing = process.env.TEST_DATABASE_URL;
  if (existing) {
    return { provide: { databaseUrl: existing } };
  }

  const { PGlite } = await import('@electric-sql/pglite');
  const { PGLiteSocketServer } = await import('@electric-sql/pglite-socket');

  const port = Number(process.env.PGLITE_PORT ?? 55432);
  // One client is enough and keeps the single-socket PGlite bridge happy.
  process.env.PG_POOL_MAX ??= '1';
  const db = await PGlite.create();
  const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1' });
  await server.start();

  shutdown = async () => {
    await server.stop();
    await db.close();
  };

  const databaseUrl = `postgresql://postgres@127.0.0.1:${port}/postgres?sslmode=disable`;
  // Worker processes inherit the environment after global setup finishes.
  process.env.TEST_DATABASE_URL = databaseUrl;
  return { provide: { databaseUrl } };
}

export async function teardown(): Promise<void> {
  if (shutdown) await shutdown();
}
