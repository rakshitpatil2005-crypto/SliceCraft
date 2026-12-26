import { DEMO_EMAILS, DEMO_PASSWORDS } from '@shared/demo';

/**
 * One-tap staff logins for local development only.
 *
 * This module is loaded through a dynamic `import()` that is guarded by
 * `import.meta.env.DEV`, so a production build never emits it: the demo staff
 * passwords stay out of the shipped bundle. In production the only public demo
 * login is the customer, and staff accounts use passwords from the environment.
 */
export interface DevStaffLogin {
  key: 'kitchen' | 'rider' | 'admin';
  label: string;
  email: string;
  password: string;
}

export const DEV_STAFF_DEMO_LOGINS: DevStaffLogin[] = [
  { key: 'kitchen', label: 'Kitchen', email: DEMO_EMAILS.kitchen, password: DEMO_PASSWORDS.kitchen },
  { key: 'rider', label: 'Rider', email: DEMO_EMAILS.rider, password: DEMO_PASSWORDS.rider },
  { key: 'admin', label: 'Admin', email: DEMO_EMAILS.admin, password: DEMO_PASSWORDS.admin },
];
