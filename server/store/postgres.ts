import { randomUUID } from 'node:crypto';
import type { AdminStats, AddressInput, CouponInput, MenuItemInput } from '@shared/types';
import type { CategoryId, CrustId, Fulfilment, OrderStatus, PaymentMethod, PaymentStatus, Role, SizeId, ToppingType } from '@shared/constants';
import { query, queryOne, transaction } from '../db';
import { slugify } from './memory';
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

type Row = Record<string, any>;

const mapUser = (row: Row): UserRecord => ({
  id: row.id,
  name: row.name,
  email: row.email,
  passwordHash: row.password_hash,
  phone: row.phone,
  role: row.role as Role,
  loyaltyPoints: Number(row.loyalty_points),
  createdAt: new Date(row.created_at),
});

const mapAddress = (row: Row): AddressRecord => ({
  id: row.id,
  userId: row.user_id,
  label: row.label,
  name: row.name,
  phone: row.phone,
  house: row.house,
  street: row.street,
  area: row.area,
  city: row.city,
  pincode: row.pincode,
  landmark: row.landmark,
  createdAt: new Date(row.created_at),
});

const mapMenuItem = (row: Row): MenuItemRecord => ({
  id: row.id,
  slug: row.slug,
  name: row.name,
  description: row.description,
  category: row.category as CategoryId,
  basePrice: Number(row.base_price),
  image: row.image,
  accent: row.accent,
  veg: row.veg,
  spicy: Number(row.spicy),
  tags: (row.tags ?? []) as string[],
  available: row.available,
  stock: Number(row.stock),
  calories: Number(row.calories),
  rating: Number(row.rating),
  ratingCount: Number(row.rating_count),
  createdAt: new Date(row.created_at),
});

const mapTopping = (row: Row): ToppingRecord => ({
  id: row.id,
  name: row.name,
  type: row.type as ToppingType,
  price: Number(row.price),
  stock: Number(row.stock),
  available: row.available,
});

const mapCoupon = (row: Row): CouponRecord => ({
  code: row.code,
  description: row.description,
  type: row.type as 'PERCENT' | 'FLAT',
  value: Number(row.value),
  minSubtotal: Number(row.min_subtotal),
  maxDiscount: row.max_discount === null ? null : Number(row.max_discount),
  active: row.active,
  expiresAt: row.expires_at ? new Date(row.expires_at) : null,
  usageLimit: Number(row.usage_limit),
  usedCount: Number(row.used_count),
  createdAt: new Date(row.created_at),
});

const mapOrder = (row: Row): OrderRecord => ({
  id: row.id,
  code: row.code,
  userId: row.user_id,
  status: row.status as OrderStatus,
  fulfilment: row.fulfilment as Fulfilment,
  slot: row.slot,
  addressId: row.address_id,
  addressSnapshot: row.address_snapshot ?? null,
  subtotal: Number(row.subtotal),
  discount: Number(row.discount),
  tax: Number(row.tax),
  deliveryFee: Number(row.delivery_fee),
  total: Number(row.total),
  pointsRedeemed: Number(row.points_redeemed),
  pointsEarned: Number(row.points_earned),
  couponCode: row.coupon_code,
  paymentMethod: row.payment_method as PaymentMethod,
  paymentStatus: row.payment_status as PaymentStatus,
  paymentRef: row.payment_ref,
  razorpayOrderId: row.razorpay_order_id,
  rating: row.rating === null ? null : Number(row.rating),
  review: row.review,
  deliveryPin: row.delivery_pin,
  riderId: row.rider_id,
  riderName: row.rider_name,
  notes: row.notes,
  idempotencyKey: row.idempotency_key,
  createdAt: new Date(row.created_at),
  updatedAt: new Date(row.updated_at),
});

const mapOrderItem = (row: Row): OrderItemRecord => ({
  id: row.id,
  orderId: row.order_id,
  menuItemId: row.menu_item_id,
  name: row.name,
  image: row.image,
  category: row.category as CategoryId,
  quantity: Number(row.quantity),
  unitPrice: Number(row.unit_price),
  lineTotal: Number(row.line_total),
  sizeId: (row.size_id ?? null) as SizeId | null,
  crustId: (row.crust_id ?? null) as CrustId | null,
  halfName: row.half_name ?? null,
  halfOfItemId: row.half_of_item_id ?? null,
  toppings: row.toppings ?? [],
  note: row.note ?? null,
});

