import { and, eq, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { createId, randomHex, sha256Hex } from '../auth';
import { getDb } from '../db/client';
import { authTokens, invitations, memberships, roles, sessions, users } from '../db/schema';
import { formatAuditTime, recordAudit } from '../iam/auditoria';
import { sendEmail } from '../mail';
import { actionEmail } from '../mail/templates';
import type { AppEnv } from '../types';
import { emailFailureResponse, getAppUrl, jsonError, requirePermission } from './helpers';

export const usersRoutes = new Hono<AppEnv>();

usersRoutes.get('/api/users', async (c) => {
  const guard = await requirePermission(c, 'Usuários', 'Ver');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);

  const [memberRows, inviteRows, activeSessions, orgRoles] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        mfaEnabled: users.mfaEnabled,
        status: memberships.status,
        lastAccessAt: users.lastAccessAt,
        roleId: roles.id,
        roleName: roles.name,
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .innerJoin(roles, eq(roles.id, memberships.roleId))
      .where(eq(memberships.orgId, session.orgId)),
    db
      .select({
        id: invitations.id,
        name: invitations.name,
        email: invitations.email,
        roleId: roles.id,
        roleName: roles.name,
        createdAt: invitations.createdAt,
      })
      .from(invitations)
      .innerJoin(roles, eq(roles.id, invitations.roleId))
      .where(and(eq(invitations.orgId, session.orgId), eq(invitations.status, 'pendente'))),
    db
      .select({
        userId: sessions.userId,
        device: sessions.device,
        city: sessions.city,
        ip: sessions.ip,
        lastActivityAt: sessions.lastActivityAt,
      })
      .from(sessions)
      .where(and(eq(sessions.orgId, session.orgId), isNull(sessions.revokedAt))),
    db.select({ id: roles.id, name: roles.name }).from(roles).where(eq(roles.orgId, session.orgId)),
  ]);

  const list = [
    ...memberRows.map((m) => ({
      id: m.id,
      kind: 'user' as const,
      name: m.name,
      email: m.email,
      roleId: m.roleId,
      role: m.roleName,
      mfaEnabled: m.mfaEnabled === 1,
      status: m.status,
      lastAccess: formatAuditTime(m.lastAccessAt).time,
      isCurrentUser: m.id === session.userId,
      sessions: activeSessions
        .filter((s) => s.userId === m.id)
        .map((s) => ({
          device: s.device,
          city: s.city,
          ip: s.ip,
          lastActivity: formatAuditTime(s.lastActivityAt).time,
        })),
    })),
    ...inviteRows.map((inv) => ({
      id: inv.id,
      kind: 'invite' as const,
      name: inv.name,
      email: inv.email,
      roleId: inv.roleId,
      role: inv.roleName,
      mfaEnabled: false,
      status: 'pendente',
      lastAccess: `Convite enviado ${formatAuditTime(inv.createdAt).date}`,
      isCurrentUser: false,
      sessions: [],
    })),
  ];

  return c.json({ ok: true, users: list, roles: orgRoles });
});

usersRoutes.patch('/api/users/:id/role', async (c) => {
  const guard = await requirePermission(c, 'Usuários', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const userId = c.req.param('id');
  const body = await c.req.json<{ roleId?: string }>();
  const db = getDb(c.env.DB);

  const role = (
    await db
      .select()
      .from(roles)
      .where(and(eq(roles.id, body.roleId ?? ''), eq(roles.orgId, session.orgId)))
      .limit(1)
  )[0];
  if (!role) return jsonError(c, 'Papel inválido.', 400);

  const mem = (
    await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.orgId, session.orgId), eq(memberships.userId, userId)))
      .limit(1)
  )[0];
  if (!mem) return jsonError(c, 'Usuário não encontrado na organização.', 404);

  await db.update(memberships).set({ roleId: role.id }).where(eq(memberships.id, mem.id));

  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'usuario',
    action: 'Papel alterado',
    target: `${userId} → ${role.name}`,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});

