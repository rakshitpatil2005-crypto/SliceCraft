import { Router } from 'express';
import { couponSchema, couponUpdateSchema, menuItemSchema, menuItemUpdateSchema, roleUpdateSchema, stockUpdateSchema, toppingSchema } from '@shared/validation';
import { requireRole } from '../auth';
import { asyncHandler, conflict, notFound, parse, unprocessable } from '../http';
import { getStore } from '../store';
import { getOrderForViewer, listOrdersForViewer } from '../services/orders';
import { toMenuItemDTO } from './menu';

export const adminRouter = Router();

adminRouter.use(requireRole('ADMIN'));

adminRouter.get(
  '/admin/stats',
  asyncHandler(async (req, res) => {
    const range = typeof req.query.range === 'string' ? req.query.range : '7d';
    const days = range === '90d' ? 90 : range === '30d' ? 30 : 7;
    const since = new Date(Date.now() - days * 86_400_000);
    const store = getStore();
    const [stats, reviews, ledger] = await Promise.all([
      store.stats(since),
      store.reviews(8),
      store.listStockLedger(12),
    ]);
    res.json({
      stats: { ...stats, range },
      reviews: reviews.map((review) => ({
        ...review,
        createdAt: review.createdAt.toISOString(),
      })),
      stockLedger: ledger.map((entry) => ({
        ...entry,
        createdAt: entry.createdAt.toISOString(),
      })),
    });
  }),
);

adminRouter.get(
  '/admin/users',
  asyncHandler(async (_req, res) => {
    const store = getStore();
    const users = await store.listUsers();
    res.json({
      items: users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        loyaltyPoints: user.loyaltyPoints,
        createdAt: user.createdAt.toISOString(),
      })),
    });
  }),
);

adminRouter.patch(
  '/admin/users/:id/role',
  asyncHandler(async (req, res) => {
    const input = parse(roleUpdateSchema, req.body);
    if (req.params.id === req.user!.id) throw unprocessable('You cannot change your own role');
    const updated = await getStore().updateUserRole(req.params.id, input.role);
    if (!updated) throw notFound('User not found');
    res.json({ user: { id: updated.id, role: updated.role, name: updated.name, email: updated.email } });
  }),
);

adminRouter.get(
  '/admin/menu',
  asyncHandler(async (_req, res) => {
    const store = getStore();
    const items = await store.listMenuItems();
    res.json({ items: items.map(toMenuItemDTO) });
  }),
);

adminRouter.post(
  '/admin/menu',
  asyncHandler(async (req, res) => {
    const input = parse(menuItemSchema, req.body);
    const item = await getStore().createMenuItem(input);
    res.status(201).json({ item: toMenuItemDTO(item) });
  }),
);

adminRouter.patch(
  '/admin/menu/:id',
  asyncHandler(async (req, res) => {
    const input = parse(menuItemUpdateSchema, req.body);
    const item = await getStore().updateMenuItem(req.params.id, input);
    if (!item) throw notFound('Menu item not found');
    res.json({ item: toMenuItemDTO(item) });
  }),
);

adminRouter.delete(
  '/admin/menu/:id',
  asyncHandler(async (req, res) => {
    const removed = await getStore().deleteMenuItem(req.params.id);
    if (!removed) throw notFound('Menu item not found');
    res.json({ ok: true });
  }),
);

adminRouter.get(
  '/admin/toppings',
  asyncHandler(async (_req, res) => {
    const toppings = await getStore().listToppings();
    res.json({ items: toppings });
  }),
);

adminRouter.patch(
  '/admin/toppings/:id',
  asyncHandler(async (req, res) => {
    const input = parse(toppingSchema.partial(), req.body);
    const topping = await getStore().updateTopping(req.params.id, input);
    if (!topping) throw notFound('Topping not found');
    res.json({ topping });
  }),
);

adminRouter.post(
  '/admin/stock',
  asyncHandler(async (req, res) => {
    const input = parse(stockUpdateSchema, req.body);
    if (!input.menuItemId && !input.toppingId) throw unprocessable('Pick a menu item or a topping to adjust');
    await getStore().adjustStock(input);
    res.json({ ok: true });
  }),
);

adminRouter.get(
  '/admin/stock/ledger',
  asyncHandler(async (_req, res) => {
    const ledger = await getStore().listStockLedger(40);
    res.json({ items: ledger.map((entry) => ({ ...entry, createdAt: entry.createdAt.toISOString() })) });
  }),
);

adminRouter.get(
  '/admin/coupons',
  asyncHandler(async (_req, res) => {
    const coupons = await getStore().listCoupons();
    res.json({
      items: coupons.map((coupon) => ({
        ...coupon,
        expiresAt: coupon.expiresAt ? coupon.expiresAt.toISOString() : null,
        createdAt: coupon.createdAt.toISOString(),
      })),
    });
  }),
);

adminRouter.post(
  '/admin/coupons',
  asyncHandler(async (req, res) => {
    const input = parse(couponSchema, req.body);
    const coupon = await getStore().createCoupon(input);
    res.status(201).json({ coupon });
  }),
);

adminRouter.patch(
  '/admin/coupons/:code',
  asyncHandler(async (req, res) => {
    const input = parse(couponUpdateSchema, req.body);
    const coupon = await getStore().updateCoupon(req.params.code, input);
    if (!coupon) throw notFound('Coupon not found');
    res.json({ coupon });
  }),
);

adminRouter.get(
  '/admin/orders',
  asyncHandler(async (req, res) => {
    const orders = await listOrdersForViewer({
      viewer: req.user!,
      scope: 'all',
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      limit: Number(req.query.limit ?? 100),
    });
    res.json({ items: orders });
  }),
);

adminRouter.get(
  '/admin/orders/:id',
  asyncHandler(async (req, res) => {
    const order = await getOrderForViewer({ orderId: req.params.id, viewer: req.user! });
    res.json({ order });
  }),
);

/** Orders that need a human look: duplicate payments or refunds in flight. */
adminRouter.get(
  '/admin/payments/attention',
  asyncHandler(async (_req, res) => {
    const store = getStore();
    const orders = await store.listOrders({ limit: 200 });
    const flagged = [];
    for (const order of orders) {
      const payments = await store.listPaymentsByOrder(order.id);
      const duplicates = payments.filter((payment) => payment.status === 'DUPLICATE');
      const refunds = order.paymentStatus === 'REFUND_INITIATED';
      if (duplicates.length || refunds) {
        flagged.push({
          orderId: order.id,
          code: order.code,
          total: order.total,
          paymentStatus: order.paymentStatus,
          duplicatePayments: duplicates.map((payment) => ({
            providerPaymentId: payment.providerPaymentId,
            amount: payment.amount,
            createdAt: payment.createdAt.toISOString(),
          })),
          refundNeeded: refunds,
        });
      }
    }
    res.json({ items: flagged });
  }),
);

adminRouter.post(
  '/admin/coupons/:code/duplicate',
  asyncHandler(async (req, res) => {
    const store = getStore();
    const source = await store.findCouponByCode(req.params.code);
    if (!source) throw notFound('Coupon not found');
    const code = `${source.code}${Math.floor(Math.random() * 90 + 10)}`.slice(0, 24);
    if (await store.findCouponByCode(code)) throw conflict('That coupon code already exists');
    const coupon = await store.createCoupon({
      code,
      description: source.description,
      type: source.type,
      value: source.value,
      minSubtotal: source.minSubtotal,
      maxDiscount: source.maxDiscount,
      active: false,
      expiresAt: null,
      usageLimit: source.usageLimit,
    });
    res.status(201).json({ coupon });
  }),
);
