import { randomBytes } from 'node:crypto';
import { DEMO_PASSWORDS } from '@shared/demo';

/**
 * Passwords for the seeded accounts.
 *
 * Only the customer demo login is public: it has to be, so a reviewer can sign in
 * to the deployed app. Staff logins are *never* public in production — their
 * passwords must arrive through the environment, and the seed refuses to run
 * without them rather than fall back to the well-known demo values.
 *
 *   SEED_CUSTOMER_PASSWORD   optional, defaults to the public demo password
 *   SEED_CUSTOMER2_PASSWORD  optional, defaults to a random unusable password in prod
 *   SEED_KITCHEN_PASSWORD    required in production
 *   SEED_RIDER_PASSWORD      required in production
 *   SEED_ADMIN_PASSWORD      required in production
 */

export const SEED_PASSWORD_ENV = {
  customer: 'SEED_CUSTOMER_PASSWORD',
  customer2: 'SEED_CUSTOMER2_PASSWORD',
  kitchen: 'SEED_KITCHEN_PASSWORD',
  rider: 'SEED_RIDER_PASSWORD',
  admin: 'SEED_ADMIN_PASSWORD',
} as const;

export type SeedPasswordRole = keyof typeof SEED_PASSWORD_ENV;

export const STAFF_SEED_ROLES = ['kitchen', 'rider', 'admin'] as const;

/** Any seeded account whose password may not be public in production. */
export const PRIVATE_SEED_ROLES = [...STAFF_SEED_ROLES, 'customer2'] as const;

/** Production passwords must be long enough that a guessed demo value is not "close". */
export const MIN_PROD_PASSWORD_LENGTH = 12;

const PUBLIC_DEMO_PASSWORDS = new Set<string>(Object.values(DEMO_PASSWORDS).map((value) => value.toLowerCase()));

export class SeedCredentialError extends Error {
  /** Environment variables the operator still has to set. */
  readonly missing: string[];
  constructor(message: string, missing: string[] = []) {
    super(message);
    this.name = 'SeedCredentialError';
    this.missing = missing;
  }
}

export type SeedPasswordSource = Record<string, string | undefined>;

const read = (source: SeedPasswordSource, key: string): string | undefined => {
  const value = source[key];
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : undefined;
};

const randomPassword = (): string => `${randomBytes(24).toString('hex')}!`;

export interface SeedPasswordOptions {
  production: boolean;
  /** Injected in tests so a random fallback is reproducible. */
  random?: () => string;
}

export interface ResolvedSeedPasswords {
  passwords: Record<SeedPasswordRole, string>;
  /** Roles whose password came from the environment. */
  fromEnv: SeedPasswordRole[];
  /** Roles created with a random, unusable password (production only). */
  randomized: SeedPasswordRole[];
}

export function resolveSeedPasswords(
  source: SeedPasswordSource = process.env,
  options: SeedPasswordOptions = { production: false },
): ResolvedSeedPasswords {
  const { production } = options;
  const random = options.random ?? randomPassword;
  const passwords = {} as Record<SeedPasswordRole, string>;
  const fromEnv: SeedPasswordRole[] = [];
  const randomized: SeedPasswordRole[] = [];
  const problems: string[] = [];
  const missing: string[] = [];

  for (const role of Object.keys(SEED_PASSWORD_ENV) as SeedPasswordRole[]) {
    const key = SEED_PASSWORD_ENV[role];
    const supplied = read(source, key);

    if (supplied) {
      if (production) {
        if (PUBLIC_DEMO_PASSWORDS.has(supplied.toLowerCase())) {
          problems.push(`${key} is a public demo password — choose a private one before deploying`);
          continue;
        }
        if (supplied.length < MIN_PROD_PASSWORD_LENGTH) {
          problems.push(`${key} must be at least ${MIN_PROD_PASSWORD_LENGTH} characters in production`);
          continue;
        }
      }
      passwords[role] = supplied;
      fromEnv.push(role);
      continue;
    }

    if (role === 'customer') {
      // The public demo login: documented in the README, safe to keep.
      passwords[role] = DEMO_PASSWORDS.customer;
      continue;
    }

    if (!production) {
      passwords[role] = DEMO_PASSWORDS[role];
      continue;
    }

    if (role === 'customer2') {
      // A second demo customer with no announced credentials: keep the row for
      // the admin "users" tab, but make it impossible to sign in by guessing.
      passwords[role] = random();
      randomized.push(role);
      continue;
    }

    missing.push(key);
  }

  if (missing.length) {
    problems.push(
      `Production seeding needs private staff passwords: ${missing.join(', ')}. ` +
        'Set them in the deployment environment (see README → Environment variables) or set SEED_ON_START=false.',
    );
  }

  if (problems.length) {
    throw new SeedCredentialError(
      ['Refusing to seed accounts with public or missing credentials.', ...problems].join(' '),
      missing,
    );
  }

  return { passwords, fromEnv, randomized };
}
