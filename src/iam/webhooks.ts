import { and, eq } from 'drizzle-orm';
import { createId, sha256Hex, timingSafeEqual } from '../auth';
import type { AppDb } from '../db/client';
import { webhookEvents } from '../db/schema';

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyStripeSignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecret: string,
  toleranceSeconds = 300,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!signatureHeader || !webhookSecret) return false;
  const parts = signatureHeader.split(',').map((p) => p.trim());
  let timestamp = '';
  const signatures: string[] = [];

  for (const part of parts) {
    const [k, v] = part.split('=');
    if (k === 't' && v) timestamp = v;
    if (k === 'v1' && v) signatures.push(v);
  }

  if (!timestamp || signatures.length === 0) return false;
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(nowSeconds - tsNum) > toleranceSeconds) {
    return false;
  }

  const expected = await hmacSha256Hex(webhookSecret, `${timestamp}.${rawBody}`);
  return signatures.some((sig) => timingSafeEqual(sig, expected));
}

export async function verifyMercadoPagoSignature(params: {
  xSignature: string;
  xRequestId: string;
  dataId: string;
  webhookSecret: string;
}): Promise<boolean> {
  if (!params.xSignature || !params.webhookSecret || !params.dataId) return false;
  let ts = '';
  let v1 = '';
  for (const part of params.xSignature.split(',')) {
    const [k, v] = part.trim().split('=');
    if (k === 'ts' && v) ts = v;
    if (k === 'v1' && v) v1 = v;
  }
  if (!ts || !v1) return false;

  const manifest = `id:${params.dataId};request-id:${params.xRequestId};ts:${ts};`;
  const expected = await hmacSha256Hex(params.webhookSecret, manifest);
  return timingSafeEqual(v1, expected);
}

export async function claimWebhookEvent(
  db: AppDb,
  provider: 'stripe' | 'mercadopago',
  eventId: string,
  eventType: string,
  rawBody: string,
): Promise<{ duplicate: boolean }> {
  const existing = await db
    .select({ id: webhookEvents.id })
    .from(webhookEvents)
    .where(and(eq(webhookEvents.provider, provider), eq(webhookEvents.eventId, eventId)))
    .limit(1);

  if (existing[0]) {
    return { duplicate: true };
  }

  await db.insert(webhookEvents).values({
    id: createId('whk'),
    provider,
    eventId,
    eventType,
    payloadHash: await sha256Hex(rawBody),
    processedAt: new Date().toISOString(),
  });

  return { duplicate: false };
}
