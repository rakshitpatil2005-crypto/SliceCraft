/** Demo accounts seeded by `npm run db:seed` (and the in-memory demo store). */
export const DEMO_EMAILS = {
  customer: 'customer@slicecraft.dev',
  customer2: 'priya@slicecraft.dev',
  kitchen: 'kitchen@slicecraft.dev',
  rider: 'rider@slicecraft.dev',
  admin: 'admin@slicecraft.dev',
} as const;

export const DEMO_PASSWORDS = {
  customer: 'Slice1234',
  customer2: 'Craft1234',
  kitchen: 'Kitchen1234',
  rider: 'Rider1234',
  admin: 'Admin1234',
} as const;
