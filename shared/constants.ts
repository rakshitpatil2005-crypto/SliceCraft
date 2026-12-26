/**
 * Domain constants shared by the API server and the React client.
 * Prices are whole Indian Rupees (₹) everywhere in the codebase.
 */

export const SIZES = {
  S: { id: 'S', label: 'Small', inches: 8, priceFactor: 0.85, slices: 4 },
  M: { id: 'M', label: 'Medium', inches: 10, priceFactor: 1, slices: 6 },
  L: { id: 'L', label: 'Large', inches: 12, priceFactor: 1.24, slices: 8 },
} as const;

export type SizeId = keyof typeof SIZES;

export const CRUSTS = {
  classic: { id: 'classic', label: 'Classic hand-tossed', priceDelta: 0, note: 'Airy, blistered edge' },
  thin: { id: 'thin', label: 'Thin & crispy', priceDelta: 30, note: 'Stone-baked, extra crunch' },
  cheeseburst: { id: 'cheeseburst', label: 'Cheese burst', priceDelta: 90, note: 'Molten mozzarella rim' },
  wheat: { id: 'wheat', label: 'Whole wheat', priceDelta: 40, note: 'Slow-fermented atta base' },
} as const;

export type CrustId = keyof typeof CRUSTS;

export const CATEGORIES = ['pizza', 'sides', 'drinks', 'dessert'] as const;
export type CategoryId = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  pizza: 'Pizzas',
  sides: 'Sides',
  drinks: 'Drinks',
  dessert: 'Desserts',
};

export const ROLES = ['CUSTOMER', 'KITCHEN', 'RIDER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export const ORDER_STATUSES = [
  'PLACED',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  PLACED: 'Placed',
  CONFIRMED: 'Confirmed',
  PREPARING: 'In the kitchen',
  READY: 'Ready',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export const FULFILMENTS = ['DELIVERY', 'PICKUP'] as const;
export type Fulfilment = (typeof FULFILMENTS)[number];

export const PAYMENT_METHODS = ['UPI', 'CARD', 'COD'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  'PENDING',
  'PAID',
  'FAILED',
  'CANCELLED',
  'REFUND_INITIATED',
  'CASH_ON_DELIVERY',
  'DUPLICATE',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const TOPPING_TYPES = ['veg', 'nonveg', 'cheese', 'sauce'] as const;
export type ToppingType = (typeof TOPPING_TYPES)[number];

/** Restaurant operating rules. */
export const TAX_RATE = 0.05; // 5% GST on food
export const DELIVERY_FEE = 49;
export const FREE_DELIVERY_THRESHOLD = 399;
export const OPEN_HOUR = 11;
export const CLOSE_HOUR = 23;
export const SLOT_STEP_MINUTES = 30;
export const SLOT_LEAD_MINUTES = 45;

/** Loyalty rules. */
export const POINTS_PER_RUPEE = 1 / 10; // 1 point per ₹10 spent
export const POINT_VALUE = 0.5; // 1 point = ₹0.50 when redeeming
export const MAX_REDEEM_RATIO = 0.3; // you may pay at most 30% of the bill with points

/** Cart / order guard rails. */
export const MAX_ITEM_QUANTITY = 20;
export const MAX_TOPPINGS_PER_PIZZA = 8;
export const MIN_ORDER_VALUE = 99;

export const ORDER_STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY'],
  READY: ['OUT_FOR_DELIVERY', 'DELIVERED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export const CANCELLABLE_STATUSES: OrderStatus[] = ['PLACED', 'CONFIRMED'];
