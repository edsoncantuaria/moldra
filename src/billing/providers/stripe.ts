import type { StripeConfig } from '../config';
import { providerFetch } from './http';

export interface StripeCheckoutParams {
  paymentId: string;
  amountCents: number;
  productName: string;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
  installments: boolean;
}

export interface StripeSession {
  id: string;
  url: string;
}

function stripeHeaders(cfg: StripeConfig, idempotencyKey: string): HeadersInit {
  return {
    Authorization: `Bearer ${cfg.secretKey}`,
    'Content-Type': 'application/x-www-form-urlencoded',
    'Idempotency-Key': idempotencyKey,
  };
}

export async function createStripeCheckoutSession(
  cfg: StripeConfig,
  p: StripeCheckoutParams,
): Promise<StripeSession> {
  const form = new URLSearchParams({
    mode: 'payment',
    success_url: p.successUrl,
    cancel_url: p.cancelUrl,
    client_reference_id: p.paymentId,
    customer_email: p.customerEmail,
    'metadata[payment_id]': p.paymentId,
    'payment_method_types[0]': 'card',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'brl',
    'line_items[0][price_data][unit_amount]': String(p.amountCents),
    'line_items[0][price_data][product_data][name]': p.productName,
  });
  if (p.installments) {
    form.set('payment_method_options[card][installments][enabled]', 'true');
  }
  const session = await providerFetch<{ id?: string; url?: string }>(
    'Stripe',
    `${cfg.apiBase}/v1/checkout/sessions`,
    {
      method: 'POST',
      headers: stripeHeaders(cfg, `checkout-${p.paymentId}`),
      body: form,
    },
  );
  if (!session.id || !session.url) {
    throw new Error('Stripe não retornou a sessão de pagamento.');
  }
  return { id: session.id, url: session.url };
}

export async function createStripeRefund(
  cfg: StripeConfig,
  paymentIntent: string,
  paymentId: string,
): Promise<void> {
  await providerFetch('Stripe', `${cfg.apiBase}/v1/refunds`, {
    method: 'POST',
    headers: stripeHeaders(cfg, `refund-${paymentId}`),
    body: new URLSearchParams({ payment_intent: paymentIntent }),
  });
}
