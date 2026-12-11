import type { MercadoPagoConfig } from '../config';
import { providerFetch } from './http';

export interface MpPreferenceParams {
  paymentId: string;
  amountCents: number;
  title: string;
  payerEmail: string;
  maxInstallments: number;
  successUrl: string;
  failureUrl: string;
  notificationUrl: string;
}

export interface MpPixParams {
  paymentId: string;
  amountCents: number;
  description: string;
  payerEmail: string;
  notificationUrl: string;
  expiresAt: Date;
}

export interface MpPix {
  id: string;
  qrCode: string;
}

export interface MpPayment {
  id: string;
  status: string;
  externalReference: string;
  amountCents: number;
  installments: number;
}

function mpHeaders(cfg: MercadoPagoConfig, idempotencyKey?: string): HeadersInit {
  return {
    Authorization: `Bearer ${cfg.accessToken}`,
    'Content-Type': 'application/json',
    ...(idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {}),
  };
}

function brazilOffsetIso(date: Date): string {
  const shifted = new Date(date.getTime() - 3 * 3600 * 1000);
  return `${shifted.toISOString().slice(0, 19)}.000-03:00`;
}

export async function createMpPreference(
  cfg: MercadoPagoConfig,
  p: MpPreferenceParams,
): Promise<{ id: string; checkoutUrl: string }> {
  const pref = await providerFetch<{ id?: string; init_point?: string }>(
    'Mercado Pago',
    `${cfg.apiBase}/checkout/preferences`,
    {
      method: 'POST',
      headers: mpHeaders(cfg),
      body: JSON.stringify({
        items: [
          {
            title: p.title,
            quantity: 1,
            currency_id: 'BRL',
            unit_price: p.amountCents / 100,
          },
        ],
        payer: { email: p.payerEmail },
        external_reference: p.paymentId,
        notification_url: p.notificationUrl,
        back_urls: { success: p.successUrl, pending: p.successUrl, failure: p.failureUrl },
        auto_return: 'approved',
        payment_methods: {
          installments: p.maxInstallments,
          excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }, { id: 'bank_transfer' }],
        },
      }),
    },
  );
  if (!pref.id || !pref.init_point) {
    throw new Error('Mercado Pago não retornou a preferência de pagamento.');
  }
  return { id: pref.id, checkoutUrl: pref.init_point };
}

export async function createMpPixPayment(cfg: MercadoPagoConfig, p: MpPixParams): Promise<MpPix> {
  const payment = await providerFetch<{
    id?: number | string;
    point_of_interaction?: { transaction_data?: { qr_code?: string } };
  }>('Mercado Pago', `${cfg.apiBase}/v1/payments`, {
    method: 'POST',
    headers: mpHeaders(cfg, `pix-${p.paymentId}`),
    body: JSON.stringify({
      transaction_amount: p.amountCents / 100,
      description: p.description,
      payment_method_id: 'pix',
      payer: { email: p.payerEmail },
      external_reference: p.paymentId,
      notification_url: p.notificationUrl,
      date_of_expiration: brazilOffsetIso(p.expiresAt),
    }),
  });
  const qrCode = payment.point_of_interaction?.transaction_data?.qr_code;
  if (payment.id === undefined || !qrCode) {
    throw new Error('Mercado Pago não retornou o código Pix.');
  }
  return { id: String(payment.id), qrCode };
}

export async function getMpPayment(cfg: MercadoPagoConfig, id: string): Promise<MpPayment> {
  const payment = await providerFetch<{
    id?: number | string;
    status?: string;
    external_reference?: string | null;
    transaction_amount?: number;
    installments?: number;
  }>('Mercado Pago', `${cfg.apiBase}/v1/payments/${encodeURIComponent(id)}`, {
    method: 'GET',
    headers: mpHeaders(cfg),
  });
  return {
    id: String(payment.id ?? id),
    status: payment.status ?? '',
    externalReference: payment.external_reference ?? '',
    amountCents: Math.round((payment.transaction_amount ?? 0) * 100),
    installments: payment.installments ?? 1,
  };
}

export async function refundMpPayment(
  cfg: MercadoPagoConfig,
  mpPaymentId: string,
  paymentId: string,
): Promise<void> {
  await providerFetch(
    'Mercado Pago',
    `${cfg.apiBase}/v1/payments/${encodeURIComponent(mpPaymentId)}/refunds`,
    { method: 'POST', headers: mpHeaders(cfg, `refund-${paymentId}`), body: '{}' },
  );
}
