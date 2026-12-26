import { Router } from 'express';
import { ORDER_STATUSES, type OrderStatus } from '@shared/constants';
import { deliverSchema, statusUpdateSchema } from '@shared/validation';
import { requireRole } from '../auth';
import { asyncHandler, parse, unprocessable } from '../http';
import { changeOrderStatus, getOrderForViewer, listOrdersForViewer } from '../services/orders';

export const staffRouter = Router();

staffRouter.use(requireRole('KITCHEN', 'RIDER', 'ADMIN'));

staffRouter.get(
  '/staff/orders',
  asyncHandler(async (req, res) => {
    const scope = req.query.scope === 'rider' ? 'rider' : req.query.scope === 'kitchen' ? 'kitchen' : 'all';
    const statusParam = typeof req.query.status === 'string' ? req.query.status.split(',') : undefined;
    const status = statusParam?.filter((value): value is OrderStatus =>
      (ORDER_STATUSES as readonly string[]).includes(value),
    );
    const orders = await listOrdersForViewer({
      viewer: req.user!,
      scope,
      status: status?.length ? status : undefined,
      limit: Number(req.query.limit ?? 80),
    });
    res.json({ items: orders, scope });
  }),
);

staffRouter.get(
  '/staff/orders/:id',
  asyncHandler(async (req, res) => {
    const order = await getOrderForViewer({ orderId: req.params.id, viewer: req.user! });
    res.json({ order });
  }),
);

/** One endpoint for every status change; role + transition rules are enforced server-side. */
staffRouter.post(
  '/staff/orders/:id/status',
  asyncHandler(async (req, res) => {
    const input = parse(statusUpdateSchema, req.body);
    const order = await changeOrderStatus({
      orderId: req.params.id,
      nextStatus: input.status,
      actor: req.user!,
      pin: input.pin,
      note: input.note ?? null,
    });
    res.json({ order });
  }),
);

/** Rider confirms handover with the customer's 4-digit PIN. */
staffRouter.post(
  '/staff/orders/:id/deliver',
  requireRole('RIDER', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const input = parse(deliverSchema, req.body);
    const order = await changeOrderStatus({
      orderId: req.params.id,
      nextStatus: 'DELIVERED',
      actor: req.user!,
      pin: input.pin,
      note: 'Delivery confirmed with PIN',
    });
    res.json({ order });
  }),
);

staffRouter.post(
  '/staff/orders/:id/claim',
  asyncHandler(async (req, res) => {
    if (req.user!.role === 'KITCHEN') throw unprocessable('Kitchen accounts cannot claim deliveries');
    const order = await getOrderForViewer({ orderId: req.params.id, viewer: req.user! });
    if (order.status !== 'READY') throw unprocessable('Only ready orders can be picked up');
    const updated = await changeOrderStatus({
      orderId: order.id,
      nextStatus: 'OUT_FOR_DELIVERY',
      actor: req.user!,
      note: 'Rider picked up the order',
    });
    res.json({ order: updated });
  }),
);
