import type { AppDb } from '../db/client';
import type { Env } from '../types';
import { requireMercadoPago } from './config';
import {
  applyPaymentOutcome,
  findPayment,
  findPaymentByCharge,
  recordCardInstallments,
  setProviderRefs,
  type PaymentOutcome,
} from './payments';
import { getMpPayment } from './providers/mercadopago';

export interface WebhookResult {
  handled: boolean;
  outcome?: PaymentOutcome;
}

const IGNORED: WebhookResult = { handled: false };

interface StripeEvent {
  type?: string;
  data?: {
    object?: {
      id?: string;
      client_reference_id?: string | null;
      payment_status?: string;
      payment_intent?: string | null;
      amount_total?: number;
      refunded?: boolean;
    };
  };
}

const STRIPE_SESSION_OUTCOMES: Record<string, PaymentOutcome | 'check'> = {
  'checkout.session.completed': 'check',
  'checkout.session.async_payment_succeeded': 'pago',
  'checkout.session.async_payment_failed': 'falhou',
  'checkout.session.expired': 'falhou',
};

export async function handleStripeEvent(db: AppDb, event: StripeEvent): Promise<WebhookResult> {
  const obj = event.data?.object;
  if (!event.type || !obj) return IGNORED;

  if (event.type === 'charge.refunded') {
    if (!obj.refunded || !obj.payment_intent) return IGNORED;
    const payment = await findPaymentByCharge(db, 'stripe', obj.payment_intent);
    if (!payment) return IGNORED;
    await applyPaymentOutcome(db, payment, 'reembolsado', 'Stripe');
    return { handled: true, outcome: 'reembolsado' };
  }

  const mapped = STRIPE_SESSION_OUTCOMES[event.type];
  if (!mapped || !obj.client_reference_id) return IGNORED;
  const payment = await findPayment(db, obj.client_reference_id);
  if (!payment || payment.provider !== 'stripe' || payment.providerRef !== obj.id) return IGNORED;

  const outcome: PaymentOutcome | null =
    mapped === 'check' ? (obj.payment_status === 'paid' ? 'pago' : null) : mapped;
  if (!outcome) return IGNORED;
  if (outcome === 'pago') {
    if (obj.amount_total !== payment.amountCents) return IGNORED;
    if (obj.payment_intent) {
      await setProviderRefs(db, payment.id, { chargeRef: obj.payment_intent });
    }
  }
  await applyPaymentOutcome(db, payment, outcome, 'Stripe');
  return { handled: true, outcome };
}

const MP_STATUS_OUTCOMES: Record<string, PaymentOutcome> = {
  approved: 'pago',
  rejected: 'falhou',
  cancelled: 'falhou',
  refunded: 'reembolsado',
  charged_back: 'reembolsado',
};

export async function handleMercadoPagoNotification(
  db: AppDb,
  env: Env,
  notification: { type?: string; dataId: string },
): Promise<WebhookResult> {
  if (notification.type && notification.type !== 'payment') return IGNORED;
  const mp = await getMpPayment(requireMercadoPago(env), notification.dataId);
  const outcome = MP_STATUS_OUTCOMES[mp.status];
  if (!outcome || !mp.externalReference) return IGNORED;
  const payment = await findPayment(db, mp.externalReference);
  if (!payment || payment.provider !== 'mercadopago') return IGNORED;
  if (outcome === 'pago' && mp.amountCents !== payment.amountCents) return IGNORED;
  if (payment.chargeRef !== mp.id) await setProviderRefs(db, payment.id, { chargeRef: mp.id });
  if (outcome === 'pago' && payment.method === 'card' && mp.installments > 1) {
    await recordCardInstallments(db, payment, mp.installments);
  }
  await applyPaymentOutcome(db, payment, outcome, 'Mercado Pago');
  return { handled: true, outcome };
}
