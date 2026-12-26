import { Router } from 'express';
import { toPaise } from '@shared/pricing';
import { simulatePaymentSchema, verifyPaymentSchema } from '@shared/validation';
import type { PaymentIntentDTO } from '@shared/types';
import { env } from '../env';
import { requireAuth } from '../auth';
import { asyncHandler, conflict, forbidden, notFound, parse, unprocessable } from '../http';
import { logger } from '../logger';
import { rateLimit } from '../rateLimit';
import { getStore } from '../store';
import { serializeOrder } from '../services/orders';
import {
  createRazorpayOrder,
  simulatorPaymentId,
  simulatorSignature,
  verifyPaymentSignature,
  verifyWebhookSignature,
} from '../services/razorpay';

export const paymentsRouter = Router();

const paymentLimiter = rateLimit({ windowMs: 5 * 60_000, max: 60, keyPrefix: 'payments' });

const simulatorMessage =
  'Payment simulator — Razorpay test keys are not configured on this deployment. No real money moves.';

paymentsRouter.get(
  '/payments/config',
  asyncHandler(async (_req, res) => {
    res.json({
      mode: env.paymentsMode,
      keyId: env.paymentsMode === 'razorpay' ? env.razorpayKeyId : null,
      message:
        env.paymentsMode === 'razorpay'
          ? 'Razorpay test mode is configured. Use test UPI/card details at checkout.'
          : simulatorMessage,
    });
  }),
);

paymentsRouter.post(
  '/payments/intent',
  requireAuth,
  paymentLimiter,
  asyncHandler(async (req, res) => {
    const store = getStore();
    const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId : '';
    if (!orderId) throw unprocessable('orderId is required');
    const order = await store.findOrderById(orderId);
    if (!order) throw notFound('Order not found');
    if (order.userId !== req.user!.id) throw forbidden('This order belongs to another account');
    if (order.paymentMethod === 'COD') throw conflict('This order is cash on delivery — no online payment needed');
    if (order.paymentStatus === 'PAID') throw conflict('This order is already paid');
    if (order.status === 'CANCELLED') throw conflict('This order has been cancelled');

    if (env.paymentsMode === 'simulator') {
      const body: PaymentIntentDTO = {
        mode: 'simulator',
        orderId: order.id,
        amount: toPaise(order.total),
        currency: 'INR',
        keyId: null,
        razorpayOrderId: null,
        message: simulatorMessage,
      };
      res.json(body);
      return;
    }

    let razorpayOrderId = order.razorpayOrderId;
    if (!razorpayOrderId) {
      const created = await createRazorpayOrder({
        amountPaise: toPaise(order.total),
        receipt: order.code,
        notes: { orderId: order.id, code: order.code },
      });
      razorpayOrderId = created.id;
      await store.updateOrder(order.id, { razorpayOrderId });
    }

    const body: PaymentIntentDTO = {
      mode: 'razorpay',
      orderId: order.id,
      amount: toPaise(order.total),
      currency: 'INR',
      keyId: env.razorpayKeyId,
      razorpayOrderId,
      message: 'Razorpay test mode — no real money will be captured.',
    };
    res.json(body);
  }),
);

