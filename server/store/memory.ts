import { randomUUID } from 'node:crypto';
import type { AdminStats, AddressInput, CouponInput, MenuItemInput } from '@shared/types';
import type { OrderStatus, Role } from '@shared/constants';
import { DuplicateOrderError, InsufficientStockError } from './types';
import type {
  AddressRecord,
  CouponRecord,
  LoyaltyRecord,
  MenuItemRecord,
  NewOrder,
  NewOrderItem,
  NewUser,
  OrderEventRecord,
  OrderFilter,
  OrderItemRecord,
  OrderRecord,
  OrderWithItems,
  PaymentRecord,
  ReviewRecord,
  SeedInput,
  SeedOptions,
  StockAdjustment,
  StockLedgerRecord,
  StockRequest,
  Store,
  ToppingRecord,
  UserRecord,
} from './types';

const id = () => randomUUID();
const clone = <T>(value: T): T => (value === undefined ? value : structuredClone(value));

/**
 * In-memory adapter. Powers `DATA_STORE=memory` demo mode (no database needed),
 * the hermetic integration tests, and the Vercel preview when DATABASE_URL is absent.
 */
export class MemoryStore implements Store {
  readonly kind = 'memory' as const;

  private users: UserRecord[] = [];
  private addresses: AddressRecord[] = [];
  private menuItems: MenuItemRecord[] = [];
  private toppings: ToppingRecord[] = [];
  private coupons: CouponRecord[] = [];
  private orders: OrderRecord[] = [];
  private orderItems: OrderItemRecord[] = [];
  private orderEvents: OrderEventRecord[] = [];
  private payments: PaymentRecord[] = [];
  private favorites: { userId: string; menuItemId: string; createdAt: Date }[] = [];
  private loyalty: LoyaltyRecord[] = [];
  private stockLedger: StockLedgerRecord[] = [];

  async init(): Promise<void> {
    /* nothing to do */
  }

  async reset(): Promise<void> {
    this.users = [];
    this.addresses = [];
    this.menuItems = [];
    this.toppings = [];
    this.coupons = [];
    this.orders = [];
    this.orderItems = [];
    this.orderEvents = [];
    this.payments = [];
    this.favorites = [];
    this.loyalty = [];
    this.stockLedger = [];
  }

  /**
   * Insert-only by default; `force` refreshes the definitions the seed owns.
   * See SeedOptions for exactly which columns each mode may write.
   */
  async seed(input: SeedInput, options: SeedOptions = {}): Promise<void> {
    const now = new Date();
    const force = options.force === true;

    for (const user of input.users) {
      const existing = this.users.find((candidate) => candidate.email === user.email.toLowerCase());
      if (!existing) {
        this.users.push({
          id: id(),
          name: user.name,
          email: user.email.toLowerCase(),
          passwordHash: user.passwordHash,
          phone: user.phone ?? null,
          role: user.role ?? 'CUSTOMER',
          loyaltyPoints: user.loyaltyPoints ?? 0,
          createdAt: now,
        });
        continue;
      }
      // force may rotate a seeded password; nothing else about an existing user changes.
      if (force) existing.passwordHash = user.passwordHash;
    }

    for (const item of input.menuItems) {
      const existing = this.menuItems.find((candidate) => candidate.slug === item.slug);
      if (!existing) {
        this.menuItems.push({ ...clone(item), id: id(), createdAt: now });
        continue;
      }
      if (!force) continue;
      const { available, stock, id: existingId, createdAt } = existing;
      Object.assign(existing, clone(item), { id: existingId, createdAt, available, stock });
    }

    for (const topping of input.toppings) {
      const existing = this.toppings.find((candidate) => candidate.name === topping.name);
      if (!existing) {
        this.toppings.push({ ...clone(topping), id: id() });
        continue;
      }
      if (!force) continue;
      // price/type are catalogue definitions; stock is live state and stays put.
      existing.price = topping.price;
      existing.type = topping.type;
    }

    for (const coupon of input.coupons) {
      const existing = this.coupons.find((candidate) => candidate.code === coupon.code);
      if (!existing) {
        this.coupons.push({ ...clone(coupon), usedCount: 0, createdAt: now });
        continue;
      }
      if (!force) continue;
      // usage count and creation date are live data, not seed definitions.
      const { usedCount, createdAt } = existing;
      Object.assign(existing, clone(coupon), { usedCount, createdAt });
    }
  }

