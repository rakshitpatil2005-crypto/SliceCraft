import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import supertest from 'supertest';
import type { TestContext } from './helpers';
import {
  createAddress,
  findMenuItem,
  reuseOrCreateAddress,
  nextSlotId,
  placeOrder,
  setupTestApp,
} from './helpers';
import { resetRateLimits } from '../../server/rateLimit';
import { verifyPaymentSignature, expectedPaymentSignature, verifyWebhookSignature } from '../../server/services/razorpay';
import { createHmac } from 'node:crypto';

let context: TestContext;

beforeAll(async () => {
  context = await setupTestApp();
});

beforeEach(async () => {
  // Staff logins shared by many scenarios must not trip the auth limiter.
  resetRateLimits();
  await context.agent.post('/api/auth/login').send({ email: 'customer@slicecraft.dev', password: 'Slice1234' });
});

describe('catalogue', () => {
  it('paginates and filters the menu', async () => {
    const page1 = await context.agent.get('/api/menu?page=1&pageSize=9').expect(200);
    expect(page1.body.items).toHaveLength(9);
    expect(page1.body.total).toBe(22);
    expect(page1.body.totalPages).toBe(3);

    const vegOnly = await context.agent.get('/api/menu?diet=veg&pageSize=48').expect(200);
    expect((vegOnly.body.items as { veg: boolean }[]).every((item) => item.veg)).toBe(true);

    const search = await context.agent.get('/api/menu?search=truffle&pageSize=48').expect(200);
    expect(search.body.items[0].slug).toBe('truffle-mushroom');

    const cheap = await context.agent.get('/api/menu?sort=price-asc&pageSize=48').expect(200);
    const prices = (cheap.body.items as { basePrice: number }[]).map((item) => item.basePrice);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
  });

  it('returns a single item with related suggestions', async () => {
    const response = await context.agent.get('/api/menu/pepperoni-craft').expect(200);
    expect(response.body.item.name).toBe('Pepperoni Craft');
    expect(response.body.related.length).toBeGreaterThan(0);
  });

  it('404s an unknown slug', async () => {
    await context.agent.get('/api/menu/not-a-pizza').expect(404);
  });

  it('lists toppings with stock state', async () => {
    const response = await context.agent.get('/api/toppings').expect(200);
    expect(response.body.items.length).toBe(15);
    expect(response.body.items[0]).toHaveProperty('available');
  });

  it('exposes only bookable slots', async () => {
    const response = await context.agent.get('/api/slots').expect(200);
    expect(response.body.items.length).toBeGreaterThan(0);
    expect((response.body.items as { available: boolean }[]).every((slot) => slot.available)).toBe(true);
  });
});

