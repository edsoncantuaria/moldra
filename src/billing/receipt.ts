import { and, desc, eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { invoiceInstallments, invoices } from '../db/schema';
import { formatBrlCents } from './plans';

export async function buildReceiptText(
  db: AppDb,
  orgId: string,
  invoiceId: string,
  orgName: string,
): Promise<string | null> {
  const invRows = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, invoiceId), eq(invoices.orgId, orgId)))
    .limit(1);
  const inv = invRows[0];
  if (!inv) return null;

  const instRows = await db
    .select()
    .from(invoiceInstallments)
    .where(eq(invoiceInstallments.invoiceId, inv.id))
    .orderBy(desc(invoiceInstallments.number));
  const ordered = [...instRows].sort((a, b) => a.number - b.number);

  const lines = [
    'COFRE — RECIBO DE MODO TESTE / SANDBOX (SEM VALOR FISCAL)',
    '=========================================================',
    `Fatura: ${inv.code}`,
    `Organizacao: ${orgName}`,
    `Plano: ${inv.planName}`,
    `Data: ${inv.dueDate}`,
    `Meio de pagamento: ${inv.methodLabel}`,
    `Valor total: ${formatBrlCents(inv.amountCents)}`,
    `Status: ${inv.status}`,
  ];
  if (inv.refundReason) {
    lines.push(`Estorno: ${inv.refundReason}`);
  }
  if (ordered.length > 1) {
    lines.push('', 'Parcelas:');
    for (const p of ordered) {
      lines.push(
        `  - Parcela ${p.number}/${p.total}: ${formatBrlCents(p.amountCents)} (venc. ${p.dueDate}) [${p.status}]`,
      );
    }
  }
  lines.push('', 'Nota: Transacao em modo teste/sandbox. Nenhuma cobranca real foi efetuada.');
  return lines.join('\n') + '\n';
}
