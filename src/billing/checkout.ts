import { eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { invoiceInstallments, invoices } from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import { renderQrSvg } from '../iam/mfa';
import type { Env } from '../types';
import { requireMercadoPago, requireStripe, type ProviderId } from './config';
import {
  applyPaymentOutcome,
  createInvoice,
  createPayment,
  findPayment,
  providerLabel,
  setProviderRefs,
} from './payments';
import { createMpPixPayment, createMpPreference } from './providers/mercadopago';
import { createStripeCheckoutSession } from './providers/stripe';
import { computeInstallmentPlan, formatBrlCents, getPlanById } from './plans';

export type CardPaymentMode = 'avista' | 'parcelado' | 'parcial';
export type PixPaymentMode = 'pix' | 'parcial';

export class CheckoutInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CheckoutInputError';
  }
}

export interface CheckoutContext {
  orgId: string;
  actorName: string;
  actorEmail: string;
  ip: string;
  appUrl: string;
}

export interface CheckoutStart {
  invoiceId: string;
  invoiceCode: string;
  redirectUrl?: string;
  pix?: { code: string; qrSvg: string; expiresAt: string };
}

const PIX_TTL_MS = 15 * 60 * 1000;

function paidPlan(planId: string) {
  const plan = getPlanById(planId);
  if (!plan || plan.priceCents <= 0) {
    throw new CheckoutInputError('Plano selecionado não exige cobrança.');
  }
  return plan;
}

function installmentsFor(mode: CardPaymentMode, requested: number): number {
  if (mode !== 'parcelado') return 1;
  if (!Number.isInteger(requested) || requested < 2 || requested > 12) {
    throw new CheckoutInputError('Escolha de 2 a 12 parcelas.');
  }
  return requested;
}

function cardLabel(provider: ProviderId, mode: CardPaymentMode, count: number): string {
  const base = `${providerLabel(provider)} · cartão`;
  if (mode === 'parcelado') return `${base} (até ${count}×)`;
  if (mode === 'parcial') return `${base} (50% + 50%)`;
  return base;
}

async function auditStart(
  db: AppDb,
  ctx: CheckoutContext,
  provider: ProviderId,
  code: string,
  amountCents: number,
  label: string,
): Promise<void> {
  await recordAudit(db, {
    orgId: ctx.orgId,
    actorName: ctx.actorName,
    actorEmail: ctx.actorEmail,
    type: 'cobranca',
    action: `Cobrança iniciada (${providerLabel(provider)})`,
    target: `Fatura ${code} (${formatBrlCents(amountCents)} · ${label})`,
    ip: ctx.ip,
  });
}

async function abandonPayment(db: AppDb, paymentId: string): Promise<void> {
  const payment = await findPayment(db, paymentId);
  if (payment) await applyPaymentOutcome(db, payment, 'falhou', 'Sistema');
}

interface ChargeRequest {
  paymentId: string;
  amountCents: number;
  title: string;
  ctx: CheckoutContext;
  invoiceId: string;
}

async function startStripeCharge(
  db: AppDb,
  env: Env,
  req: ChargeRequest,
  installments: boolean,
): Promise<string> {
  const session = await createStripeCheckoutSession(requireStripe(env), {
    paymentId: req.paymentId,
    amountCents: req.amountCents,
    productName: req.title,
    customerEmail: req.ctx.actorEmail,
    successUrl: `${req.ctx.appUrl}/planos?checkout=ok&invoice=${req.invoiceId}`,
    cancelUrl: `${req.ctx.appUrl}/planos?checkout=cancelado`,
    installments,
  });
  await setProviderRefs(db, req.paymentId, { providerRef: session.id });
  return session.url;
}

async function startMercadoPagoCardCharge(
  db: AppDb,
  env: Env,
  req: ChargeRequest,
  maxInstallments: number,
): Promise<string> {
  const pref = await createMpPreference(requireMercadoPago(env), {
    paymentId: req.paymentId,
    amountCents: req.amountCents,
    title: req.title,
    payerEmail: req.ctx.actorEmail,
    maxInstallments,
    successUrl: `${req.ctx.appUrl}/planos?checkout=ok&invoice=${req.invoiceId}`,
    failureUrl: `${req.ctx.appUrl}/planos?checkout=cancelado`,
    notificationUrl: `${req.ctx.appUrl}/api/webhooks/mercadopago`,
  });
  await setProviderRefs(db, req.paymentId, { providerRef: pref.id });
  return pref.checkoutUrl;
}

export async function startCardCheckout(
  db: AppDb,
  env: Env,
  ctx: CheckoutContext,
  input: {
    provider: ProviderId;
    planId: string;
    paymentMode: CardPaymentMode;
    installmentsCount: number;
  },
): Promise<CheckoutStart> {
  const plan = paidPlan(input.planId);
  const count = installmentsFor(input.paymentMode, input.installmentsCount);
  if (input.provider === 'stripe') requireStripe(env);
  else requireMercadoPago(env);

  // Parcelamento no cartão é uma única cobrança: quem divide é o emissor.
  const slices = computeInstallmentPlan(
    plan.priceCents,
    input.paymentMode === 'parcial' ? 'parcial' : 'avista',
  );
  const first = slices[0];
  if (!first) throw new CheckoutInputError('Plano de parcelas inválido.');
  const methodLabel = cardLabel(input.provider, input.paymentMode, count);
  const invoice = await createInvoice(db, {
    orgId: ctx.orgId,
    provider: input.provider,
    planId: plan.id,
    planName: plan.name,
    amountCents: plan.priceCents,
    paymentMode: input.paymentMode,
    methodLabel,
    slices,
    cardInstallments: input.paymentMode === 'parcelado' ? count : undefined,
  });
  const partial = input.paymentMode === 'parcial';
  const chargeCents = partial ? first.amountCents : plan.priceCents;
  const paymentId = await createPayment(db, {
    orgId: ctx.orgId,
    invoiceId: invoice.invoiceId,
    installmentId: partial ? (invoice.installmentIds[0] ?? null) : null,
    provider: input.provider,
    method: 'card',
    amountCents: chargeCents,
  });
  const req: ChargeRequest = {
    paymentId,
    amountCents: chargeCents,
    title: `Moldra — plano ${plan.name}`,
    ctx,
    invoiceId: invoice.invoiceId,
  };
  try {
    const redirectUrl =
      input.provider === 'stripe'
        ? await startStripeCharge(db, env, req, input.paymentMode === 'parcelado')
        : await startMercadoPagoCardCharge(db, env, req, count);
    await auditStart(db, ctx, input.provider, invoice.code, plan.priceCents, methodLabel);
    return { invoiceId: invoice.invoiceId, invoiceCode: invoice.code, redirectUrl };
  } catch (err) {
    await abandonPayment(db, paymentId);
    throw err;
  }
}

