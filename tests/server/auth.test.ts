import { beforeAll, describe, expect, it } from 'vitest';
import type { TestContext } from './helpers';
import { loginAs, setupTestApp } from './helpers';
import { DEMO_EMAILS, DEMO_PASSWORDS } from '@shared/demo';

let context: TestContext;

beforeAll(async () => {
  context = await setupTestApp();
});

describe('authentication', () => {
  it('reports the store and payment mode in /api/health', async () => {
    const response = await context.agent.get('/api/health').expect(200);
    expect(response.body.store).toBe('memory');
    expect(response.body.paymentsMode).toBe('simulator');
    expect(response.body.config.razorpay).toBe(false);
  });

  it('rejects a weak password with a field-level error', async () => {
    const response = await context.agent
      .post('/api/auth/register')
      .send({ name: 'Test User', email: 'weak@example.com', password: 'short' })
      .expect(422);
    expect(response.body.error.code).toBe('UNPROCESSABLE');
    expect(response.body.error.details[0].path).toBe('password');
  });

  it('registers, persists the session cookie and returns the user', async () => {
    const agent = context.agent;
    const response = await agent
      .post('/api/auth/register')
      .send({ name: 'New Customer', email: 'new@example.com', phone: '9876500000', password: 'Craft1234' })
      .expect(201);

    expect(response.body.user.role).toBe('CUSTOMER');
    expect(response.body.user.loyaltyPoints).toBe(0);
    expect(response.headers['set-cookie']?.[0]).toContain('HttpOnly');

    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user.email).toBe('new@example.com');
  });

  it('blocks duplicate registrations', async () => {
    const response = await context.agent
      .post('/api/auth/register')
      .send({ name: 'Copy Cat', email: 'new@example.com', password: 'Craft1234' })
      .expect(409);
    expect(response.body.error.message).toMatch(/already exists/i);
  });

  it('logs in a demo account and rejects a bad password', async () => {
    const bad = await context.agent
      .post('/api/auth/login')
      .send({ email: DEMO_EMAILS.customer, password: 'wrong-password' })
      .expect(401);
    expect(bad.body.error.message).toBe('Invalid email or password');

    const user = await loginAs(context.agent, 'customer');
    expect(user.role).toBe('CUSTOMER');
    expect(user.loyaltyPoints).toBe(240);
  });

  it('clears the session on logout', async () => {
    const agent = context.agent;
    await agent.post('/api/auth/logout').expect(200);
    const me = await agent.get('/api/auth/me').expect(200);
    expect(me.body.user).toBeNull();
  });

  it('exposes the loyalty ledger for the signed-in customer', async () => {
    const agent = context.agent;
    await agent.post('/api/auth/login').send({ email: DEMO_EMAILS.customer, password: DEMO_PASSWORDS.customer }).expect(200);
    const response = await agent.get('/api/auth/me/loyalty').expect(200);
    expect(response.body.points).toBe(240);
    expect(Array.isArray(response.body.entries)).toBe(true);
  });

  it('rate-limits repeated login attempts', async () => {
    const agent = context.agent;
    let limited = false;
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const response = await agent
        .post('/api/auth/login')
        .send({ email: `ghost${attempt}@example.com`, password: 'Nope12345' });
      if (response.status === 429) {
        limited = true;
        break;
      }
    }
    expect(limited).toBe(true);
  });
});
