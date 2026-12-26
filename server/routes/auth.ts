import { Router } from 'express';
import { loginSchema, signupSchema } from '@shared/validation';
import { optionalAuth, clearSessionCookie, hashPassword, requireAuth, setSessionCookie, signSession, toPublicUser, verifyPassword } from '../auth';
import { asyncHandler, conflict, parse, unauthorized, serviceUnavailable } from '../http';
import { rateLimit } from '../rateLimit';
import { getStore } from '../store';
import { env } from '../env';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 5 * 60_000,
  max: 12,
  keyPrefix: 'auth',
  message: 'Too many sign-in attempts. Please wait a few minutes.',
});

authRouter.post(
  '/register',
  authLimiter,
  asyncHandler(async (req, res) => {
    if (!env.authConfigured) throw serviceUnavailable('Auth is not configured: JWT_SECRET is missing on the server.');
    const input = parse(signupSchema, req.body);
    const store = getStore();
    const existing = await store.findUserByEmail(input.email);
    if (existing) throw conflict('An account with this email already exists. Try signing in.');

    const user = await store.createUser({
      name: input.name,
      email: input.email,
      phone: input.phone || null,
      passwordHash: await hashPassword(input.password),
      role: 'CUSTOMER',
    });

    setSessionCookie(res, signSession(user));
    res.status(201).json({ user: toPublicUser(user) });
  }),
);

authRouter.post(
  '/login',
  authLimiter,
  asyncHandler(async (req, res) => {
    if (!env.authConfigured) throw serviceUnavailable('Auth is not configured: JWT_SECRET is missing on the server.');
    const input = parse(loginSchema, req.body);
    const store = getStore();
    const user = await store.findUserByEmail(input.email);
    const valid = user ? await verifyPassword(input.password, user.passwordHash) : false;
    if (!user || !valid) throw unauthorized('Invalid email or password');

    setSessionCookie(res, signSession(user));
    res.json({ user: toPublicUser(user) });
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  }),
);

authRouter.get(
  '/me',
  optionalAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) {
      res.json({ user: null });
      return;
    }
    res.json({ user: toPublicUser(req.user) });
  }),
);

authRouter.get(
  '/me/loyalty',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = getStore();
    const [entries, fresh] = await Promise.all([
      store.listLoyalty(req.user!.id, 25),
      store.findUserById(req.user!.id),
    ]);
    res.json({
      points: fresh?.loyaltyPoints ?? req.user!.loyaltyPoints,
      entries: entries.map((entry) => ({
        id: entry.id,
        delta: entry.delta,
        reason: entry.reason,
        orderId: entry.orderId,
        createdAt: entry.createdAt.toISOString(),
      })),
    });
  }),
);