async function createPixCharge(
  db: AppDb,
  env: Env,
  ctx: CheckoutContext,
  paymentId: string,
  amountCents: number,
  description: string,
): Promise<NonNullable<CheckoutStart['pix']>> {
  const expires = new Date(Date.now() + PIX_TTL_MS);
  const pix = await createMpPixPayment(requireMercadoPago(env), {
    paymentId,
    amountCents,
    description,
    payerEmail: ctx.actorEmail,
    notificationUrl: `${ctx.appUrl}/api/webhooks/mercadopago`,
    expiresAt: expires,
  });
  await setProviderRefs(db, paymentId, { providerRef: pix.id, chargeRef: pix.id });
  return {
    code: pix.qrCode,
    qrSvg: renderQrSvg(pix.qrCode, 184),
    expiresAt: expires.toISOString(),
  };
}

export async function startPixCheckout(
  db: AppDb,
  env: Env,
  ctx: CheckoutContext,
  input: { planId: string; paymentMode: PixPaymentMode },
): Promise<CheckoutStart> {
  const plan = paidPlan(input.planId);
  requireMercadoPago(env);
  const partial = input.paymentMode === 'parcial';
  const slices = computeInstallmentPlan(plan.priceCents, input.paymentMode);
  const first = slices[0];
  if (!first) throw new CheckoutInputError('Plano de parcelas inválido.');
  const methodLabel = partial ? 'Mercado Pago Pix (50% + 50%)' : 'Mercado Pago Pix';
  const invoice = await createInvoice(db, {
    orgId: ctx.orgId,
    provider: 'mercadopago',
    planId: plan.id,
    planName: plan.name,
    amountCents: plan.priceCents,
    paymentMode: input.paymentMode,
    methodLabel,
    slices,
  });
  const chargeCents = partial ? first.amountCents : plan.priceCents;
  const paymentId = await createPayment(db, {
    orgId: ctx.orgId,
    invoiceId: invoice.invoiceId,
    installmentId: partial ? (invoice.installmentIds[0] ?? null) : null,
    provider: 'mercadopago',
    method: 'pix',
    amountCents: chargeCents,
  });
  try {
    const pix = await createPixCharge(
      db,
      env,
      ctx,
      paymentId,
      chargeCents,
      `Moldra — plano ${plan.name}`,
    );
    await auditStart(db, ctx, 'mercadopago', invoice.code, plan.priceCents, methodLabel);
    return { invoiceId: invoice.invoiceId, invoiceCode: invoice.code, pix };
  } catch (err) {
    await abandonPayment(db, paymentId);
    throw err;
  }
}

export async function startInstallmentPayment(
  db: AppDb,
  env: Env,
  ctx: CheckoutContext,
  installmentId: string,
): Promise<CheckoutStart> {
  const inst = (
    await db.select().from(invoiceInstallments).where(eq(invoiceInstallments.id, installmentId))
  )[0];
  if (!inst || inst.orgId !== ctx.orgId) throw new CheckoutInputError('Parcela não encontrada.');
  if (inst.status !== 'pendente') throw new CheckoutInputError('Esta parcela não está pendente.');
  const inv = (await db.select().from(invoices).where(eq(invoices.id, inst.invoiceId)))[0];
  if (!inv || inv.paymentMode !== 'parcial') {
    throw new CheckoutInputError('Somente parcelas de pagamento parcial podem ser pagas à parte.');
  }
  const provider = inv.provider as ProviderId;
  const usesPix = provider === 'mercadopago' && inv.methodLabel.includes('Pix');
  const paymentId = await createPayment(db, {
    orgId: ctx.orgId,
    invoiceId: inv.id,
    installmentId: inst.id,
    provider,
    method: usesPix ? 'pix' : 'card',
    amountCents: inst.amountCents,
  });
  const title = `Moldra — plano ${inv.planName} (parcela ${inst.number}/${inst.total})`;
  const req: ChargeRequest = {
    paymentId,
    amountCents: inst.amountCents,
    title,
    ctx,
    invoiceId: inv.id,
  };
  try {
    if (usesPix) {
      const pix = await createPixCharge(db, env, ctx, paymentId, inst.amountCents, title);
      return { invoiceId: inv.id, invoiceCode: inv.code, pix };
    }
    const redirectUrl =
      provider === 'stripe'
        ? await startStripeCharge(db, env, req, false)
        : await startMercadoPagoCardCharge(db, env, req, 1);
    return { invoiceId: inv.id, invoiceCode: inv.code, redirectUrl };
  } catch (err) {
    await abandonPayment(db, paymentId);
    throw err;
  }
}
