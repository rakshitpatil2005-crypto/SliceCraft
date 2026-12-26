import express from 'express';
import cookieParser from 'cookie-parser';
import { env } from './env';
import { asyncHandler, errorHandler, notFoundHandler } from './http';
import { rateLimit } from './rateLimit';
import { getStore, resolveStoreKind } from './store';
import { authRouter } from './routes/auth';
import { menuRouter } from './routes/menu';
import { profileRouter } from './routes/profile';
import { ordersRouter } from './routes/orders';
import { paymentsRouter, razorpayWebhookHandler } from './routes/payments';
import { staffRouter } from './routes/staff';
import { adminRouter } from './routes/admin';

export const API_VERSION = '1.0.0';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(self)');
    next();
  });

  // Razorpay signs the raw body, so this route must be mounted before express.json().
  app.post('/api/payments/webhook', express.raw({ type: '*/*', limit: '256kb' }), razorpayWebhookHandler);

  app.use(express.json({ limit: '128kb' }));
  app.use(cookieParser());

  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      max: 600,
      keyPrefix: 'global',
      message: 'Slow down a little — too many requests.',
    }),
  );

  app.get(
    '/api/health',
    asyncHandler(async (_req, res) => {
      const store = getStore();
      let dbOk: boolean | null = null;
      if (store.kind === 'postgres') {
        try {
          await store.init();
          dbOk = true;
        } catch {
          dbOk = false;
        }
      }
      res.json({
        ok: dbOk === false ? false : true,
        version: API_VERSION,
        store: store.kind,
        paymentsMode: env.paymentsMode,
        config: {
          database: resolveStoreKind() === 'postgres',
          jwt: env.authConfigured,
          razorpay: env.razorpayConfigured,
          razorpayWebhook: Boolean(env.razorpayWebhookSecret),
        },
        time: new Date().toISOString(),
      });
    }),
  );

  app.use('/api/auth', authRouter);
  app.use('/api', menuRouter);
  app.use('/api', profileRouter);
  app.use('/api', ordersRouter);
  app.use('/api', paymentsRouter);
  app.use('/api', staffRouter);
  app.use('/api', adminRouter);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
