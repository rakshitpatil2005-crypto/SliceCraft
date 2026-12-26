import { randomInt } from 'node:crypto';
import {
  CRUSTS,
  MAX_ITEM_QUANTITY,
  MIN_ORDER_VALUE,
  SIZES,
  type CrustId,
  type Fulfilment,
  type OrderStatus,
  type SizeId,
} from '@shared/constants';
import { canTransition, requiresDeliveryPin } from '@shared/orderState';
import { computeTotals, evaluateCoupon, lineUnitPrice, type PriceableLine, type ToppingRef } from '@shared/pricing';
import { isSlotBookable, slotLabel, etaMinutesFor } from '@shared/slots';
import type { OrderDTO, PriceTotals, CartLinePayload } from '@shared/types';
import type { PaymentMethod } from '@shared/constants';
import { getStore } from '../store';
import { conflict, forbidden, notFound, unprocessable } from '../http';
import type {
  CouponRecord,
  MenuItemRecord,
  OrderRecord,
  OrderWithItems,
  StockRequest,
  Store,
  ToppingRecord,
  UserRecord,
} from '../store/types';
import type { CreateOrderInput } from '@shared/validation';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const makeOrderCode = (): string =>
  `SC-${Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')}`;

export const makeDeliveryPin = (): string => String(randomInt(1000, 10_000));

export interface ResolvedLine {
  key: string;
  menuItem: MenuItemRecord;
  halfItem: MenuItemRecord | null;
  quantity: number;
  sizeId: SizeId | null;
  crustId: CrustId | null;
  toppings: ToppingRecord[];
  note: string | null;
  priceable: PriceableLine;
  unitPrice: number;
  lineTotal: number;
}

export interface PricedCart {
  lines: ResolvedLine[];
  totals: PriceTotals;
  coupon: CouponRecord | null;
  couponError: string | null;
  stock: StockRequest;
}

export interface PriceCartInput {
  items: CartLinePayload[];
  fulfilment: Fulfilment;
  couponCode?: string | null;
  pointsToRedeem?: number;
  pointsBalance?: number;
  store?: Store;
}

const toppingRefs = (toppings: ToppingRecord[]): ToppingRef[] =>
  toppings.map((topping) => ({ id: topping.id, name: topping.name, price: topping.price }));

/**
 * Re-prices a cart from the database. Every price, discount, tax and fee the
 * customer is charged comes from here — the client never sends money values.
 */
