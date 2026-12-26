import type { AdminStats, AddressInput, CouponInput, MenuItemInput, OrderDTO } from '@shared/types';
import type { CategoryId, Fulfilment, OrderStatus, PaymentMethod, PaymentStatus, Role, CrustId, SizeId, ToppingType } from '@shared/constants';

export type { AddressInput, CouponInput, MenuItemInput };

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  phone: string | null;
  role: Role;
  loyaltyPoints: number;
  createdAt: Date;
}

export interface AddressRecord {
  id: string;
  userId: string;
  label: string;
  name: string;
  phone: string;
  house: string;
  street: string;
  area: string;
  city: string;
  pincode: string;
  landmark: string | null;
  createdAt: Date;
}

export interface MenuItemRecord {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: CategoryId;
  basePrice: number;
  image: string;
  accent: string;
  veg: boolean;
  spicy: number;
  tags: string[];
  available: boolean;
  stock: number;
  calories: number;
  rating: number;
  ratingCount: number;
  createdAt: Date;
}

export interface ToppingRecord {
  id: string;
  name: string;
  type: ToppingType;
  price: number;
  stock: number;
  available: boolean;
}

export interface CouponRecord {
  code: string;
  description: string;
  type: 'PERCENT' | 'FLAT';
  value: number;
  minSubtotal: number;
  maxDiscount: number | null;
  active: boolean;
  expiresAt: Date | null;
  usageLimit: number;
  usedCount: number;
  createdAt: Date;
}

export interface OrderItemTopping {
  id: string;
  name: string;
  price: number;
}

export interface OrderRecord {
  id: string;
  code: string;
  userId: string;
  status: OrderStatus;
  fulfilment: Fulfilment;
  slot: string;
  addressId: string | null;
  addressSnapshot: Omit<AddressRecord, 'id' | 'userId' | 'createdAt'> | null;
  subtotal: number;
  discount: number;
  tax: number;
  deliveryFee: number;
  total: number;
  pointsRedeemed: number;
  pointsEarned: number;
  couponCode: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef: string | null;
  razorpayOrderId: string | null;
  rating: number | null;
  review: string | null;
  deliveryPin: string;
  riderId: string | null;
  riderName: string | null;
  notes: string | null;
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItemRecord {
  id: string;
  orderId: string;
  menuItemId: string;
  name: string;
  image: string;
  category: CategoryId;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  sizeId: SizeId | null;
  crustId: CrustId | null;
  halfName: string | null;
  halfOfItemId: string | null;
  toppings: OrderItemTopping[];
  note: string | null;
}

export interface OrderEventRecord {
  id: string;
  orderId: string;
  status: OrderStatus;
  at: Date;
  actorRole: Role | 'SYSTEM';
  note: string | null;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  provider: 'razorpay' | 'simulator' | 'cod';
  providerOrderId: string | null;
  providerPaymentId: string;
  signature: string | null;
  amount: number;
  status: PaymentStatus;
  method: PaymentMethod;
  createdAt: Date;
}

export interface StockLedgerRecord {
  id: string;
  menuItemId: string | null;
  toppingId: string | null;
  delta: number;
  reason: string;
  orderId: string | null;
  createdAt: Date;
}

export interface LoyaltyRecord {
  id: string;
  userId: string;
  delta: number;
  reason: string;
  orderId: string | null;
  createdAt: Date;
}

export interface ReviewRecord {
  orderId: string;
  code: string;
  stars: number;
  comment: string | null;
  customerName: string;
  createdAt: Date;
}

export type OrderWithItems = OrderRecord & { items: OrderItemRecord[]; events: OrderEventRecord[] };

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
  phone?: string | null;
  role?: Role;
  loyaltyPoints?: number;
}

export interface NewOrder {
  id?: string;
  code: string;
  userId: string;
  status: OrderStatus;
  fulfilment: Fulfilment;
  slot: string;
  addressId: string | null;
  addressSnapshot: OrderRecord['addressSnapshot'];
  subtotal: number;
  discount: number;
  tax: number;
  deliveryFee: number;
  total: number;
  pointsRedeemed: number;
  pointsEarned: number;
  couponCode: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentRef?: string | null;
  razorpayOrderId?: string | null;
  rating?: number | null;
  review?: string | null;
  deliveryPin: string;
  riderId?: string | null;
  riderName?: string | null;
  notes?: string | null;
  idempotencyKey?: string | null;
  /** Backdating is only used by the demo seed. */
  createdAt?: Date;
}

export interface NewOrderItem {
  orderId: string;
  menuItemId: string;
  name: string;
  image: string;
  category: CategoryId;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  sizeId: SizeId | null;
  crustId: CrustId | null;
  halfName: string | null;
  halfOfItemId: string | null;
  toppings: OrderItemTopping[];
  note: string | null;
}

export interface StockRequest {
  menuItems: { menuItemId: string; quantity: number }[];
  toppings: { toppingId: string; quantity: number }[];
}

export interface StockAdjustment {
  menuItemId?: string;
  toppingId?: string;
  delta: number;
  reason?: string;
  orderId?: string;
}

export interface OrderFilter {
  status?: OrderStatus[];
  userId?: string;
  riderId?: string | null;
  limit?: number;
  search?: string;
}

export interface SeedInput {
  users: (NewUser & { loyaltyPoints?: number })[];
  menuItems: Omit<MenuItemRecord, 'id' | 'createdAt'>[];
  toppings: Omit<ToppingRecord, 'id'>[];
  coupons: Omit<CouponRecord, 'createdAt' | 'usedCount'>[];
}

