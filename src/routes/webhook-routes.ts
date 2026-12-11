import { Hono } from 'hono';
import { handleMercadoPagoNotification, handleStripeEvent } from '../billing/webhook-events';
import { ProviderError } from '../billing/providers/http';
import { getDb } from '../db/client';
import {
  claimWebhookEvent,
  verifyMercadoPagoSignature,
  verifyStripeSignature,
} from '../iam/webhooks';
import type { AppEnv } from '../types';
import { jsonError } from './helpers';

export const webhookRoutes = new Hono<AppEnv>();

function parseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

webhookRoutes.post('/api/webhooks/stripe', async (c) => {
  const secret = c.env.STRIPE_WEBHOOK_SECRET ?? '';
  if (!secret) return jsonError(c, 'STRIPE_WEBHOOK_SECRET não configurado.', 501);
  const rawBody = await c.req.text();
  const sig = c.req.header('stripe-signature') ?? '';
  if (!(await verifyStripeSignature(rawBody, sig, secret))) {
    return jsonError(c, 'Assinatura Stripe inválida.', 400);
  }
  const evt = parseJson<{ id?: string; type?: string }>(rawBody);
  if (!evt?.id || !evt.type) return jsonError(c, 'Payload Stripe inválido.', 400);

  const db = getDb(c.env.DB);
  const res = await handleStripeEvent(db, evt);
  const claim = await claimWebhookEvent(db, 'stripe', evt.id, evt.type, rawBody);
  return c.json({ ok: true, duplicate: claim.duplicate, handled: res.handled });
});

webhookRoutes.post('/api/webhooks/mercadopago', async (c) => {
  const secret = c.env.MP_WEBHOOK_SECRET ?? '';
  if (!secret) return jsonError(c, 'MP_WEBHOOK_SECRET não configurado.', 501);
  const rawBody = await c.req.text();
  const payload = parseJson<{
    id?: string | number;
    type?: string;
    data?: { id?: string | number };
  }>(rawBody);
  const dataId = String(c.req.query('data.id') ?? payload?.data?.id ?? '').toLowerCase();
  const valid = await verifyMercadoPagoSignature({
    xSignature: c.req.header('x-signature') ?? '',
    xRequestId: c.req.header('x-request-id') ?? '',
    dataId,
    webhookSecret: secret,
  });
  if (!valid) return jsonError(c, 'Assinatura Mercado Pago inválida.', 400);

  const db = getDb(c.env.DB);
  try {
    const res = await handleMercadoPagoNotification(db, c.env, { type: payload?.type, dataId });
    const eventId = String(payload?.id ?? dataId);
    const claim = await claimWebhookEvent(
      db,
      'mercadopago',
      eventId,
      payload?.type ?? 'payment',
      rawBody,
    );
    return c.json({ ok: true, duplicate: claim.duplicate, handled: res.handled });
  } catch (err) {
    if (err instanceof ProviderError) {
      console.error(err.message);
      return jsonError(c, 'Não foi possível consultar o pagamento no Mercado Pago.', 502);
    }
    throw err;
  }
});
