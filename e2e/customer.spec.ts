import { expect, test, type Locator, type Page } from '@playwright/test';
import { storageStatePath } from './accounts';

/**
 * Clicks the first *visible* button matching `name`. The primary CTA is rendered
 * twice (sticky summary + panel) and the page may still be resolving a quote, so
 * poll for visibility instead of counting matches once.
 */
async function clickVisible(page: Page, name: RegExp) {
  const button: Locator = page.getByRole('button', { name }).and(page.locator(':visible')).first();
  await button.waitFor({ state: 'visible', timeout: 30_000 });
  await button.click();
}

async function addPizzaToCart(page: Page, slugs: string[] = ['margherita-classica']) {
  for (const slug of slugs) {
    await page.goto('/menu');
    const card = page.getByTestId(`menu-card-${slug}`);
    await expect(card).toBeVisible();
    await card.getByRole('button', { name: /customise/i }).click();
    await page.waitForURL(new RegExp(`/build/${slug}`));
    await expect(page.getByTestId('builder-total')).toBeVisible();
    await clickVisible(page, /add to cart/i);
    await expect(page.getByRole('button', { name: /open cart, [1-9]/i })).toBeVisible();
  }
}

async function reachCheckout(page: Page) {
  await page.goto('/checkout');
  await expect(page.getByText(/order summary/i)).toBeVisible();
}

async function chooseDeliveryAndAddress(page: Page) {
  await clickVisible(page, /^delivery/i);

  const noSavedAddress = await page
    .getByText(/no saved addresses yet/i)
    .isVisible()
    .catch(() => false);

  if (noSavedAddress) {
    await clickVisible(page, /add new|add your first address/i);
    await page.getByLabel('Label', { exact: true }).fill('Home');
    await page.getByLabel('Receiver name').fill('Aarav Sharma');
    await page.getByLabel('Phone').fill('9876543210');
    await page.getByLabel('House / flat no.').fill('402, Sunrise Residency');
    await page.getByLabel('Street').fill('12th Main');
    await page.getByLabel('Area').fill('Indiranagar');
    await page.getByLabel('City').fill('Bengaluru');
    await page.getByLabel('Pincode').fill('560038');
    await page.getByLabel(/landmark/i).fill('Opposite metro');
    await clickVisible(page, /save & use this address/i);
    await expect(page.getByText(/no saved addresses yet/i)).toBeHidden();
  }
}

test.use({ storageState: storageStatePath('customer') });

