// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { displayUnitPrice, toOrderItems, useCart, type CartLine, type NewCartLine } from '@/store/cart';
import { useUi } from '@/store/ui';
import { toast, useToasts } from '@/store/toast';

const pizza = (overrides: Partial<NewCartLine> = {}): NewCartLine => ({
  menuItemId: 'item-1',
  slug: 'margherita-classica',
  name: 'Margherita Classica',
  image: '/images/pizza-margherita.svg',
  category: 'pizza',
  basePrice: 249,
  quantity: 1,
  sizeId: 'M',
  crustId: 'classic',
  halfOfItemId: null,
  halfName: null,
  halfBasePrice: null,
  toppingIds: [],
  toppingNames: [],
  toppingPrice: 0,
  note: null,
  ...overrides,
});

const subtotal = (lines: CartLine[]) => lines.reduce((sum, line) => sum + displayUnitPrice(line) * line.quantity, 0);

beforeEach(() => {
  useCart.setState({ lines: [], lastAddedKey: null });
});

describe('cart store', () => {
  it('adds lines and sums the subtotal', () => {
    useCart.getState().addLine(pizza());
    useCart
      .getState()
      .addLine(pizza({ menuItemId: 'item-2', slug: 'cola', name: 'Cola', category: 'drinks', basePrice: 79, sizeId: null, crustId: null }));
    const lines = useCart.getState().lines;
    expect(lines).toHaveLength(2);
    expect(subtotal(lines)).toBe(328);
  });

  it('merges identical configurations instead of duplicating them', () => {
    useCart.getState().addLine(pizza());
    useCart.getState().addLine(pizza());
    const lines = useCart.getState().lines;
    expect(lines).toHaveLength(1);
    expect(lines[0].quantity).toBe(2);
  });

  it('keeps different toppings on separate lines', () => {
    useCart.getState().addLine(pizza());
    useCart.getState().addLine(
      pizza({ toppingIds: ['t1'], toppingNames: ['Extra Mozzarella'], toppingPrice: 69 }),
    );
    expect(useCart.getState().lines).toHaveLength(2);
  });

  it('applies the size and crust multiplier plus toppings', () => {
    const small = pizza({ sizeId: 'S' });
    expect(displayUnitPrice({ ...small, quantity: 1 } as CartLine)).toBe(212); // 249 * 0.85
    const loaded = pizza({ crustId: 'cheeseburst', toppingPrice: 69 });
    expect(displayUnitPrice({ ...loaded, quantity: 1 } as CartLine)).toBe(249 + 90 + 69);
  });

  it('averages half-and-half bases', () => {
    const half = pizza({ halfOfItemId: 'item-9', halfName: 'Farmhouse Supreme', halfBasePrice: 349 });
    expect(displayUnitPrice({ ...half, quantity: 1 } as CartLine)).toBe(299); // (249 + 349) / 2
  });

  it('updates quantity and removes the line when it hits zero', () => {
    useCart.getState().addLine(pizza());
    const key = useCart.getState().lines[0].key;
    useCart.getState().updateQuantity(key, 3);
    expect(useCart.getState().lines[0].quantity).toBe(3);
    useCart.getState().updateQuantity(key, 0);
    expect(useCart.getState().lines).toHaveLength(0);
  });

  it('clamps quantities at 20', () => {
    useCart.getState().addLine(pizza({ quantity: 30 }));
    expect(useCart.getState().lines[0].quantity).toBe(20);
  });

  it('maps lines to the API payload without sending prices', () => {
    useCart.getState().addLine(pizza({ toppingIds: ['t1'], quantity: 2 }));
    const payload = toOrderItems(useCart.getState().lines);
    expect(payload[0]).toEqual({
      menuItemId: 'item-1',
      quantity: 2,
      sizeId: 'M',
      crustId: 'classic',
      toppingIds: ['t1'],
      halfOfItemId: null,
      note: null,
    });
    expect(JSON.stringify(payload)).not.toMatch(/price|total/i);
  });

  it('clears the cart', () => {
    useCart.getState().addLine(pizza());
    useCart.getState().clear();
    expect(useCart.getState().lines).toHaveLength(0);
  });
});

describe('ui store', () => {
  it('opens and closes the cart drawer', () => {
    useUi.getState().setCartOpen(true);
    expect(useUi.getState().cartOpen).toBe(true);
    useUi.getState().setCartOpen(false);
    expect(useUi.getState().cartOpen).toBe(false);
  });

  it('bumps the cart pulse counter for the header animation', () => {
    const before = useUi.getState().cartPulse;
    useUi.getState().pulseCart();
    expect(useUi.getState().cartPulse).toBe(before + 1);
  });

  it('applies and remembers the theme', () => {
    useUi.getState().setTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('slicecraft-theme')).toBe('dark');
    useUi.getState().toggleTheme();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(useUi.getState().theme).toBe('light');
  });
});

describe('toast store', () => {
  it('pushes and dismisses toasts', () => {
    useToasts.setState({ items: [] });
    const id = toast.success('Added to cart', 'Nice pick');
    expect(useToasts.getState().items).toHaveLength(1);
    expect(useToasts.getState().items[0].tone).toBe('success');
    useToasts.getState().dismiss(id);
    expect(useToasts.getState().items).toHaveLength(0);
  });

  it('keeps at most three toasts on screen', () => {
    useToasts.setState({ items: [] });
    for (let index = 0; index < 5; index += 1) toast.info(`Note ${index}`);
    expect(useToasts.getState().items.length).toBe(3);
  });
});
