import { and, eq } from 'drizzle-orm';
import { createId } from '../auth';
import type { AppDb } from '../db/client';
import { invoiceInstallments, invoices, organizations, payments } from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import type { ProviderId } from './config';
import { addDaysIso, formatBrlCents, type InstallmentSlice } from './plans';

export type PaymentOutcome = 'pago' | 'falhou' | 'reembolsado';
export type PaymentRow = typeof payments.$inferSelect;

const PROVIDER_LABEL: Record<ProviderId, string> = {
  stripe: 'Stripe',
  mercadopago: 'Mercado Pago',
};

export function providerLabel(provider: string): string {
  return PROVIDER_LABEL[provider as ProviderId] ?? provider;
}

export interface NewInvoiceParams {
  orgId: string;
  provider: ProviderId;
  planId: string;
  planName: string;
  amountCents: number;
  paymentMode: 'avista' | 'parcelado' | 'parcial' | 'pix';
  methodLabel: string;
  slices: InstallmentSlice[];
  /** Teto de parcelas do cartão; as parcelas são cobradas pelo emissor, não pelo Moldra. */
  cardInstallments?: number;
}

export async function createInvoice(
  db: AppDb,
  params: NewInvoiceParams,
  now = new Date(),
): Promise<{ invoiceId: string; code: string; installmentIds: string[] }> {
  const existing = await db
    .select({ id: invoices.id })
    .from(invoices)
    .where(eq(invoices.orgId, params.orgId));
  const code = `#${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(existing.length + 1).padStart(3, '0')}`;
  const invoiceId = createId('inv');
  await db.insert(invoices).values({
    id: invoiceId,
    orgId: params.orgId,
    code,
    planId: params.planId,
    planName: params.planName,
    provider: params.provider,
    paymentMode: params.paymentMode,
    methodLabel: params.methodLabel,
    amountCents: params.amountCents,
    installmentsCount: params.cardInstallments ?? params.slices.length,
    status: 'pendente',
    dueDate: addDaysIso(now, 0),
    createdAt: now.toISOString(),
  });
  const installmentIds: string[] = [];
  for (const slice of params.slices) {
    const id = createId('inst');
    installmentIds.push(id);
    await db.insert(invoiceInstallments).values({
      id,
      invoiceId,
      orgId: params.orgId,
      number: slice.number,
      total: slice.total,
      amountCents: slice.amountCents,
      dueDate: slice.dueDate,
      status: 'pendente',
    });
  }
  return { invoiceId, code, installmentIds };
}

export async function createPayment(
  db: AppDb,
  params: {
    orgId: string;
    invoiceId: string;
    installmentId: string | null;
    provider: ProviderId;
    method: 'card' | 'pix';
    amountCents: number;
  },
): Promise<string> {
  const id = createId('pay');
  await db.insert(payments).values({
    ...params,
    id,
    status: 'pendente',
    createdAt: new Date().toISOString(),
  });
  return id;
}

export async function setProviderRefs(
  db: AppDb,
  paymentId: string,
  refs: { providerRef?: string; chargeRef?: string },
): Promise<void> {
  await db.update(payments).set(refs).where(eq(payments.id, paymentId));
}

export async function findPayment(db: AppDb, paymentId: string): Promise<PaymentRow | undefined> {
  return (await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1))[0];
}

export async function findPaymentByCharge(
  db: AppDb,
  provider: ProviderId,
  chargeRef: string,
): Promise<PaymentRow | undefined> {
  return (
    await db
      .select()
      .from(payments)
      .where(and(eq(payments.provider, provider), eq(payments.chargeRef, chargeRef)))
      .limit(1)
  )[0];
}

const ALLOWED: Record<string, PaymentOutcome[]> = {
  pendente: ['pago', 'falhou'],
  falhou: ['pago'],
  pago: ['reembolsado'],
  reembolsado: [],
};

