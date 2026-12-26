import supertest from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../server/app';
import { MemoryStore } from '../../server/store/memory';
import { ensureSeeded, setStore } from '../../server/store';
import { resetRateLimits } from '../../server/rateLimit';
import { DEMO_EMAILS, DEMO_PASSWORDS } from '@shared/demo';
import { buildSlots } from '@shared/slots';

export interface TestContext {
  app: Express;
  agent: ReturnType<typeof supertest.agent>;
  store: MemoryStore;
}

let appInstance: Express | null = null;

/** Fresh in-memory store + seeded catalogue for every test file. */
export async function setupTestApp(): Promise<TestContext> {
  const store = new MemoryStore();
  setStore(store);
  resetRateLimits();
  await ensureSeeded(store);
  appInstance = appInstance ?? createApp();
  return { app: appInstance, agent: supertest.agent(appInstance), store };
}

export async function loginAs(agent: ReturnType<typeof supertest.agent>, role: keyof typeof DEMO_EMAILS) {
  const response = await agent
    .post('/api/auth/login')
    .send({ email: DEMO_EMAILS[role], password: DEMO_PASSWORDS[role] })
    .expect(200);
  return response.body.user as { id: string; name: string; email: string; role: string; loyaltyPoints: number };
}

export const nextSlotId = (): string => buildSlots(new Date()).find((slot) => slot.available)!.id;

export async function reuseOrCreateAddress(agent: ReturnType<typeof supertest.agent>): Promise<string> {
  const existing = await agent.get('/api/addresses').expect(200);
  const first = (existing.body.items as { id: string }[])[0];
  if (first) return first.id;
  return (await createAddress(agent)).id;
}

export async function createAddress(agent: ReturnType<typeof supertest.agent>, overrides: Record<string, unknown> = {}) {
  const response = await agent
    .post('/api/addresses')
    .send({
      label: 'Home',
      name: 'Aarav Sharma',
      phone: '9876543210',
      house: '402, Sunrise Residency',
      street: '12th Main',
      area: 'Indiranagar',
      city: 'Bengaluru',
      pincode: '560038',
      landmark: 'Opposite metro',
      ...overrides,
    })
    .expect(201);
  return response.body.address as { id: string; label: string };
}

export interface MenuLookup {
  id: string;
  slug: string;
  basePrice: number;
  category: string;
}

export async function findMenuItem(agent: ReturnType<typeof supertest.agent>, slug: string): Promise<MenuLookup> {
  const response = await agent.get('/api/menu?pageSize=48').expect(200);
  const item = (response.body.items as MenuLookup[]).find((candidate) => candidate.slug === slug);
  if (!item) throw new Error(`menu item ${slug} not found`);
  return item;
}

export async function findToppingId(agent: ReturnType<typeof supertest.agent>, name = 'Extra Mozzarella'): Promise<string> {
  const response = await agent.get('/api/toppings').expect(200);
  const topping = (response.body.items as { id: string; name: string }[]).find((candidate) => candidate.name === name);
  if (!topping) throw new Error(`topping ${name} not found`);
  return topping.id;
}

export async function placeOrder(
  agent: ReturnType<typeof supertest.agent>,
  overrides: {
    items?: Record<string, unknown>[];
    fulfilment?: 'DELIVERY' | 'PICKUP';
    addressId?: string | null;
    couponCode?: string | null;
    paymentMethod?: 'UPI' | 'CARD' | 'COD';
    pointsToRedeem?: number;
    slot?: string;
    idempotencyKey?: string;
  } = {},
) {
  const slug = 'pepperoni-craft';
  const item = await findMenuItem(agent, slug);
  const toppingId = await findToppingId(agent);
  const address = overrides.addressId === null ? null : (overrides.addressId ?? (await reuseOrCreateAddress(agent)));
  const body = {
    items: overrides.items ?? [
      { menuItemId: item.id, quantity: 1, sizeId: 'M', crustId: 'cheeseburst', toppingIds: [toppingId] },
    ],
    fulfilment: overrides.fulfilment ?? 'DELIVERY',
    addressId: address,
    slot: overrides.slot ?? nextSlotId(),
    couponCode: overrides.couponCode ?? null,
    paymentMethod: overrides.paymentMethod ?? 'UPI',
    pointsToRedeem: overrides.pointsToRedeem ?? 0,
    notes: null,
    idempotencyKey: overrides.idempotencyKey,
  };
  const response = await agent.post('/api/orders').send(body);
  return { response, body, item, address };
}
