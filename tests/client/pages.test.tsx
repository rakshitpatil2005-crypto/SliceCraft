// @vitest-environment jsdom
/**
 * Renders every screen with a mocked API. This is the guard that catches
 * runtime crashes, bad imports and invalid hook usage without a browser.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactElement } from 'react';
import type { AdminStats, Address, MenuItem, OrderDTO, PriceTotals, PublicUser, Topping } from '@shared/types';
import { useCart } from '@/store/cart';
import type { QuoteResponse } from '@/lib/query';

import Home from '@/pages/Home';
import Menu from '@/pages/Menu';
import PizzaBuilder from '@/pages/PizzaBuilder';
import Checkout from '@/pages/Checkout';
import Confirmation from '@/pages/Confirmation';
import Track from '@/pages/Track';
import Orders from '@/pages/Orders';
import Favorites from '@/pages/Favorites';
import Signup from '@/pages/Signup';
import Kitchen from '@/pages/Kitchen';
import Rider from '@/pages/Rider';
import Admin from '@/pages/Admin';

const now = new Date().toISOString();

const menuItem: MenuItem = {
  id: 'item-1',
  slug: 'margherita-classica',
  name: 'Margherita Classica',
  description: 'San Marzano tomato, fior di latte, basil.',
  category: 'pizza',
  image: '/images/pizza-margherita.svg',
  accent: '#D9452B',
  basePrice: 249,
  veg: true,
  spicy: 0,
  calories: 820,
  tags: ['bestseller'],
  rating: 4.8,
  ratingCount: 412,
  stock: 40,
  available: true,
};

const topping: Topping = {
  id: 'top-1',
  name: 'Extra Mozzarella',
  price: 69,
  type: 'cheese',
  stock: 200,
  available: true,
};

const address: Address = {
  id: 'addr-1',
  label: 'Home',
  name: 'Aarav Sharma',
  phone: '9876543210',
  house: '402',
  street: '12th Main',
  area: 'Indiranagar',
  city: 'Bengaluru',
  pincode: '560038',
  landmark: 'Metro',
};

const order: OrderDTO = {
  id: 'order-1',
  code: 'SC-8KP2QX',
  status: 'OUT_FOR_DELIVERY',
  fulfilment: 'DELIVERY',
  slot: '2026-03-10T13:00',
  slotLabel: 'Today · 1:00 PM',
  address,
  items: [
    {
      id: 'oi-1',
      menuItemId: 'item-1',
      name: 'Margherita Classica',
      quantity: 2,
      unitPrice: 249,
      lineTotal: 498,
      sizeId: 'M',
      crustId: 'classic',
      halfName: null,
      halfOfItemId: null,
      toppings: [],
      image: menuItem.image,
      category: 'pizza',
      note: null,
    },
  ],
  subtotal: 498,
  discount: 0,
  tax: 25,
  deliveryFee: 0,
  total: 523,
  pointsRedeemed: 0,
  pointsEarned: 52,
  couponCode: 'SLICE20',
  paymentMethod: 'UPI',
  paymentStatus: 'PAID',
  paymentRef: 'sim_123',
  rating: null,
  review: null,
  riderName: 'Rahul Kumar',
  etaMinutes: 32,
  deliveryPin: '4021',
  createdAt: now,
  events: [
    { status: 'PLACED', at: now, actorRole: 'CUSTOMER', note: 'Order placed' },
    { status: 'CONFIRMED', at: now, actorRole: 'KITCHEN', note: 'Kitchen accepted' },
    { status: 'PREPARING', at: now, actorRole: 'KITCHEN', note: 'In the oven' },
    { status: 'READY', at: now, actorRole: 'KITCHEN', note: 'Boxed up' },
    { status: 'OUT_FOR_DELIVERY', at: now, actorRole: 'RIDER', note: 'Rahul is on the way' },
  ],
  customer: { id: 'user-1', name: 'Aarav Sharma', email: 'customer@slicecraft.dev', phone: '9876543210' },
};

const orderWith = (status: OrderDTO['status']): OrderDTO => ({ ...order, status });

const quoteLine: QuoteResponse['lines'][number] = {
  key: 'line-1',
  menuItemId: 'item-1',
  name: 'Margherita Classica',
  category: 'pizza',
  image: menuItem.image,
  quantity: 2,
  sizeId: 'M',
  crustId: 'classic',
  halfName: null,
  halfOfItemId: null,
  toppingNames: [],
  toppings: [],
  unitPrice: 249,
  lineTotal: 498,
  note: null,
};

const totals: PriceTotals = {
  subtotal: 498,
  couponDiscount: 0,
  pointsDiscount: 0,
  discount: 0,
  taxable: 498,
  tax: 25,
  deliveryFee: 0,
  total: 523,
  pointsRedeemed: 0,
  pointsEarned: 52,
  freeDeliveryGap: 0,
};

const adminStats: AdminStats = {
  range: '30d',
  revenue: 48210,
  orders: 132,
  averageOrderValue: 365,
  cancelled: 4,
  statusBreakdown: [
    { status: 'DELIVERED', count: 100 },
    { status: 'PLACED', count: 12 },
  ],
  revenueByDay: Array.from({ length: 7 }, (_, index) => ({
    day: `2026-03-0${index + 1}`,
    revenue: 4000 + index * 300,
    orders: 12 + index,
  })),
  topItems: [{ name: 'Margherita Classica', quantity: 44, revenue: 10956 }],
  newUsers: 18,
};

const user: PublicUser = {
  id: 'user-1',
  name: 'Aarav Sharma',
  email: 'customer@slicecraft.dev',
  phone: '9876543210',
  role: 'CUSTOMER',
  loyaltyPoints: 240,
  createdAt: now,
};

const paginated = <T,>(items: T[]) => ({ items, total: items.length, page: 1, pageSize: 20, totalPages: 1 });

let currentRole: PublicUser['role'] = 'CUSTOMER';

const ROUTES: Record<string, unknown> = {
  '/auth/me': { user: { ...user, role: 'CUSTOMER' } },
  '/api/orders/order-1/track': { order, live: true, polledAt: now },
  '/api/menu/recommended': { items: [menuItem], reason: 'Your most loved pizza' },
  '/api/menu/margherita-classica': { item: menuItem, related: [menuItem] },
  '/api/menu': {
    ...paginated([menuItem, { ...menuItem, id: 'item-2', slug: 'cola-500ml', name: 'Cola 500ml', category: 'drinks', basePrice: 79 }]),
    categories: [
      { id: 'pizza', label: 'Pizza', count: 10 },
      { id: 'drinks', label: 'Drinks', count: 4 },
    ],
  },
  '/api/toppings': paginated([topping]),
  '/api/slots': {
    items: [{ id: '2026-03-10T13:00', day: '2026-03-10', time: '1:00 PM', available: true }],
  },
  '/api/addresses': paginated([address]),
  '/api/favorites': { items: ['item-1'] },
  '/api/orders/quote': {
    lines: [quoteLine],
    totals,
    coupon: { code: 'SLICE20', description: '20% off', type: 'PERCENT', value: 20 },
    couponError: null,
  } satisfies QuoteResponse,
  '/api/orders/order-1': { order },
  '/api/orders': paginated([order]),
  '/api/payments/config': { mode: 'simulator', keyId: null, currency: 'INR', message: 'Simulator active' },
  '/api/reviews': { items: [{ id: 'r1', stars: 5, comment: 'Best crust in town', user: 'Priya', itemName: 'Margherita', createdAt: now }] },
  '/api/staff/orders': paginated([orderWith('PLACED')]),
  '/api/admin/stats': {
    stats: adminStats,
    reviews: [{ orderId: 'order-1', stars: 5, comment: 'Best crust in town', customerName: 'Aarav' }],
    stockLedger: [{ id: 'l1', reason: 'order', delta: -5 }],
  },
  '/api/admin/menu': paginated([menuItem]),
  '/api/admin/toppings': paginated([topping]),
  '/api/admin/coupons': paginated([
    { code: 'SLICE20', description: '20% off', type: 'PERCENT', value: 20, minSubtotal: 399, maxDiscount: 150, active: true, usedCount: 4, usageLimit: 0, expiresAt: null },
  ]),
  '/api/admin/users': paginated([{ ...user, orderCount: 3 }]),
  '/api/admin/orders': paginated([order]),
  '/api/admin/payments/attention': paginated([]),
  '/api/admin/stock/ledger': paginated([{ id: 'l1', toppingName: 'Extra Mozzarella', delta: -5, reason: 'order', createdAt: now }]),
};

function mockFetch() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = String(typeof input === 'string' ? input : (input as Request).url);
    const path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    let body = ROUTES[path] ?? ROUTES[path.replace(/^\/api/, '')];
    if (path === '/api/auth/me' || path === '/auth/me') body = { user: { ...user, role: currentRole } };
    return Promise.resolve(
      new Response(JSON.stringify(body ?? {}), { status: body ? 200 : 200, headers: { 'Content-Type': 'application/json' } }),
    );
  });
}

function renderPage(ui: ReactElement, path: string, pattern: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={pattern} element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // Scroll-reveal animations need IntersectionObserver, which jsdom omits.
  // jsdom ships neither observer; framer-motion (reveal) and Recharts need them.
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
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
  window.localStorage.clear();
  mockFetch();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('every screen renders against the API contract', () => {
  it('Home', async () => {
    renderPage(<Home />, '/', '/');
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText(/margherita classica/i).length).toBeGreaterThan(0));
  });

  it('Menu', async () => {
    renderPage(<Menu />, '/menu', '/menu');
    expect(await screen.findByTestId('menu-card-margherita-classica')).toBeTruthy();
  });

  it('PizzaBuilder', async () => {
    renderPage(<PizzaBuilder />, '/build/margherita-classica', '/build/:slug');
    expect((await screen.findAllByRole('heading', { name: /margherita classica/i })).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.getByTestId('builder-total')).toBeTruthy());
  });

  it('Checkout', async () => {
    useCart.getState().addLine({
      menuItemId: 'item-1',
      slug: 'margherita-classica',
      name: 'Margherita Classica',
      image: menuItem.image,
      category: 'pizza',
      basePrice: 249,
      quantity: 2,
      sizeId: 'M',
      crustId: 'classic',
      halfOfItemId: null,
      halfName: null,
      halfBasePrice: null,
      toppingIds: [],
      toppingNames: [],
      toppingPrice: 0,
      note: null,
    });
    renderPage(<Checkout />, '/checkout', '/checkout');
    expect((await screen.findAllByText(/checkout/i)).length).toBeGreaterThan(0);
    expect((await screen.findAllByText(/₹523/)).length).toBeGreaterThan(0);
  });

  it('Confirmation', async () => {
    if (process.env.DEBUG_PAGES) {
      const original = console.error;
      console.error = (...args: unknown[]) => original('PAGE_ERROR', ...args.slice(0, 2));
    }
    renderPage(<Confirmation />, '/confirmation/order-1', '/confirmation/:id');
    expect((await screen.findAllByText(/order confirmed|order placed/i)).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('SC-8KP2QX')).length).toBeGreaterThan(0);
    expect(await screen.findByText(/4021/)).toBeTruthy();
  });

  it('Track (live order)', async () => {
    renderPage(<Track />, '/track/order-1', '/track/:id');
    expect((await screen.findAllByText(/SC-8KP2QX/)).length).toBeGreaterThan(0);
    expect(await screen.findByText(/live · refreshing/i)).toBeTruthy();
  });

  it('Orders (history)', async () => {
    renderPage(<Orders />, '/orders', '/orders');
    expect(await screen.findByText('SC-8KP2QX')).toBeTruthy();
  });

  it('Favorites', async () => {
    renderPage(<Favorites />, '/favorites', '/favorites');
    await waitFor(() => expect(screen.getByText(/margherita classica/i)).toBeTruthy());
  });

  it('Signup', async () => {
    renderPage(<Signup />, '/signup', '/signup');
    expect(await screen.findByRole('button', { name: /create account/i })).toBeTruthy();
  });

  it('Kitchen', async () => {
    currentRole = 'KITCHEN';
    renderPage(<Kitchen />, '/kitchen', '/kitchen');
    expect(await screen.findByTestId('order-order-1')).toBeTruthy();
    expect(await screen.findByRole('button', { name: /accept/i })).toBeTruthy();
    currentRole = 'CUSTOMER';
  });

  it('Rider', async () => {
    currentRole = 'RIDER';
    ROUTES['/api/staff/orders'] = paginated([orderWith('READY')]);
    renderPage(<Rider />, '/rider', '/rider');
    expect((await screen.findAllByText(/SC-8KP2QX/)).length).toBeGreaterThan(0);
    expect(await screen.findByRole('button', { name: /start delivery|claim|accept/i })).toBeTruthy();
    ROUTES['/api/staff/orders'] = paginated([orderWith('PLACED')]);
    currentRole = 'CUSTOMER';
  });

  it('Admin', async () => {
    currentRole = 'ADMIN';
    renderPage(<Admin />, '/admin', '/admin');
    expect((await screen.findAllByText(/48,210/)).length).toBeGreaterThan(0);
    expect(await screen.findByText(/revenue by day/i)).toBeTruthy();
    currentRole = 'CUSTOMER';
  });
});