async function refreshInvoice(db: AppDb, invoiceId: string, nowIso: string): Promise<void> {
  const rows = await db
    .select()
    .from(invoiceInstallments)
    .where(eq(invoiceInstallments.invoiceId, invoiceId));
  const paid = rows.filter((r) => r.status === 'pago').length;
  const refunded = rows.filter((r) => r.status === 'estornado').length;
  if (refunded > 0 && paid === 0) {
    await db
      .update(invoices)
      .set({ status: 'estornado', refundedAt: nowIso })
      .where(eq(invoices.id, invoiceId));
  } else if (paid === rows.length) {
    await db
      .update(invoices)
      .set({ status: 'pago', paidAt: nowIso })
      .where(eq(invoices.id, invoiceId));
  } else if (paid > 0) {
    await db.update(invoices).set({ status: 'parcial' }).where(eq(invoices.id, invoiceId));
  }
}

async function setCoveredInstallments(
  db: AppDb,
  payment: PaymentRow,
  status: 'pago' | 'estornado',
  nowIso: string,
): Promise<void> {
  const where = payment.installmentId
    ? eq(invoiceInstallments.id, payment.installmentId)
    : eq(invoiceInstallments.invoiceId, payment.invoiceId);
  await db
    .update(invoiceInstallments)
    .set({ status, paidAt: status === 'pago' ? nowIso : undefined })
    .where(where);
}

async function activateSubscription(
  db: AppDb,
  payment: PaymentRow,
  methodLabel: string,
  now: Date,
): Promise<void> {
  const inv = (await db.select().from(invoices).where(eq(invoices.id, payment.invoiceId)))[0];
  if (!inv) return;
  await db
    .update(organizations)
    .set({
      planId: inv.planId,
      subscriptionStatus: 'ativo',
      cancelReason: '',
      paymentMethod: methodLabel,
      nextBillingDate: addDaysIso(now, 30),
    })
    .where(eq(organizations.id, payment.orgId));
}

export interface OutcomeResult {
  changed: boolean;
}

// O status do pagamento é gravado por último: se algo falhar no meio, o reenvio
// do webhook refaz as projeções (todas idempotentes) até concluir.
export async function applyPaymentOutcome(
  db: AppDb,
  payment: PaymentRow,
  outcome: PaymentOutcome,
  actor: string,
  now = new Date(),
): Promise<OutcomeResult> {
  if (!ALLOWED[payment.status]?.includes(outcome)) return { changed: false };
  const nowIso = now.toISOString();
  const label = providerLabel(payment.provider);

  if (outcome === 'falhou') {
    await markInvoiceFailedIfUnpaid(db, payment);
  } else {
    const installmentStatus = outcome === 'pago' ? 'pago' : 'estornado';
    await setCoveredInstallments(db, payment, installmentStatus, nowIso);
    await refreshInvoice(db, payment.invoiceId, nowIso);
  }
  if (outcome === 'pago') {
    const method = payment.method === 'pix' ? `${label} Pix` : `${label} cartão`;
    await activateSubscription(db, payment, method, now);
  }
  await db
    .update(payments)
    .set({ status: outcome, paidAt: outcome === 'pago' ? nowIso : payment.paidAt })
    .where(eq(payments.id, payment.id));

  const action = {
    pago: `Pagamento confirmado (${label})`,
    falhou: `Pagamento não concluído (${label})`,
    reembolsado: `Estorno confirmado (${label})`,
  }[outcome];
  await recordAudit(db, {
    orgId: payment.orgId,
    actorName: actor,
    type: 'cobranca',
    action,
    target: `Pagamento ${payment.id} (${formatBrlCents(payment.amountCents)})`,
    ip: 'webhook',
    severity: outcome === 'pago' ? 'normal' : 'alerta',
  });
  return { changed: true };
}

async function markInvoiceFailedIfUnpaid(db: AppDb, payment: PaymentRow): Promise<void> {
  const all = await db.select().from(payments).where(eq(payments.invoiceId, payment.invoiceId));
  const alive = all.some(
    (p) => p.id !== payment.id && (p.status === 'pendente' || p.status === 'pago'),
  );
  if (!alive) {
    await db.update(invoices).set({ status: 'falhou' }).where(eq(invoices.id, payment.invoiceId));
  }
}

export async function recordCardInstallments(
  db: AppDb,
  payment: PaymentRow,
  count: number,
): Promise<void> {
  const methodLabel = `${providerLabel(payment.provider)} · cartão (${count}×)`;
  await db
    .update(invoices)
    .set({ installmentsCount: count, methodLabel })
    .where(eq(invoices.id, payment.invoiceId));
}
