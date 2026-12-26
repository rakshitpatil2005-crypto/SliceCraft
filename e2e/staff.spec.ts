import { expect, test, type Locator, type Page } from '@playwright/test';

const ACCOUNTS = {
  kitchen: { email: 'kitchen@slicecraft.dev', password: 'Kitchen1234' },
  rider: { email: 'rider@slicecraft.dev', password: 'Rider1234' },
  admin: { email: 'admin@slicecraft.dev', password: 'Admin1234' },
  customer: { email: 'customer@slicecraft.dev', password: 'Slice1234' },
};

async function clickVisible(page: Page, name: RegExp) {
  const buttons = page.getByRole('button', { name });
  const count = await buttons.count();
  for (let index = 0; index < count; index += 1) {
    const button: Locator = buttons.nth(index);
    if (await button.isVisible()) {
      await button.click();
      return;
    }
  }
  throw new Error(`No visible button matching ${name}`);
}

async function signIn(page: Page, account: { email: string; password: string }) {
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await clickVisible(page, /^sign in$/i);
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 20_000 });
}

/** Places a COD delivery order through the API of the signed-in customer. */
async function seedOrder(page: Page) {
  return page.evaluate(async () => {
    const headers = { 'Content-Type': 'application/json' };
    const me = await fetch('/api/auth/me', { headers }).then((response) => response.json());
    if (!me.user) throw new Error('not signed in');

    const menu = await fetch('/api/menu?pageSize=48').then((response) => response.json());
    const pizza = menu.items.find((item: { slug: string }) => item.slug === 'pepperoni-craft');
    const slots = await fetch('/api/slots').then((response) => response.json());
    const slot = slots.items.find((candidate: { available: boolean }) => candidate.available);

    let addresses = await fetch('/api/addresses').then((response) => response.json());
    if (!addresses.items.length) {
      await fetch('/api/addresses', {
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
      addresses = await fetch('/api/addresses').then((response) => response.json());
    }

    const response = await fetch('/api/orders', {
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

test('kitchen moves an order from new to ready', async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  const order = await seedOrder(page);
  await page.context().clearCookies();

  await signIn(page, ACCOUNTS.kitchen);
  await page.goto('/kitchen');
  await expect(page.getByRole('heading', { name: /tonight.s service/i })).toBeVisible();

  const card = page.getByTestId(`order-${order.id}`);
  await expect(card).toBeVisible();

  await card.getByRole('button', { name: /^accept$/i }).click();
  await card.getByRole('button', { name: /start preparing/i }).click();
  await card.getByRole('button', { name: /mark ready/i }).click();

  // once ready the kitchen has nothing left to do for a delivery order
  await expect(card.getByRole('button', { name: /mark ready/i })).toHaveCount(0);
});

test('rider claims a ready order and completes it with the customer PIN', async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  const order = await seedOrder(page);
  await page.context().clearCookies();

  await signIn(page, ACCOUNTS.kitchen);
  await page.goto('/kitchen');
  const kitchenCard = page.getByTestId(`order-${order.id}`);
  await kitchenCard.getByRole('button', { name: /^accept$/i }).click();
  await kitchenCard.getByRole('button', { name: /start preparing/i }).click();
  await kitchenCard.getByRole('button', { name: /mark ready/i }).click();
  await page.context().clearCookies();

  await signIn(page, ACCOUNTS.rider);
  await page.goto('/rider');
  const readyCard = page.getByTestId(`order-${order.id}`);
  await expect(readyCard).toBeVisible();
  await expect(readyCard).not.toContainText(order.deliveryPin);

  await readyCard.getByRole('button', { name: /claim & start delivery/i }).click();

  const deliveryCard = page.getByTestId(`order-${order.id}`);
  await expect(deliveryCard.getByLabel(/customer pin/i)).toBeVisible();

  await deliveryCard.getByLabel(/customer pin/i).fill('0000');
  await deliveryCard.getByRole('button', { name: /confirm delivery/i }).click();
  await expect(page.getByText(/that pin does not match this order/i)).toBeVisible();

  await deliveryCard.getByLabel(/customer pin/i).fill(order.deliveryPin);
  await deliveryCard.getByRole('button', { name: /confirm delivery/i }).click();
  await expect(page.getByText(/delivery confirmed/i).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId(`order-${order.id}`)).toHaveCount(0, { timeout: 20_000 });
});

test('admin console renders analytics and can pause a coupon', async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto('/admin');

  await expect(page.getByRole('heading', { name: /slicecraft control room/i })).toBeVisible();
  await expect(page.getByText(/revenue/i).first()).toBeVisible();

  await clickVisible(page, /^coupons$/i);
  const row = page.getByTestId('coupon-SLICE20');
  await expect(row).toBeVisible();

  const toggle = row.getByLabel(/toggle slice20/i);
  const wasActive = await toggle.isChecked();
  await toggle.click();
  await expect(toggle).toBeChecked({ checked: !wasActive });
});
