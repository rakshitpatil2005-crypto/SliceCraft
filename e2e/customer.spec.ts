import { expect, test, type Page } from '@playwright/test';

const CUSTOMER = { email: 'customer@slicecraft.dev', password: 'Slice1234' };

async function signIn(page: Page, email = CUSTOMER.email, password = CUSTOMER.password) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

async function buildPizzaAndAddToCart(page: Page) {
  await page.goto('/menu');
  await page.getByTestId('menu-card-margherita-classica').getByRole('link').first().click();
  await expect(page).toHaveURL(/\/build\/margherita-classica/);
  await page.getByRole('button', { name: /add to cart/i }).first().click();
  await expect(page.getByText(/added to your cart|added to cart/i).first()).toBeVisible();
}

/** Fills the checkout address card. */
async function fillAddress(page: Page) {
  const label = page.getByLabel('Label');
  if (!(await label.isVisible().catch(() => false))) {
    await page.getByRole('button', { name: /add address|new address/i }).click();
  }
  await page.getByLabel('Receiver name').fill('Aarav Sharma');
  await page.getByLabel('Phone').fill('9876543210');
  await page.getByLabel('House / flat no.').fill('402, Sunrise Residency');
  await page.getByLabel('Street').fill('12th Main');
  await page.getByLabel('Area').fill('Indiranagar');
  await page.getByLabel('City').fill('Bengaluru');
  await page.getByLabel('Pincode').fill('560038');
  await page.getByLabel(/landmark/i).fill('Opposite metro');
}

test.describe('customer ordering journey', () => {
  test('browses the menu, builds a pizza and sees live server pricing', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /see the menu|order now/i }).first()).toBeVisible();

    await page.getByRole('link', { name: /menu/i }).first().click();
    await expect(page.getByTestId('menu-card-margherita-classica')).toBeVisible();

    // filter + search are server-driven
    await page.getByRole('button', { name: /^veg/i }).first().click();
    await page.getByPlaceholder(/search/i).fill('truffle');
    await expect(page.getByTestId('menu-card-truffle-mushroom')).toBeVisible();
    await page.getByPlaceholder(/search/i).fill('');

    await page.goto('/build/margherita-classica');
    await expect(page.getByRole('heading', { name: /margherita classica/i })).toBeVisible();
    // Size upgrades must re-price from the server quote
    const before = await page.getByTestId('builder-total').innerText();
    await page.getByRole('button', { name: /large/i }).first().click();
    await expect(page.getByTestId('builder-total')).not.toHaveText(before);
    await page.getByRole('button', { name: /add to cart/i }).first().click();
  });

  test('completes a cash-on-delivery order and opens the invoice', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await signIn(page);
    await buildPizzaAndAddToCart(page);

    await page.goto('/checkout');
    await expect(page.getByText(/checkout/i).first()).toBeVisible();

    await page.getByRole('button', { name: /delivery/i }).first().click();
    await fillAddress(page);
    await page.getByRole('button', { name: /save address|continue/i }).first().click();

    // earliest available slot
    await page.getByRole('button', { name: /\d{1,2}:\d{2}\s?(am|pm)/i }).first().click();
    await page.getByLabel(/cash on delivery/i).click().catch(() => undefined);
    await page.getByRole('button', { name: /place order/i }).first().click();

    await expect(page).toHaveURL(/\/confirmation/, { timeout: 30_000 });
    await expect(page.getByText(/order placed|order confirmed/i)).toBeVisible();
    await expect(page.getByText(/SC-[A-Z0-9]{6}/)).toBeVisible();

    await page.getByRole('link', { name: /invoice/i }).click();
    await expect(page.getByText(/invoice/i).first()).toBeVisible();
    await expect(page.getByText(/gst|tax/i).first()).toBeVisible();
  });

  test('pays with the simulator when Razorpay keys are absent, then tracks the order', async ({ page }) => {
    await signIn(page);
    await buildPizzaAndAddToCart(page);
    await page.goto('/checkout');
    await page.getByRole('button', { name: /delivery/i }).first().click();
    await fillAddress(page);
    await page.getByRole('button', { name: /save address|continue/i }).first().click();
    await page.getByRole('button', { name: /\d{1,2}:\d{2}\s?(am|pm)/i }).first().click();

    await page.getByRole('button', { name: /pay now|pay ₹/i }).first().click();
    await expect(page.getByText(/simulator|no live keys/i).first()).toBeVisible();
    await page.getByRole('button', { name: /simulate success/i }).click();

    await expect(page).toHaveURL(/\/confirmation/, { timeout: 30_000 });
    await expect(page.getByText(/paid/i).first()).toBeVisible();

    await page.goto('/orders');
    await expect(page.getByText(/SC-[A-Z0-9]{6}/).first()).toBeVisible();
    await page.goto('/track');
    await expect(page.getByRole('heading', { name: /where is my pizza/i })).toBeVisible();
  });

  test('applies a coupon and shows the discount from the server quote', async ({ page }) => {
    await signIn(page);
    await buildPizzaAndAddToCart(page);
    await page.goto('/checkout');
    await page.getByRole('button', { name: /delivery/i }).first().click();
    await fillAddress(page);
    await page.getByRole('button', { name: /save address|continue/i }).first().click();
    await page.getByRole('button', { name: /\d{1,2}:\d{2}\s?(am|pm)/i }).first().click();

    await page.getByLabel(/coupon/i).fill('SLICE20');
    await page.getByRole('button', { name: /apply/i }).first().click();
    await expect(page.getByText(/saved|applied/i).first()).toBeVisible();
    await expect(page.getByText(/coupon/i).first()).toBeVisible();
  });

  test('guards staff routes from customers', async ({ page }) => {
    await signIn(page);
    await page.goto('/admin');
    await expect(page).not.toHaveURL(/\/admin$/);
    await page.goto('/kitchen');
    await expect(page).not.toHaveURL(/\/kitchen$/);
  });

  test('keeps the cart across a reload', async ({ page }) => {
    await page.goto('/menu');
    await page.getByTestId('menu-card-cola-500ml').getByRole('button', { name: /^add$/i }).click();
    await page.reload();
    await page.getByRole('button', { name: /cart/i }).first().click();
    await expect(page.getByText(/cola/i).first()).toBeVisible();
  });
});