/**
 * How `seed()` treats rows that already exist.
 *
 * Default (`false`) is *insert-only*: existing users, catalogue rows, toppings and
 * coupons are never touched, so booting with SEED_ON_START=true on every restart
 * cannot revert an admin's price edit, re-enable a paused coupon or reset stock.
 *
 * `force` is opt-in (only `npm run db:seed -- --force`) and refreshes the *definitions*
 * the seed owns — catalogue copy/pricing, topping prices, coupon rules and the seeded
 * accounts' password hashes. It still never touches stock, availability, loyalty
 * points, roles or coupon usage.
 */
export interface SeedOptions {
  force?: boolean;
}

export class InsufficientStockError extends Error {
  readonly details: { kind: 'menu' | 'topping'; id: string; name: string }[];
  constructor(details: { kind: 'menu' | 'topping'; id: string; name: string }[]) {
    super('Some items just sold out — please adjust your cart');
    this.name = 'InsufficientStockError';
    this.details = details;
  }
}

export class DuplicateOrderError extends Error {
  readonly existingOrderId: string;
  constructor(existingOrderId: string) {
    super('This order was already created');
    this.name = 'DuplicateOrderError';
    this.existingOrderId = existingOrderId;
  }
}

export interface Store {
  readonly kind: 'memory' | 'postgres';
  init(): Promise<void>;
  reset(): Promise<void>;
  seed(input: SeedInput, options?: SeedOptions): Promise<void>;

  createUser(input: NewUser): Promise<UserRecord>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;
  listUsers(): Promise<UserRecord[]>;
  updateUserRole(id: string, role: Role): Promise<UserRecord | null>;
  addLoyaltyPoints(userId: string, delta: number, reason: string, orderId?: string | null): Promise<number>;
  listLoyalty(userId: string, limit?: number): Promise<LoyaltyRecord[]>;

  listAddresses(userId: string): Promise<AddressRecord[]>;
  createAddress(userId: string, input: AddressInput): Promise<AddressRecord>;
  findAddress(id: string): Promise<AddressRecord | null>;
  deleteAddress(id: string, userId: string): Promise<boolean>;

  listMenuItems(): Promise<MenuItemRecord[]>;
  findMenuItem(id: string): Promise<MenuItemRecord | null>;
  findMenuItemBySlug(slug: string): Promise<MenuItemRecord | null>;
  createMenuItem(input: MenuItemInput): Promise<MenuItemRecord>;
  updateMenuItem(id: string, patch: Partial<MenuItemInput>): Promise<MenuItemRecord | null>;
  deleteMenuItem(id: string): Promise<boolean>;
  refreshMenuItemRating(menuItemIds: string[]): Promise<void>;

  listToppings(): Promise<ToppingRecord[]>;
  findTopping(id: string): Promise<ToppingRecord | null>;
  updateTopping(id: string, patch: Partial<Omit<ToppingRecord, 'id'>>): Promise<ToppingRecord | null>;

  reserveStock(request: StockRequest): Promise<void>;
  releaseStock(request: StockRequest): Promise<void>;
  adjustStock(input: StockAdjustment): Promise<void>;
  listStockLedger(limit?: number): Promise<StockLedgerRecord[]>;

  listCoupons(): Promise<CouponRecord[]>;
  findCouponByCode(code: string): Promise<CouponRecord | null>;
  createCoupon(input: CouponInput): Promise<CouponRecord>;
  updateCoupon(code: string, patch: Partial<CouponInput>): Promise<CouponRecord | null>;
  incrementCouponUsage(code: string): Promise<void>;

  createOrder(input: NewOrder): Promise<OrderRecord>;
  createOrderItems(items: NewOrderItem[]): Promise<void>;
  addOrderEvent(orderId: string, status: OrderStatus, actorRole: Role | 'SYSTEM', note?: string | null): Promise<void>;
  findOrderById(id: string): Promise<OrderWithItems | null>;
  findOrderByCode(code: string): Promise<OrderWithItems | null>;
  findOrderByIdempotencyKey(key: string): Promise<OrderWithItems | null>;
  findOrderByRazorpayOrderId(razorpayOrderId: string): Promise<OrderWithItems | null>;
  listOrders(filter?: OrderFilter): Promise<OrderWithItems[]>;
  listOrdersByUser(userId: string, limit?: number): Promise<OrderWithItems[]>;
  updateOrder(
    id: string,
    patch: Partial<Pick<OrderRecord, 'status' | 'paymentStatus' | 'paymentRef' | 'razorpayOrderId' | 'riderId' | 'riderName' | 'rating' | 'review' | 'pointsEarned' | 'notes'>>,
  ): Promise<OrderWithItems | null>;

  createPayment(input: Omit<PaymentRecord, 'id' | 'createdAt'>): Promise<PaymentRecord>;
  findPaymentByProviderPaymentId(providerPaymentId: string): Promise<PaymentRecord | null>;
  listPaymentsByOrder(orderId: string): Promise<PaymentRecord[]>;

  listFavorites(userId: string): Promise<string[]>;
  addFavorite(userId: string, menuItemId: string): Promise<void>;
  removeFavorite(userId: string, menuItemId: string): Promise<void>;

  stats(since: Date): Promise<AdminStats>;
  reviews(limit?: number): Promise<ReviewRecord[]>;
}

/** Shape returned by the API for an order (serialisable, ISO dates). */
export type OrderResponse = OrderDTO;