  // ---------------------------------------------------------------- users
  async createUser(input: NewUser): Promise<UserRecord> {
    const user: UserRecord = {
      id: id(),
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      phone: input.phone ?? null,
      role: input.role ?? 'CUSTOMER',
      loyaltyPoints: input.loyaltyPoints ?? 0,
      createdAt: new Date(),
    };
    this.users.push(user);
    return clone(user);
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const found = this.users.find((user) => user.email === email.toLowerCase());
    return found ? clone(found) : null;
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    const found = this.users.find((user) => user.id === userId);
    return found ? clone(found) : null;
  }

  async listUsers(): Promise<UserRecord[]> {
    return this.users.map(clone).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async updateUserRole(userId: string, role: Role): Promise<UserRecord | null> {
    const user = this.users.find((candidate) => candidate.id === userId);
    if (!user) return null;
    user.role = role;
    return clone(user);
  }

  async addLoyaltyPoints(userId: string, delta: number, reason: string, orderId?: string | null): Promise<number> {
    const user = this.users.find((candidate) => candidate.id === userId);
    if (!user) return 0;
    user.loyaltyPoints = Math.max(0, user.loyaltyPoints + delta);
    this.loyalty.push({ id: id(), userId, delta, reason, orderId: orderId ?? null, createdAt: new Date() });
    return user.loyaltyPoints;
  }

  async listLoyalty(userId: string, limit = 20): Promise<LoyaltyRecord[]> {
    return this.loyalty
      .filter((entry) => entry.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map(clone);
  }

  // ------------------------------------------------------------- addresses
  async listAddresses(userId: string): Promise<AddressRecord[]> {
    return this.addresses.filter((address) => address.userId === userId).map(clone);
  }

  async createAddress(userId: string, input: AddressInput): Promise<AddressRecord> {
    const address: AddressRecord = {
      id: id(),
      userId,
      label: input.label || 'Home',
      name: input.name,
      phone: input.phone,
      house: input.house,
      street: input.street,
      area: input.area,
      city: input.city,
      pincode: input.pincode,
      landmark: input.landmark || null,
      createdAt: new Date(),
    };
    this.addresses.push(address);
    return clone(address);
  }

  async findAddress(addressId: string): Promise<AddressRecord | null> {
    const found = this.addresses.find((address) => address.id === addressId);
    return found ? clone(found) : null;
  }

  async deleteAddress(addressId: string, userId: string): Promise<boolean> {
    const before = this.addresses.length;
    this.addresses = this.addresses.filter(
      (address) => !(address.id === addressId && address.userId === userId),
    );
    return this.addresses.length < before;
  }

  // ----------------------------------------------------------------- menu
  async listMenuItems(): Promise<MenuItemRecord[]> {
    return this.menuItems.map(clone);
  }

  async findMenuItem(menuItemId: string): Promise<MenuItemRecord | null> {
    const found = this.menuItems.find((item) => item.id === menuItemId);
    return found ? clone(found) : null;
  }

  async findMenuItemBySlug(slug: string): Promise<MenuItemRecord | null> {
    const found = this.menuItems.find((item) => item.slug === slug);
    return found ? clone(found) : null;
  }

  async createMenuItem(input: MenuItemInput): Promise<MenuItemRecord> {
    const slug = slugify(input.name);
    const item: MenuItemRecord = {
      id: id(),
      slug: this.menuItems.some((existing) => existing.slug === slug) ? `${slug}-${id().slice(0, 4)}` : slug,
      name: input.name,
      description: input.description,
      category: input.category,
      basePrice: input.basePrice,
      image: input.image || '/images/pizza-margherita.svg',
      accent: input.accent || 'brand',
      veg: input.veg,
      spicy: input.spicy ?? 0,
      tags: input.tags ?? [],
      available: input.available ?? true,
      stock: input.stock ?? 50,
      calories: input.calories ?? 0,
      rating: 4.5,
      ratingCount: 0,
      createdAt: new Date(),
    };
    this.menuItems.push(item);
    return clone(item);
  }

  async updateMenuItem(menuItemId: string, patch: Partial<MenuItemInput>): Promise<MenuItemRecord | null> {
    const item = this.menuItems.find((candidate) => candidate.id === menuItemId);
    if (!item) return null;
    Object.assign(item, {
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.basePrice !== undefined ? { basePrice: patch.basePrice } : {}),
      ...(patch.veg !== undefined ? { veg: patch.veg } : {}),
      ...(patch.spicy !== undefined ? { spicy: patch.spicy } : {}),
      ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
      ...(patch.available !== undefined ? { available: patch.available } : {}),
      ...(patch.stock !== undefined ? { stock: patch.stock } : {}),
      ...(patch.calories !== undefined ? { calories: patch.calories } : {}),
      ...(patch.image !== undefined ? { image: patch.image } : {}),
      ...(patch.accent !== undefined ? { accent: patch.accent } : {}),
    });
    return clone(item);
  }

  async deleteMenuItem(menuItemId: string): Promise<boolean> {
    const before = this.menuItems.length;
    this.menuItems = this.menuItems.filter((item) => item.id !== menuItemId);
    return this.menuItems.length < before;
  }

  async refreshMenuItemRating(menuItemIds: string[]): Promise<void> {
    for (const menuItemId of menuItemIds) {
      const item = this.menuItems.find((candidate) => candidate.id === menuItemId);
      if (!item) continue;
      const ratings = this.orders
        .filter((order) => order.rating != null)
        .filter((order) =>
          this.orderItems.some((line) => line.orderId === order.id && line.menuItemId === menuItemId),
        )
        .map((order) => order.rating as number);
      if (!ratings.length) continue;
      const seeded = item.ratingCount > 0 ? item.rating : 0;
      const seededWeight = item.ratingCount;
      const total = ratings.reduce((sum, value) => sum + value, 0) + seeded * seededWeight;
      const count = ratings.length + seededWeight;
      item.rating = Math.round((total / count) * 10) / 10;
      item.ratingCount = count;
    }
  }

  // -------------------------------------------------------------- toppings
  async listToppings(): Promise<ToppingRecord[]> {
    return this.toppings.map(clone);
  }

  async findTopping(toppingId: string): Promise<ToppingRecord | null> {
    const found = this.toppings.find((topping) => topping.id === toppingId);
    return found ? clone(found) : null;
  }

  async updateTopping(toppingId: string, patch: Partial<Omit<ToppingRecord, 'id'>>): Promise<ToppingRecord | null> {
    const topping = this.toppings.find((candidate) => candidate.id === toppingId);
    if (!topping) return null;
    Object.assign(topping, patch);
    return clone(topping);
  }

  // ----------------------------------------------------------------- stock
  async reserveStock(request: StockRequest): Promise<void> {
    const shortages: { kind: 'menu' | 'topping'; id: string; name: string }[] = [];
    for (const line of request.menuItems) {
      const item = this.menuItems.find((candidate) => candidate.id === line.menuItemId);
      if (!item || item.stock < line.quantity) {
        shortages.push({ kind: 'menu', id: line.menuItemId, name: item?.name ?? 'Item' });
      }
    }
    for (const line of request.toppings) {
      const topping = this.toppings.find((candidate) => candidate.id === line.toppingId);
      if (!topping || topping.stock < line.quantity) {
        shortages.push({ kind: 'topping', id: line.toppingId, name: topping?.name ?? 'Topping' });
      }
    }
    if (shortages.length) throw new InsufficientStockError(shortages);

    for (const line of request.menuItems) {
      const item = this.menuItems.find((candidate) => candidate.id === line.menuItemId)!;
      item.stock -= line.quantity;
    }
    for (const line of request.toppings) {
      const topping = this.toppings.find((candidate) => candidate.id === line.toppingId)!;
      topping.stock -= line.quantity;
    }
  }

  async releaseStock(request: StockRequest): Promise<void> {
    for (const line of request.menuItems) {
      const item = this.menuItems.find((candidate) => candidate.id === line.menuItemId);
      if (item) item.stock += line.quantity;
    }
    for (const line of request.toppings) {
      const topping = this.toppings.find((candidate) => candidate.id === line.toppingId);
      if (topping) topping.stock += line.quantity;
    }
  }

  async adjustStock(input: StockAdjustment): Promise<void> {
    if (input.menuItemId) {
      const item = this.menuItems.find((candidate) => candidate.id === input.menuItemId);
      if (item) item.stock = Math.max(0, item.stock + input.delta);
    }
    if (input.toppingId) {
      const topping = this.toppings.find((candidate) => candidate.id === input.toppingId);
      if (topping) topping.stock = Math.max(0, topping.stock + input.delta);
    }
    this.stockLedger.push({
      id: id(),
      menuItemId: input.menuItemId ?? null,
      toppingId: input.toppingId ?? null,
      delta: input.delta,
      reason: input.reason ?? 'manual-adjustment',
      orderId: input.orderId ?? null,
      createdAt: new Date(),
    });
  }

  async listStockLedger(limit = 50): Promise<StockLedgerRecord[]> {
    return this.stockLedger
      .slice()
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map(clone);
  }

  // --------------------------------------------------------------- coupons
  async listCoupons(): Promise<CouponRecord[]> {
    return this.coupons.map(clone);
  }

  async findCouponByCode(code: string): Promise<CouponRecord | null> {
    const found = this.coupons.find((coupon) => coupon.code === code.toUpperCase());
    return found ? clone(found) : null;
  }

  async createCoupon(input: CouponInput): Promise<CouponRecord> {
    const coupon: CouponRecord = {
      code: input.code.toUpperCase(),
      description: input.description,
      type: input.type,
      value: input.value,
      minSubtotal: input.minSubtotal ?? 0,
      maxDiscount: input.maxDiscount ?? null,
      active: input.active ?? true,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      usageLimit: input.usageLimit ?? 0,
      usedCount: 0,
      createdAt: new Date(),
    };
    this.coupons = this.coupons.filter((existing) => existing.code !== coupon.code);
    this.coupons.push(coupon);
    return clone(coupon);
  }

  async updateCoupon(code: string, patch: Partial<CouponInput>): Promise<CouponRecord | null> {
    const coupon = this.coupons.find((candidate) => candidate.code === code.toUpperCase());
    if (!coupon) return null;
    Object.assign(coupon, {
      ...(patch.description !== undefined ? { description: patch.description } : {}),
      ...(patch.type !== undefined ? { type: patch.type } : {}),
      ...(patch.value !== undefined ? { value: patch.value } : {}),
      ...(patch.minSubtotal !== undefined ? { minSubtotal: patch.minSubtotal } : {}),
      ...(patch.maxDiscount !== undefined ? { maxDiscount: patch.maxDiscount ?? null } : {}),
      ...(patch.active !== undefined ? { active: patch.active } : {}),
      ...(patch.expiresAt !== undefined ? { expiresAt: patch.expiresAt ? new Date(patch.expiresAt) : null } : {}),
      ...(patch.usageLimit !== undefined ? { usageLimit: patch.usageLimit } : {}),
    });
    return clone(coupon);
  }

  async incrementCouponUsage(code: string): Promise<void> {
    const coupon = this.coupons.find((candidate) => candidate.code === code.toUpperCase());
    if (coupon) coupon.usedCount += 1;
  }

  // ---------------------------------------------------------------- orders
  async createOrder(input: NewOrder): Promise<OrderRecord> {
    if (input.idempotencyKey) {
      const existing = this.orders.find((order) => order.idempotencyKey === input.idempotencyKey);
      if (existing) throw new DuplicateOrderError(existing.id);
    }
    const now = new Date();
    const order: OrderRecord = {
      ...input,
      id: input.id ?? id(),
      paymentRef: input.paymentRef ?? null,
      razorpayOrderId: input.razorpayOrderId ?? null,
      rating: input.rating ?? null,
      review: input.review ?? null,
      riderId: input.riderId ?? null,
      riderName: input.riderName ?? null,
      notes: input.notes ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
      createdAt: input.createdAt ?? now,
      updatedAt: input.createdAt ?? now,
    };
    this.orders.push(order);
    return clone(order);
  }

  async createOrderItems(items: NewOrderItem[]): Promise<void> {
    for (const line of items) {
      this.orderItems.push({ ...clone(line), id: id() });
    }
  }

  async addOrderEvent(
    orderId: string,
    status: OrderStatus,
    actorRole: Role | 'SYSTEM',
    note?: string | null,
  ): Promise<void> {
    this.orderEvents.push({
      id: id(),
      orderId,
      status,
      at: new Date(),
      actorRole,
      note: note ?? null,
    });
  }

  private hydrate(order: OrderRecord): OrderWithItems {
    return {
      ...clone(order),
      items: this.orderItems
        .filter((line) => line.orderId === order.id)
        .map(clone),
      events: this.orderEvents
        .filter((event) => event.orderId === order.id)
        .sort((a, b) => a.at.getTime() - b.at.getTime())
        .map(clone),
    };
  }

  async findOrderById(orderId: string): Promise<OrderWithItems | null> {
    const found = this.orders.find((order) => order.id === orderId);
    return found ? this.hydrate(found) : null;
  }

  async findOrderByCode(code: string): Promise<OrderWithItems | null> {
    const found = this.orders.find((order) => order.code === code.toUpperCase());
    return found ? this.hydrate(found) : null;
  }

  async findOrderByIdempotencyKey(key: string): Promise<OrderWithItems | null> {
    const found = this.orders.find((order) => order.idempotencyKey === key);
    return found ? this.hydrate(found) : null;
  }

  async findOrderByRazorpayOrderId(razorpayOrderId: string): Promise<OrderWithItems | null> {
    const found = this.orders.find((order) => order.razorpayOrderId === razorpayOrderId);
    return found ? this.hydrate(found) : null;
  }

  async listOrders(filter: OrderFilter = {}): Promise<OrderWithItems[]> {
    let rows = this.orders.slice();
    if (filter.status?.length) rows = rows.filter((order) => filter.status!.includes(order.status));
    if (filter.userId) rows = rows.filter((order) => order.userId === filter.userId);
    if (filter.riderId !== undefined && filter.riderId !== null) {
      rows = rows.filter((order) => order.riderId === filter.riderId);
    }
    if (filter.search) {
      const needle = filter.search.toLowerCase();
      rows = rows.filter(
        (order) =>
          order.code.toLowerCase().includes(needle) ||
          (this.users.find((user) => user.id === order.userId)?.email ?? '').toLowerCase().includes(needle),
      );
    }
    rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    if (filter.limit) rows = rows.slice(0, filter.limit);
    return rows.map((order) => this.hydrate(order));
  }

  async listOrdersByUser(userId: string, limit = 50): Promise<OrderWithItems[]> {
    return this.listOrders({ userId, limit });
  }

  async updateOrder(orderId: string, patch: Partial<OrderRecord>): Promise<OrderWithItems | null> {
    const order = this.orders.find((candidate) => candidate.id === orderId);
    if (!order) return null;
    Object.assign(order, patch, { updatedAt: new Date() });
    return this.hydrate(order);
  }

  // -------------------------------------------------------------- payments
  async createPayment(input: Omit<PaymentRecord, 'id' | 'createdAt'>): Promise<PaymentRecord> {
    const existing = this.payments.find(
      (payment) => payment.providerPaymentId === input.providerPaymentId,
    );
    if (existing) return clone(existing);
    const payment: PaymentRecord = { ...clone(input), id: id(), createdAt: new Date() };
    this.payments.push(payment);
    return clone(payment);
  }

  async findPaymentByProviderPaymentId(providerPaymentId: string): Promise<PaymentRecord | null> {
    const found = this.payments.find((payment) => payment.providerPaymentId === providerPaymentId);
    return found ? clone(found) : null;
  }

  async listPaymentsByOrder(orderId: string): Promise<PaymentRecord[]> {
    return this.payments.filter((payment) => payment.orderId === orderId).map(clone);
  }

  // ------------------------------------------------------------- favorites
  async listFavorites(userId: string): Promise<string[]> {
    return this.favorites.filter((favorite) => favorite.userId === userId).map((favorite) => favorite.menuItemId);
  }

  async addFavorite(userId: string, menuItemId: string): Promise<void> {
    if (this.favorites.some((favorite) => favorite.userId === userId && favorite.menuItemId === menuItemId)) return;
    this.favorites.push({ userId, menuItemId, createdAt: new Date() });
  }

  async removeFavorite(userId: string, menuItemId: string): Promise<void> {
    this.favorites = this.favorites.filter(
      (favorite) => !(favorite.userId === userId && favorite.menuItemId === menuItemId),
    );
  }

  // ----------------------------------------------------------------- stats
  async stats(since: Date): Promise<AdminStats> {
    const rows = this.orders.filter((order) => order.createdAt >= since);
    const paid = rows.filter((order) => order.status !== 'CANCELLED');
    const revenue = paid.reduce((sum, order) => sum + order.total, 0);
    const statusBreakdown = (['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'] as OrderStatus[])
      .map((status) => ({ status, count: rows.filter((order) => order.status === status).length }))
      .filter((entry) => entry.count > 0);

    const byDay = new Map<string, { revenue: number; orders: number }>();
    for (const order of paid) {
      const day = order.createdAt.toISOString().slice(0, 10);
      const entry = byDay.get(day) ?? { revenue: 0, orders: 0 };
      entry.revenue += order.total;
      entry.orders += 1;
      byDay.set(day, entry);
    }

    const itemTotals = new Map<string, { quantity: number; revenue: number }>();
    for (const order of paid) {
      for (const line of this.orderItems.filter((candidate) => candidate.orderId === order.id)) {
        const entry = itemTotals.get(line.name) ?? { quantity: 0, revenue: 0 };
        entry.quantity += line.quantity;
        entry.revenue += line.lineTotal;
        itemTotals.set(line.name, entry);
      }
    }

    return {
      range: `${Math.round((Date.now() - since.getTime()) / 86_400_000)}d`,
      revenue,
      orders: rows.length,
      averageOrderValue: paid.length ? Math.round(revenue / paid.length) : 0,
      cancelled: rows.filter((order) => order.status === 'CANCELLED').length,
      statusBreakdown,
      revenueByDay: [...byDay.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([day, entry]) => ({ day, ...entry })),
      topItems: [...itemTotals.entries()]
        .map(([name, entry]) => ({ name, ...entry }))
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 6),
      newUsers: this.users.filter((user) => user.createdAt >= since).length,
    };
  }

  async reviews(limit = 12): Promise<ReviewRecord[]> {
    return this.orders
      .filter((order) => order.rating != null)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, limit)
      .map((order) => ({
        orderId: order.id,
        code: order.code,
        stars: order.rating as number,
        comment: order.review,
        customerName: this.users.find((user) => user.id === order.userId)?.name ?? 'Guest',
        createdAt: order.updatedAt,
      }));
  }
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}
