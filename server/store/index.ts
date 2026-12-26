import bcrypt from 'bcryptjs';
import { getDatabaseUrl } from '../db';
import { env } from '../env';
import { logger } from '../logger';
import { DEMO_EMAILS } from '@shared/demo';
import { buildSeedInput } from '../seedData';
import { seedDemoActivity } from '../seedActivity';
import { resolveSeedPasswords, type ResolvedSeedPasswords, type SeedPasswordRole } from '../seedCredentials';
import { MemoryStore } from './memory';
import { PostgresStore } from './postgres';
import type { SeedInput, SeedOptions, Store } from './types';

export const BCRYPT_ROUNDS = process.env.NODE_ENV === 'test' ? 8 : 10;

let store: Store | null = null;

export function resolveStoreKind(): 'memory' | 'postgres' {
  const configured = (process.env.DATA_STORE ?? '').toLowerCase();
  if (configured === 'memory' || configured === 'postgres') return configured;
  return getDatabaseUrl() ? 'postgres' : 'memory';
}

export function getStore(): Store {
  if (store) return store;
  store = resolveStoreKind() === 'postgres' ? new PostgresStore() : new MemoryStore();
  return store;
}

/** Only used by tests to get a clean instance. */
export function setStore(next: Store | null): void {
  store = next;
}

export async function buildSeedUsers(passwords: Record<SeedPasswordRole, string>): Promise<SeedInput['users']> {
  const accounts = [
    {
      name: 'Aarav Sharma',
      email: DEMO_EMAILS.customer,
      password: passwords.customer,
      role: 'CUSTOMER' as const,
      phone: '9876543210',
      loyaltyPoints: 240,
    },
    {
      name: 'Priya Nair',
      email: DEMO_EMAILS.customer2,
      password: passwords.customer2,
      role: 'CUSTOMER' as const,
      phone: '9822001144',
      loyaltyPoints: 80,
    },
    {
      name: 'Kitchen Crew',
      email: DEMO_EMAILS.kitchen,
      password: passwords.kitchen,
      role: 'KITCHEN' as const,
      phone: '9900112233',
      loyaltyPoints: 0,
    },
    {
      name: 'Rahul the Rider',
      email: DEMO_EMAILS.rider,
      password: passwords.rider,
      role: 'RIDER' as const,
      phone: '9812345678',
      loyaltyPoints: 0,
    },
    {
      name: 'Studio Admin',
      email: DEMO_EMAILS.admin,
      password: passwords.admin,
      role: 'ADMIN' as const,
      phone: '9800000000',
      loyaltyPoints: 0,
    },
  ];

  return Promise.all(
    accounts.map(async (account) => ({
      name: account.name,
      email: account.email,
      phone: account.phone,
      role: account.role,
      loyaltyPoints: account.loyaltyPoints,
      passwordHash: await bcrypt.hash(account.password, BCRYPT_ROUNDS),
    })),
  );
}

/** Demo credentials resolved from the environment (production refuses public staff passwords). */
export function seedCredentials(source: NodeJS.ProcessEnv = process.env): ResolvedSeedPasswords {
  return resolveSeedPasswords(source, { production: env.nodeEnv === 'production' });
}

export async function buildSeed(credentials: ResolvedSeedPasswords = seedCredentials()): Promise<SeedInput> {
  return { ...buildSeedInput(), users: await buildSeedUsers(credentials.passwords) };
}

/**
 * Seeds catalogue + demo logins.
 *
 * Idempotent by construction: the default mode is insert-only, so re-running it
 * (on every boot with SEED_ON_START=true, or by hand) can never duplicate rows or
 * overwrite an admin's edits. `force` is opt-in and refreshes seed-owned
 * definitions only — see SeedOptions.
 */
export async function ensureSeeded(target: Store = getStore(), options: SeedOptions = {}): Promise<void> {
  const credentials = seedCredentials();
  const seed = await buildSeed(credentials);
  await target.seed(seed, options);
  logger.info('store seeded', {
    store: target.kind,
    force: Boolean(options.force),
    passwordsFromEnv: credentials.fromEnv,
    randomizedPasswords: credentials.randomized,
  });
}

export async function bootstrapStore(): Promise<Store> {
  const target = getStore();
  const explicitMemory = (process.env.DATA_STORE ?? '').trim().toLowerCase() === 'memory';

  // A production deployment without a database is a configuration error, not an
  // empty restaurant: the process-local store is empty and dies with the lambda,
  // so the API would answer 200 with `[]` and the UI would look broken. Fail loudly
  // instead — server/vercel.ts turns this into a JSON 503 the client renders nicely.
  if (env.isProd && target.kind === 'memory' && !explicitMemory) {
    throw new Error(
      'DATABASE_URL is not set. Add it to the deployment environment and run `npm run db:seed -- --force` once, ' +
        'or set DATA_STORE=memory explicitly for a throwaway demo deployment.',
    );
  }

  await target.init();

  if (!env.enableDemoSeed) {
    logger.info('seed disabled', { store: target.kind, reason: 'SEED_ON_START' });
    return target;
  }

  if (target.kind === 'memory') {
    // Process-local store: always empty at boot, and the demo order history is the point.
    await ensureSeeded(target);
    await seedDemoActivity(target);
    return target;
  }

  const existing = await target.listUsers();
  if (existing.length > 0) {
    // Never re-seed a store that already holds data: restarts must not overwrite it.
    logger.info('seed skipped: store already populated', { store: target.kind, users: existing.length });
    return target;
  }

  await ensureSeeded(target);
  return target;
}