test.describe('customer ordering journey', () => {
  test('browses the menu, builds a pizza and sees server pricing', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /browse the menu/i }).first()).toBeVisible();

    await page.goto('/menu');
    await expect(page.getByTestId('menu-card-margherita-classica')).toBeVisible();
    await page.getByRole('textbox', { name: 'Search' }).fill('truffle');
    await expect(page.getByTestId('menu-card-truffle-mushroom')).toBeVisible();

    await page.goto('/build/margherita-classica');
    await expect(page.getByTestId('builder-total')).toBeVisible();
    const before = await page.getByTestId('builder-total').innerText();
    await page.getByRole('button', { name: /^large/i }).click();
    await expect(page.getByTestId('builder-total')).not.toHaveText(before);
  });

  test('places a cash-on-delivery order and opens the invoice', async ({ page }) => {
    await addPizzaToCart(page);
    await reachCheckout(page);
    await chooseDeliveryAndAddress(page);

    // the earliest slot is preselected from the server
    await expect(page.getByRole('button', { name: /\d{1,2}:\d{2}\s?(am|pm)/i }).first()).toHaveAttribute('aria-pressed', 'true');

    await clickVisible(page, /cash on delivery/i);
    await clickVisible(page, /^place order$/i);

    await page.waitForURL(/\/orders\/[^/]+\/confirmation/, { timeout: 30_000 });
    await expect(page.getByText(/order placed|order confirmed/i).first()).toBeVisible();
    await expect(page.getByText(/SC-[A-Z0-9]{6}/).first()).toBeVisible();

    await clickVisible(page, /view invoice/i);
    await expect(page.getByText(/tax invoice/i)).toBeVisible();
    await expect(page.getByText(/gst/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /print \/ save as pdf/i })).toBeVisible();
  });

  test('starts in the cart drawer and finishes a cash-on-delivery order without closing it', async ({ page }) => {
    await addPizzaToCart(page);

    // Open the cart from the header and use its own CTA — never the close button.
    await page.getByRole('button', { name: /open cart, [1-9]/i }).click();
    const drawer = page.getByRole('dialog', { name: /your cart/i });
    await expect(drawer).toBeVisible();
    await drawer.getByRole('button', { name: /go to checkout/i }).click();

    // The drawer, its blurred overlay and the body scroll lock must all be gone,
    // otherwise the address form underneath cannot be clicked.
    await page.waitForURL(/\/checkout/, { timeout: 30_000 });
    await expect(drawer).toBeHidden();
    await expect(page.locator('[role="dialog"][aria-label*="cart"]')).toHaveCount(0);
    await expect(page.locator('.backdrop-blur-sm')).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
    await expect(page.getByText(/order summary/i)).toBeVisible();

    // Requirement: the address CTAs open a usable form, on desktop and mobile.
    await clickVisible(page, /^delivery/i);
    await clickVisible(page, /^add new$|add your first address/i);
    const form = page.getByTestId('address-form');
    await expect(form).toBeVisible();
    await expect(form.getByLabel('Label')).toHaveValue('Home');

    const stamp = Date.now();
    await form.getByLabel('Label').fill('Home');
    await form.getByLabel('Receiver name').fill('Aarav Sharma');
    await form.getByLabel('Phone').fill('9876543210');
    await form.getByLabel('House / flat no.').fill(`402, Sunrise Residency ${stamp}`);
    await form.getByLabel('Street').fill('12th Main');
    await form.getByLabel('Area').fill('Indiranagar');
    await form.getByLabel('Pincode').fill('560038');
    await form.getByLabel(/landmark/i).fill('Opposite metro');
    await form.getByRole('button', { name: /save & use this address/i }).click();

    // Saved and selected: the form folds away and the address is the active one.
    await expect(page.getByTestId('address-form')).toBeHidden();
    await expect(page.getByText(/delivering to/i)).toBeVisible();
    await expect(page.getByRole('radio', { checked: true })).toBeVisible();

    await clickVisible(page, /cash on delivery/i);
    await clickVisible(page, /^place order$/i);

    await page.waitForURL(/\/orders\/[^/]+\/confirmation/, { timeout: 30_000 });
    await expect(page.getByText(/SC-[A-Z0-9]{6}/).first()).toBeVisible();
  });

  test('pays with the labelled simulator, then tracks the order', async ({ page }) => {
    await addPizzaToCart(page);
    await reachCheckout(page);
    await chooseDeliveryAndAddress(page);

    await clickVisible(page, /^pay ₹/i);

    const dialog = page.getByRole('dialog', { name: /payment simulator/i });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/simulator mode/i)).toBeVisible();
    await dialog.getByRole('button', { name: /simulate success/i }).click();

    await page.waitForURL(/\/orders\/[^/]+\/confirmation/, { timeout: 30_000 });
    await expect(page.getByText(/paid/i).first()).toBeVisible();

    await page.goto('/orders');
    await expect(page.getByText(/SC-[A-Z0-9]{6}/).first()).toBeVisible();

    await page.goto('/track');
    await expect(page.getByRole('heading', { name: /where is my pizza/i })).toBeVisible();
  });

  test('applies a coupon and shows the server-side discount', async ({ page }) => {
    // SLICE20 needs a ₹399 subtotal, so build two pizzas.
    await addPizzaToCart(page, ['margherita-classica', 'pepperoni-craft']);
    await reachCheckout(page);
    await chooseDeliveryAndAddress(page);

    await page.getByLabel('Coupon code').fill('SLICE20');
    await clickVisible(page, /^apply$/i);
    await expect(page.getByText(/SLICE20 applied/i)).toBeVisible();
  });

  test('shows customers a role guard instead of the staff consoles', async ({ page }) => {
    await page.goto('/kitchen');
    await expect(page.getByRole('heading', { name: /this board is for kitchen staff/i })).toBeVisible();

    await page.goto('/rider');
    await expect(page.getByRole('heading', { name: /this queue is for riders/i })).toBeVisible();

    await page.goto('/admin');
    await expect(page.getByText(/you need the admin role/i)).toBeVisible();
  });

  test('keeps the cart across a reload', async ({ page }) => {
    await page.goto('/menu');
    await page.getByRole('textbox', { name: 'Search' }).fill('cola');
    const card = page.getByTestId('menu-card-cola-500ml');
    await expect(card).toBeVisible();
    await card.getByRole('button', { name: /^add$/i }).click();
    await expect(page.getByRole('button', { name: /open cart, [1-9]/i })).toBeVisible();

    await page.reload();
    await page.getByRole('button', { name: /open cart/i }).click();
    const drawer = page.getByRole('dialog', { name: /your cart/i });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText(/cola 500ml/i).first()).toBeVisible();
  });
});

test.describe('signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('signs in through the form and lands on the menu', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /sign in to slicecraft/i })).toBeVisible();
    // The footer has a mailto link named "Email", so target the textbox role.
    await page.getByRole('textbox', { name: 'Email' }).fill('customer@slicecraft.dev');
    await page.getByLabel('Password').fill('Slice1234');
    await clickVisible(page, /^sign in$/i);
    await page.waitForURL(/\/menu/, { timeout: 20_000 });
    await expect(page.getByText(/welcome back/i).first()).toBeVisible();
  });

  test('a brand-new visitor can sign up and place an order', async ({ page }) => {
    const email = `visitor-${Date.now()}@example.com`;

    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: /create your account/i })).toBeVisible();
    await page.getByLabel('Full name').fill('Nina Visitor');
    // the footer mailto link is also named "Email", so ask for the textbox role
    await page.getByRole('textbox', { name: 'Email' }).fill(email);
    await page.getByLabel(/phone/i).fill('9812345600');
    await page.getByLabel('Password').fill('Visitor2026');
    await clickVisible(page, /^create account$/i);

    // signing up signs you in and drops you on the menu
    await page.waitForURL(/\/menu/, { timeout: 20_000 });
    await expect(page.getByRole('button', { name: /open cart/i })).toBeVisible();

    await addPizzaToCart(page);
    await reachCheckout(page);
    await chooseDeliveryAndAddress(page);
    await clickVisible(page, /cash on delivery/i);
    await clickVisible(page, /^place order$/i);

    await page.waitForURL(/\/orders\/[^/]+\/confirmation/, { timeout: 30_000 });
    await expect(page.getByText(/SC-[A-Z0-9]{6}/).first()).toBeVisible();
  });
});