const mapOrderEvent = (row: Row): OrderEventRecord => ({
  id: row.id,
  orderId: row.order_id,
  status: row.status as OrderStatus,
  at: new Date(row.at),
  actorRole: row.actor_role as Role | 'SYSTEM',
  note: row.note,
});

const mapPayment = (row: Row): PaymentRecord => ({
  id: row.id,
  orderId: row.order_id,
  provider: row.provider as PaymentRecord['provider'],
  providerOrderId: row.provider_order_id,
  providerPaymentId: row.provider_payment_id,
  signature: row.signature,
  amount: Number(row.amount),
  status: row.status as PaymentStatus,
  method: row.method as PaymentMethod,
  createdAt: new Date(row.created_at),
});

/** PostgreSQL adapter used in production (Neon) and by the DB integration tests. */
export class PostgresStore implements Store {
  readonly kind = 'postgres' as const;

  async init(): Promise<void> {
    await query('SELECT 1');
  }

  async reset(): Promise<void> {
    await query(
      'TRUNCATE order_events, order_items, payments, orders, favorites, loyalty_ledger, stock_ledger, addresses, coupons, toppings, menu_items, users RESTART IDENTITY CASCADE',
    );
  }

  /**
   * Insert-only by default; `force` refreshes the definitions the seed owns.
   * See SeedOptions in ./types for exactly which columns each mode may write.
   */
  async seed(input: SeedInput, options: SeedOptions = {}): Promise<void> {
    const force = options.force === true;
    await transaction(async (client) => {
      for (const user of input.users) {
        await client.query(
          `INSERT INTO users (id, name, email, password_hash, phone, role, loyalty_points)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT DO NOTHING`,
          [id(), user.name, user.email.toLowerCase(), user.passwordHash, user.phone ?? null, user.role ?? 'CUSTOMER', user.loyaltyPoints ?? 0],
        );
        if (!force) continue;
        // force may rotate a seeded password; role, points and profile stay as they are.
        await client.query('UPDATE users SET password_hash = $1 WHERE lower(email) = lower($2)', [
          user.passwordHash,
          user.email,
        ]);
      }
      for (const item of input.menuItems) {
        await client.query(
          `INSERT INTO menu_items (id, slug, name, description, category, base_price, image, accent, veg, spicy, tags, available, stock, calories, rating, rating_count)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
           ON CONFLICT (slug) DO ${force ? 'UPDATE' : 'NOTHING'}${force ? ` SET
             name = EXCLUDED.name, description = EXCLUDED.description, category = EXCLUDED.category,
             base_price = EXCLUDED.base_price, image = EXCLUDED.image, accent = EXCLUDED.accent,
             veg = EXCLUDED.veg, spicy = EXCLUDED.spicy, tags = EXCLUDED.tags,
             calories = EXCLUDED.calories, rating = EXCLUDED.rating, rating_count = EXCLUDED.rating_count` : ''}`,
          [
            id(),
            item.slug,
            item.name,
            item.description,
            item.category,
            item.basePrice,
            item.image,
            item.accent,
            item.veg,
            item.spicy,
            item.tags,
            item.available,
            item.stock,
            item.calories,
            item.rating,
            item.ratingCount,
          ],
        );
      }
      for (const topping of input.toppings) {
        await client.query(
          `INSERT INTO toppings (id, name, type, price, stock, available)
           VALUES ($1,$2,$3,$4,$5,$6)
           ON CONFLICT (name) DO ${force ? 'UPDATE SET price = EXCLUDED.price, type = EXCLUDED.type' : 'NOTHING'}`,
          [id(), topping.name, topping.type, topping.price, topping.stock, topping.available],
        );
      }
      for (const coupon of input.coupons) {
        await client.query(
          `INSERT INTO coupons (code, description, type, value, min_subtotal, max_discount, active, expires_at, usage_limit)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           ON CONFLICT (code) DO ${force ? `UPDATE SET description = EXCLUDED.description, value = EXCLUDED.value,
             min_subtotal = EXCLUDED.min_subtotal, max_discount = EXCLUDED.max_discount, active = EXCLUDED.active` : 'NOTHING'}`,
          [
            coupon.code,
            coupon.description,
            coupon.type,
            coupon.value,
            coupon.minSubtotal,
            coupon.maxDiscount,
            coupon.active,
            coupon.expiresAt,
            coupon.usageLimit,
          ],
        );
      }
    });
  }