usersRoutes.post('/api/users/:id/block', async (c) => {
  const guard = await requirePermission(c, 'Usuários', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const userId = c.req.param('id');
  if (userId === session.userId)
    return jsonError(c, 'Você não pode bloquear sua própria conta.', 400);

  const db = getDb(c.env.DB);
  const mem = (
    await db
      .select()
      .from(memberships)
      .where(and(eq(memberships.orgId, session.orgId), eq(memberships.userId, userId)))
      .limit(1)
  )[0];
  if (!mem) return jsonError(c, 'Usuário não encontrado na organização.', 404);

  const nextStatus = mem.status === 'bloqueado' ? 'ativo' : 'bloqueado';
  await db.update(memberships).set({ status: nextStatus }).where(eq(memberships.id, mem.id));
  if (nextStatus === 'bloqueado') {
    await db
      .update(sessions)
      .set({ revokedAt: new Date().toISOString() })
      .where(and(eq(sessions.userId, userId), eq(sessions.orgId, session.orgId)));
  }

  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'usuario',
    action: nextStatus === 'bloqueado' ? 'Usuário bloqueado' : 'Usuário desbloqueado',
    target: userId,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true, status: nextStatus });
});

usersRoutes.post('/api/users/:id/reset-password', async (c) => {
  const guard = await requirePermission(c, 'Usuários', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const userId = c.req.param('id');
  const db = getDb(c.env.DB);

  const row = (
    await db
      .select({ email: users.email, id: users.id })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(and(eq(memberships.orgId, session.orgId), eq(memberships.userId, userId)))
      .limit(1)
  )[0];
  if (!row) return jsonError(c, 'Usuário não encontrado.', 404);

  const rawToken = randomHex(24);
  const now = new Date();
  await db.insert(authTokens).values({
    id: createId('tok'),
    userId: row.id,
    email: row.email,
    kind: 'password_reset',
    tokenHash: await sha256Hex(rawToken),
    expiresAt: new Date(now.getTime() + 30 * 60 * 1000).toISOString(),
    createdAt: now.toISOString(),
  });
  const resetUrl = `${getAppUrl(c)}/recuperacao?token=${rawToken}`;
  try {
    await sendEmail(
      c.env,
      actionEmail({
        to: row.email,
        subject: 'Redefinição de senha — Moldra',
        intro: `${session.userName} iniciou a redefinição da sua senha. Use o link abaixo (válido por 30 minutos).`,
        url: resetUrl,
        footer: 'Se você não esperava esta mensagem, avise o administrador da sua organização.',
      }),
    );
  } catch (err) {
    return emailFailureResponse(c, err);
  }
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'seguranca',
    action: 'Redefinição de senha enviada',
    target: row.email,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});

usersRoutes.delete('/api/users/:id', async (c) => {
  const guard = await requirePermission(c, 'Usuários', 'Excluir');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const targetId = c.req.param('id');
  if (targetId === session.userId)
    return jsonError(c, 'Você não pode excluir sua própria conta.', 400);

  const db = getDb(c.env.DB);
  const [memRow, invRow] = await Promise.all([
    db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.orgId, session.orgId), eq(memberships.userId, targetId)))
      .limit(1),
    db
      .select({ id: invitations.id })
      .from(invitations)
      .where(and(eq(invitations.orgId, session.orgId), eq(invitations.id, targetId)))
      .limit(1),
  ]);
  if (!memRow[0] && !invRow[0]) {
    return jsonError(c, 'Usuário ou convite não encontrado na organização.', 404);
  }
  if (memRow[0]) {
    await db.delete(memberships).where(eq(memberships.id, memRow[0].id));
    await db
      .update(sessions)
      .set({ revokedAt: new Date().toISOString() })
      .where(and(eq(sessions.userId, targetId), eq(sessions.orgId, session.orgId)));
  }
  if (invRow[0]) {
    await db.delete(invitations).where(eq(invitations.id, invRow[0].id));
  }
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'usuario',
    action: 'Usuário removido da organização',
    target: targetId,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});
