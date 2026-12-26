import { beforeEach, describe, expect, it } from 'vitest';
import bcrypt from 'bcryptjs';
import { DEMO_EMAILS, DEMO_PASSWORDS } from '@shared/demo';
import { MemoryStore } from '../../server/store/memory';
import { ensureSeeded } from '../../server/store';
import { seedDemoActivity } from '../../server/seedActivity';

/**
 * SEED_ON_START runs on every boot. These tests pin the contract: repeated seeding
 * inserts what is missing and never rewrites what an admin or a customer changed.
 */
async function seededStore() {
  const store = new MemoryStore();
  await ensureSeeded(store);
  return store;
}

const counts = async (store: MemoryStore) => ({
  users: (await store.listUsers()).length,
  menu: (await store.listMenuItems()).length,
  toppings: (await store.listToppings()).length,
  coupons: (await store.listCoupons()).length,
  orders: (await store.listOrders()).length,
});

describe('seeding twice', () => {
  let store: MemoryStore;

  beforeEach(async () => {
    store = await seededStore();
  });

  it('does not duplicate any row', async () => {
    const first = await counts(store);
    await ensureSeeded(store);
    await ensureSeeded(store);
    expect(await counts(store)).toEqual(first);
  });

  it('does not duplicate the demo order history', async () => {
    await seedDemoActivity(store);
    const afterFirst = await counts(store);
    await seedDemoActivity(store);
    await seedDemoActivity(store);
    expect(await counts(store)).toEqual(afterFirst);
  });

  it('keeps admin edits to the catalogue, stock, coupons, roles and loyalty', async () => {
    const menu = await store.listMenuItems();
    const pizza = menu.find((item) => item.slug === 'margherita-classica')!;
    await store.updateMenuItem(pizza.id, { basePrice: 999, available: false });

    const topping = (await store.listToppings()).find((entry) => entry.name === 'Extra Mozzarella')!;
    await store.updateTopping(topping.id, { price: 123, stock: 4 });

    await store.updateCoupon('SLICE20', { active: false });

    const customer = (await store.findUserByEmail(DEMO_EMAILS.customer))!;
    await store.addLoyaltyPoints(customer.id, 500, 'manual bonus');
    await store.updateUserRole((await store.findUserByEmail(DEMO_EMAILS.admin))!.id, 'RIDER');
    const pointsBefore = (await store.findUserByEmail(DEMO_EMAILS.customer))!.loyaltyPoints;

    await ensureSeeded(store);
    await ensureSeeded(store);

    const repriced = (await store.listMenuItems()).find((item) => item.slug === 'margherita-classica')!;
    expect(repriced.basePrice).toBe(999);
    expect(repriced.available).toBe(false);

    const reTopped = (await store.listToppings()).find((entry) => entry.name === 'Extra Mozzarella')!;
    expect(reTopped.price).toBe(123);
    expect(reTopped.stock).toBe(4);

    expect((await store.listCoupons()).find((coupon) => coupon.code === 'SLICE20')!.active).toBe(false);

    expect((await store.findUserByEmail(DEMO_EMAILS.customer))!.loyaltyPoints).toBe(pointsBefore);
    expect((await store.findUserByEmail(DEMO_EMAILS.admin))!.role).toBe('RIDER');
  });
});

describe('seeding with force', () => {
  it('refreshes seed-owned definitions but leaves live state alone', async () => {
    const store = await seededStore();
    const originalPizza = (await store.listMenuItems()).find((item) => item.slug === 'margherita-classica')!;
    const originalTopping = (await store.listToppings()).find((entry) => entry.name === 'Extra Mozzarella')!;
    const countsBefore = await counts(store);

    await store.updateMenuItem(originalPizza.id, { name: 'Renamed by admin', basePrice: 999, available: false, stock: 2 });
    await store.updateTopping(originalTopping.id, { price: 123, stock: 4 });
    await store.updateCoupon('SLICE20', { active: false });
    const customer = (await store.findUserByEmail(DEMO_EMAILS.customer))!;
    await store.addLoyaltyPoints(customer.id, 40, 'manual bonus');
    const pointsBefore = (await store.findUserByEmail(DEMO_EMAILS.customer))!.loyaltyPoints;

    await ensureSeeded(store, { force: true });

    const refreshed = (await store.listMenuItems()).find((item) => item.slug === 'margherita-classica')!;
    // definitions come back to the seeded values…
    expect(refreshed.name).toBe(originalPizza.name);
    expect(refreshed.basePrice).toBe(originalPizza.basePrice);
    // …but live state survives
    expect(refreshed.available).toBe(false);
    expect(refreshed.stock).toBe(2);

    const reTopped = (await store.listToppings()).find((entry) => entry.name === 'Extra Mozzarella')!;
    expect(reTopped.price).toBe(originalTopping.price);
    expect(reTopped.stock).toBe(4);

    expect((await store.listCoupons()).find((coupon) => coupon.code === 'SLICE20')!.active).toBe(true);
    expect((await store.findUserByEmail(DEMO_EMAILS.customer))!.loyaltyPoints).toBe(pointsBefore);
    expect(await counts(store)).toEqual(countsBefore);
  });

  it('rotates a seeded password so a changed env var takes effect', async () => {
    const store = await seededStore();
    const seededUser = (await store.findUserByEmail(DEMO_EMAILS.kitchen))!;
    expect(await bcrypt.compare(DEMO_PASSWORDS.kitchen, seededUser.passwordHash)).toBe(true);

    const rotated = await bcrypt.hash('RotatedKitchen-2026', 8);
    await store.seed(
      {
        users: [
          {
            name: seededUser.name,
            email: seededUser.email,
            passwordHash: rotated,
            phone: seededUser.phone,
            role: seededUser.role,
            loyaltyPoints: seededUser.loyaltyPoints,
          },
        ],
        menuItems: [],
        toppings: [],
        coupons: [],
      },
      { force: true },
    );

    const after = (await store.findUserByEmail(DEMO_EMAILS.kitchen))!;
    expect(await bcrypt.compare('RotatedKitchen-2026', after.passwordHash)).toBe(true);
    expect(await bcrypt.compare(DEMO_PASSWORDS.kitchen, after.passwordHash)).toBe(false);
    // role and profile are untouched by a password rotation
    expect(after.role).toBe(seededUser.role);
    expect(after.loyaltyPoints).toBe(seededUser.loyaltyPoints);
  });

  it('does not rotate passwords when it is not forced', async () => {
    const store = await seededStore();
    const seededUser = (await store.findUserByEmail(DEMO_EMAILS.kitchen))!;
    const rotated = await bcrypt.hash('RotatedKitchen-2026', 8);

    await store.seed({
      users: [
        {
          name: seededUser.name,
          email: seededUser.email,
          passwordHash: rotated,
          phone: seededUser.phone,
          role: seededUser.role,
          loyaltyPoints: seededUser.loyaltyPoints,
        },
      ],
      menuItems: [],
      toppings: [],
      coupons: [],
    });

    expect((await store.findUserByEmail(DEMO_EMAILS.kitchen))!.passwordHash).toBe(seededUser.passwordHash);
  });
});
