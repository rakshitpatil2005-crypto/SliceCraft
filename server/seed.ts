/**
 * Seeds catalogue + demo logins + demo order history.
 *
 *   npm run db:seed              # insert-only: safe to run on every deploy/restart
 *   npm run db:seed -- --force   # also refresh the definitions the seed owns
 *
 * Production rules (see server/seedCredentials.ts): only the customer demo login
 * is public. Kitchen, rider and admin passwords must come from
 * SEED_KITCHEN_PASSWORD / SEED_RIDER_PASSWORD / SEED_ADMIN_PASSWORD, and the seed
 * refuses to run with the public demo defaults.
 */
import 'dotenv/config';
import { logger } from './logger';
import { closePool, getDatabaseUrl } from './db';
import { buildSeed, ensureSeeded, resolveStoreKind, seedCredentials, setStore } from './store';
import { MemoryStore } from './store/memory';
import { PostgresStore } from './store/postgres';
import { seedDemoActivity } from './seedActivity';
import { DEMO_EMAILS } from '@shared/demo';
import { SeedCredentialError, SEED_PASSWORD_ENV } from './seedCredentials';

const force = process.argv.includes('--force') || process.env.SEED_FORCE === 'true';

async function main() {
  const kind = resolveStoreKind();
  if (kind === 'postgres' && !getDatabaseUrl()) {
    console.error('DATABASE_URL is not set — cannot seed Postgres. Add it to .env first.');
    process.exit(1);
  }

  const production = (process.env.NODE_ENV ?? 'development') === 'production';
  const credentials = seedCredentials();

  const store = kind === 'postgres' ? new PostgresStore() : new MemoryStore();
  setStore(store);
  await store.init();
  await ensureSeeded(store, { force });
  await seedDemoActivity(store);

  const [users, menu, toppings, coupons] = await Promise.all([
    store.listUsers(),
    store.listMenuItems(),
    store.listToppings(),
    store.listCoupons(),
  ]);

  logger.info('seed complete', {
    store: kind,
    force,
    users: users.length,
    menuItems: menu.length,
    toppings: toppings.length,
    coupons: coupons.length,
    passwordsFromEnv: credentials.fromEnv,
    randomizedPasswords: credentials.randomized,
  });

  if (kind === 'postgres') {
    console.table(
      (Object.keys(DEMO_EMAILS) as (keyof typeof DEMO_EMAILS)[]).map((key) => ({
        account: key,
        email: DEMO_EMAILS[key],
        // The customer demo password is public by design; never echo a private one.
        password:
          key === 'customer'
            ? credentials.passwords.customer
            : credentials.randomized.includes(key as keyof typeof SEED_PASSWORD_ENV)
              ? '(random — sign-in disabled)'
              : `(from ${SEED_PASSWORD_ENV[key as keyof typeof SEED_PASSWORD_ENV] ?? 'the environment'})`,
      })),
    );
    await closePool();
  } else {
    console.log('In-memory store seeded (process-local, resets when the process exits).');
  }

  if (production) {
    console.log('Production seeding: only the customer demo login is public. Staff passwords came from the environment.');
  }
}

main().catch(async (error) => {
  if (error instanceof SeedCredentialError) {
    console.error(`\nSeed refused: ${error.message}\n`);
  } else {
    console.error('Seed failed:', error instanceof Error ? error.message : error);
  }
  await closePool().catch(() => undefined);
  process.exit(1);
});

export { buildSeed };
