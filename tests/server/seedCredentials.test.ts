import { describe, expect, it } from 'vitest';
import { DEMO_PASSWORDS } from '@shared/demo';
import { resolveSeedPasswords, SeedCredentialError, SEED_PASSWORD_ENV } from '../../server/seedCredentials';

const strong = 'PrivateKitchen-9f2c';

const baseEnv = (overrides: Record<string, string | undefined> = {}) => ({
  SEED_KITCHEN_PASSWORD: 'PrivateKitchen-9f2c',
  SEED_RIDER_PASSWORD: 'PrivateRider-71ab',
  SEED_ADMIN_PASSWORD: 'PrivateAdmin-4d18',
  ...overrides,
});

describe('seed credentials in development', () => {
  it('falls back to the public demo passwords so the local demo keeps working', () => {
    const { passwords, fromEnv, randomized } = resolveSeedPasswords({}, { production: false });
    expect(passwords.customer).toBe(DEMO_PASSWORDS.customer);
    expect(passwords.kitchen).toBe(DEMO_PASSWORDS.kitchen);
    expect(passwords.rider).toBe(DEMO_PASSWORDS.rider);
    expect(passwords.admin).toBe(DEMO_PASSWORDS.admin);
    expect(passwords.customer2).toBe(DEMO_PASSWORDS.customer2);
    expect(fromEnv).toEqual([]);
    expect(randomized).toEqual([]);
  });

  it('uses an environment override when present', () => {
    const { passwords, fromEnv } = resolveSeedPasswords(baseEnv(), { production: false });
    expect(passwords.kitchen).toBe(strong);
    expect(passwords.admin).toBe('PrivateAdmin-4d18');
    expect(fromEnv).toEqual(['kitchen', 'rider', 'admin']);
  });
});

describe('seed credentials in production', () => {
  it('takes staff passwords from the environment', () => {
    const { passwords, fromEnv, randomized } = resolveSeedPasswords(baseEnv(), { production: true });
    expect(passwords.kitchen).toBe('PrivateKitchen-9f2c');
    expect(passwords.rider).toBe('PrivateRider-71ab');
    expect(passwords.admin).toBe('PrivateAdmin-4d18');
    expect(fromEnv).toContain('kitchen');
    expect(fromEnv).toContain('admin');
    expect(randomized).toEqual(['customer2']);
    // the customer demo login stays public, exactly as documented
    expect(passwords.customer).toBe(DEMO_PASSWORDS.customer);
  });

  it('refuses to seed when a staff password is missing, naming every missing variable', () => {
    let caught: unknown;
    try {
      resolveSeedPasswords({ SEED_KITCHEN_PASSWORD: 'PrivateKitchen-9f2c' }, { production: true });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SeedCredentialError);
    const error = caught as SeedCredentialError;
    expect(error.missing).toEqual([SEED_PASSWORD_ENV.rider, SEED_PASSWORD_ENV.admin]);
    expect(error.message).toContain('SEED_RIDER_PASSWORD');
    expect(error.message).toContain('SEED_ADMIN_PASSWORD');
    expect(error.message).toContain('SEED_ON_START=false');
  });

  it('rejects the public demo passwords for staff accounts', () => {
    expect(() =>
      resolveSeedPasswords(
        baseEnv({ SEED_ADMIN_PASSWORD: DEMO_PASSWORDS.admin }),
        { production: true },
      ),
    ).toThrow(/public demo password/i);
  });

  it('rejects passwords shorter than the production minimum', () => {
    expect(() => resolveSeedPasswords(baseEnv({ SEED_RIDER_PASSWORD: 'short' }), { production: true })).toThrow(
      /at least 12 characters/i,
    );
  });

  it('never reuses a random fallback: the second customer password is unguessable', () => {
    const first = resolveSeedPasswords(baseEnv(), { production: true });
    const second = resolveSeedPasswords(baseEnv(), { production: true });
    expect(first.passwords.customer2).not.toBe(second.passwords.customer2);
    expect(first.passwords.customer2.length).toBeGreaterThanOrEqual(32);
    expect(first.passwords.customer2).not.toBe(DEMO_PASSWORDS.customer2);
  });

  it('accepts a private customer override as well', () => {
    const { passwords } = resolveSeedPasswords(baseEnv({ SEED_CUSTOMER_PASSWORD: 'PrivateCustomer-77' }), {
      production: true,
    });
    expect(passwords.customer).toBe('PrivateCustomer-77');
  });
});
