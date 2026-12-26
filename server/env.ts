import { randomBytes } from 'node:crypto';

const read = (key: string): string | undefined => {
  const value = process.env[key];
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : undefined;
};

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProd = nodeEnv === 'production';
const generatedSecret = randomBytes(32).toString('hex');

const jwtSecret = read('JWT_SECRET') ?? generatedSecret;
const razorpayKeyId = read('RAZORPAY_KEY_ID');
const razorpayKeySecret = read('RAZORPAY_KEY_SECRET');
const razorpayWebhookSecret = read('RAZORPAY_WEBHOOK_SECRET');

const forceSimulator = read('FORCE_PAYMENT_SIMULATOR') === 'true';
const razorpayConfigured = Boolean(razorpayKeyId && razorpayKeySecret) && !forceSimulator;

export const env = {
  nodeEnv,
  isProd,
  port: Number(read('PORT') ?? 3001),
  jwtSecret,
  /** False when JWT_SECRET is missing in production — auth endpoints then fail closed. */
  authConfigured: Boolean(read('JWT_SECRET')) || !isProd,
  cookieName: 'slice_session',
  sessionDays: Number(read('SESSION_DAYS') ?? 7),
  razorpayKeyId: razorpayKeyId ?? null,
  razorpayKeySecret: razorpayKeySecret ?? null,
  razorpayWebhookSecret: razorpayWebhookSecret ?? null,
  razorpayConfigured,
  /** `simulator` renders the clearly-labelled payment simulator in the UI. */
  paymentsMode: razorpayConfigured ? ('razorpay' as const) : ('simulator' as const),
  corsOrigin: read('CLIENT_ORIGIN') ?? null,
  enableDemoSeed: read('SEED_ON_START') !== 'false',
  isTest: nodeEnv === 'test',
};

if (isProd && !read('JWT_SECRET')) {
  // eslint-disable-next-line no-console
  console.error(
    '[slicecraft] JWT_SECRET is missing in production. Auth endpoints will return 503 until it is set.',
  );
}
