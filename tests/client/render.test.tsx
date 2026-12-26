// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';
import { MenuCard } from '@/components/menu/MenuCard';
import Login from '@/pages/Login';
import NotFound from '@/pages/NotFound';
import Track from '@/pages/Track';
import { useCart } from '@/store/cart';
import { useUi } from '@/store/ui';
import type { MenuItem } from '@shared/types';

const pepperoni = {
  id: 'item-1',
  slug: 'pepperoni-craft',
  name: 'Pepperoni Craft',
  description: 'Cured pepperoni, mozzarella, oregano.',
  category: 'pizza',
  image: '/images/pizza-pepperoni.svg',
  accent: '#B23A2E',
  basePrice: 349,
  veg: false,
  spicy: 1,
  calories: 980,
  tags: ['bestseller'],
  rating: 4.8,
  ratingCount: 120,
  stock: 25,
  available: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
} as MenuItem;

const cola = {
  ...pepperoni,
  id: 'item-2',
  slug: 'cola-500ml',
  name: 'Cola 500ml',
  category: 'drinks' as const,
  basePrice: 79,
  tags: [],
  spicy: 0,
} as MenuItem;

function renderWithProviders(ui: ReactElement, route = '/') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const jsonResponse = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

beforeEach(() => {
  // jsdom lacks matchMedia; framer-motion and the theme store both read it.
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
  (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  };
  useCart.setState({ lines: [], lastAddedKey: null });
  useUi.setState({ cartOpen: false, cartPulse: 0 });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('MenuCard', () => {
  it('renders the pizza, price and rating', () => {
    renderWithProviders(<MenuCard item={pepperoni} />);
    expect(screen.getByRole('heading', { name: /pepperoni craft/i })).toBeTruthy();
    expect(screen.getByText('₹349')).toBeTruthy();
    expect(screen.getByText(/4\.8/)).toBeTruthy();
    expect(screen.getByText(/bestseller/i)).toBeTruthy();
  });

  it('sends pizzas to the builder rather than straight to the cart', () => {
    renderWithProviders(<MenuCard item={pepperoni} />);
    expect(screen.getByRole('button', { name: /customise/i })).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /pepperoni craft/i })[0].getAttribute('href')).toBe('/build/pepperoni-craft');
    expect(useCart.getState().lines).toHaveLength(0);
  });

  it('adds drinks to the cart and pulses the cart button', async () => {
    renderWithProviders(<MenuCard item={cola} />);
    await userEvent.click(screen.getByRole('button', { name: /^add$/i }));
    await waitFor(() => expect(useCart.getState().lines).toHaveLength(1));
    expect(useCart.getState().lines[0].quantity).toBe(1);
    expect(useUi.getState().cartPulse).toBeGreaterThan(0);
  });

  it('marks sold-out items as disabled', () => {
    renderWithProviders(<MenuCard item={{ ...cola, available: false } as MenuItem} />);
    expect(screen.getByRole('button', { name: /^add$/i })).toHaveProperty('disabled', true);
    expect(screen.getByText(/sold out/i)).toBeTruthy();
  });
});

describe('Login', () => {
  it('shows client-side validation errors without calling the API', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    renderWithProviders(<Login />, '/login');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/enter a valid email/i)).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('surfaces the server error message', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } }, 401),
    );
    renderWithProviders(<Login />, '/login');
    await userEvent.type(screen.getByLabelText(/email/i), 'customer@slicecraft.dev');
    await userEvent.type(screen.getByLabelText(/password/i), 'wrong-password');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/invalid email or password/i)).toBeTruthy();
  });

  it('offers the public customer demo login and, in development, the staff ones', async () => {
    renderWithProviders(<Login />, '/login');
    // the customer login is public and rendered immediately
    expect(screen.getByText('Customer')).toBeTruthy();
    // the dev-only staff buttons arrive from a lazy import (see DemoLogins)
    for (const role of ['Kitchen', 'Rider', 'Admin']) {
      expect(await screen.findByText(role)).toBeTruthy();
    }
    expect(screen.getByText(/development only/i)).toBeTruthy();
  });
});

describe('Track', () => {
  it('lists live orders for a signed-in customer', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = String(input);
      if (url.includes('/auth/me')) return jsonResponse({ user: { id: 'u1', name: 'Aarav', role: 'CUSTOMER' } });
      if (url.includes('/orders')) return jsonResponse({ items: [], total: 0, page: 1, pageSize: 20, totalPages: 0 });
      return jsonResponse({});
    });
    renderWithProviders(<Track />, '/track');
    expect(await screen.findByRole('heading', { name: /where is my pizza/i })).toBeTruthy();
    expect(await screen.findByText(/nothing on the road right now/i)).toBeTruthy();
  });
});

describe('NotFound', () => {
  it('renders helpful links back into the store', () => {
    renderWithProviders(<NotFound />, '/nope');
    expect(screen.getByText(/this slice went missing/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /back home/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /see the menu/i })).toBeTruthy();
  });
});
