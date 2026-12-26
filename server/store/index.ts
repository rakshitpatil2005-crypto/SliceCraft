import bcrypt from 'bcryptjs';
import { getDatabaseUrl } from '../db';
import { logger } from '../logger';
import { DEMO_EMAILS, DEMO_PASSWORDS } from '@shared/demo';
import { buildSeedInput } from '../seedData';
import { seedDemoActivity } from '../seedActivity';
import { MemoryStore } from './memory';
import { PostgresStore } from './postgres';
import type { SeedInput, Store } from './types';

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

export async function buildSeedUsers(): Promise<SeedInput['users']> {
  const accounts = [
    {
      name: 'Aarav Sharma',
      email: DEMO_EMAILS.customer,
      password: DEMO_PASSWORDS.customer,
      role: 'CUSTOMER' as const,
      phone: '9876543210',
      loyaltyPoints: 240,
    },
    {
      name: 'Priya Nair',
      email: DEMO_EMAILS.customer2,
      password: DEMO_PASSWORDS.customer2,
      role: 'CUSTOMER' as const,
      phone: '9822001144',
      loyaltyPoints: 80,
    },
    {
      name: 'Kitchen Crew',
      email: DEMO_EMAILS.kitchen,
      password: DEMO_PASSWORDS.kitchen,
      role: 'KITCHEN' as const,
      phone: '9900112233',
      loyaltyPoints: 0,
    },
    {
      name: 'Rahul the Rider',
      email: DEMO_EMAILS.rider,
      password: DEMO_PASSWORDS.rider,
      role: 'RIDER' as const,
      phone: '9812345678',
      loyaltyPoints: 0,
    },
    {
      name: 'Studio Admin',
      email: DEMO_EMAILS.admin,
      password: DEMO_PASSWORDS.admin,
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

export async function buildSeed(): Promise<SeedInput> {
  return { ...buildSeedInput(), users: await buildSeedUsers() };
}

/**
 * Seeds catalogue + demo logins. Safe to run repeatedly: inserts are idempotent.
 * With `force` the catalogue stock/prices are refreshed too.
 */
export async function ensureSeeded(target: Store = getStore()): Promise<void> {
  const seed = await buildSeed();
  await target.seed(seed);
  logger.info('store seeded', { store: target.kind });
}

export async function bootstrapStore(): Promise<Store> {
  const target = getStore();
  await target.init();
  if (process.env.SEED_ON_START !== 'false') {
    if (target.kind === 'memory') {
      await ensureSeeded(target);
      await seedDemoActivity(target);
    } else {
      const existing = await target.listUsers();
      if (existing.length === 0) {
        await ensureSeeded(target);
      }
    }
  }
  return target;
}
