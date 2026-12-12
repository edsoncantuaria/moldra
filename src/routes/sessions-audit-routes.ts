import { and, desc, eq, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { getDb } from '../db/client';
import { sessions, users } from '../db/schema';
import { formatAuditTime, listAuditLogs, recordAudit, serializeAuditCsv } from '../iam/auditoria';
import { revokeOtherSessions, revokeSessionById } from '../iam/sessoes';
import type { AppEnv } from '../types';
import { jsonError, requirePermission } from './helpers';

export const sessionsAuditRoutes = new Hono<AppEnv>();

sessionsAuditRoutes.get('/api/sessions', async (c) => {
  const guard = await requirePermission(c, 'Sessões', 'Ver');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);

  const rows = await db
    .select({
      id: sessions.id,
      device: sessions.device,
      os: sessions.os,
      browser: sessions.browser,
      city: sessions.city,
      ip: sessions.ip,
      lastActivityAt: sessions.lastActivityAt,
      userEmail: users.email,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.orgId, session.orgId), isNull(sessions.revokedAt)))
    .orderBy(desc(sessions.lastActivityAt));

  return c.json({
    ok: true,
    sessions: rows.map((s) => ({
      id: s.id,
      device: s.device,
      os: s.os,
      browser: s.browser,
      city: s.city,
      ip: s.ip,
      lastActivity: s.id === session.sessionId ? 'agora' : formatAuditTime(s.lastActivityAt).time,
      current: s.id === session.sessionId,
      userEmail: s.userEmail,
    })),
  });
});

sessionsAuditRoutes.delete('/api/sessions/:id', async (c) => {
  const guard = await requirePermission(c, 'Sessões', 'Excluir');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const targetId = c.req.param('id');
  if (targetId === session.sessionId) {
    return jsonError(c, 'Use Sair para encerrar a sessão atual.', 400);
  }
  const db = getDb(c.env.DB);
  const ok = await revokeSessionById(db, targetId, session.orgId);
  if (!ok) return jsonError(c, 'Sessão não encontrada.', 404);

  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'sessao',
    action: 'Sessão revogada',
    target: targetId,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});

sessionsAuditRoutes.post('/api/sessions/revoke-others', async (c) => {
  const guard = await requirePermission(c, 'Sessões', 'Excluir');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  const revoked = await revokeOtherSessions(db, session.sessionId, session.orgId);
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'sessao',
    action: 'Sessões revogadas em lote',
    target: `${revoked} dispositivo(s) desconectado(s)`,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true, revoked });
});

sessionsAuditRoutes.get('/api/audit', async (c) => {
  const guard = await requirePermission(c, 'Auditoria', 'Ver');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);

  const filter = {
    q: c.req.query('q') ?? '',
    type: c.req.query('type') ?? '',
    actor: c.req.query('actor') ?? '',
    period: c.req.query('period') ?? '',
  };
  const rows = await listAuditLogs(db, session.orgId, filter);
  const format = c.req.query('format');

  if (format === 'csv') {
    const csv = serializeAuditCsv(rows);
    await recordAudit(db, {
      orgId: session.orgId,
      actorName: session.userName,
      actorEmail: session.userEmail,
      type: 'auditoria',
      action: 'Exportação de CSV',
      target: `${rows.length} eventos exportados`,
      ip: c.get('requestIp'),
    });
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="moldra-auditoria.csv"',
      },
    });
  }

  if (format === 'json') {
    await recordAudit(db, {
      orgId: session.orgId,
      actorName: session.userName,
      actorEmail: session.userEmail,
      type: 'auditoria',
      action: 'Exportação de JSON (auditoria)',
      target: `${rows.length} eventos exportados`,
      ip: c.get('requestIp'),
    });
    return new Response(JSON.stringify(rows, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="moldra-auditoria.json"',
      },
    });
  }

  return c.json({
    ok: true,
    events: rows.map((ev) => ({
      id: ev.id,
      date: formatAuditTime(ev.createdAt).date,
      time: formatAuditTime(ev.createdAt).time,
      actor: ev.actorName,
      type: ev.type,
      action: ev.action,
      target: ev.target,
      ip: ev.ip,
      severity: ev.severity,
    })),
  });
});
