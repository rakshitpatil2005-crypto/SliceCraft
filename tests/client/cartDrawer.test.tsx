// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import App from '@/App';
import Checkout from '@/pages/Checkout';
import { Layout } from '@/components/layout/Layout';
import { useCart } from '@/store/cart';
import { useUi } from '@/store/ui';

/**
 * Regression tests for the cart drawer covering the checkout page.
 *
 * The drawer is a portal on <body>. It used to be closed while the lazy checkout
 * route was suspending, and the exiting overlay outlived the Suspense swap: a
 * `z-[95]` blurred layer stayed on top of /checkout, so the address form could not be
 * used. These tests render the real App and assert the DOM is actually clean.
 */

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

const customer = {
  id: 'user-1',
  name: 'Aarav Sharma',
  email: 'customer@slicecraft.dev',
  role: 'CUSTOMER',
  loyaltyPoints: 240,
  phone: '9876543210',
};

const line = {
  key: 'line-1',
  itemId: 'item-1',
  slug: 'margherita-classica',
  name: 'Margherita Classica',
  image: '/images/pizza-margherita.svg',
  category: 'pizza',
  basePrice: 299,
  sizeId: 'medium',
  crustId: 'classic',
  toppingIds: [],
  toppingNames: [],
  halfId: null,
  halfName: null,
  quantity: 1,
  unitPrice: 299,
  unitTotal: 299,
} as never;

const totals = { subtotal: 299, delivery: 0, taxes: 0, discount: 0, pointsDiscount: 0, total: 299, pointsEarned: 14 };

const address = {
  id: 'addr-1',
  label: 'Home',
  name: 'Aarav Sharma',
  phone: '9876543210',
  house: '402, Sunrise Residency',
  street: '12th Main',
  area: 'Indiranagar',
  city: 'Bengaluru',
  pincode: '560038',
  landmark: 'Opposite metro',
  isDefault: true,
};

let fetchMock: ReturnType<typeof vi.fn>;

function installFetchMock() {
  let addresses: unknown[] = [];
  fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url.includes('/auth/me')) return json({ user: customer });
    if (url.includes('/addresses')) {
      if (method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}'));
        addresses = [{ ...address, ...body }];
        return json({ address: addresses[0] }, 201);
      }
      return json({ items: addresses });
    }
    if (url.includes('/slots')) return json({ items: [{ id: 'slot-1', day: 'Today', time: '7:00 PM' }] });
    if (url.includes('/payments')) return json({ mode: 'simulator' });
    if (url.includes('/quote')) return json({ totals });
    return json({ items: [] });
  });
  global.fetch = fetchMock as never;
}

function renderWithProviders(ui: React.ReactElement, route: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const overlayIsGone = () => {
  expect(screen.queryByRole('dialog', { name: /your cart/i })).toBeNull();
  expect(document.querySelector('.backdrop-blur-sm')).toBeNull();
  expect(document.body.style.overflow).toBe('');
};

beforeEach(() => {
  // jsdom ships neither observer; framer-motion's scroll reveals need them.
  class ObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = ObserverStub;
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = ObserverStub;
  window.scrollTo = (() => undefined) as never;
  Element.prototype.scrollIntoView = (() => undefined) as never;

  installFetchMock();
  useCart.setState({ lines: [line], lastAddedKey: null } as never);
  useUi.setState({ cartOpen: false });
  document.body.style.overflow = '';
});

afterEach(() => {
  cleanup();
  useUi.setState({ cartOpen: false });
  document.body.style.overflow = '';
});

describe('the cart drawer around checkout', () => {
  it('leaves no overlay, blur or scroll lock behind when it goes to checkout', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByRole('button', { name: /open cart/i })).toBeTruthy());

    useUi.setState({ cartOpen: true });
    expect(await screen.findByRole('dialog', { name: /your cart/i })).toBeTruthy();
    expect(document.body.style.overflow).toBe('hidden');

    // No manual close: the drawer's own CTA navigates to the lazy checkout route.
    await userEvent.click(screen.getByRole('button', { name: /go to checkout/i }));

    await waitFor(() => expect(screen.getByText(/order summary/i)).toBeTruthy());
    await waitFor(overlayIsGone);
  });

  it('closes the drawer whenever the route changes', async () => {
    function Page({ to }: { to: string }) {
      const navigate = useNavigate();
      return (
        <button type="button" onClick={() => navigate(to)}>
          go {to}
        </button>
      );
    }

    renderWithProviders(
      <Routes>
        <Route element={<Layout />}>
          <Route path="a" element={<Page to="/b" />} />
          <Route path="b" element={<div>page b</div>} />
        </Route>
      </Routes>,
      '/a',
    );

    useUi.setState({ cartOpen: true });
    expect(await screen.findByRole('dialog', { name: /your cart/i })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: /go \/b/i }));
    await waitFor(() => expect(screen.getByText(/page b/i)).toBeTruthy());
    await waitFor(overlayIsGone);
  });

  it('opens a usable address form and closes the drawer over it', async () => {
    renderWithProviders(
      <Routes>
        <Route element={<Layout />}>
          <Route path="checkout" element={<Checkout />} />
        </Route>
      </Routes>,
      '/checkout',
    );
    await waitFor(() => expect(screen.getByText(/order summary/i)).toBeTruthy());

    useUi.setState({ cartOpen: true });
    expect(await screen.findByRole('dialog', { name: /your cart/i })).toBeTruthy();

    // The first address CTA must win over the drawer and reveal the form.
    await userEvent.click(screen.getByTestId('add-first-address'));

    const form = await screen.findByTestId('address-form');
    expect(within(form).getByLabelText('Label')).toBeTruthy();
    expect(within(form).getByLabelText('Receiver name')).toBeTruthy();
    await waitFor(overlayIsGone);

    // Name and phone are pre-filled from the account: clear before typing.
    await userEvent.clear(within(form).getByLabelText('Receiver name'));
    await userEvent.type(within(form).getByLabelText('Receiver name'), 'Aarav Sharma');
    await userEvent.clear(within(form).getByLabelText('Phone'));
    await userEvent.type(within(form).getByLabelText('Phone'), '9876543210');
    await userEvent.type(within(form).getByLabelText('House / flat no.'), '402, Sunrise Residency');
    await userEvent.type(within(form).getByLabelText('Street'), '12th Main');
    await userEvent.type(within(form).getByLabelText('Area'), 'Indiranagar');
    await userEvent.type(within(form).getByLabelText('Pincode'), '560038');

    await userEvent.click(within(form).getByRole('button', { name: /save & use this address/i }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([url, init]) => String(url).includes('/addresses') && (init as RequestInit)?.method === 'POST')).toBe(true));
    // Saved, selected, and the form folded away again.
    await waitFor(() => expect(screen.queryByTestId('address-form')).toBeNull());
    const radios = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(radios.some((radio) => radio.checked)).toBe(true);
    expect(screen.getByText(/delivering to/i)).toBeTruthy();
  });
});