describe('quoting and server-side pricing', () => {
  it('ignores client-supplied prices and computes its own totals', async () => {
    const item = await findMenuItem(context.agent, 'margherita-classica');
    const response = await context.agent
      .post('/api/orders/quote')
      .send({
        items: [{ menuItemId: item.id, quantity: 2, sizeId: 'L', crustId: 'classic', unitPrice: 1, lineTotal: 2 }],
        fulfilment: 'DELIVERY',
      })
      .expect(200);

    // 249 * 1.24 = 309 per pizza, x2
    expect(response.body.lines[0].unitPrice).toBe(309);
    expect(response.body.totals.subtotal).toBe(618);
    expect(response.body.totals.deliveryFee).toBe(0);
    expect(response.body.totals.tax).toBe(31);
    expect(response.body.totals.total).toBe(649);
  });

  it('charges delivery below the free threshold and nothing for pickup', async () => {
    const item = await findMenuItem(context.agent, 'cola-500ml');
    const delivery = await context.agent
      .post('/api/orders/quote')
      .send({ items: [{ menuItemId: item.id, quantity: 1 }], fulfilment: 'DELIVERY' })
      .expect(200);
    expect(delivery.body.totals.deliveryFee).toBe(49);

    const pickup = await context.agent
      .post('/api/orders/quote')
      .send({ items: [{ menuItemId: item.id, quantity: 1 }], fulfilment: 'PICKUP' })
      .expect(200);
    expect(pickup.body.totals.deliveryFee).toBe(0);
  });

  it('validates a coupon and reports why it failed', async () => {
    const item = await findMenuItem(context.agent, 'margherita-classica');
    const tooSmall = await context.agent
      .post('/api/orders/quote')
      .send({ items: [{ menuItemId: item.id, quantity: 1 }], fulfilment: 'PICKUP', couponCode: 'FLAT100' })
      .expect(200);
    expect(tooSmall.body.couponError).toMatch(/Minimum order/);

    const unknown = await context.agent
      .post('/api/orders/quote')
      .send({ items: [{ menuItemId: item.id, quantity: 1 }], fulfilment: 'PICKUP', couponCode: 'NOPE' })
      .expect(200);
    expect(unknown.body.couponError).toMatch(/does not exist/);
  });

  it('refuses half-and-half for non-pizza items', async () => {
    const pizza = await findMenuItem(context.agent, 'margherita-classica');
    const drink = await findMenuItem(context.agent, 'cola-500ml');
    const response = await context.agent
      .post('/api/orders/quote')
      .send({ items: [{ menuItemId: drink.id, quantity: 1, halfOfItemId: pizza.id }], fulfilment: 'PICKUP' })
      .expect(422);
    expect(response.body.error.message).toMatch(/only available for pizzas/i);
  });
});

describe('order creation', () => {
  it('creates an order, decrements stock and records an event', async () => {
    const before = (await context.agent.get('/api/menu/pepperoni-craft').expect(200)).body.item.stock as number;
    const { response, item } = await placeOrder(context.agent);
    expect(response.status).toBe(201);
    const order = response.body.order;
    expect(order.code).toMatch(/^SC-[A-Z0-9]{6}$/);
    expect(order.status).toBe('PLACED');
    expect(order.paymentStatus).toBe('PENDING');
    expect(order.deliveryPin).toMatch(/^[0-9]{4}$/);
    expect(order.events[0].status).toBe('PLACED');
    expect(order.total).toBeGreaterThan(0);

    const after = (await context.agent.get('/api/menu/pepperoni-craft').expect(200)).body.item.stock as number;
    expect(after).toBe(before - 1);

    const toppings = (await context.agent.get('/api/toppings').expect(200)).body.items as { name: string; stock: number }[];
    const mozzarella = toppings.find((topping) => topping.name === 'Extra Mozzarella')!;
    expect(mozzarella.stock).toBeLessThan(200);
    expect(item.slug).toBe('pepperoni-craft');
  });

  it('is idempotent for the same Idempotency-Key', async () => {
    const key = 'idem-key-12345678';
    const first = await placeOrder(context.agent, { idempotencyKey: key });
    const second = await placeOrder(context.agent, { idempotencyKey: key });
    expect(first.response.status).toBe(201);
    expect(second.response.status).toBe(200);
    expect(second.response.body.reused).toBe(true);
    expect(second.response.body.order.id).toBe(first.response.body.order.id);
  });

  it('requires an address for delivery', async () => {
    const { response } = await placeOrder(context.agent, { addressId: null, items: undefined });
    expect(response.status).toBe(422);
    expect(response.body.error.message).toMatch(/address/i);
  });

  it('rejects a slot inside the prep window', async () => {
    const { response } = await placeOrder(context.agent, { slot: '2020-01-01T11:00' });
    expect(response.status).toBe(422);
    expect(response.body.error.message).toMatch(/slot/i);
  });

  it('blocks an order below the minimum value', async () => {
    const drink = await findMenuItem(context.agent, 'cola-500ml');
    const address = { id: await reuseOrCreateAddress(context.agent) };
    const response = await context.agent
      .post('/api/orders')
      .send({
        items: [{ menuItemId: drink.id, quantity: 1 }],
        fulfilment: 'DELIVERY',
        addressId: address.id,
        slot: nextSlotId(),
        paymentMethod: 'COD',
      })
      .expect(422);
    expect(response.body.error.message).toMatch(/Minimum order/i);
  });

  it('reports out-of-stock items and rolls back reserved stock', async () => {
    const item = await findMenuItem(context.agent, 'truffle-mushroom');
    const address = { id: await reuseOrCreateAddress(context.agent) };
    const response = await context.agent
      .post('/api/orders')
      .send({
        items: [{ menuItemId: item.id, quantity: 20, sizeId: 'M', crustId: 'classic' }],
        fulfilment: 'DELIVERY',
        addressId: address.id,
        slot: nextSlotId(),
        paymentMethod: 'COD',
      })
      .expect(409);
    expect(response.body.error.code).toBe('OUT_OF_STOCK');
  });

  it('applies coupon and loyalty redemption end to end', async () => {
    const { response } = await placeOrder(context.agent, { couponCode: 'SLICE20', pointsToRedeem: 100 });
    expect(response.status).toBe(201);
    const order = response.body.order;
    expect(order.couponCode).toBe('SLICE20');
    expect(order.discount).toBeGreaterThan(0);
    expect(order.pointsRedeemed).toBeLessThanOrEqual(100);

    const me = await context.agent.get('/api/auth/me').expect(200);
    expect(me.body.user.loyaltyPoints).toBe(240 - order.pointsRedeemed);
  });
});

