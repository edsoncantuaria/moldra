import { desc, eq } from 'drizzle-orm';
import { createId, normalizeSearch } from '../auth';
import type { AppDb } from '../db/client';
import { auditLogs } from '../db/schema';

export type AuditEventType =
  'autenticacao' | 'aplicacao' | 'usuario' | 'sessao' | 'seguranca' | 'cobranca' | 'auditoria';

export interface AuditRecordInput {
  orgId: string;
  actorName: string;
  actorEmail?: string;
  type: AuditEventType;
  action: string;
  target: string;
  ip: string;
  severity?: 'normal' | 'alerta';
}

export async function recordAudit(db: AppDb, input: AuditRecordInput): Promise<void> {
  await db.insert(auditLogs).values({
    id: createId('aud'),
    orgId: input.orgId,
    actorName: input.actorName,
    actorEmail: input.actorEmail ?? '',
    type: input.type,
    action: input.action,
    target: input.target,
    ip: input.ip,
    severity: input.severity ?? 'normal',
    createdAt: new Date().toISOString(),
  });
}

export interface AuditFilter {
  q?: string;
  type?: string;
  actor?: string;
  period?: string;
}

export interface AuditRow {
  id: string;
  orgId: string;
  actorName: string;
  actorEmail: string;
  type: string;
  action: string;
  target: string;
  ip: string;
  severity: string;
  createdAt: string;
}

export function formatAuditTime(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: iso, time: iso };
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const date = `${dd}/${mm}/${yyyy}`;
  return { date, time: `${date} ${hh}:${mi}` };
}

export function filterAuditRows(rows: AuditRow[], filter: AuditFilter): AuditRow[] {
  const q = filter.q ? normalizeSearch(filter.q) : '';
  return rows.filter((ev) => {
    if (filter.type && ev.type !== filter.type) return false;
    if (filter.actor && ev.actorName !== filter.actor) return false;
    if (filter.period) {
      const { date } = formatAuditTime(ev.createdAt);
      if (date !== filter.period) return false;
    }
    if (q) {
      const hay = normalizeSearch(`${ev.actorName} ${ev.action} ${ev.target} ${ev.ip}`);
      const tokens = q.split(/\s+/).filter(Boolean);
      if (!tokens.every((tok) => hay.includes(tok))) return false;
    }
    return true;
  });
}

export async function listAuditLogs(
  db: AppDb,
  orgId: string,
  filter: AuditFilter = {},
  limit = 200,
): Promise<AuditRow[]> {
  const rows = await db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.orgId, orgId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
  return filterAuditRows(rows, filter);
}

function escapeCsvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function serializeAuditCsv(rows: AuditRow[]): string {
  const header = ['Hora', 'Ator', 'Tipo', 'Acao', 'Alvo', 'IP', 'Severidade'];
  const lines = [
    header.join(','),
    ...rows.map((r) => {
      const { time } = formatAuditTime(r.createdAt);
      return [time, r.actorName, r.type, r.action, r.target, r.ip, r.severity]
        .map(escapeCsvCell)
        .join(',');
    }),
  ];
  return `\uFEFF${lines.join('\n')}`;
}
