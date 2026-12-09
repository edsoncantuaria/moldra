import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { formatBrlCents } from '../billing/plans';
import { buildReceiptText } from '../billing/receipt';
import { getDb } from '../db/client';
import { invoiceInstallments, invoices, organizations } from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import {
  claimWebhookEvent,
  verifyMercadoPagoSignature,
  verifyStripeSignature,
} from '../iam/webhooks';
import type { AppEnv } from '../types';
import { jsonError, requirePermission } from './helpers';

export const webhookAndInvoiceRoutes = new Hono<AppEnv>();

webhookAndInvoiceRoutes.get('/api/billing/invoices/:id/receipt', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Ver');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  const org = (
    await db.select().from(organizations).where(eq(organizations.id, session.orgId)).limit(1)
  )[0];
  const text = await buildReceiptText(
    db,
    session.orgId,
    c.req.param('id'),
    org?.name ?? 'Organização',
  );
  if (!text) return jsonError(c, 'Fatura não encontrada.', 404);
  return new Response(text, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="recibo-${c.req.param('id')}.txt"`,
    },
  });
});

webhookAndInvoiceRoutes.post('/api/billing/installments/:id/pay', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  const inst = (
    await db
      .select()
      .from(invoiceInstallments)
      .where(
        and(
          eq(invoiceInstallments.id, c.req.param('id')),
          eq(invoiceInstallments.orgId, session.orgId),
        ),
      )
      .limit(1)
  )[0];
  if (!inst) return jsonError(c, 'Parcela não encontrada.', 404);

  const nowIso = new Date().toISOString();
  await db
    .update(invoiceInstallments)
    .set({ status: 'pago', paidAt: nowIso })
    .where(eq(invoiceInstallments.id, inst.id));
  const siblings = await db
    .select()
    .from(invoiceInstallments)
    .where(eq(invoiceInstallments.invoiceId, inst.invoiceId));
  if (siblings.every((s) => s.status === 'pago')) {
    await db
      .update(invoices)
      .set({ status: 'pago', paidAt: nowIso })
      .where(eq(invoices.id, inst.invoiceId));
  }
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'cobranca',
    action: 'Baixa de parcela registrada',
    target: `Parcela ${inst.number}/${inst.total} (${formatBrlCents(inst.amountCents)})`,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});

webhookAndInvoiceRoutes.post('/api/billing/invoices/:id/refund', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const body = await c.req.json<{ reason?: string }>();
  const reason = (body.reason ?? '').trim();
  if (reason.length < 3) return jsonError(c, 'Informe o motivo do estorno.', 400, 'reason');

  const db = getDb(c.env.DB);
  const inv = (
    await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, c.req.param('id')), eq(invoices.orgId, session.orgId)))
      .limit(1)
  )[0];
  if (!inv) return jsonError(c, 'Fatura não encontrada.', 404);
  if (inv.status === 'estornado') return jsonError(c, 'Esta fatura já foi estornada.', 409);

  const nowIso = new Date().toISOString();
  await db
    .update(invoices)
    .set({ status: 'estornado', refundReason: reason, refundedAt: nowIso })
    .where(eq(invoices.id, inv.id));

  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'cobranca',
    action: 'Estorno registrado',
    target: `Fatura ${inv.code} — ${reason}`,
    ip: c.get('requestIp'),
    severity: 'alerta',
  });
  return c.json({ ok: true });
});

webhookAndInvoiceRoutes.post('/api/webhooks/stripe', async (c) => {
  const rawBody = await c.req.text();
  const sig = c.req.header('stripe-signature') ?? '';
  const secret = c.env.STRIPE_WEBHOOK_SECRET ?? '';
  if (!secret) return jsonError(c, 'STRIPE_WEBHOOK_SECRET não configurado.', 501);
  const valid = await verifyStripeSignature(rawBody, sig, secret);
  if (!valid) return jsonError(c, 'Assinatura Stripe inválida.', 400);

  const evt = JSON.parse(rawBody) as { id?: string; type?: string };
  if (!evt.id || !evt.type) return jsonError(c, 'Payload Stripe inválido.', 400);
  const res = await claimWebhookEvent(getDb(c.env.DB), 'stripe', evt.id, evt.type, rawBody);
  return c.json({ ok: true, duplicate: res.duplicate });
});

webhookAndInvoiceRoutes.post('/api/webhooks/mercadopago', async (c) => {
  const rawBody = await c.req.text();
  const secret = c.env.MP_WEBHOOK_SECRET ?? '';
  if (!secret) return jsonError(c, 'MP_WEBHOOK_SECRET não configurado.', 501);
  const payload = JSON.parse(rawBody) as {
    id?: string | number;
    type?: string;
    data?: { id?: string };
  };
  const dataId = String(payload.data?.id ?? c.req.query('data.id') ?? '');
  const valid = await verifyMercadoPagoSignature({
    xSignature: c.req.header('x-signature') ?? '',
    xRequestId: c.req.header('x-request-id') ?? '',
    dataId,
    webhookSecret: secret,
  });
  if (!valid) return jsonError(c, 'Assinatura Mercado Pago inválida.', 400);
  const eventId = String(payload.id ?? dataId);
  const res = await claimWebhookEvent(
    getDb(c.env.DB),
    'mercadopago',
    eventId,
    payload.type ?? 'payment',
    rawBody,
  );
  return c.json({ ok: true, duplicate: res.duplicate });
});
