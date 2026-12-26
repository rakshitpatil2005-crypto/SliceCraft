import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { storageStatePath, type DemoRole } from './accounts';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:5173';

async function clickVisible(page: Page, name: RegExp) {
  const button: Locator = page.getByRole('button', { name }).and(page.locator(':visible')).first();
  await button.waitFor({ state: 'visible', timeout: 30_000 });
  await button.click();
}

/** A clean browser context already signed in as `role` (cookie from the setup project). */
async function rolePage(browser: Browser, role: DemoRole) {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    storageState: storageStatePath(role),
    reducedMotion: 'reduce',
    viewport: { width: 1366, height: 900 },
  });
  return { context, page: await context.newPage() };
}

/** Places a COD delivery order as the customer and returns its code and delivery PIN. */
async function seedOrder(customerPage: Page) {
  // relative fetch() only resolves once the page has a document URL
  await customerPage.goto('/menu');
  return customerPage.evaluate(async () => {
    const origin = location.origin;
    const url = (path: string) => `${origin}${path}`;
    const headers = { 'Content-Type': 'application/json' };
    const menu = await fetch(url('/api/menu?pageSize=48'), { headers }).then((response) => response.json());
    const pizza = menu.items.find((item: { slug: string }) => item.slug === 'pepperoni-craft');
    const slots = await fetch(url('/api/slots'), { headers }).then((response) => response.json());
    const slot = slots.items.find((candidate: { available: boolean }) => candidate.available);

    let addresses = await fetch(url('/api/addresses'), { headers }).then((response) => response.json());
    if (!addresses.items.length) {
      await fetch(url('/api/addresses'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          label: 'Home',
          name: 'Aarav Sharma',
          phone: '9876543210',
          house: '402',
          street: '12th Main',
          area: 'Indiranagar',
          city: 'Bengaluru',
          pincode: '560038',
          landmark: 'Metro',
        }),
      });
      addresses = await fetch(url('/api/addresses'), { headers }).then((response) => response.json());
    }

    const response = await fetch(url('/api/orders'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        items: [{ menuItemId: pizza.id, quantity: 1, sizeId: 'M', crustId: 'classic' }],
        fulfilment: 'DELIVERY',
        addressId: addresses.items[0].id,
        slot: slot.id,
        paymentMethod: 'COD',
      }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body?.error?.message ?? 'order failed');
    return body.order as { id: string; code: string; deliveryPin: string };
  });
}

test('kitchen moves an order from new to ready', async ({ browser }) => {
  const customer = await rolePage(browser, 'customer');
  const order = await seedOrder(customer.page);
  await customer.context.close();

  const kitchen = await rolePage(browser, 'kitchen');
  await kitchen.page.goto('/kitchen');
  await expect(kitchen.page.getByRole('heading', { name: /tonight.s service/i })).toBeVisible();

  const card = kitchen.page.getByTestId(`order-${order.id}`);
  await expect(card).toBeVisible();

  await card.getByRole('button', { name: /^accept$/i }).click();
  await card.getByRole('button', { name: /start preparing/i }).click();
  await card.getByRole('button', { name: /mark ready/i }).click();

  // a delivery order needs no further kitchen action once it is ready
  await expect(card.getByRole('button', { name: /mark ready/i })).toHaveCount(0);
  await kitchen.context.close();
});

test('rider claims a ready order and completes it with the customer PIN', async ({ browser }) => {
  const customer = await rolePage(browser, 'customer');
  const order = await seedOrder(customer.page);
  await customer.context.close();

  const kitchen = await rolePage(browser, 'kitchen');
  await kitchen.page.goto('/kitchen');
  const kitchenCard = kitchen.page.getByTestId(`order-${order.id}`);
  await expect(kitchenCard).toBeVisible();
  await kitchenCard.getByRole('button', { name: /^accept$/i }).click();
  await kitchenCard.getByRole('button', { name: /start preparing/i }).click();
  await kitchenCard.getByRole('button', { name: /mark ready/i }).click();
  await kitchen.context.close();

  const rider = await rolePage(browser, 'rider');
  await rider.page.goto('/rider');
  const readyCard = rider.page.getByTestId(`order-${order.id}`);
  await expect(readyCard).toBeVisible();
  // the PIN belongs to the customer at the door — the rider UI must not print it
  await expect(readyCard).not.toContainText(order.deliveryPin);

  await readyCard.getByRole('button', { name: /claim & start delivery/i }).click();

  const deliveryCard = rider.page.getByTestId(`order-${order.id}`);
  await expect(deliveryCard.getByLabel(/customer pin/i)).toBeVisible();

  await deliveryCard.getByLabel(/customer pin/i).fill('0000');
  await deliveryCard.getByRole('button', { name: /confirm delivery/i }).click();
  await expect(rider.page.getByText(/that pin does not match this order/i)).toBeVisible();

  await deliveryCard.getByLabel(/customer pin/i).fill(order.deliveryPin);
  await deliveryCard.getByRole('button', { name: /confirm delivery/i }).click();
  await expect(rider.page.getByText(/delivery confirmed/i).first()).toBeVisible({ timeout: 20_000 });
  await expect(rider.page.getByTestId(`order-${order.id}`)).toHaveCount(0, { timeout: 20_000 });
  await rider.context.close();
});

test('admin console renders analytics and can pause a coupon', async ({ browser }) => {
  const admin = await rolePage(browser, 'admin');
  await admin.page.goto('/admin');

  await expect(admin.page.getByRole('heading', { name: /slicecraft control room/i })).toBeVisible();
  await expect(admin.page.getByText(/revenue/i).first()).toBeVisible();

  await clickVisible(admin.page, /^coupons$/i);
  const row = admin.page.getByTestId('coupon-SLICE20');
  await expect(row).toBeVisible();

  const toggle = row.getByRole('switch', { name: /toggle slice20/i });
  const wasActive = (await toggle.getAttribute('aria-checked')) === 'true';
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', String(!wasActive));
  await admin.context.close();
});
