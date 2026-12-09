import { eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { rateLimits } from '../db/schema';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export async function checkRateLimit(
  db: AppDb,
  bucketKey: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const now = Math.floor(Date.now() / 1000);
  const rows = await db.select().from(rateLimits).where(eq(rateLimits.key, bucketKey)).limit(1);
  const existing = rows[0];

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowSeconds;
    await db
      .insert(rateLimits)
      .values({ key: bucketKey, count: 1, resetAt })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: { count: 1, resetAt },
      });
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterSeconds: 0 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, existing.resetAt - now),
    };
  }

  const nextCount = existing.count + 1;
  await db.update(rateLimits).set({ count: nextCount }).where(eq(rateLimits.key, bucketKey));
  return { allowed: true, remaining: Math.max(0, limit - nextCount), retryAfterSeconds: 0 };
}
