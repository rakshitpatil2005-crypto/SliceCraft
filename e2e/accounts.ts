/** Demo accounts that the API seeds on boot (see server/demoSeed). */
export const DEMO_ACCOUNTS = {
  customer: { email: 'customer@slicecraft.dev', password: 'Slice1234' },
  kitchen: { email: 'kitchen@slicecraft.dev', password: 'Kitchen1234' },
  rider: { email: 'rider@slicecraft.dev', password: 'Rider1234' },
  admin: { email: 'admin@slicecraft.dev', password: 'Admin1234' },
} as const;

export type DemoRole = keyof typeof DEMO_ACCOUNTS;

/** Session cookie written by e2e/auth.setup.ts (the folder is gitignored). */
export const storageStatePath = (role: DemoRole) => `e2e/.auth/${role}.json`;
