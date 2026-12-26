import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../env';
import { logger } from '../logger';
import { serviceUnavailable, HttpError } from '../http';

export const RAZORPAY_API = 'https://api.razorpay.com/v1';

export interface VerifyPaymentInput {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  secret?: string;
}

/**
 * Razorpay signs `order_id|payment_id` with HMAC-SHA256 using the key secret.
 * Pure function so it can be unit tested without any network access.
 */
export function expectedPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  secret: string,
): string {
  return createHmac('sha256', secret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest('hex');
}

export function safeEqual(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  if (bufferA.length !== bufferB.length) return false;
  return timingSafeEqual(bufferA, bufferB);
}

export function verifyPaymentSignature(input: VerifyPaymentInput): boolean {
  const secret = input.secret ?? env.razorpayKeySecret;
  if (!secret) return false;
  if (!input.razorpayOrderId || !input.razorpayPaymentId || !input.razorpaySignature) return false;
  const expected = expectedPaymentSignature(input.razorpayOrderId, input.razorpayPaymentId, secret);
  return safeEqual(expected, input.razorpaySignature);
}

/** Webhooks sign the raw request body with the webhook secret. */
export function verifyWebhookSignature(rawBody: string, signature: string | undefined, secret?: string): boolean {
  const key = secret ?? env.razorpayWebhookSecret;
  if (!key || !signature) return false;
  const expected = createHmac('sha256', key).update(rawBody).digest('hex');
  return safeEqual(expected, signature);
}

export function simulatorPaymentId(): string {
  return `sim_${randomBytes(9).toString('hex')}`;
}

export function simulatorSignature(orderId: string, paymentId: string): string {
  // Simulator payments are only accepted when Razorpay keys are absent; the
  // signature is derived from the server-generated payment id so clients cannot
  // forge a "paid" state for an arbitrary payment.
  return createHmac('sha256', `simulator:${env.jwtSecret}`).update(`${orderId}|${paymentId}`).digest('hex');
}

export function verifySimulatorSignature(orderId: string, paymentId: string, signature: string): boolean {
  return safeEqual(simulatorSignature(orderId, paymentId), signature);
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt: string | null;
  status: string;
}

export async function createRazorpayOrder(input: {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrder> {
  if (!env.razorpayKeyId || !env.razorpayKeySecret) {
    throw serviceUnavailable('Razorpay keys are not configured');
  }
  const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
  const response = await fetch(`${RAZORPAY_API}/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: input.amountPaise,
      currency: 'INR',
      receipt: input.receipt,
      payment_capture: 1,
      notes: input.notes ?? {},
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    logger.error('razorpay order failed', { status: response.status, body: text.slice(0, 300) });
    throw new HttpError(502, 'PAYMENT_PROVIDER_ERROR', 'Could not reach the payment gateway. Try cash on delivery or retry.');
  }
  return (await response.json()) as RazorpayOrder;
}
