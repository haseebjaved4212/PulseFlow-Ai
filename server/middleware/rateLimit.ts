import type { Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from './auth';

interface WindowEntry {
  timestamps: number[];
}

export interface RateLimitOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
}

export function createRateLimiter(options: RateLimitOptions) {
  const store = new Map<string, WindowEntry>();

  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const identity = req.user?.uid || req.ip || 'anonymous';
    const key = `${options.keyPrefix}:${identity}`;

    const entry = store.get(key) || { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((ts) => now - ts < options.windowMs);

    if (entry.timestamps.length >= options.maxRequests) {
      const oldest = entry.timestamps[0];
      const retryAfterSec = Math.max(1, Math.ceil((options.windowMs - (now - oldest)) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Too many requests. Please retry in ${retryAfterSec} seconds.`,
          retryAfterSec
        }
      });
      return;
    }

    entry.timestamps.push(now);
    store.set(key, entry);

    // Opportunistic cleanup to keep memory bounded
    if (store.size > 5000) {
      for (const [k, v] of store.entries()) {
        if (v.timestamps.every((ts) => now - ts >= options.windowMs)) {
          store.delete(k);
        }
      }
    }

    next();
  };
}