export async function priceCart(input: PriceCartInput): Promise<PricedCart> {
  const store = input.store ?? getStore();
  const lines: ResolvedLine[] = [];
  const menuUsage = new Map<string, number>();
  const toppingUsage = new Map<string, number>();

  for (const [index, raw] of input.items.entries()) {
    const quantity = Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.trunc(raw.quantity)));
    const menuItem = await store.findMenuItem(raw.menuItemId);
    if (!menuItem) throw unprocessable('One of the items is no longer on the menu. Please refresh your cart.');
    if (!menuItem.available) throw unprocessable(`${menuItem.name} is sold out right now.`);

    let halfItem: MenuItemRecord | null = null;
    if (raw.halfOfItemId) {
      if (menuItem.category !== 'pizza') throw unprocessable('Half-and-half is only available for pizzas.');
      halfItem = await store.findMenuItem(raw.halfOfItemId);
      if (!halfItem) throw unprocessable('The second half you picked is no longer available.');
      if (halfItem.category !== 'pizza') throw unprocessable('Pick another pizza for the second half.');
      if (!halfItem.available) throw unprocessable(`${halfItem.name} is sold out right now.`);
    }

    let sizeId: SizeId | null = null;
    let crustId: CrustId | null = null;
    let toppings: ToppingRecord[] = [];

    if (menuItem.category === 'pizza') {
      sizeId = raw.sizeId && raw.sizeId in SIZES ? raw.sizeId : 'M';
      crustId = raw.crustId && raw.crustId in CRUSTS ? raw.crustId : 'classic';
      const requestedToppings = [...new Set(raw.toppingIds ?? [])];
      for (const toppingId of requestedToppings) {
        const topping = await store.findTopping(toppingId);
        if (!topping) throw unprocessable('A topping you picked is no longer available.');
        if (!topping.available) throw unprocessable(`${topping.name} is out of stock right now.`);
        toppings.push(topping);
      }
    }

    const priceable: PriceableLine = {
      category: menuItem.category,
      basePrice: menuItem.basePrice,
      halfBasePrice: halfItem ? halfItem.basePrice : null,
      quantity,
      sizeId,
      crustId,
      toppings: toppingRefs(toppings),
    };

    const unitPrice = lineUnitPrice(priceable);

    lines.push({
      key: `${menuItem.id}-${sizeId ?? 'std'}-${crustId ?? 'std'}-${halfItem?.id ?? 'single'}-${toppings
        .map((topping) => topping.id)
        .sort()
        .join('_')}-${index}`,
      menuItem,
      halfItem,
      quantity,
      sizeId,
      crustId,
      toppings,
      note: raw.note ?? null,
      priceable,
      unitPrice,
      lineTotal: unitPrice * quantity,
    });

    menuUsage.set(menuItem.id, (menuUsage.get(menuItem.id) ?? 0) + quantity);
    if (halfItem) {
      // A half base per pizza; round up once per line so stock stays conservative.
      menuUsage.set(halfItem.id, (menuUsage.get(halfItem.id) ?? 0) + Math.ceil(quantity / 2));
    }
    for (const topping of toppings) {
      toppingUsage.set(topping.id, (toppingUsage.get(topping.id) ?? 0) + quantity);
    }
  }

  let coupon: CouponRecord | null = null;
  let couponError: string | null = null;
  if (input.couponCode) {
    coupon = await store.findCouponByCode(input.couponCode);
    if (!coupon) {
      couponError = `Coupon ${input.couponCode.toUpperCase()} does not exist`;
    } else if (!coupon.active) {
      couponError = 'That coupon is no longer active';
    } else if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
      couponError = 'That coupon has expired';
    } else if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
      couponError = 'That coupon has been fully redeemed';
    }
    if (couponError) coupon = null;
  }

  const totals = computeTotals({
    lines: lines.map((line) => line.priceable),
    fulfilment: input.fulfilment,
    coupon,
    pointsToRedeem: input.pointsToRedeem ?? 0,
    pointsBalance: input.pointsBalance ?? 0,
  });

  // Surface "minimum order not met" style rejections so the client can explain them.
  if (coupon && totals.couponDiscount === 0) {
    const evaluation = evaluateCoupon(totals.subtotal, coupon);
    if (!evaluation.ok && evaluation.reason) {
      couponError = evaluation.reason;
      coupon = null;
    }
  }

  return {
    lines,
    totals,
    coupon,
    couponError,
    stock: {
      menuItems: [...menuUsage.entries()].map(([menuItemId, quantity]) => ({ menuItemId, quantity })),
      toppings: [...toppingUsage.entries()].map(([toppingId, quantity]) => ({ toppingId, quantity })),
    },
  };
}

export interface SerializeOptions {
  viewer?: UserRecord | null;
  customer?: UserRecord | null;
}

export function serializeOrder(order: OrderWithItems, options: SerializeOptions = {}): OrderDTO {
  const viewer = options.viewer ?? null;
  const isOwner = viewer?.id === order.userId;
  const canSeePin = isOwner || viewer?.role === 'ADMIN' || viewer?.role === 'KITCHEN';
  const customer = options.customer ?? null;

  return {
    id: order.id,
    code: order.code,
    status: order.status,
    fulfilment: order.fulfilment,
    slot: order.slot,
    slotLabel: slotLabel(order.slot),
    address: order.addressSnapshot ? { id: order.addressId ?? '', ...order.addressSnapshot } : null,
    items: order.items.map((line) => ({
      id: line.id,
      menuItemId: line.menuItemId,
      name: line.name,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
      sizeId: line.sizeId,
      crustId: line.crustId,
      halfName: line.halfName,
      halfOfItemId: line.halfOfItemId,
      toppings: line.toppings ?? [],
      image: line.image,
      category: line.category,
      note: line.note,
    })),
    subtotal: order.subtotal,
    discount: order.discount,
    tax: order.tax,
    deliveryFee: order.deliveryFee,
    total: order.total,
    pointsRedeemed: order.pointsRedeemed,
    pointsEarned: order.pointsEarned,
    couponCode: order.couponCode,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    paymentRef: order.paymentRef,
    rating: order.rating,
    review: order.review,
    riderName: order.riderName,
    etaMinutes: etaMinutesFor(order.status),
    deliveryPin: canSeePin ? order.deliveryPin : null,
    createdAt: order.createdAt.toISOString(),
    events: order.events.map((event) => ({
      status: event.status,
      at: event.at.toISOString(),
      actorRole: event.actorRole,
      note: event.note,
    })),
    ...(customer
      ? { customer: { id: customer.id, name: customer.name, email: customer.email, phone: customer.phone } }
      : {}),
  };
}

