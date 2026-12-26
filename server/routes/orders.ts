import { Router } from 'express';
import { ORDER_STATUSES, type OrderStatus } from '@shared/constants';
import { createOrderSchema, quoteSchema, ratingSchema } from '@shared/validation';
import type { PricedLine } from '@shared/types';
import { requireAuth, optionalAuth } from '../auth';
import { asyncHandler, parse, unprocessable } from '../http';
import { rateLimit } from '../rateLimit';
import { getStore } from '../store';
import {
  cancelOrder,
  createOrderForUser,
  getOrderForViewer,
  listOrdersForViewer,
  priceCart,
  rateOrder,
} from '../services/orders';

export const ordersRouter = Router();

const orderLimiter = rateLimit({
  windowMs: 10 * 60_000,
  max: 40,
  keyPrefix: 'orders',
  message: 'You are placing orders very quickly. Please wait a moment.',
});

ordersRouter.post(
  '/orders/quote',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const input = parse(quoteSchema, req.body);
    const priced = await priceCart({
      items: input.items,
      fulfilment: input.fulfilment,
      couponCode: input.couponCode ?? null,
      pointsToRedeem: input.pointsToRedeem ?? 0,
      pointsBalance: req.user?.loyaltyPoints ?? 0,
    });

    const lines: PricedLine[] = priced.lines.map((line) => ({
      key: line.key,
      menuItemId: line.menuItem.id,
      name: line.menuItem.name,
      category: line.menuItem.category,
      image: line.menuItem.image,
      quantity: line.quantity,
      sizeId: line.sizeId,
      crustId: line.crustId,
      halfName: line.halfItem?.name ?? null,
      halfOfItemId: line.halfItem?.id ?? null,
      toppingNames: line.toppings.map((topping) => topping.name),
      toppings: line.toppings.map((topping) => ({ id: topping.id, name: topping.name, price: topping.price })),
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
      note: line.note,
    }));

    res.json({
      lines,
      totals: priced.totals,
      coupon: priced.coupon
        ? { code: priced.coupon.code, description: priced.coupon.description, type: priced.coupon.type, value: priced.coupon.value }
        : null,
      couponError: priced.couponError,
    });
  }),
);

ordersRouter.post(
  '/orders',
  requireAuth,
  orderLimiter,
  asyncHandler(async (req, res) => {
    const payload = parse(createOrderSchema, req.body);
    const headerKey = req.header('idempotency-key');
    if (headerKey) payload.idempotencyKey = headerKey.slice(0, 80);

    const result = await createOrderForUser({ user: req.user!, payload });
    res.status(result.reused ? 200 : 201).json({
      order: result.order,
      reused: result.reused,
    });
  }),
);

ordersRouter.get(
  '/orders',
  requireAuth,
  asyncHandler(async (req, res) => {
    const statusParam = typeof req.query.status === 'string' ? req.query.status.split(',') : undefined;
    const status = statusParam?.filter((value): value is OrderStatus =>
      (ORDER_STATUSES as readonly string[]).includes(value),
    );
    const scope = typeof req.query.scope === 'string' ? req.query.scope : undefined;
    if (scope === 'kitchen' && !['KITCHEN', 'ADMIN'].includes(req.user!.role)) {
      throw unprocessable('Kitchen view is restricted');
    }
    if (scope === 'rider' && !['RIDER', 'ADMIN', 'KITCHEN'].includes(req.user!.role)) {
      throw unprocessable('Rider view is restricted');
    }
    const orders = await listOrdersForViewer({
      viewer: req.user!,
      status: status?.length ? status : undefined,
      scope: scope as 'customer' | 'kitchen' | 'rider' | 'all' | undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      limit: Number(req.query.limit ?? 60),
    });
    res.json({ items: orders });
  }),
);

ordersRouter.get(
  '/orders/code/:code',
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await getOrderForViewer({ code: req.params.code, viewer: req.user! });
    res.json({ order });
  }),
);

ordersRouter.get(
  '/orders/:id/track',
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await getOrderForViewer({ orderId: req.params.id, viewer: req.user! });
    res.json({
      order,
      live: !['DELIVERED', 'CANCELLED'].includes(order.status),
      polledAt: new Date().toISOString(),
    });
  }),
);

ordersRouter.get(
  '/orders/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await getOrderForViewer({ orderId: req.params.id, viewer: req.user! });
    res.json({ order });
  }),
);

ordersRouter.post(
  '/orders/:id/cancel',
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await cancelOrder({
      orderId: req.params.id,
      actor: req.user!,
      note: typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 200) : null,
    });
    res.json({ order });
  }),
);

ordersRouter.post(
  '/orders/:id/rating',
  requireAuth,
  asyncHandler(async (req, res) => {
    const input = parse(ratingSchema, req.body);
    const order = await rateOrder({
      orderId: req.params.id,
      user: req.user!,
      stars: input.stars,
      comment: input.comment ?? null,
    });
    res.json({ order });
  }),
);

// Reorder helper: rebuilds a cart payload from a past order so the client can
// drop it straight into the (server-priced) cart store.
ordersRouter.post(
  '/orders/:id/reorder',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = getStore();
    const order = await getOrderForViewer({ orderId: req.params.id, viewer: req.user! });
    const items: {
      menuItemId: string;
      quantity: number;
      sizeId?: string;
      crustId?: string;
      toppingIds: string[];
      note?: string | null;
    }[] = [];
    const skipped: string[] = [];

    for (const line of order.items) {
      const menuItem = await store.findMenuItem(line.menuItemId);
      if (!menuItem || !menuItem.available || menuItem.stock <= 0) {
        skipped.push(line.name);
        continue;
      }
      const toppingIds: string[] = [];
      for (const topping of line.toppings) {
        const found = await store.findTopping(topping.id);
        if (found?.available && found.stock > 0) toppingIds.push(found.id);
      }
      items.push({
        menuItemId: menuItem.id,
        quantity: line.quantity,
        sizeId: line.sizeId ?? undefined,
        crustId: line.crustId ?? undefined,
        toppingIds,
        note: line.note,
      });
    }

    if (!items.length) throw unprocessable('Nothing from this order is available right now');
    res.json({ items, skipped });
  }),
);