paymentsRouter.post(
  '/payments/verify',
  requireAuth,
  paymentLimiter,
  asyncHandler(async (req, res) => {
    const input = parse(verifyPaymentSchema, req.body);
    const store = getStore();
    const order = await store.findOrderById(input.orderId);
    if (!order) throw notFound('Order not found');
    if (order.userId !== req.user!.id) throw forbidden('This order belongs to another account');

    if (!env.razorpayConfigured) {
      throw conflict('Razorpay is not configured on this deployment — use the payment simulator.');
    }

    const valid = verifyPaymentSignature({
      razorpayOrderId: input.razorpayOrderId,
      razorpayPaymentId: input.razorpayPaymentId,
      razorpaySignature: input.razorpaySignature,
    });
    if (!valid) {
      logger.warn('invalid payment signature', { orderId: order.id });
      await store.createPayment({
        orderId: order.id,
        provider: 'razorpay',
        providerOrderId: input.razorpayOrderId,
        providerPaymentId: input.razorpayPaymentId,
        signature: input.razorpaySignature,
        amount: toPaise(order.total),
        status: 'FAILED',
        method: order.paymentMethod,
      });
      throw unprocessable('We could not verify that payment. No money has been captured — please try again.');
    }

    if (order.razorpayOrderId && order.razorpayOrderId !== input.razorpayOrderId) {
      throw unprocessable('That payment was made for a different order');
    }

    const existing = await store.findPaymentByProviderPaymentId(input.razorpayPaymentId);
    if (existing) {
      const fresh = await store.findOrderById(order.id);
      res.json({ order: serializeOrder(fresh!, { viewer: req.user! }), duplicate: true });
      return;
    }

    if (order.paymentStatus === 'PAID') {
      await store.createPayment({
        orderId: order.id,
        provider: 'razorpay',
        providerOrderId: input.razorpayOrderId,
        providerPaymentId: input.razorpayPaymentId,
        signature: input.razorpaySignature,
        amount: toPaise(order.total),
        status: 'DUPLICATE',
        method: order.paymentMethod,
      });
      const fresh = await store.findOrderById(order.id);
      res.json({
        order: serializeOrder(fresh!, { viewer: req.user! }),
        duplicate: true,
        message: 'This order was already paid. Our team will refund the extra payment.',
      });
      return;
    }

    await store.createPayment({
      orderId: order.id,
      provider: 'razorpay',
      providerOrderId: input.razorpayOrderId,
      providerPaymentId: input.razorpayPaymentId,
      signature: input.razorpaySignature,
      amount: toPaise(order.total),
      status: 'PAID',
      method: order.paymentMethod,
    });
    await store.updateOrder(order.id, { paymentStatus: 'PAID', paymentRef: input.razorpayPaymentId });
    await store.addOrderEvent(order.id, order.status, 'SYSTEM', 'Payment captured (Razorpay)');

    const fresh = await store.findOrderById(order.id);
    res.json({ order: serializeOrder(fresh!, { viewer: req.user! }), duplicate: false });
  }),
);

/** Only available when Razorpay keys are absent — see the labelled simulator in the UI. */
paymentsRouter.post(
  '/payments/simulate',
  requireAuth,
  paymentLimiter,
  asyncHandler(async (req, res) => {
    if (env.paymentsMode === 'razorpay') {
      throw forbidden('The payment simulator is disabled because Razorpay keys are configured');
    }
    const input = parse(simulatePaymentSchema, req.body);
    const store = getStore();
    const order = await store.findOrderById(input.orderId);
    if (!order) throw notFound('Order not found');
    if (order.userId !== req.user!.id) throw forbidden('This order belongs to another account');
    if (order.paymentStatus === 'PAID') {
      const fresh = await store.findOrderById(order.id);
      res.json({ order: serializeOrder(fresh!, { viewer: req.user! }), duplicate: true });
      return;
    }
    if (order.status === 'CANCELLED') throw conflict('This order has been cancelled');

    const paymentId = simulatorPaymentId();
    if (input.outcome === 'failure') {
      await store.createPayment({
        orderId: order.id,
        provider: 'simulator',
        providerOrderId: null,
        providerPaymentId: paymentId,
        signature: null,
        amount: toPaise(order.total),
        status: 'FAILED',
        method: order.paymentMethod,
      });
      await store.updateOrder(order.id, { paymentStatus: 'FAILED' });
      await store.addOrderEvent(order.id, order.status, 'SYSTEM', 'Simulated payment failed');
      const fresh = await store.findOrderById(order.id);
      res.status(402).json({
        order: serializeOrder(fresh!, { viewer: req.user! }),
        failed: true,
        message: 'Simulated payment failed. You can retry or switch to cash on delivery.',
      });
      return;
    }

    await store.createPayment({
      orderId: order.id,
      provider: 'simulator',
      providerOrderId: null,
      providerPaymentId: paymentId,
      signature: simulatorSignature(order.id, paymentId),
      amount: toPaise(order.total),
      status: 'PAID',
      method: order.paymentMethod,
    });
    await store.updateOrder(order.id, { paymentStatus: 'PAID', paymentRef: paymentId });
    await store.addOrderEvent(order.id, order.status, 'SYSTEM', 'Payment captured (simulator)');
    const fresh = await store.findOrderById(order.id);
    res.json({ order: serializeOrder(fresh!, { viewer: req.user! }), simulated: true });
  }),
);

