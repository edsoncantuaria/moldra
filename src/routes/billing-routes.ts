import { and, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { processCardCheckout, processPixSandboxCheckout } from '../billing/checkout';
import { assertSandboxBillingConfig, LiveBillingKeyError } from '../billing/guard';
import { formatBrlCents, getPlanById, PLANS_CATALOG } from '../billing/plans';
import { getDb } from '../db/client';
import {
  invoiceInstallments,
  invoices,
  memberships,
  oauthClients,
  organizations,
} from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import { renderQrSvg } from '../iam/mfa';
import type { AppEnv } from '../types';
import { jsonError, requirePermission } from './helpers';

export const billingRoutes = new Hono<AppEnv>();

billingRoutes.get('/api/billing/plans', (c) => {
  return c.json({ ok: true, ...PLANS_CATALOG });
});

billingRoutes.get('/api/billing', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Ver');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);

  let modeInfo;
  try {
    modeInfo = assertSandboxBillingConfig(c.env);
  } catch (err) {
    return jsonError(
      c,
      err instanceof Error ? err.message : 'Configuração de cobrança inválida.',
      500,
    );
  }

  const [orgRows, invRows, instRows, activeApps, activeMembers] = await Promise.all([
    db.select().from(organizations).where(eq(organizations.id, session.orgId)).limit(1),
    db
      .select()
      .from(invoices)
      .where(eq(invoices.orgId, session.orgId))
      .orderBy(desc(invoices.createdAt)),
    db.select().from(invoiceInstallments).where(eq(invoiceInstallments.orgId, session.orgId)),
    db
      .select({ id: oauthClients.id })
      .from(oauthClients)
      .where(and(eq(oauthClients.orgId, session.orgId), eq(oauthClients.status, 'ativo'))),
    db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.orgId, session.orgId), eq(memberships.status, 'ativo'))),
  ]);

  const org = orgRows[0];
  if (!org) return jsonError(c, 'Organização não encontrada.', 404);
  const currentPlan = getPlanById(org.planId) ?? PLANS_CATALOG.plans[0];

  return c.json({
    ok: true,
    demoNotice: PLANS_CATALOG.demoNotice,
    billingMode: modeInfo,
    organization: {
      name: org.name,
      planId: org.planId,
      planName: currentPlan?.name ?? org.planId,
      subscriptionStatus: org.subscriptionStatus,
      cancelReason: org.cancelReason,
      nextBillingDate: org.nextBillingDate || '09/01/2027',
      paymentMethod: org.paymentMethod,
      createdAt: org.createdAt,
    },
    usage: {
      mauCurrent: org.isDemo ? 312 : activeMembers.length,
      mauLimit: currentPlan?.limits.mau ?? null,
      appsCurrent: activeApps.length,
      appsLimit: currentPlan?.limits.apps ?? null,
    },
    plans: PLANS_CATALOG.plans,
    invoices: invRows.map((inv) => ({
      id: inv.id,
      code: inv.code,
      date: inv.dueDate,
      plan: inv.planName,
      method: inv.methodLabel,
      amount: formatBrlCents(inv.amountCents),
      status: inv.status,
      refundReason: inv.refundReason,
      installments: instRows
        .filter((p) => p.invoiceId === inv.id)
        .sort((a, b) => a.number - b.number)
        .map((p) => ({
          id: p.id,
          number: p.number,
          total: p.total,
          amount: formatBrlCents(p.amountCents),
          dueDate: p.dueDate,
          status: p.status,
        })),
    })),
  });
});

billingRoutes.get('/api/billing/pix-preview', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Ver');
  if ('response' in guard) return guard.response;
  const planId = c.req.query('plan') ?? 'empresarial';
  const plan = getPlanById(planId) ?? getPlanById('empresarial');
  const amount = ((plan?.priceCents ?? 19900) / 100).toFixed(2);
  const pixCode = `00020126580014BR.GOV.BCB.PIX0136sandbox-cofre-${planId}-${amount}5204000053039865406${amount}5802BR5914COFRE SANDBOX6009SAO PAULO6304A1B2`;
  return c.json({ ok: true, pixCode, qrSvg: renderQrSvg(pixCode, 184) });
});