export interface CreateOrderResult {
  order: OrderDTO;
  reused: boolean;
}

async function uniqueOrderCode(store: Store): Promise<string> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = makeOrderCode();
    const clash = await store.findOrderByCode(code);
    if (!clash) return code;
  }
  return `SC-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

export async function createOrderForUser(input: {
  user: UserRecord;
  payload: CreateOrderInput;
  now?: Date;
}): Promise<CreateOrderResult> {
  const store = getStore();
  const now = input.now ?? new Date();
  const { payload, user } = input;

  if (payload.idempotencyKey) {
    const existing = await store.findOrderByIdempotencyKey(payload.idempotencyKey);
    if (existing) {
      return { order: serializeOrder(existing, { viewer: user, customer: user }), reused: true };
    }
  }

  const priced = await priceCart({
    items: payload.items,
    fulfilment: payload.fulfilment,
    couponCode: payload.couponCode ?? null,
    pointsToRedeem: payload.pointsToRedeem ?? 0,
    pointsBalance: user.loyaltyPoints,
    store,
  });

  if (priced.couponError) throw unprocessable(priced.couponError);
  if (priced.totals.subtotal < MIN_ORDER_VALUE) {
    throw unprocessable(`Minimum order value is ₹${MIN_ORDER_VALUE}. Add a little more to your cart.`);
  }
  if (!isSlotBookable(now, payload.slot)) {
    throw unprocessable('That delivery slot just closed. Please pick another one.');
  }

  let addressSnapshot: OrderRecord['addressSnapshot'] = null;
  if (payload.fulfilment === 'DELIVERY') {
    if (!payload.addressId) throw unprocessable('Choose a delivery address first');
    const address = await store.findAddress(payload.addressId);
    if (!address) throw unprocessable('That address no longer exists');
    if (address.userId !== user.id) throw forbidden('That address belongs to another account');
    addressSnapshot = {
      label: address.label,
      name: address.name,
      phone: address.phone,
      house: address.house,
      street: address.street,
      area: address.area,
      city: address.city,
      pincode: address.pincode,
      landmark: address.landmark,
    };
  }

  const paymentMethod: PaymentMethod = payload.paymentMethod;
  const status: OrderStatus = 'PLACED';
  const paymentStatus = paymentMethod === 'COD' ? 'CASH_ON_DELIVERY' : 'PENDING';
  const code = await uniqueOrderCode(store);
  const deliveryPin = makeDeliveryPin();

  await store.reserveStock(priced.stock);

  try {
    const order = await store.createOrder({
      code,
      userId: user.id,
      status,
      fulfilment: payload.fulfilment,
      slot: payload.slot,
      addressId: payload.addressId ?? null,
      addressSnapshot,
      subtotal: priced.totals.subtotal,
      discount: priced.totals.discount,
      tax: priced.totals.tax,
      deliveryFee: priced.totals.deliveryFee,
      total: priced.totals.total,
      pointsRedeemed: priced.totals.pointsRedeemed,
      pointsEarned: priced.totals.pointsEarned,
      couponCode: priced.coupon?.code ?? null,
      paymentMethod,
      paymentStatus,
      deliveryPin,
      notes: payload.notes ?? null,
      idempotencyKey: payload.idempotencyKey ?? null,
    });

    await store.createOrderItems(
      priced.lines.map((line) => ({
        orderId: order.id,
        menuItemId: line.menuItem.id,
        name: line.menuItem.name,
        image: line.menuItem.image,
        category: line.menuItem.category,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
        sizeId: line.sizeId,
        crustId: line.crustId,
        halfName: line.halfItem?.name ?? null,
        halfOfItemId: line.halfItem?.id ?? null,
        toppings: toppingRefs(line.toppings),
        note: line.note,
      })),
    );

    await store.addOrderEvent(order.id, 'PLACED', 'SYSTEM', 'Order received');
    if (priced.coupon) await store.incrementCouponUsage(priced.coupon.code);
    if (priced.totals.pointsRedeemed > 0) {
      await store.addLoyaltyPoints(user.id, -priced.totals.pointsRedeemed, `Redeemed on ${order.code}`, order.id);
    }

    const hydrated = await store.findOrderById(order.id);
    return {
      order: serializeOrder(hydrated ?? { ...order, items: [], events: [] }, { viewer: user, customer: user }),
      reused: false,
    };
  } catch (error) {
    await store.releaseStock(priced.stock);
    throw error;
  }
}

export async function changeOrderStatus(input: {
  orderId: string;
  nextStatus: OrderStatus;
  actor: UserRecord;
  pin?: string;
  note?: string | null;
}): Promise<OrderDTO> {
  const store = getStore();
  const order = await store.findOrderById(input.orderId);
  if (!order) throw notFound('Order not found');

  if (!canTransition(order.status, input.nextStatus, input.actor.role, order.fulfilment)) {
    throw conflict(
      `Cannot move this order from ${order.status} to ${input.nextStatus} as ${input.actor.role.toLowerCase()}`,
    );
  }

  if (requiresDeliveryPin(order.status, input.nextStatus)) {
    if (!input.pin) throw unprocessable('Enter the 4-digit PIN from the customer');
    if (input.pin !== order.deliveryPin) throw unprocessable('That PIN does not match this order');
  }

  const patch: Parameters<Store['updateOrder']>[1] = { status: input.nextStatus };
  if (input.nextStatus === 'OUT_FOR_DELIVERY') {
    patch.riderId = input.actor.id;
    patch.riderName = input.actor.name;
  }
  if (input.nextStatus === 'DELIVERED') {
    if (order.paymentMethod === 'COD') patch.paymentStatus = 'PAID';
    patch.pointsEarned = order.pointsEarned;
  }

  const updated = await store.updateOrder(order.id, patch);
  if (!updated) throw notFound('Order not found');
  await store.addOrderEvent(
    order.id,
    input.nextStatus,
    input.actor.role,
    input.note ?? (input.nextStatus === 'DELIVERED' ? 'Handed over successfully' : null),
  );

  if (input.nextStatus === 'DELIVERED' && order.pointsEarned > 0) {
    const alreadyCredited = order.events.some((event) => event.status === 'DELIVERED');
    if (!alreadyCredited) {
      await store.addLoyaltyPoints(order.userId, order.pointsEarned, `Earned on ${order.code}`, order.id);
    }
  }

  const fresh = await store.findOrderById(order.id);
  return serializeOrder(fresh ?? updated, { viewer: input.actor });
}

export async function cancelOrder(input: {
  orderId: string;
  actor: UserRecord;
  note?: string | null;
}): Promise<OrderDTO> {
  const store = getStore();
  const order = await store.findOrderById(input.orderId);
  if (!order) throw notFound('Order not found');

  const isOwner = order.userId === input.actor.id;
  const isAdmin = input.actor.role === 'ADMIN';
  if (!isOwner && !isAdmin) throw forbidden('You can only cancel your own orders');

  const cancellable = order.status === 'PLACED' || order.status === 'CONFIRMED';
  if (!cancellable) {
    throw conflict(
      'This order is already in the kitchen and can no longer be cancelled. Please call the outlet instead.',
    );
  }

  const patch: Parameters<Store['updateOrder']>[1] = { status: 'CANCELLED' };
  if (order.paymentStatus === 'PAID') patch.paymentStatus = 'REFUND_INITIATED';
  const updated = await store.updateOrder(order.id, patch);
  if (!updated) throw notFound('Order not found');

  await store.addOrderEvent(order.id, 'CANCELLED', isOwner ? 'CUSTOMER' : 'ADMIN', input.note ?? 'Cancelled before preparation');

  await store.releaseStock({
    menuItems: order.items.map((line) => ({ menuItemId: line.menuItemId, quantity: line.quantity })),
    toppings: order.items.flatMap((line) =>
      (line.toppings ?? []).map((topping) => ({ toppingId: topping.id, quantity: line.quantity })),
    ),
  });

  if (order.pointsRedeemed > 0) {
    await store.addLoyaltyPoints(order.userId, order.pointsRedeemed, `Refunded from ${order.code}`, order.id);
  }

  const fresh = await store.findOrderById(order.id);
  return serializeOrder(fresh ?? updated, { viewer: input.actor });
}

export async function rateOrder(input: {
  orderId: string;
  user: UserRecord;
  stars: number;
  comment?: string | null;
}): Promise<OrderDTO> {
  const store = getStore();
  const order = await store.findOrderById(input.orderId);
  if (!order) throw notFound('Order not found');
  if (order.userId !== input.user.id) throw forbidden('You can only rate your own orders');
  if (order.status !== 'DELIVERED') throw unprocessable('You can rate an order once it is delivered');

  const updated = await store.updateOrder(order.id, {
    rating: input.stars,
    review: input.comment?.trim() ? input.comment.trim() : null,
  });
  if (!updated) throw notFound('Order not found');

  await store.refreshMenuItemRating([...new Set(order.items.map((line) => line.menuItemId))]);
  await store.addOrderEvent(order.id, 'DELIVERED', 'CUSTOMER', `Rated ${input.stars}/5`);
  const fresh = await store.findOrderById(order.id);
  return serializeOrder(fresh ?? updated, { viewer: input.user });
}

export async function getOrderForViewer(input: {
  orderId?: string;
  code?: string;
  viewer: UserRecord;
}): Promise<OrderDTO> {
  const store = getStore();
  const order = input.orderId
    ? await store.findOrderById(input.orderId)
    : input.code
      ? await store.findOrderByCode(input.code)
      : null;
  if (!order) throw notFound('Order not found');

  const isOwner = order.userId === input.viewer.id;
  const isStaff = input.viewer.role === 'ADMIN' || input.viewer.role === 'KITCHEN' || input.viewer.role === 'RIDER';
  if (!isOwner && !isStaff) throw forbidden('This order belongs to another account');

  const customer = await store.findUserById(order.userId);
  return serializeOrder(order, { viewer: input.viewer, customer: isStaff ? customer : input.viewer });
}

export async function listOrdersForViewer(input: {
  viewer: UserRecord;
  status?: OrderStatus[];
  scope?: 'customer' | 'kitchen' | 'rider' | 'all';
  search?: string;
  limit?: number;
}): Promise<OrderDTO[]> {
  const store = getStore();
  const { viewer } = input;
  let orders: OrderWithItems[];

  if (viewer.role === 'CUSTOMER') {
    orders = await store.listOrdersByUser(viewer.id, input.limit ?? 50);
  } else if (input.scope === 'kitchen' || viewer.role === 'KITCHEN') {
    orders = await store.listOrders({
      status: input.status ?? ['PLACED', 'CONFIRMED', 'PREPARING', 'READY'],
      search: input.search,
      limit: input.limit ?? 60,
    });
  } else if (input.scope === 'rider' || viewer.role === 'RIDER') {
    orders = await store.listOrders({
      status: input.status ?? ['READY', 'OUT_FOR_DELIVERY', 'DELIVERED'],
      search: input.search,
      limit: input.limit ?? 60,
    });
  } else {
    orders = await store.listOrders({ status: input.status, search: input.search, limit: input.limit ?? 100 });
  }

  return Promise.all(
    orders.map(async (order) => {
      const customer = await store.findUserById(order.userId);
      return serializeOrder(order, { viewer, customer });
    }),
  );
}