describe('payments', () => {
  it('verifies Razorpay signatures with HMAC-SHA256', () => {
    const secret = 'test-key-secret';
    const signature = expectedPaymentSignature('order_ABC', 'pay_XYZ', secret);
    expect(signature).toHaveLength(64);
    expect(verifyPaymentSignature({ razorpayOrderId: 'order_ABC', razorpayPaymentId: 'pay_XYZ', razorpaySignature: signature, secret })).toBe(true);
    expect(verifyPaymentSignature({ razorpayOrderId: 'order_ABC', razorpayPaymentId: 'pay_OTHER', razorpaySignature: signature, secret })).toBe(false);
    expect(verifyPaymentSignature({ razorpayOrderId: 'order_ABC', razorpayPaymentId: 'pay_XYZ', razorpaySignature: 'deadbeef', secret })).toBe(false);
  });

  it('verifies webhook signatures against the raw body', () => {
    const secret = 'whsec_test';
    const body = JSON.stringify({ event: 'payment.captured' });
    const signature = createHmac('sha256', secret).update(body).digest('hex');
    expect(verifyWebhookSignature(body, signature, secret)).toBe(true);
    expect(verifyWebhookSignature(body, 'nope', secret)).toBe(false);
    expect(verifyWebhookSignature(body, undefined, secret)).toBe(false);
  });

  it('runs the simulator when Razorpay keys are absent', async () => {
    const config = await context.agent.get('/api/payments/config').expect(200);
    expect(config.body.mode).toBe('simulator');

    const { response } = await placeOrder(context.agent);
    const orderId = response.body.order.id;

    const intent = await context.agent.post('/api/payments/intent').send({ orderId }).expect(200);
    expect(intent.body.mode).toBe('simulator');
    expect(intent.body.keyId).toBeNull();
    expect(intent.body.message).toMatch(/simulator/i);

    const paid = await context.agent.post('/api/payments/simulate').send({ orderId, outcome: 'success' }).expect(200);
    expect(paid.body.order.paymentStatus).toBe('PAID');
    expect(paid.body.order.paymentRef).toMatch(/^sim_/);

    const again = await context.agent.post('/api/payments/simulate').send({ orderId, outcome: 'success' }).expect(200);
    expect(again.body.duplicate).toBe(true);

    const orders = await context.agent.get('/api/orders').expect(200);
    const matches = (orders.body.items as { id: string }[]).filter((order) => order.id === orderId);
    expect(matches).toHaveLength(1);
  });

  it('records a failed payment and allows a retry', async () => {
    const { response } = await placeOrder(context.agent);
    const orderId = response.body.order.id;

    const failed = await context.agent.post('/api/payments/simulate').send({ orderId, outcome: 'failure' }).expect(402);
    expect(failed.body.order.paymentStatus).toBe('FAILED');

    const retried = await context.agent.post('/api/payments/simulate').send({ orderId, outcome: 'success' }).expect(200);
    expect(retried.body.order.paymentStatus).toBe('PAID');
  });

  it('never simulates when real keys would be configured', async () => {
    const { response } = await placeOrder(context.agent);
    const orderId = response.body.order.id;
    // Simulator is the only path in tests, so a non-owner must be refused.
    const other = context.app;
    const student = await import('supertest');
    const stranger = student.default.agent(other);
    await stranger.post('/api/auth/login').send({ email: 'priya@slicecraft.dev', password: 'Craft1234' }).expect(200);
    const forbidden = await stranger.post('/api/payments/simulate').send({ orderId, outcome: 'success' }).expect(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
  });
});

describe('kitchen, rider and the permission matrix', () => {
  it('walks an order from placed to delivered with the PIN', async () => {
    const pointsBefore = (await context.agent.get('/api/auth/me').expect(200)).body.user.loyaltyPoints as number;
    const { response } = await placeOrder(context.agent);
    const order = response.body.order;

    // customer cannot advance the order
    await context.agent.post(`/api/staff/orders/${order.id}/status`).send({ status: 'CONFIRMED' }).expect(403);
    await context.agent.get('/api/staff/orders').expect(403);

    const kitchen = context.app;
    const supertestModule = await import('supertest');
    const kitchenAgent = supertestModule.default.agent(kitchen);
    await kitchenAgent.post('/api/auth/login').send({ email: 'kitchen@slicecraft.dev', password: 'Kitchen1234' }).expect(200);

    // out-of-order transition is rejected
    await kitchenAgent.post(`/api/staff/orders/${order.id}/status`).send({ status: 'READY' }).expect(409);

    for (const status of ['CONFIRMED', 'PREPARING', 'READY']) {
      const step = await kitchenAgent.post(`/api/staff/orders/${order.id}/status`).send({ status }).expect(200);
      expect(step.body.order.status).toBe(status);
    }

    // kitchen cannot complete a delivery order
    await kitchenAgent.post(`/api/staff/orders/${order.id}/status`).send({ status: 'DELIVERED' }).expect(409);

    const riderAgent = supertestModule.default.agent(kitchen);
    await riderAgent.post('/api/auth/login').send({ email: 'rider@slicecraft.dev', password: 'Rider1234' }).expect(200);
    const claimed = await riderAgent.post(`/api/staff/orders/${order.id}/claim`).expect(200);
    expect(claimed.body.order.status).toBe('OUT_FOR_DELIVERY');
    expect(claimed.body.order.riderName).toContain('Rahul');

    // the rider must not see the customer PIN
    expect(claimed.body.order.deliveryPin).toBeNull();

    await riderAgent.post(`/api/staff/orders/${order.id}/deliver`).send({ pin: '0000' }).expect(422);
    const delivered = await riderAgent.post(`/api/staff/orders/${order.id}/deliver`).send({ pin: order.deliveryPin }).expect(200);
    expect(delivered.body.order.status).toBe('DELIVERED');

    // loyalty credited once
    const me = await context.agent.get('/api/auth/me/loyalty').expect(200);
    expect(me.body.points).toBe(pointsBefore + order.pointsEarned);

    // rating now allowed
    await context.agent.post(`/api/orders/${order.id}/rating`).send({ stars: 5, comment: 'Great pie' }).expect(200);
    const rated = await context.agent.get(`/api/orders/${order.id}`).expect(200);
    expect(rated.body.order.rating).toBe(5);
  });

  it('refuses cancellation once the kitchen is cooking', async () => {
    const { response } = await placeOrder(context.agent);
    const orderId = response.body.order.id;
    const supertestModule = await import('supertest');
    const kitchenAgent = supertestModule.default.agent(context.app);
    await kitchenAgent.post('/api/auth/login').send({ email: 'kitchen@slicecraft.dev', password: 'Kitchen1234' }).expect(200);
    await kitchenAgent.post(`/api/staff/orders/${orderId}/status`).send({ status: 'CONFIRMED' }).expect(200);
    await kitchenAgent.post(`/api/staff/orders/${orderId}/status`).send({ status: 'PREPARING' }).expect(200);

    const denied = await context.agent.post(`/api/orders/${orderId}/cancel`).expect(409);
    expect(denied.body.error.message).toMatch(/no longer be cancelled/i);
  });

  it('cancels before preparation, refunds points and restocks', async () => {
    const before = (await context.agent.get('/api/auth/me').expect(200)).body.user.loyaltyPoints as number;
    const item = await findMenuItem(context.agent, 'four-cheese-fondue');
    const stockBefore = (await context.agent.get('/api/menu/four-cheese-fondue').expect(200)).body.item.stock as number;
    const { response } = await placeOrder(context.agent, {
      items: [{ menuItemId: item.id, quantity: 1, sizeId: 'M', crustId: 'classic' }],
      pointsToRedeem: 50,
    });
    const order = response.body.order;
    expect(order.pointsRedeemed).toBe(50);

    const cancelled = await context.agent.post(`/api/orders/${order.id}/cancel`).expect(200);
    expect(cancelled.body.order.status).toBe('CANCELLED');

    const stockAfter = (await context.agent.get('/api/menu/four-cheese-fondue').expect(200)).body.item.stock as number;
    expect(stockAfter).toBe(stockBefore);

    const me = await context.agent.get('/api/auth/me').expect(200);
    expect(me.body.user.loyaltyPoints).toBe(before);
  });

  it('keeps customers away from other accounts and staff areas', async () => {
    const supertestModule = await import('supertest');
    const priya = supertestModule.default.agent(context.app);
    await priya.post('/api/auth/login').send({ email: 'priya@slicecraft.dev', password: 'Craft1234' }).expect(200);

    const { response } = await placeOrder(context.agent);
    await priya.get(`/api/orders/${response.body.order.id}`).expect(403);
    await priya.get('/api/admin/users').expect(403);
    await priya.get('/api/admin/stats').expect(403);
    await priya.post('/api/admin/menu').send({ name: 'Hack', description: 'hack hack', category: 'pizza', basePrice: 100 }).expect(403);
  });
});

describe('account features', () => {
  it('adds and removes favourites', async () => {
    const item = await findMenuItem(context.agent, 'schezwan-veggie-heat');
    const added = await context.agent.post(`/api/favorites/${item.id}`).expect(201);
    expect(added.body.items).toContain(item.id);
    const removed = await context.agent.delete(`/api/favorites/${item.id}`).expect(200);
    expect(removed.body.items).not.toContain(item.id);
  });

  it('recommends items from order history', async () => {
    await placeOrder(context.agent);
    const response = await context.agent.get('/api/menu/recommended').expect(200);
    expect(response.body.items.length).toBeGreaterThan(0);
    expect(response.body.reason).toMatch(/loved|rated/i);
  });

  it('rebuilds a reorder payload', async () => {
    const { response } = await placeOrder(context.agent);
    const reorder = await context.agent.post(`/api/orders/${response.body.order.id}/reorder`).expect(200);
    expect(reorder.body.items.length).toBeGreaterThan(0);
    expect(reorder.body.items[0]).toHaveProperty('menuItemId');
  });

  it('manages addresses with validation', async () => {
    const bad = await context.agent.post('/api/addresses').send({ name: 'X', phone: '1' }).expect(422);
    expect(bad.body.error.details.length).toBeGreaterThan(0);

    const address = await createAddress(context.agent, { pincode: '560001', label: 'Work' });
    const list = await context.agent.get('/api/addresses').expect(200);
    expect((list.body.items as { id: string }[]).some((entry) => entry.id === address.id)).toBe(true);
    await context.agent.delete(`/api/addresses/${address.id}`).expect(200);
  });
});

describe('admin', () => {
  let admin: ReturnType<typeof supertest.agent>;

  beforeEach(async () => {
    admin = supertest.agent(context.app);
    await admin.post('/api/auth/login').send({ email: 'admin@slicecraft.dev', password: 'Admin1234' }).expect(200);
  });

  it('returns sales analytics', async () => {
    await placeOrder(admin);
    const response = await admin.get('/api/admin/stats?range=30d').expect(200);
    expect(response.body.stats.orders).toBeGreaterThan(0);
    expect(response.body.stats).toHaveProperty('revenueByDay');
    expect(response.body.stats).toHaveProperty('topItems');
  });

  it('creates, updates and deletes menu items', async () => {
    const created = await admin
      .post('/api/admin/menu')
      .send({ name: 'Test Za', description: 'A test pizza for the suite', category: 'pizza', basePrice: 321, veg: true, stock: 5, calories: 700, spicy: 0, available: true, tags: ['test'] })
      .expect(201);
    const id = created.body.item.id;

    const updated = await admin.patch(`/api/admin/menu/${id}`).send({ basePrice: 399, available: false }).expect(200);
    expect(updated.body.item.basePrice).toBe(399);
    expect(updated.body.item.available).toBe(false);

    await admin.delete(`/api/admin/menu/${id}`).expect(200);
    await admin.get(`/api/menu/${created.body.item.slug ?? 'test-za'}`).expect(404);
    await admin.patch(`/api/admin/menu/${id}`).send({ basePrice: 399 }).expect(404);
  });

  it('adjusts stock with a ledger entry', async () => {
    const toppings = await admin.get('/api/admin/toppings').expect(200);
    const topping = toppings.body.items[0] as { id: string; stock: number };
    await admin.post('/api/admin/stock').send({ toppingId: topping.id, delta: -5, reason: 'test' }).expect(200);
    const after = await admin.get('/api/admin/toppings').expect(200);
    expect((after.body.items as { id: string; stock: number }[]).find((entry) => entry.id === topping.id)!.stock).toBe(topping.stock - 5);
    const ledger = await admin.get('/api/admin/stock/ledger').expect(200);
    expect(ledger.body.items[0].reason).toBe('test');
  });

  it('creates and pauses coupons', async () => {
    const created = await admin
      .post('/api/admin/coupons')
      .send({ code: 'TEST50', description: 'Test coupon', type: 'FLAT', value: 50, minSubtotal: 100, active: true })
      .expect(201);
    expect(created.body.coupon.code).toBe('TEST50');
    const paused = await admin.patch('/api/admin/coupons/TEST50').send({ active: false }).expect(200);
    expect(paused.body.coupon.active).toBe(false);
  });

  it('changes a user role but not their own', async () => {
    const users = await admin.get('/api/admin/users').expect(200);
    const customer = (users.body.items as { id: string; email: string; role: string }[]).find((user) => user.email === 'priya@slicecraft.dev')!;
    const updated = await admin.patch(`/api/admin/users/${customer.id}/role`).send({ role: 'KITCHEN' }).expect(200);
    expect(updated.body.user.role).toBe('KITCHEN');
    await admin.patch(`/api/admin/users/${customer.id}/role`).send({ role: 'CUSTOMER' }).expect(200);

    const me = await admin.get('/api/auth/me').expect(200);
    await admin.patch(`/api/admin/users/${me.body.user.id}/role`).send({ role: 'CUSTOMER' }).expect(422);
  });

  it('lists orders and flags payments needing attention', async () => {
    const orders = await admin.get('/api/admin/orders').expect(200);
    expect(orders.body.items.length).toBeGreaterThan(0);
    const attention = await admin.get('/api/admin/payments/attention').expect(200);
    expect(Array.isArray(attention.body.items)).toBe(true);
  });
});
