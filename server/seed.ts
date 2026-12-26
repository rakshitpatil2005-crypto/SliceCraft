/**
 * Seeds catalogue + demo logins + demo order history.
 *
 *   npm run db:seed
 */
import 'dotenv/config';
import { logger } from './logger';
import { closePool, getDatabaseUrl } from './db';
import { buildSeed, ensureSeeded, resolveStoreKind, setStore } from './store';
import { MemoryStore } from './store/memory';
import { PostgresStore } from './store/postgres';
import { seedDemoActivity } from './seedActivity';
import { DEMO_EMAILS, DEMO_PASSWORDS } from '@shared/demo';

async function main() {
  const kind = resolveStoreKind();
  if (kind === 'postgres' && !getDatabaseUrl()) {
    console.error('DATABASE_URL is not set — cannot seed Postgres. Add it to .env first.');
    process.exit(1);
  }

  const store = kind === 'postgres' ? new PostgresStore() : new MemoryStore();
  setStore(store);
  await store.init();
  await ensureSeeded(store);
  await seedDemoActivity(store);

  const [users, menu, toppings, coupons] = await Promise.all([
    store.listUsers(),
    store.listMenuItems(),
    store.listToppings(),
    store.listCoupons(),
  ]);

  logger.info('seed complete', {
    store: kind,
    users: users.length,
    menuItems: menu.length,
    toppings: toppings.length,
    coupons: coupons.length,
  });

  if (kind === 'postgres') {
    console.table(
      Object.entries(DEMO_EMAILS).map(([key, email]) => ({
        role: key,
        email,
        password: DEMO_PASSWORDS[key as keyof typeof DEMO_PASSWORDS],
      })),
    );
    await closePool();
  } else {
    console.log('In-memory store seeded (process-local, resets when the process exits).');
  }
}

main().catch(async (error) => {
  console.error('Seed failed:', error instanceof Error ? error.message : error);
  await closePool().catch(() => undefined);
  process.exit(1);
});

export { buildSeed };
