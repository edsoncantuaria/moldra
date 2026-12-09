import { eq } from 'drizzle-orm';
import { createId } from '../auth';
import type { AppDb } from '../db/client';
import { invoiceInstallments, invoices, organizations } from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import type { Env } from '../types';
import { assertSandboxBillingConfig } from './guard';
import { addDaysIso, computeInstallmentPlan, formatBrlCents, getPlanById } from './plans';

export interface CardCheckoutInput {
  orgId: string;
  actorName: string;
  actorEmail: string;
  ip: string;
  provider: 'stripe' | 'mercadopago';
  planId: string;
  cardNumber: string;
  expiry: string;
  cvc: string;
  holder: string;
  paymentMode: 'avista' | 'parcelado' | 'parcial';
  installmentsCount: number;
  cardOnly: boolean;
}

export interface CheckoutResult {
  ok: boolean;
  declined?: boolean;
  error?: string;
  invoiceId?: string;
  invoiceCode?: string;
  amountFormatted?: string;
  methodLabel?: string;
  modeLabel?: string;
  planName?: string;
}

export function validateCardInput(
  cardNumber: string,
  expiry: string,
  cvc: string,
  holder: string,
): string | null {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length !== 16) return 'O número do cartão deve ter 16 dígitos.';
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry.trim())) {
    return 'Informe a validade no formato MM/AA.';
  }
  const [mmStr, yyStr] = expiry.trim().split('/');
  const mm = Number(mmStr);
  const yy = Number(yyStr);
  const now = new Date();
  const curYy = now.getFullYear() % 100;
  const curMm = now.getMonth() + 1;
  if (yy < curYy || (yy === curYy && mm < curMm)) {
    return 'Este cartão já está vencido.';
  }
  const cleanCvc = cvc.replace(/\D/g, '');
  if (cleanCvc.length < 3 || cleanCvc.length > 4) return 'Informe os 3 ou 4 dígitos do CVC.';
  if (holder.trim().length < 3) return 'Informe o nome impresso no cartão.';
  return null;
}

export async function processCardCheckout(
  db: AppDb,
  env: Env,
  input: CardCheckoutInput,
): Promise<CheckoutResult> {
  const billingMode = assertSandboxBillingConfig(env);
  const validationError = validateCardInput(
    input.cardNumber,
    input.expiry,
    input.cvc,
    input.holder,
  );
  if (validationError) return { ok: false, error: validationError };

  const digits = input.cardNumber.replace(/\D/g, '');
  const last4 = digits.slice(-4);
  const providerName = input.provider === 'stripe' ? 'Stripe' : 'Mercado Pago';
  const modeLabel =
    input.provider === 'stripe'
      ? billingMode.stripeMode === 'live-test-api'
        ? 'Stripe API (modo teste)'
        : 'Simulador Stripe (modo teste)'
      : billingMode.mercadoPagoMode === 'live-sandbox-api'
        ? 'Mercado Pago API (sandbox)'
        : 'Simulador Mercado Pago (sandbox)';

  if (digits === '4000000000000002') {
    await recordAudit(db, {
      orgId: input.orgId,
      actorName: input.actorName,
      actorEmail: input.actorEmail,
      type: 'cobranca',
      action: `Pagamento recusado (${providerName})`,
      target: `Cartão de teste •••• ${last4}`,
      ip: input.ip,
      severity: 'alerta',
    });
    return {
      ok: false,
      declined: true,
      error: 'Pagamento recusado pelo emissor de teste (cartão 4000...0002).',
    };
  }

  if (input.cardOnly) {
    await db
      .update(organizations)
      .set({ paymentMethod: `Visa •••• ${last4}` })
      .where(eq(organizations.id, input.orgId));
    await recordAudit(db, {
      orgId: input.orgId,
      actorName: input.actorName,
      actorEmail: input.actorEmail,
      type: 'cobranca',
      action: `Cartão atualizado (${providerName})`,
      target: `Visa •••• ${last4}`,
      ip: input.ip,
    });
    return {
      ok: true,
      methodLabel: `Visa •••• ${last4}`,
      modeLabel,
      amountFormatted: formatBrlCents(0),
    };
  }

  const plan = getPlanById(input.planId);
  if (!plan || plan.priceCents <= 0) {
    return { ok: false, error: 'Plano selecionado não exige cobrança.' };
  }

  return recordSuccessfulPayment(db, {
    orgId: input.orgId,
    actorName: input.actorName,
    actorEmail: input.actorEmail,
    ip: input.ip,
    provider: input.provider,
    planId: plan.id,
    planName: plan.name,
    amountCents: plan.priceCents,
    paymentMode: input.paymentMode,
    installmentsCount: input.installmentsCount,
    methodLabel:
      input.paymentMode === 'parcelado'
        ? `${providerName} •••• ${last4} (${input.installmentsCount}×)`
        : input.paymentMode === 'parcial'
          ? `${providerName} •••• ${last4} (50% + 50%)`
          : `${providerName} •••• ${last4}`,
    paymentMethodShort: `Visa •••• ${last4}`,
    modeLabel,
  });
}

