import type { NextFunction, Request, Response } from 'express';
import { tooManyRequests } from './http';

interface Bucket {
  hits: number[];
}

/**
 * Small in-process fixed-window limiter. Good enough for a single Node process
 * (and for the serverless demo); a multi-instance deployment should point this
 * at Upstash Redis instead — see README "Limitations".
 */
const buckets = new Map<string, Bucket>();

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
  key?: (req: Request) => string;
  message?: string;
}

export const clientKey = (req: Request): string => {
  const forwarded = req.headers['x-forwarded-for'];
  const ip = Array.isArray(forwarded) ? forwarded[0] : (forwarded ?? '').split(',')[0].trim();
  return ip || req.ip || req.socket.remoteAddress || 'unknown';
};

export function rateLimit(options: RateLimitOptions) {
  const { windowMs, max, keyPrefix, message } = options;
  const buildKey = options.key ?? clientKey;

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = `${keyPrefix}:${buildKey(req)}`;
    const bucket = buckets.get(key) ?? { hits: [] };
    bucket.hits = bucket.hits.filter((at) => now - at < windowMs);
    bucket.hits.push(now);
    buckets.set(key, bucket);

    const remaining = Math.max(0, max - bucket.hits.length);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (bucket.hits.length > max) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      next(tooManyRequests(message ?? 'Too many attempts. Please wait a moment and try again.'));
      return;
    }
    next();
  };
}

export function resetRateLimits(): void {
  buckets.clear();
}