  // ---------------------------------------------------------------- users
  async createUser(input: NewUser): Promise<UserRecord> {
    const row = await queryOne(
      `INSERT INTO users (id, name, email, password_hash, phone, role, loyalty_points)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [id(), input.name, input.email.toLowerCase(), input.passwordHash, input.phone ?? null, input.role ?? 'CUSTOMER', input.loyaltyPoints ?? 0],
    );
    return mapUser(row!);
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const row = await queryOne('SELECT * FROM users WHERE lower(email) = lower($1) LIMIT 1', [email]);
    return row ? mapUser(row) : null;
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    const row = await queryOne('SELECT * FROM users WHERE id = $1', [userId]);
    return row ? mapUser(row) : null;
  }

  async listUsers(): Promise<UserRecord[]> {
    const rows = await query('SELECT * FROM users ORDER BY created_at DESC');
    return rows.map(mapUser);
  }

  async updateUserRole(userId: string, role: Role): Promise<UserRecord | null> {
    const row = await queryOne('UPDATE users SET role = $2 WHERE id = $1 RETURNING *', [userId, role]);
    return row ? mapUser(row) : null;
  }

  async addLoyaltyPoints(userId: string, delta: number, reason: string, orderId?: string | null): Promise<number> {
    return transaction(async (client) => {
      const result = await client.query(
        'UPDATE users SET loyalty_points = GREATEST(0, loyalty_points + $2) WHERE id = $1 RETURNING loyalty_points',
        [userId, delta],
      );
      if (!result.rowCount) return 0;
      await client.query(
        'INSERT INTO loyalty_ledger (id, user_id, delta, reason, order_id) VALUES ($1,$2,$3,$4,$5)',
        [id(), userId, delta, reason, orderId ?? null],
      );
      return Number(result.rows[0].loyalty_points);
    });
  }

  async listLoyalty(userId: string, limit = 20): Promise<LoyaltyRecord[]> {
    const rows = await query(
      'SELECT * FROM loyalty_ledger WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
      [userId, limit],
    );
    return rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      delta: Number(row.delta),
      reason: row.reason,
      orderId: row.order_id,
      createdAt: new Date(row.created_at),
    }));
  }

  // ------------------------------------------------------------- addresses
  async listAddresses(userId: string): Promise<AddressRecord[]> {
    const rows = await query('SELECT * FROM addresses WHERE user_id = $1 ORDER BY created_at ASC', [userId]);
    return rows.map(mapAddress);
  }

  async createAddress(userId: string, input: AddressInput): Promise<AddressRecord> {
    const row = await queryOne(
      `INSERT INTO addresses (id, user_id, label, name, phone, house, street, area, city, pincode, landmark)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        id(),
        userId,
        input.label || 'Home',
        input.name,
        input.phone,
        input.house,
        input.street,
        input.area,
        input.city,
        input.pincode,
        input.landmark || null,
      ],
    );
    return mapAddress(row!);
  }

  async findAddress(addressId: string): Promise<AddressRecord | null> {
    const row = await queryOne('SELECT * FROM addresses WHERE id = $1', [addressId]);
    return row ? mapAddress(row) : null;
  }

  async deleteAddress(addressId: string, userId: string): Promise<boolean> {
    const rows = await query('DELETE FROM addresses WHERE id = $1 AND user_id = $2 RETURNING id', [addressId, userId]);
    return rows.length > 0;
  }

  // ----------------------------------------------------------------- menu
  async listMenuItems(): Promise<MenuItemRecord[]> {
    const rows = await query('SELECT * FROM menu_items ORDER BY created_at ASC, name ASC');
    return rows.map(mapMenuItem);
  }

  async findMenuItem(menuItemId: string): Promise<MenuItemRecord | null> {
    const row = await queryOne('SELECT * FROM menu_items WHERE id = $1', [menuItemId]);
    return row ? mapMenuItem(row) : null;
  }

  async findMenuItemBySlug(slug: string): Promise<MenuItemRecord | null> {
    const row = await queryOne('SELECT * FROM menu_items WHERE slug = $1', [slug]);
    return row ? mapMenuItem(row) : null;
  }

  async createMenuItem(input: MenuItemInput): Promise<MenuItemRecord> {
    let slug = slugify(input.name);
    const clash = await queryOne('SELECT id FROM menu_items WHERE slug = $1', [slug]);
    if (clash) slug = `${slug}-${id().slice(0, 4)}`;
    const row = await queryOne(
      `INSERT INTO menu_items (id, slug, name, description, category, base_price, image, accent, veg, spicy, tags, available, stock, calories)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [
        id(),
        slug,
        input.name,
        input.description,
        input.category,
        input.basePrice,
        input.image || '/images/pizza-margherita.svg',
        input.accent || 'brand',
        input.veg,
        input.spicy ?? 0,
        input.tags ?? [],
        input.available ?? true,
        input.stock ?? 50,
        input.calories ?? 0,
      ],
    );
    return mapMenuItem(row!);
  }

  async updateMenuItem(menuItemId: string, patch: Partial<MenuItemInput>): Promise<MenuItemRecord | null> {
    const columns: Record<string, string> = {
      name: 'name',
      description: 'description',
      category: 'category',
      basePrice: 'base_price',
      image: 'image',
      accent: 'accent',
      veg: 'veg',
      spicy: 'spicy',
      tags: 'tags',
      available: 'available',
      stock: 'stock',
      calories: 'calories',
    };
    const sets: string[] = [];
    const values: unknown[] = [];
    for (const [key, column] of Object.entries(columns)) {
      const value = (patch as Row)[key];
      if (value !== undefined) {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      }
    }
    if (!sets.length) {
      return this.findMenuItem(menuItemId);
    }
    values.push(menuItemId);
    const row = await queryOne(
      `UPDATE menu_items SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values,
    );
    return row ? mapMenuItem(row) : null;
  }

  async deleteMenuItem(menuItemId: string): Promise<boolean> {
    const rows = await query('DELETE FROM menu_items WHERE id = $1 RETURNING id', [menuItemId]);
    return rows.length > 0;
  }

  async refreshMenuItemRating(menuItemIds: string[]): Promise<void> {
    if (!menuItemIds.length) return;
    await query(
      `UPDATE menu_items m SET
         rating = ROUND(agg.avg_rating::numeric, 1),
         rating_count = agg.rating_count
       FROM (
         SELECT oi.menu_item_id, AVG(o.rating)::numeric AS avg_rating, COUNT(*)::int AS rating_count
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         WHERE o.rating IS NOT NULL AND oi.menu_item_id = ANY($1::text[])
         GROUP BY oi.menu_item_id
       ) agg
       WHERE m.id = agg.menu_item_id`,
      [menuItemIds],
    );
  }

  // -------------------------------------------------------------- toppings
  async listToppings(): Promise<ToppingRecord[]> {
    const rows = await query('SELECT * FROM toppings ORDER BY price ASC, name ASC');
    return rows.map(mapTopping);
  }

  async findTopping(toppingId: string): Promise<ToppingRecord | null> {
    const row = await queryOne('SELECT * FROM toppings WHERE id = $1', [toppingId]);
    return row ? mapTopping(row) : null;
  }

  async updateTopping(toppingId: string, patch: Partial<Omit<ToppingRecord, 'id'>>): Promise<ToppingRecord | null> {
    const sets: string[] = [];
    const values: unknown[] = [];
    for (const key of ['name', 'type', 'price', 'stock', 'available'] as const) {
      const value = (patch as Row)[key];
      if (value !== undefined) {
        values.push(value);
        sets.push(`${key} = $${values.length}`);
      }
    }
    if (!sets.length) return this.findTopping(toppingId);
    values.push(toppingId);
    const row = await queryOne(
      `UPDATE toppings SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values,
    );
    return row ? mapTopping(row) : null;
  }

  // ----------------------------------------------------------------- stock
  async reserveStock(request: StockRequest): Promise<void> {
    await transaction(async (client) => {
      const shortages: { kind: 'menu' | 'topping'; id: string; name: string }[] = [];
      for (const line of request.menuItems) {
        const result = await client.query(
          'UPDATE menu_items SET stock = stock - $2 WHERE id = $1 AND stock >= $2 RETURNING id, name',
          [line.menuItemId, line.quantity],
        );
        if (!result.rowCount) {
          const row = await client.query('SELECT name FROM menu_items WHERE id = $1', [line.menuItemId]);
          shortages.push({ kind: 'menu', id: line.menuItemId, name: row.rows[0]?.name ?? 'Item' });
        }
      }
      for (const line of request.toppings) {
        const result = await client.query(
          'UPDATE toppings SET stock = stock - $2 WHERE id = $1 AND stock >= $2 RETURNING id, name',
          [line.toppingId, line.quantity],
        );
        if (!result.rowCount) {
          const row = await client.query('SELECT name FROM toppings WHERE id = $1', [line.toppingId]);
          shortages.push({ kind: 'topping', id: line.toppingId, name: row.rows[0]?.name ?? 'Topping' });
        }
      }
      if (shortages.length) {
        throw new InsufficientStockError(shortages);
      }
      for (const line of request.menuItems) {
        await client.query(
          'INSERT INTO stock_ledger (id, menu_item_id, delta, reason) VALUES ($1,$2,$3,$4)',
          [id(), line.menuItemId, -line.quantity, 'order-reserved'],
        );
      }
      for (const line of request.toppings) {
        await client.query(
          'INSERT INTO stock_ledger (id, topping_id, delta, reason) VALUES ($1,$2,$3,$4)',
          [id(), line.toppingId, -line.quantity, 'order-reserved'],
        );
      }
    });
  }

  async releaseStock(request: StockRequest): Promise<void> {
    await transaction(async (client) => {
      for (const line of request.menuItems) {
        await client.query('UPDATE menu_items SET stock = stock + $2 WHERE id = $1', [line.menuItemId, line.quantity]);
        await client.query(
          'INSERT INTO stock_ledger (id, menu_item_id, delta, reason) VALUES ($1,$2,$3,$4)',
          [id(), line.menuItemId, line.quantity, 'order-released'],
        );
      }
      for (const line of request.toppings) {
        await client.query('UPDATE toppings SET stock = stock + $2 WHERE id = $1', [line.toppingId, line.quantity]);
        await client.query(
          'INSERT INTO stock_ledger (id, topping_id, delta, reason) VALUES ($1,$2,$3,$4)',
          [id(), line.toppingId, line.quantity, 'order-released'],
        );
      }
    });
  }

  async adjustStock(input: StockAdjustment): Promise<void> {
    await transaction(async (client) => {
      if (input.menuItemId) {
        await client.query('UPDATE menu_items SET stock = GREATEST(0, stock + $2) WHERE id = $1', [
          input.menuItemId,
          input.delta,
        ]);
      }
      if (input.toppingId) {
        await client.query('UPDATE toppings SET stock = GREATEST(0, stock + $2) WHERE id = $1', [
          input.toppingId,
          input.delta,
        ]);
      }
      await client.query(
        'INSERT INTO stock_ledger (id, menu_item_id, topping_id, delta, reason, order_id) VALUES ($1,$2,$3,$4,$5,$6)',
        [id(), input.menuItemId ?? null, input.toppingId ?? null, input.delta, input.reason ?? 'manual-adjustment', input.orderId ?? null],
      );
    });
  }

  async listStockLedger(limit = 50): Promise<StockLedgerRecord[]> {
    const rows = await query('SELECT * FROM stock_ledger ORDER BY created_at DESC LIMIT $1', [limit]);
    return rows.map((row) => ({
      id: row.id,
      menuItemId: row.menu_item_id,
      toppingId: row.topping_id,
      delta: Number(row.delta),
      reason: row.reason,
      orderId: row.order_id,
      createdAt: new Date(row.created_at),
    }));
  }

  // --------------------------------------------------------------- coupons
  async listCoupons(): Promise<CouponRecord[]> {
    const rows = await query('SELECT * FROM coupons ORDER BY created_at ASC');
    return rows.map(mapCoupon);
  }

  async findCouponByCode(code: string): Promise<CouponRecord | null> {
    const row = await queryOne('SELECT * FROM coupons WHERE code = $1', [code.toUpperCase()]);
    return row ? mapCoupon(row) : null;
  }

  async createCoupon(input: CouponInput): Promise<CouponRecord> {
    const row = await queryOne(
      `INSERT INTO coupons (code, description, type, value, min_subtotal, max_discount, active, expires_at, usage_limit)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description, type = EXCLUDED.type,
         value = EXCLUDED.value, min_subtotal = EXCLUDED.min_subtotal, max_discount = EXCLUDED.max_discount,
         active = EXCLUDED.active, expires_at = EXCLUDED.expires_at, usage_limit = EXCLUDED.usage_limit
       RETURNING *`,
      [
        input.code.toUpperCase(),
        input.description,
        input.type,
        input.value,
        input.minSubtotal ?? 0,
        input.maxDiscount ?? null,
        input.active ?? true,
        input.expiresAt ?? null,
        input.usageLimit ?? 0,
      ],
    );
    return mapCoupon(row!);
  }

  async updateCoupon(code: string, patch: Partial<CouponInput>): Promise<CouponRecord | null> {
    const columns: Record<string, string> = {
      description: 'description',
      type: 'type',
      value: 'value',
      minSubtotal: 'min_subtotal',
      maxDiscount: 'max_discount',
      active: 'active',
      expiresAt: 'expires_at',
      usageLimit: 'usage_limit',
    };
    const sets: string[] = [];
    const values: unknown[] = [];
    for (const [key, column] of Object.entries(columns)) {
      const value = (patch as Row)[key];
      if (value !== undefined) {
        values.push(value === '' ? null : value);
        sets.push(`${column} = $${values.length}`);
      }
    }
    if (!sets.length) return this.findCouponByCode(code);
    values.push(code.toUpperCase());
    const row = await queryOne(
      `UPDATE coupons SET ${sets.join(', ')} WHERE code = $${values.length} RETURNING *`,
      values,
    );
    return row ? mapCoupon(row) : null;
  }

  async incrementCouponUsage(code: string): Promise<void> {
    await query('UPDATE coupons SET used_count = used_count + 1 WHERE code = $1', [code.toUpperCase()]);
  }

  // ---------------------------------------------------------------- orders
  async createOrder(input: NewOrder): Promise<OrderRecord> {
    try {
      const row = await queryOne(
        `INSERT INTO orders (id, code, user_id, status, fulfilment, slot, address_id, address_snapshot,
            subtotal, discount, tax, delivery_fee, total, points_redeemed, points_earned, coupon_code,
            payment_method, payment_status, payment_ref, razorpay_order_id, rating, review, delivery_pin,
            rider_id, rider_name, notes, idempotency_key, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,
            COALESCE($28::timestamptz, now()), COALESCE($28::timestamptz, now()))
         RETURNING *`,
        [
          input.id ?? id(),
          input.code,
          input.userId,
          input.status,
          input.fulfilment,
          input.slot,
          input.addressId,
          input.addressSnapshot ? JSON.stringify(input.addressSnapshot) : null,
          input.subtotal,
          input.discount,
          input.tax,
          input.deliveryFee,
          input.total,
          input.pointsRedeemed,
          input.pointsEarned,
          input.couponCode,
          input.paymentMethod,
          input.paymentStatus,
          input.paymentRef ?? null,
          input.razorpayOrderId ?? null,
          input.rating ?? null,
          input.review ?? null,
          input.deliveryPin,
          input.riderId ?? null,
          input.riderName ?? null,
          input.notes ?? null,
          input.idempotencyKey ?? null,
          input.createdAt ?? null,
        ],
      );
      return mapOrder(row!);
    } catch (error) {
      if ((error as { code?: string }).code === '23505' && input.idempotencyKey) {
        const existing = await this.findOrderByIdempotencyKey(input.idempotencyKey);
        if (existing) throw new DuplicateOrderError(existing.id);
      }
      throw error;
    }
  }

  async createOrderItems(items: NewOrderItem[]): Promise<void> {
    if (!items.length) return;
    const columns = 15;
    const placeholders: string[] = [];
    const values: unknown[] = [];
    items.forEach((line, index) => {
      const offset = index * columns;
      placeholders.push(
        `($${offset + 1},$${offset + 2},$${offset + 3},$${offset + 4},$${offset + 5},$${offset + 6},$${offset + 7},$${offset + 8},$${offset + 9},$${offset + 10},$${offset + 11},$${offset + 12},$${offset + 13},$${offset + 14}::jsonb,$${offset + 15})`,
      );
      values.push(
        id(),
        line.orderId,
        line.menuItemId,
        line.name,
        line.image,
        line.category,
        line.quantity,
        line.unitPrice,
        line.lineTotal,
        line.sizeId,
        line.crustId,
        line.halfName,
        line.halfOfItemId,
        JSON.stringify(line.toppings ?? []),
        line.note,
      );
    });
    await query(
      `INSERT INTO order_items (id, order_id, menu_item_id, name, image, category, quantity, unit_price, line_total, size_id, crust_id, half_name, half_of_item_id, toppings, note)
       VALUES ${placeholders}`,
      values,
    );
  }

  async addOrderEvent(orderId: string, status: OrderStatus, actorRole: Role | 'SYSTEM', note?: string | null): Promise<void> {
    await query('INSERT INTO order_events (id, order_id, status, actor_role, note) VALUES ($1,$2,$3,$4,$5)', [
      id(),
      orderId,
      status,
      actorRole,
      note ?? null,
    ]);
  }

  private async hydrate(orders: OrderRecord[]): Promise<OrderWithItems[]> {
    if (!orders.length) return [];
    const ids = orders.map((order) => order.id);
    const itemRows = await query('SELECT * FROM order_items WHERE order_id = ANY($1::text[]) ORDER BY id ASC', [ids]);
    const eventRows = await query('SELECT * FROM order_events WHERE order_id = ANY($1::text[]) ORDER BY at ASC', [ids]);
    const items = itemRows.map(mapOrderItem);
    const events = eventRows.map(mapOrderEvent);
    return orders.map((order) => ({
      ...order,
      items: items.filter((line) => line.orderId === order.id),
      events: events.filter((event) => event.orderId === order.id),
    }));
  }

  async findOrderById(orderId: string): Promise<OrderWithItems | null> {
    const rows = await query('SELECT * FROM orders WHERE id = $1', [orderId]);
    if (!rows.length) return null;
    return (await this.hydrate([mapOrder(rows[0])]))[0];
  }

  async findOrderByCode(code: string): Promise<OrderWithItems | null> {
    const rows = await query('SELECT * FROM orders WHERE code = $1', [code.toUpperCase()]);
    if (!rows.length) return null;
    return (await this.hydrate([mapOrder(rows[0])]))[0];
  }

  async findOrderByIdempotencyKey(key: string): Promise<OrderWithItems | null> {
    const rows = await query('SELECT * FROM orders WHERE idempotency_key = $1', [key]);
    if (!rows.length) return null;
    return (await this.hydrate([mapOrder(rows[0])]))[0];
  }

  async findOrderByRazorpayOrderId(razorpayOrderId: string): Promise<OrderWithItems | null> {
    const rows = await query('SELECT * FROM orders WHERE razorpay_order_id = $1 LIMIT 1', [razorpayOrderId]);
    if (!rows.length) return null;
    return (await this.hydrate([mapOrder(rows[0])]))[0];
  }

  async listOrders(filter: OrderFilter = {}): Promise<OrderWithItems[]> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    if (filter.status?.length) {
      values.push(filter.status);
      conditions.push(`o.status = ANY($${values.length}::text[])`);
    }
    if (filter.userId) {
      values.push(filter.userId);
      conditions.push(`o.user_id = $${values.length}`);
    }
    if (filter.riderId) {
      values.push(filter.riderId);
      conditions.push(`o.rider_id = $${values.length}`);
    }
    if (filter.search) {
      values.push(`%${filter.search}%`);
      conditions.push(`(o.code ILIKE $${values.length} OR u.email ILIKE $${values.length} OR u.name ILIKE $${values.length})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = filter.limit ? `LIMIT ${Math.trunc(filter.limit)}` : '';
    const rows = await query(
      `SELECT o.* FROM orders o JOIN users u ON u.id = o.user_id ${where} ORDER BY o.created_at DESC ${limit}`,
      values,
    );
    return this.hydrate(rows.map(mapOrder));
  }

  async listOrdersByUser(userId: string, limit = 50): Promise<OrderWithItems[]> {
    return this.listOrders({ userId, limit });
  }

  async updateOrder(orderId: string, patch: Partial<OrderRecord>): Promise<OrderWithItems | null> {
    const columns: Record<string, string> = {
      status: 'status',
      paymentStatus: 'payment_status',
      paymentRef: 'payment_ref',
      razorpayOrderId: 'razorpay_order_id',
      riderId: 'rider_id',
      riderName: 'rider_name',
      rating: 'rating',
      review: 'review',
      pointsEarned: 'points_earned',
      notes: 'notes',
    };
    const sets: string[] = [];
    const values: unknown[] = [];
    for (const [key, column] of Object.entries(columns)) {
      const value = (patch as Row)[key];
      if (value !== undefined) {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      }
    }
    if (!sets.length) return this.findOrderById(orderId);
    sets.push('updated_at = now()');
    values.push(orderId);
    const rows = await query(
      `UPDATE orders SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values,
    );
    if (!rows.length) return null;
    return (await this.hydrate([mapOrder(rows[0])]))[0];
  }

  // -------------------------------------------------------------- payments
  async createPayment(input: Omit<PaymentRecord, 'id' | 'createdAt'>): Promise<PaymentRecord> {
    const row = await queryOne(
      `INSERT INTO payments (id, order_id, provider, provider_order_id, provider_payment_id, signature, amount, status, method)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (provider_payment_id) DO NOTHING
       RETURNING *`,
      [
        id(),
        input.orderId,
        input.provider,
        input.providerOrderId,
        input.providerPaymentId,
        input.signature,
        input.amount,
        input.status,
        input.method,
      ],
    );
    if (row) return mapPayment(row);
    const existing = await this.findPaymentByProviderPaymentId(input.providerPaymentId);
    return existing!;
  }

  async findPaymentByProviderPaymentId(providerPaymentId: string): Promise<PaymentRecord | null> {
    const row = await queryOne('SELECT * FROM payments WHERE provider_payment_id = $1', [providerPaymentId]);
    return row ? mapPayment(row) : null;
  }

  async listPaymentsByOrder(orderId: string): Promise<PaymentRecord[]> {
    const rows = await query('SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at ASC', [orderId]);
    return rows.map(mapPayment);
  }

  // ------------------------------------------------------------- favorites
  async listFavorites(userId: string): Promise<string[]> {
    const rows = await query('SELECT menu_item_id FROM favorites WHERE user_id = $1 ORDER BY created_at DESC', [userId]);
    return rows.map((row) => row.menu_item_id);
  }

  async addFavorite(userId: string, menuItemId: string): Promise<void> {
    await query(
      'INSERT INTO favorites (user_id, menu_item_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [userId, menuItemId],
    );
  }

  async removeFavorite(userId: string, menuItemId: string): Promise<void> {
    await query('DELETE FROM favorites WHERE user_id = $1 AND menu_item_id = $2', [userId, menuItemId]);
  }

  // ----------------------------------------------------------------- stats
  async stats(since: Date): Promise<AdminStats> {
    const [totals] = await query<{ orders: string; revenue: string; paid: string; cancelled: string }>(
      `SELECT COUNT(*) AS orders,
              COALESCE(SUM(total) FILTER (WHERE status <> 'CANCELLED'), 0) AS revenue,
              COUNT(*) FILTER (WHERE status <> 'CANCELLED') AS paid,
              COUNT(*) FILTER (WHERE status = 'CANCELLED') AS cancelled
       FROM orders WHERE created_at >= $1`,
      [since],
    );
    const statusRows = await query<{ status: OrderStatus; count: string }>(
      'SELECT status, COUNT(*) AS count FROM orders WHERE created_at >= $1 GROUP BY status ORDER BY count DESC',
      [since],
    );
    const dayRows = await query<{ day: string; revenue: string; orders: string }>(
      `SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
              COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders
       FROM orders WHERE created_at >= $1 AND status <> 'CANCELLED'
       GROUP BY 1 ORDER BY 1 ASC`,
      [since],
    );
    const itemRows = await query<{ name: string; quantity: string; revenue: string }>(
      `SELECT oi.name, SUM(oi.quantity) AS quantity, SUM(oi.line_total) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.created_at >= $1 AND o.status <> 'CANCELLED'
       GROUP BY oi.name ORDER BY quantity DESC LIMIT 6`,
      [since],
    );
    const [userRow] = await query<{ count: string }>('SELECT COUNT(*) AS count FROM users WHERE created_at >= $1', [since]);
    const paidCount = Number(totals?.paid ?? 0);
    const revenue = Number(totals?.revenue ?? 0);

    return {
      range: `${Math.max(1, Math.round((Date.now() - since.getTime()) / 86_400_000))}d`,
      revenue,
      orders: Number(totals?.orders ?? 0),
      averageOrderValue: paidCount ? Math.round(revenue / paidCount) : 0,
      cancelled: Number(totals?.cancelled ?? 0),
      statusBreakdown: statusRows.map((row) => ({ status: row.status, count: Number(row.count) })),
      revenueByDay: dayRows.map((row) => ({ day: row.day, revenue: Number(row.revenue), orders: Number(row.orders) })),
      topItems: itemRows.map((row) => ({ name: row.name, quantity: Number(row.quantity), revenue: Number(row.revenue) })),
      newUsers: Number(userRow?.count ?? 0),
    };
  }

  async reviews(limit = 12): Promise<ReviewRecord[]> {
    const rows = await query(
      `SELECT o.id, o.code, o.rating, o.review, o.updated_at, u.name
       FROM orders o JOIN users u ON u.id = o.user_id
       WHERE o.rating IS NOT NULL
       ORDER BY o.updated_at DESC LIMIT $1`,
      [limit],
    );
    return rows.map((row) => ({
      orderId: row.id,
      code: row.code,
      stars: Number(row.rating),
      comment: row.review,
      customerName: row.name,
      createdAt: new Date(row.updated_at),
    }));
  }
}
