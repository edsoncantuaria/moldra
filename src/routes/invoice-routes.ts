import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { ProviderNotConfiguredError } from '../billing/config';
import { ProviderError } from '../billing/providers/http';
import { buildReceiptText } from '../billing/receipt';
import { RefundError, refundInvoice } from '../billing/refunds';
import { getDb } from '../db/client';
import { invoices, organizations } from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import type { AppEnv } from '../types';
import { jsonError, requirePermission } from './helpers';

export const invoiceRoutes = new Hono<AppEnv>();

invoiceRoutes.get('/api/billing/invoices/:id/receipt', async (c) => {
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

invoiceRoutes.get('/api/billing/invoices/:id/status', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Ver');
  if ('response' in guard) return guard.response;
  const inv = (
    await getDb(c.env.DB)
      .select({ status: invoices.status, code: invoices.code })
      .from(invoices)
      .where(and(eq(invoices.id, c.req.param('id')), eq(invoices.orgId, guard.session.orgId)))
      .limit(1)
  )[0];
  if (!inv) return jsonError(c, 'Fatura não encontrada.', 404);
  return c.json({ ok: true, status: inv.status, code: inv.code });
});

invoiceRoutes.post('/api/billing/invoices/:id/refund', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const body = await c.req.json<{ reason?: string }>();
  const reason = (body.reason ?? '').trim();
  if (reason.length < 3) return jsonError(c, 'Informe o motivo do estorno.', 400, 'reason');

  const db = getDb(c.env.DB);
  try {
    const { code } = await refundInvoice(db, c.env, {
      orgId: session.orgId,
      invoiceId: c.req.param('id'),
      reason,
      actorName: session.userName,
    });
    await recordAudit(db, {
      orgId: session.orgId,
      actorName: session.userName,
      actorEmail: session.userEmail,
      type: 'cobranca',
      action: 'Estorno registrado',
      target: `Fatura ${code} — ${reason}`,
      ip: c.get('requestIp'),
      severity: 'alerta',
    });
    return c.json({ ok: true });
  } catch (err) {
    if (err instanceof RefundError) return jsonError(c, err.message, err.status);
    if (err instanceof ProviderNotConfiguredError) return jsonError(c, err.message, 503);
    if (err instanceof ProviderError) {
      console.error(err.message);
      return jsonError(c, 'O provedor de pagamento recusou o estorno. Tente novamente.', 502);
    }
    throw err;
  }
});
