#!/usr/bin/env node
/**
 * Serves the built Vercel function (`api/index.js`) with plain Node — no Vercel CLI,
 * no @vercel/node, no tsx — and exercises the paths a visitor needs:
 *
 *   GET  /api/health          → 200 { ok: true }
 *   GET  /api/menu            → 200 with items
 *   GET  /api/reviews         → 200
 *   GET  /api/auth/me         → 200 { user: null } while signed out
 *   POST /api/auth/register   → 201 + session cookie   (a visitor can sign up)
 *   GET  /api/auth/me         → 200 with that user      (the session works)
 *   POST /api/auth/login      → 200 for the same user   (sign in works)
 *   POST /api/addresses       → 201
 *   GET  /api/slots           → 200
 *   POST /api/orders          → 201                     (a visitor can order)
 *
 * Exits 1 with a readable reason on the first failure. Run by
 * tests/deploy/apiFunction.test.ts, and directly:
 *
 *   npm run build:api && node scripts/smoke-api.mjs
 */
import { createRequire } from 'node:module';
import http from 'node:http';
import path from 'node:path';

const require = createRequire(import.meta.url);
const FUNCTION_PATH = path.resolve('api/index.js');

const account = {
  name: 'Smoke Tester',
  email: `smoke-${Date.now()}@slicecraft.dev`,
  phone: '9876500001',
  password: 'SmokeTest123',
};

const fail = (message, extra) => {
  console.error(`smoke-api: ${message}`);
  if (extra !== undefined) console.error(typeof extra === 'string' ? extra : JSON.stringify(extra, null, 2));
  process.exit(1);
};

let handler;
try {
  handler = require(FUNCTION_PATH);
} catch (error) {
  fail(
    `could not load ${FUNCTION_PATH} with plain Node — this is the Vercel failure mode "Failed to load the ES module".`,
    error.message,
  );
}
if (typeof handler !== 'function' && typeof handler?.default !== 'function') {
  fail('the built function does not export a callable handler', Object.keys(handler ?? {}));
}
const invoke = typeof handler === 'function' ? handler : handler.default;

const server = http.createServer((req, res) => {
  Promise.resolve(invoke(req, res)).catch((error) => {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
    }
    res.end(JSON.stringify({ error: { code: 'SMOKE_FAILED', message: String(error?.message ?? error) } }));
  });
});

const listen = () =>
  new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });

const request = async (base, method, route, body, cookie) => {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    fail(`${method} ${route} returned non-JSON (${response.status}) — the client would show a parse error`, text.slice(0, 300));
  }
  const setCookie = response.headers.getSetCookie?.() ?? [];
  const session = setCookie.map((value) => value.split(';')[0]).find((value) => value.startsWith('slice_session='));
  return { status: response.status, body: json, cookie: session };
};

const expectStatus = (label, result, expected) => {
  if (result.status !== expected) fail(`${label}: expected HTTP ${expected}, got ${result.status}`, result.body);
  console.log(`  ✓ ${label} → ${result.status}`);
};

const port = await listen();
const base = `http://127.0.0.1:${port}`;
console.log(`smoke-api: serving api/index.js on ${base}`);

try {
  const health = await request(base, 'GET', '/api/health');
  expectStatus('GET /api/health', health, 200);
  if (health.body?.ok !== true) fail('health did not report ok:true', health.body);

  const menu = await request(base, 'GET', '/api/menu?pageSize=5');
  expectStatus('GET /api/menu', menu, 200);
  if (!Array.isArray(menu.body?.items) || menu.body.items.length === 0) {
    fail('the menu is empty — a visitor could not order anything (is the store seeded?)', menu.body);
  }

  expectStatus('GET /api/reviews', await request(base, 'GET', '/api/reviews'), 200);

  const anonymous = await request(base, 'GET', '/api/auth/me');
  expectStatus('GET /api/auth/me (signed out)', anonymous, 200);
  if (anonymous.body?.user !== null) fail('a signed-out /api/auth/me should return { user: null }', anonymous.body);

  const registered = await request(base, 'POST', '/api/auth/register', account);
  expectStatus('POST /api/auth/register', registered, 201);
  if (!registered.cookie) fail('register did not set a session cookie');

  const afterRegister = await request(base, 'GET', '/api/auth/me', undefined, registered.cookie);
  expectStatus('GET /api/auth/me (after signup)', afterRegister, 200);
  if (afterRegister.body?.user?.email !== account.email) fail('/api/auth/me did not return the new account', afterRegister.body);

  const login = await request(base, 'POST', '/api/auth/login', { email: account.email, password: account.password });
  expectStatus('POST /api/auth/login', login, 200);
  if (!login.cookie) fail('login did not set a session cookie');

  const address = await request(
    base,
    'POST',
    '/api/addresses',
    {
      label: 'Home',
      name: 'Smoke Tester',
      phone: '9876500001',
      house: '12',
      street: 'Test Street',
      area: 'Indiranagar',
      city: 'Bengaluru',
      pincode: '560038',
      landmark: 'Near the metro',
    },
    login.cookie,
  );
  expectStatus('POST /api/addresses', address, 201);

  const slots = await request(base, 'GET', '/api/slots', undefined, login.cookie);
  expectStatus('GET /api/slots', slots, 200);
  const slot = (slots.body?.items ?? []).find((candidate) => candidate.available);
  if (!slot) fail('no bookable slot was returned', slots.body);

  const pizza = menu.body.items.find((item) => item.category === 'pizza') ?? menu.body.items[0];
  const order = await request(
    base,
    'POST',
    '/api/orders',
    {
      items: [{ menuItemId: pizza.id, quantity: 1, sizeId: 'M', crustId: 'classic' }],
      fulfilment: 'PICKUP',
      addressId: null,
      slot: slot.id,
      paymentMethod: 'COD',
    },
    login.cookie,
  );
  expectStatus('POST /api/orders', order, 201);
  if (!order.body?.order?.code) fail('the created order has no code', order.body);
  console.log(`  ✓ order ${order.body.order.code} placed as ${account.email}`);
} finally {
  server.close();
}

console.log('smoke-api: OK — the Vercel artifact loads with plain Node, and signup, sign-in and ordering work.');
process.exit(0);
