/**
 * Integration tests against a real PostgreSQL database.
 *
 * Skipped unless TEST_DATABASE_URL points at a scratch database, e.g.
 *
 *   createdb slicecraft_test
 *   TEST_DATABASE_URL=postgresql://localhost:5432/slicecraft_test npx vitest run tests/server/postgres.test.ts
 *
 * The suite truncates every table, so never point it at a database you care about.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import supertest from 'supertest';
import { createApp } from '../../server/app';
import { PostgresStore } from '../../server/store/postgres';
import { closePool, query } from '../../server/db';
import { ensureSeeded, setStore } from '../../server/store';
import { buildSlots } from '@shared/slots';
import { DEMO_EMAILS, DEMO_PASSWORDS } from '@shared/demo';

// Set by tests/pgServer.ts (PGlite over the wire protocol) or by CI/env.
const databaseUrl: string | undefined = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)('postgres persistence', () => {
  let agent: ReturnType<typeof supertest.agent>;
  let store: PostgresStore;

  async function applyMigrations() {
    const dir = path.join(process.cwd(), 'prisma', 'migrations');
    const folders = readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    await query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await query('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    for (const folder of folders) {
      const sql = readFileSync(path.join(dir, folder, 'migration.sql'), 'utf8');
      await query(sql);
      await query('INSERT INTO _migrations (name) VALUES ($1)', [folder]);
    }
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = databaseUrl as string;
    await applyMigrations();
    store = new PostgresStore();
    await store.init();
    setStore(store);
    await ensureSeeded(store);
    agent = supertest.agent(createApp());
  }, 120_000);

  afterAll(async () => {
    await closePool();
    setStore(null);
  });

  it('seeds the full catalogue and demo accounts', async () => {
    const response = await agent.get('/api/health').expect(200);
    expect(response.body.store).toBe('postgres');
    const menu = await agent.get('/api/menu?pageSize=48').expect(200);
    expect(menu.body.total).toBe(22);
    const toppings = await agent.get('/api/toppings').expect(200);
    expect(toppings.body.items.length).toBe(15);
  });

  it('logs in, creates and pays for an order, then tracks it', async () => {
    await agent.post('/api/auth/login').send({ email: DEMO_EMAILS.customer, password: DEMO_PASSWORDS.customer }).expect(200);

    const address = await agent
      .post('/api/addresses')
      .send({
        label: 'Home',
        name: 'Aarav Sharma',
        phone: '9876543210',
        house: '402',
        street: '12th Main',
        area: 'Indiranagar',
        city: 'Bengaluru',
        pincode: '560038',
        landmark: 'Metro',
      })
      .expect(201);

    const menu = await agent.get('/api/menu?pageSize=48').expect(200);
    const pizza = (menu.body.items as { id: string; slug: string }[]).find((item) => item.slug === 'pepperoni-craft')!;
    const slot = buildSlots(new Date()).find((candidate) => candidate.available)!.id;

    const created = await agent
      .post('/api/orders')
      .set('Idempotency-Key', 'pg-idem-1')
      .send({
        items: [{ menuItemId: pizza.id, quantity: 2, sizeId: 'L', crustId: 'cheeseburst' }],
        fulfilment: 'DELIVERY',
        addressId: address.body.address.id,
        slot,
        paymentMethod: 'UPI',
        couponCode: 'SLICE20',
        pointsToRedeem: 40,
      })
      .expect(201);

    const order = created.body.order;
    expect(order.total).toBeGreaterThan(0);

    await agent.post('/api/payments/intent').send({ orderId: order.id }).expect(200);
    const paid = await agent.post('/api/payments/simulate').send({ orderId: order.id, outcome: 'success' }).expect(200);
    expect(paid.body.order.paymentStatus).toBe('PAID');

    // Idempotent replay must return the same order, not a second one.
    const replay = await agent
      .post('/api/orders')
      .set('Idempotency-Key', 'pg-idem-1')
      .send({
        items: [{ menuItemId: pizza.id, quantity: 2, sizeId: 'L', crustId: 'cheeseburst' }],
        fulfilment: 'DELIVERY',
        addressId: address.body.address.id,
        slot,
        paymentMethod: 'UPI',
        couponCode: 'SLICE20',
        pointsToRedeem: 40,
      })
      .expect(200);
    expect(replay.body.order.id).toBe(order.id);

    const payments = await query<{ count: string }>('SELECT count(*)::text AS count FROM payments WHERE order_id = $1', [order.id]);
    expect(payments[0].count).toBe('1');

    const kitchen = supertest.agent(createApp());
    await kitchen.post('/api/auth/login').send({ email: DEMO_EMAILS.kitchen, password: DEMO_PASSWORDS.kitchen }).expect(200);
    for (const status of ['CONFIRMED', 'PREPARING', 'READY']) {
      await kitchen.post(`/api/staff/orders/${order.id}/status`).send({ status }).expect(200);
    }

    const rider = supertest.agent(createApp());
    await rider.post('/api/auth/login').send({ email: DEMO_EMAILS.rider, password: DEMO_PASSWORDS.rider }).expect(200);
    await rider.post(`/api/staff/orders/${order.id}/claim`).expect(200);
    await rider.post(`/api/staff/orders/${order.id}/deliver`).send({ pin: order.deliveryPin }).expect(200);

    const tracked = await agent.get(`/api/orders/${order.id}`).expect(200);
    expect(tracked.body.order.status).toBe('DELIVERED');
    expect(tracked.body.order.events.length).toBeGreaterThan(3);

    const stats = await query<{ count: string }>('SELECT count(*)::text AS count FROM order_events WHERE order_id = $1', [order.id]);
    expect(Number(stats[0].count)).toBeGreaterThan(3);

    const admin = supertest.agent(createApp());
    await admin.post('/api/auth/login').send({ email: DEMO_EMAILS.admin, password: DEMO_PASSWORDS.admin }).expect(200);
    const summary = await admin.get('/api/admin/stats?range=30d').expect(200);
    expect(summary.body.stats.orders).toBeGreaterThan(0);
  }, 60_000);

  it('enforces stock with a transaction and restores it on cancellation', async () => {
    await agent.post('/api/auth/login').send({ email: DEMO_EMAILS.customer, password: DEMO_PASSWORDS.customer }).expect(200);
    const menu = await agent.get('/api/menu?pageSize=48').expect(200);
    const item = (menu.body.items as { id: string; slug: string; stock: number }[]).find((entry) => entry.slug === 'farmhouse-supreme')!;
    const existingAddresses = await agent.get('/api/addresses').expect(200);
    const address =
      (existingAddresses.body.items as { id: string }[])[0] ??
      (
        await agent
          .post('/api/addresses')
          .send({
            label: 'Home',
            name: 'Aarav Sharma',
            phone: '9876543210',
            house: '402',
            street: '12th Main',
            area: 'Indiranagar',
            city: 'Bengaluru',
            pincode: '560038',
            landmark: 'Metro',
          })
          .expect(201)
      ).body.address;
    const slot = buildSlots(new Date()).find((candidate) => candidate.available)!.id;

    const created = await agent
      .post('/api/orders')
      .send({
        items: [{ menuItemId: item.id, quantity: 3, sizeId: 'M', crustId: 'classic' }],
        fulfilment: 'DELIVERY',
        addressId: address.id,
        slot,
        paymentMethod: 'COD',
      })
      .expect(201);

    await agent.post(`/api/orders/${created.body.order.id}/cancel`).expect(200);
    const after = await agent.get('/api/menu/farmhouse-supreme').expect(200);
    expect(after.body.item.stock).toBe(item.stock);
  }, 30_000);

  it('re-seeding is idempotent: no duplicate rows and no reverted admin edits', async () => {
    const seededMenu = await store.listMenuItems();
    const seededPizza = seededMenu.find((item) => item.slug === 'margherita-classica')!;
    const seededTopping = (await store.listToppings()).find((entry) => entry.name === 'Extra Mozzarella')!;
    const userCount = (await store.listUsers()).length;

    await store.updateMenuItem(seededPizza.id, { basePrice: 777, available: false, stock: 5 });
    await store.updateTopping(seededTopping.id, { price: 111, stock: 6 });
    await store.updateCoupon('SLICE20', { active: false });

    // what a restart with SEED_ON_START=true does twice
    await ensureSeeded(store);
    await ensureSeeded(store);

    let menu = await store.listMenuItems();
    let topping = (await store.listToppings()).find((entry) => entry.name === 'Extra Mozzarella')!;

    expect(menu.length).toBe(seededMenu.length);
    expect((await store.listUsers()).length).toBe(userCount);
    expect(menu.find((item) => item.slug === 'margherita-classica')!.basePrice).toBe(777);
    expect(menu.find((item) => item.slug === 'margherita-classica')!.available).toBe(false);
    expect(menu.find((item) => item.slug === 'margherita-classica')!.stock).toBe(5);
    expect(topping.price).toBe(111);
    expect(topping.stock).toBe(6);
    expect((await store.listCoupons()).find((coupon) => coupon.code === 'SLICE20')!.active).toBe(false);

    // the opt-in refresh touches definitions only
    await ensureSeeded(store, { force: true });

    menu = await store.listMenuItems();
    topping = (await store.listToppings()).find((entry) => entry.name === 'Extra Mozzarella')!;

    expect(menu.length).toBe(seededMenu.length);
    expect((await store.listUsers()).length).toBe(userCount);
    expect(menu.find((item) => item.slug === 'margherita-classica')!.basePrice).toBe(seededPizza.basePrice);
    expect(menu.find((item) => item.slug === 'margherita-classica')!.available).toBe(false);
    expect(menu.find((item) => item.slug === 'margherita-classica')!.stock).toBe(5);
    expect(topping.price).toBe(seededTopping.price);
    expect(topping.stock).toBe(6);
    expect((await store.listCoupons()).find((coupon) => coupon.code === 'SLICE20')!.active).toBe(true);

    // leave the fixture as the rest of the suite expects it
    await store.updateMenuItem(seededPizza.id, { available: true });
  }, 30_000);
});