billingRoutes.post('/api/billing/checkout/stripe', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const body = await c.req.json<{
    planId?: string;
    cardNumber?: string;
    expiry?: string;
    cvc?: string;
    holder?: string;
    paymentMode?: 'avista' | 'parcelado' | 'parcial';
    installmentsCount?: number;
    cardOnly?: boolean;
  }>();
  try {
    const res = await processCardCheckout(getDb(c.env.DB), c.env, {
      orgId: session.orgId,
      actorName: session.userName,
      actorEmail: session.userEmail,
      ip: c.get('requestIp'),
      provider: 'stripe',
      planId: body.planId ?? 'empresarial',
      cardNumber: body.cardNumber ?? '',
      expiry: body.expiry ?? '',
      cvc: body.cvc ?? '',
      holder: body.holder ?? '',
      paymentMode: body.paymentMode ?? 'avista',
      installmentsCount: Number(body.installmentsCount ?? 1),
      cardOnly: Boolean(body.cardOnly),
    });
    if (!res.ok) return c.json(res, res.declined ? 200 : 400);
    return c.json(res);
  } catch (err) {
    if (err instanceof LiveBillingKeyError) return jsonError(c, err.message, 500);
    throw err;
  }
});

billingRoutes.post('/api/billing/checkout/mp-card', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const body = await c.req.json<{
    planId?: string;
    cardNumber?: string;
    expiry?: string;
    cvc?: string;
    holder?: string;
    paymentMode?: 'avista' | 'parcelado' | 'parcial';
    installmentsCount?: number;
  }>();
  try {
    const inst = Number(body.installmentsCount ?? 1);
    const mode = body.paymentMode ?? (inst > 1 ? 'parcelado' : 'avista');
    const res = await processCardCheckout(getDb(c.env.DB), c.env, {
      orgId: session.orgId,
      actorName: session.userName,
      actorEmail: session.userEmail,
      ip: c.get('requestIp'),
      provider: 'mercadopago',
      planId: body.planId ?? 'empresarial',
      cardNumber: body.cardNumber ?? '',
      expiry: body.expiry ?? '',
      cvc: body.cvc ?? '',
      holder: body.holder ?? '',
      paymentMode: mode,
      installmentsCount: inst,
      cardOnly: false,
    });
    if (!res.ok) return c.json(res, res.declined ? 200 : 400);
    return c.json(res);
  } catch (err) {
    if (err instanceof LiveBillingKeyError) return jsonError(c, err.message, 500);
    throw err;
  }
});

billingRoutes.post('/api/billing/checkout/mp-pix', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const body = await c.req.json<{ planId?: string; paymentMode?: 'pix' | 'parcial' }>();
  try {
    const res = await processPixSandboxCheckout(getDb(c.env.DB), c.env, {
      orgId: session.orgId,
      actorName: session.userName,
      actorEmail: session.userEmail,
      ip: c.get('requestIp'),
      planId: body.planId ?? 'empresarial',
      paymentMode: body.paymentMode ?? 'pix',
    });
    if (!res.ok) return c.json(res, 400);
    return c.json(res);
  } catch (err) {
    if (err instanceof LiveBillingKeyError) return jsonError(c, err.message, 500);
    throw err;
  }
});

billingRoutes.post('/api/billing/downgrade', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  await db
    .update(organizations)
    .set({ planId: 'gratis', subscriptionStatus: 'ativo', cancelReason: '' })
    .where(eq(organizations.id, session.orgId));
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'cobranca',
    action: 'Plano alterado',
    target: 'Mudança para Grátis (R$ 0/mês)',
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});

billingRoutes.post('/api/billing/cancel', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const body = await c.req.json<{ reason?: string }>();
  const reason = (body.reason ?? '').trim();
  if (!reason)
    return jsonError(c, 'Selecione um motivo para registrar o cancelamento.', 400, 'reason');
  const db = getDb(c.env.DB);
  await db
    .update(organizations)
    .set({ subscriptionStatus: 'cancelando', cancelReason: reason })
    .where(eq(organizations.id, session.orgId));
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'cobranca',
    action: 'Cancelamento agendado',
    target: reason,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});

billingRoutes.post('/api/billing/reactivate', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  await db
    .update(organizations)
    .set({ subscriptionStatus: 'ativo', cancelReason: '' })
    .where(eq(organizations.id, session.orgId));
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'cobranca',
    action: 'Assinatura reativada',
    target: session.orgId,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});