export async function processPixSandboxCheckout(
  db: AppDb,
  env: Env,
  params: {
    orgId: string;
    actorName: string;
    actorEmail: string;
    ip: string;
    planId: string;
    paymentMode: 'pix' | 'parcial';
  },
): Promise<CheckoutResult> {
  const billingMode = assertSandboxBillingConfig(env);
  const plan = getPlanById(params.planId);
  if (!plan || plan.priceCents <= 0) {
    return { ok: false, error: 'Plano inválido para pagamento Pix.' };
  }
  const modeLabel =
    billingMode.mercadoPagoMode === 'live-sandbox-api'
      ? 'Mercado Pago Pix (sandbox API)'
      : 'Simulador Mercado Pago Pix (sandbox)';

  return recordSuccessfulPayment(db, {
    orgId: params.orgId,
    actorName: params.actorName,
    actorEmail: params.actorEmail,
    ip: params.ip,
    provider: 'mercadopago',
    planId: plan.id,
    planName: plan.name,
    amountCents: plan.priceCents,
    paymentMode: params.paymentMode,
    installmentsCount: params.paymentMode === 'parcial' ? 2 : 1,
    methodLabel:
      params.paymentMode === 'parcial' ? 'Mercado Pago Pix (50% + 50%)' : 'Mercado Pago Pix',
    paymentMethodShort: 'Mercado Pago Pix',
    modeLabel,
  });
}

async function recordSuccessfulPayment(
  db: AppDb,
  params: {
    orgId: string;
    actorName: string;
    actorEmail: string;
    ip: string;
    provider: 'stripe' | 'mercadopago';
    planId: string;
    planName: string;
    amountCents: number;
    paymentMode: 'avista' | 'parcelado' | 'parcial' | 'pix';
    installmentsCount: number;
    methodLabel: string;
    paymentMethodShort: string;
    modeLabel: string;
  },
): Promise<CheckoutResult> {
  const now = new Date();
  const nowIso = now.toISOString();
  const slices = computeInstallmentPlan(
    params.amountCents,
    params.paymentMode,
    params.installmentsCount,
    now,
  );
  const existingCount = (
    await db.select({ id: invoices.id }).from(invoices).where(eq(invoices.orgId, params.orgId))
  ).length;
  const code = `#${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(existingCount + 1).padStart(3, '0')}`;
  const invoiceId = createId('inv');
  const allPaid = slices.every((s) => s.paidNow);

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
    installmentsCount: slices.length,
    status: allPaid ? 'pago' : 'parcial',
    dueDate: addDaysIso(now, 0),
    paidAt: allPaid ? nowIso : null,
    createdAt: nowIso,
  });

  for (const slice of slices) {
    await db.insert(invoiceInstallments).values({
      id: createId('inst'),
      invoiceId,
      orgId: params.orgId,
      number: slice.number,
      total: slice.total,
      amountCents: slice.amountCents,
      dueDate: slice.dueDate,
      status: slice.paidNow ? 'pago' : 'pendente',
      paidAt: slice.paidNow ? nowIso : null,
    });
  }

  await db
    .update(organizations)
    .set({
      planId: params.planId,
      subscriptionStatus: 'ativo',
      cancelReason: '',
      paymentMethod: params.paymentMethodShort,
      nextBillingDate: addDaysIso(now, 30),
    })
    .where(eq(organizations.id, params.orgId));

  await recordAudit(db, {
    orgId: params.orgId,
    actorName: params.actorName,
    actorEmail: params.actorEmail,
    type: 'cobranca',
    action: `Pagamento aprovado (${params.provider === 'stripe' ? 'Stripe' : 'Mercado Pago'})`,
    target: `Fatura ${code} (${formatBrlCents(params.amountCents)} · ${params.methodLabel})`,
    ip: params.ip,
  });

  return {
    ok: true,
    invoiceId,
    invoiceCode: code,
    amountFormatted: formatBrlCents(params.amountCents),
    methodLabel: params.methodLabel,
    modeLabel: params.modeLabel,
    planName: params.planName,
  };
}
