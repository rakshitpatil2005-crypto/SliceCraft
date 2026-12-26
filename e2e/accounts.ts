import { DEMO_EMAILS, DEMO_PASSWORDS } from '../shared/demo';

/**
 * Demo accounts for the local/CI end-to-end run.
 *
 * The suite boots the API with NODE_ENV=development, where these public demo
 * passwords are still seeded. A production deployment instead requires the staff
 * passwords to come from SEED_KITCHEN_PASSWORD / SEED_RIDER_PASSWORD /
 * SEED_ADMIN_PASSWORD (see server/seedCredentials.ts).
 */
export const DEMO_ACCOUNTS = {
  customer: { email: DEMO_EMAILS.customer, password: DEMO_PASSWORDS.customer },
  kitchen: { email: DEMO_EMAILS.kitchen, password: DEMO_PASSWORDS.kitchen },
  rider: { email: DEMO_EMAILS.rider, password: DEMO_PASSWORDS.rider },
  admin: { email: DEMO_EMAILS.admin, password: DEMO_PASSWORDS.admin },
} as const;

export type DemoRole = keyof typeof DEMO_ACCOUNTS;

/** Session cookie written by e2e/auth.setup.ts (the folder is gitignored). */
export const storageStatePath = (role: DemoRole) => `e2e/.auth/${role}.json`;
