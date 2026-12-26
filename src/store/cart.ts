import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CategoryId, CrustId, SizeId } from '@shared/constants';
import { lineUnitPrice, type PriceableLine } from '@shared/pricing';
import { cartLineKey } from '@/lib/api';

export interface CartLine {
  key: string;
  menuItemId: string;
  slug: string;
  name: string;
  image: string;
  category: CategoryId;
  basePrice: number;
  quantity: number;
  sizeId: SizeId | null;
  crustId: CrustId | null;
  halfOfItemId: string | null;
  halfName: string | null;
  halfBasePrice: number | null;
  toppingIds: string[];
  toppingNames: string[];
  toppingPrice: number;
  note: string | null;
}

export type NewCartLine = Omit<CartLine, 'key'> & { key?: string };

interface CartState {
  lines: CartLine[];
  lastAddedKey: string | null;
  addLine: (line: NewCartLine) => CartLine;
  updateQuantity: (key: string, quantity: number) => void;
  removeLine: (key: string) => void;
  clear: () => void;
}

export const toPriceable = (line: CartLine): PriceableLine => ({
  category: line.category,
  basePrice: line.basePrice,
  halfBasePrice: line.halfBasePrice,
  quantity: line.quantity,
  sizeId: line.sizeId,
  crustId: line.crustId,
  toppings: line.toppingIds.map((id, index) => ({
    id,
    name: line.toppingNames[index] ?? 'Topping',
    price: 0,
  })),
});

export const displayUnitPrice = (line: CartLine): number => {
  const base = lineUnitPrice({
    category: line.category,
    basePrice: line.basePrice,
    halfBasePrice: line.halfBasePrice,
    quantity: 1,
    sizeId: line.sizeId,
    crustId: line.crustId,
    toppings: [],
  });
  return base + line.toppingPrice;
};

export const displayLineTotal = (line: CartLine): number => displayUnitPrice(line) * line.quantity;

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      lines: [],
      lastAddedKey: null,
      addLine: (incoming) => {
        const key =
          incoming.key ??
          cartLineKey({
            menuItemId: incoming.menuItemId,
            sizeId: incoming.sizeId,
            crustId: incoming.crustId,
            halfOfItemId: incoming.halfOfItemId,
            toppingIds: incoming.toppingIds,
            note: incoming.note,
          });
        const existing = get().lines.find((line) => line.key === key);
        if (existing) {
          const merged: CartLine = {
            ...existing,
            quantity: Math.min(20, existing.quantity + incoming.quantity),
          };
          set((state) => ({
            lines: state.lines.map((line) => (line.key === key ? merged : line)),
            lastAddedKey: key,
          }));
          return merged;
        }
        const line: CartLine = { ...incoming, quantity: Math.min(20, incoming.quantity), key };
        set((state) => ({ lines: [...state.lines, line], lastAddedKey: key }));
        return line;
      },
      updateQuantity: (key, quantity) =>
        set((state) => ({
          lines:
            quantity <= 0
              ? state.lines.filter((line) => line.key !== key)
              : state.lines.map((line) =>
                  line.key === key ? { ...line, quantity: Math.min(20, quantity) } : line,
                ),
        })),
      removeLine: (key) => set((state) => ({ lines: state.lines.filter((line) => line.key !== key) })),
      clear: () => set({ lines: [], lastAddedKey: null }),
    }),
    {
      name: 'slicecraft-cart',
      version: 1,
      partialize: (state) => ({ lines: state.lines }) as unknown as CartState,
    },
  ),
);

export const useCartCount = (): number =>
  useCart((state) => state.lines.reduce((sum, line) => sum + line.quantity, 0));

export const useCartSubtotal = (): number =>
  useCart((state) => state.lines.reduce((sum, line) => sum + displayLineTotal(line), 0));

/** Cart payload in the shape the API expects (no prices leave the client). */
export const toOrderItems = (lines: CartLine[]) =>
  lines.map((line) => ({
    menuItemId: line.menuItemId,
    quantity: line.quantity,
    sizeId: line.sizeId ?? undefined,
    crustId: line.crustId ?? undefined,
    halfOfItemId: line.halfOfItemId,
    toppingIds: line.toppingIds,
    note: line.note,
  }));