/**
 * Razorpay webhook. Mounted with express.raw() in app.ts, so `req.body` is a Buffer.
 * Signature = HMAC-SHA256 of the raw body with RAZORPAY_WEBHOOK_SECRET.
 */
export const razorpayWebhookHandler = asyncHandler(async (req, res) => {
  if (!env.razorpayWebhookSecret) {
    res.status(503).json({ error: { code: 'UNAVAILABLE', message: 'Webhook secret is not configured' } });
    return;
  }
  const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : typeof req.body === 'string' ? req.body : '';
  const signature = req.header('x-razorpay-signature');
  if (!verifyWebhookSignature(raw, signature)) {
    logger.warn('webhook signature rejected');
    res.status(400).json({ error: { code: 'BAD_SIGNATURE', message: 'Invalid webhook signature' } });
    return;
  }

  let payload: {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number; status?: string; notes?: Record<string, string> } } };
  };
  try {
    payload = JSON.parse(raw);
  } catch {
    res.status(400).json({ error: { code: 'BAD_PAYLOAD', message: 'Invalid JSON' } });
    return;
  }

  const store = getStore();
  const event = payload.event ?? '';
  const entity = payload.payload?.payment?.entity;
  if (!entity?.id) {
    res.json({ ok: true, ignored: true });
    return;
  }

  const orderId = entity.notes?.orderId;
  const order =
    (orderId ? await store.findOrderById(orderId) : null) ??
    (entity.order_id ? await store.findOrderByRazorpayOrderId(entity.order_id) : null);

  if (!order) {
    logger.warn('webhook for unknown order', { razorpayOrderId: entity.order_id });
    res.json({ ok: true, ignored: true });
    return;
  }

  const alreadyRecorded = await store.findPaymentByProviderPaymentId(entity.id);
  if (alreadyRecorded) {
    res.json({ ok: true, idempotent: true });
    return;
  }

  if (event === 'payment.captured' || event === 'order.paid') {
    if (order.paymentStatus === 'PAID') {
      await store.createPayment({
        orderId: order.id,
        provider: 'razorpay',
        providerOrderId: entity.order_id ?? null,
        providerPaymentId: entity.id,
        signature: null,
        amount: entity.amount ?? toPaise(order.total),
        status: 'DUPLICATE',
        method: order.paymentMethod,
      });
      res.json({ ok: true, duplicate: true });
      return;
    }
    await store.createPayment({
      orderId: order.id,
      provider: 'razorpay',
      providerOrderId: entity.order_id ?? null,
      providerPaymentId: entity.id,
      signature: null,
      amount: entity.amount ?? toPaise(order.total),
      status: 'PAID',
      method: order.paymentMethod,
    });
    await store.updateOrder(order.id, { paymentStatus: 'PAID', paymentRef: entity.id });
    await store.addOrderEvent(order.id, order.status, 'SYSTEM', 'Payment captured (webhook)');
    res.json({ ok: true });
    return;
  }

  if (event === 'payment.failed') {
    await store.createPayment({
      orderId: order.id,
      provider: 'razorpay',
      providerOrderId: entity.order_id ?? null,
      providerPaymentId: entity.id,
      signature: null,
      amount: entity.amount ?? toPaise(order.total),
      status: 'FAILED',
      method: order.paymentMethod,
    });
    if (order.paymentStatus !== 'PAID') {
      await store.updateOrder(order.id, { paymentStatus: 'FAILED' });
    }
    res.json({ ok: true });
    return;
  }

  res.json({ ok: true, ignored: true });
});
