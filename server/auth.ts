import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import type { PublicUser } from '@shared/types';
import type { Role } from '@shared/constants';
import { env } from './env';
import { forbidden, serviceUnavailable, unauthorized } from './http';
import { getStore, BCRYPT_ROUNDS } from './store';
import type { UserRecord } from './store/types';

export interface SessionPayload {
  sub: string;
  role: Role;
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: UserRecord;
    }
  }
}

export const hashPassword = (password: string): Promise<string> => bcrypt.hash(password, BCRYPT_ROUNDS);
export const verifyPassword = (password: string, hash: string): Promise<boolean> => bcrypt.compare(password, hash);

export function signSession(user: UserRecord): string {
  if (!env.authConfigured) throw serviceUnavailable('JWT_SECRET is not configured on the server');
  const payload: SessionPayload = { sub: user.id, role: user.role, email: user.email };
  return jwt.sign(payload, env.jwtSecret, { expiresIn: `${env.sessionDays}d`, issuer: 'slicecraft' });
}

export function readSessionToken(req: Request): string | null {
  const cookie = req.cookies?.[env.cookieName];
  if (typeof cookie === 'string' && cookie.length) return cookie;
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return null;
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(env.cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    path: '/',
    maxAge: env.sessionDays * 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(env.cookieName, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    path: '/',
  });
}

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    loyaltyPoints: user.loyaltyPoints,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function resolveSession(req: Request): Promise<UserRecord | null> {
  const token = readSessionToken(req);
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as SessionPayload;
    const user = await getStore().findUserById(decoded.sub);
    return user;
  } catch {
    return null;
  }
}

export const optionalAuth = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = await resolveSession(req);
    if (user) req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

export const requireAuth = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = await resolveSession(req);
    if (!user) throw unauthorized();
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

export const requireRole =
  (...roles: Role[]) =>
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        const user = await resolveSession(req);
        if (!user) throw unauthorized();
        req.user = user;
      }
      if (!roles.includes(req.user.role)) {
        throw forbidden(`This area is for ${roles.map((role) => role.toLowerCase()).join(' / ')} accounts`);
      }
      next();
    } catch (error) {
      next(error);
    }
  };

export const STAFF_ROLES: Role[] = ['KITCHEN', 'RIDER', 'ADMIN'];
export const isStaff = (role: Role): boolean => STAFF_ROLES.includes(role);
