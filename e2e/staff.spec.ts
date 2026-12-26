import { expect, test, type Page } from '@playwright/test';

const ACCOUNTS = {
  kitchen: { email: 'kitchen@slicecraft.dev', password: 'Kitchen1234' },
  rider: { email: 'rider@slicecraft.dev', password: 'Rider1234' },
  admin: { email: 'admin@slicecraft.dev', password: 'Admin1234' },
  customer: { email: 'customer@slicecraft.dev', password: 'Slice1234' },
};

async function signIn(page: Page, account: { email: string; password: string }) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Places a COD order through the API so the kitchen board has work to do. */
async function seedOrder(page: Page) {
  return page.evaluate(async () => {
    const headers = { 'Content-Type': 'application/json' };
    const me = await fetch('/api/auth/me', { headers }).then((r) => r.json());
    if (!me.user) throw new Error('not signed in');
    const menu = await fetch('/api/menu?pageSize=48').then((r) => r.json());
    const pizza = menu.items.find((item: { slug: string }) => item.slug === 'pepperoni-craft');
    const slots = await fetch('/api/slots').then((r) => r.json());
    const slot = slots.items.find((candidate: { available: boolean }) => candidate.available);
    let addresses = await fetch('/api/addresses').then((r) => r.json());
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
      addresses = await fetch('/api/addresses').then((r) => r.json());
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

test('kitchen moves an order through the board', async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  const order = await seedOrder(page);
  await page.context().clearCookies();

  await signIn(page, ACCOUNTS.kitchen);
  await page.goto('/kitchen');
  await expect(page.getByText(order.code).first()).toBeVisible();

  await page.getByTestId(`order-${order.id}`).getByRole('button', { name: /accept|confirm/i }).click();
  await expect(page.getByTestId(`order-${order.id}`)).toContainText(/confirmed/i);

  await page.getByTestId(`order-${order.id}`).getByRole('button', { name: /start cooking|preparing/i }).click();
  await expect(page.getByTestId(`order-${order.id}`)).toContainText(/preparing/i);

  await page.getByTestId(`order-${order.id}`).getByRole('button', { name: /mark ready|ready/i }).click();
  await expect(page.getByTestId(`order-${order.id}`)).toContainText(/ready/i);
});

test('rider claims an order and completes it with the delivery PIN', async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  const order = await seedOrder(page);
  await page.context().clearCookies();

  await signIn(page, ACCOUNTS.kitchen);
  await page.goto('/kitchen');
  for (const label of [/accept|confirm/i, /start cooking|preparing/i, /mark ready|ready/i]) {
    await page.getByTestId(`order-${order.id}`).getByRole('button', { name: label }).click();
  }
  await page.context().clearCookies();

  await signIn(page, ACCOUNTS.rider);
  await page.goto('/rider');
  await page.getByTestId(`order-${order.id}`).getByRole('button', { name: /accept delivery|claim/i }).click();
  await expect(page.getByTestId(`order-${order.id}`).getByText(/out for delivery|on the way/i)).toBeVisible();

  // the rider never sees the PIN — the customer reads it out
  await expect(page.getByTestId(`order-${order.id}`)).not.toContainText(order.deliveryPin);

  const card = page.getByTestId(`order-${order.id}`);
  await card.getByLabel(/customer pin/i).fill('0000');
  await card.getByRole('button', { name: /confirm delivery/i }).click();
  await expect(page.getByText(/wrong pin|incorrect|does not match/i).first()).toBeVisible();

  await card.getByLabel(/customer pin/i).fill(order.deliveryPin);
  await card.getByRole('button', { name: /confirm delivery/i }).click();
  await expect(page.getByText(/delivered/i).first()).toBeVisible();
});

test('admin console renders analytics and can pause a coupon', async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: /admin|dashboard|operations/i }).first()).toBeVisible();
  await expect(page.getByText(/revenue|orders/i).first()).toBeVisible();

  await page.getByRole('button', { name: /coupons/i }).click();
  const row = page.getByTestId('coupon-SLICE20');
  await expect(row).toBeVisible();
  const toggle = row.getByLabel(/toggle slice20/i);
  const wasActive = await toggle.isChecked();
  await toggle.click();
  await expect(toggle).toBeChecked({ checked: !wasActive });
});
