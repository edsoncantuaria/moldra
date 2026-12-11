import { and, eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { invoices, payments } from '../db/schema';
import type { Env } from '../types';
import { requireMercadoPago, requireStripe } from './config';
import { applyPaymentOutcome } from './payments';
import { refundMpPayment } from './providers/mercadopago';
import { createStripeRefund } from './providers/stripe';

export class RefundError extends Error {
  constructor(
    message: string,
    readonly status: 404 | 409,
  ) {
    super(message);
    this.name = 'RefundError';
  }
}

export async function refundInvoice(
  db: AppDb,
  env: Env,
  params: { orgId: string; invoiceId: string; reason: string; actorName: string },
): Promise<{ code: string }> {
  const inv = (
    await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, params.invoiceId), eq(invoices.orgId, params.orgId)))
      .limit(1)
  )[0];
  if (!inv) throw new RefundError('Fatura não encontrada.', 404);
  if (inv.status === 'estornado') throw new RefundError('Esta fatura já foi estornada.', 409);

  const paid = await db
    .select()
    .from(payments)
    .where(and(eq(payments.invoiceId, inv.id), eq(payments.status, 'pago')));
  if (paid.length === 0) {
    throw new RefundError('Não há pagamento confirmado nesta fatura para estornar.', 409);
  }
  for (const payment of paid) {
    if (!payment.chargeRef) {
      throw new RefundError(
        'Pagamento sem referência do provedor; tente novamente mais tarde.',
        409,
      );
    }
    if (payment.provider === 'stripe') {
      await createStripeRefund(requireStripe(env), payment.chargeRef, payment.id);
    } else {
      await refundMpPayment(requireMercadoPago(env), payment.chargeRef, payment.id);
    }
    await applyPaymentOutcome(db, payment, 'reembolsado', params.actorName);
  }
  await db
    .update(invoices)
    .set({ refundReason: params.reason, status: 'estornado' })
    .where(eq(invoices.id, inv.id));
  return { code: inv.code };
}
