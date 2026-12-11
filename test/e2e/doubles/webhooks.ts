import { createHmac, randomUUID } from 'node:crypto';
import { APP_URL, MP_WEBHOOK_SECRET, STRIPE_WEBHOOK_SECRET } from '../env';

const hmac = (secret: string, message: string) =>
  createHmac('sha256', secret).update(message).digest('hex');

export async function sendStripeEvent(type: string, object: object): Promise<void> {
  const body = JSON.stringify({ id: `evt_${randomUUID()}`, type, data: { object } });
  const ts = Math.floor(Date.now() / 1000);
  const res = await fetch(`${APP_URL}/api/webhooks/stripe`, {
    method: 'POST',
    headers: {
      'stripe-signature': `t=${ts},v1=${hmac(STRIPE_WEBHOOK_SECRET, `${ts}.${body}`)}`,
    },
    body,
  });
  if (!res.ok) throw new Error(`webhook Stripe recusado: ${res.status}`);
}

export async function sendMercadoPagoEvent(paymentId: string): Promise<void> {
  const requestId = randomUUID();
  const ts = Date.now().toString();
  const manifest = `id:${paymentId};request-id:${requestId};ts:${ts};`;
  const res = await fetch(`${APP_URL}/api/webhooks/mercadopago?data.id=${paymentId}`, {
    method: 'POST',
    headers: {
      'x-request-id': requestId,
      'x-signature': `ts=${ts},v1=${hmac(MP_WEBHOOK_SECRET, manifest)}`,
    },
    body: JSON.stringify({ id: requestId, type: 'payment', data: { id: paymentId } }),
  });
  if (!res.ok) throw new Error(`webhook Mercado Pago recusado: ${res.status}`);
}
