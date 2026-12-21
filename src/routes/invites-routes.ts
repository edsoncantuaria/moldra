import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { isValidEmail, randomHex, sha256Hex } from '../auth';
import { getDb } from '../db/client';
import { invitations, roles } from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import { acceptInvitation, createInvitation } from '../iam/convites';
import { createSession, setSessionCookie } from '../iam/sessoes';
import { sendEmail } from '../mail';
import { actionEmail } from '../mail/templates';
import type { AppEnv } from '../types';
import { emailFailureResponse, getAppUrl, jsonError, requirePermission } from './helpers';

export const invitesRoutes = new Hono<AppEnv>();

invitesRoutes.post('/api/users/invite', async (c) => {
  const guard = await requirePermission(c, 'Usuários', 'Criar');
  if ('response' in guard) return guard.response;
  const { session } = guard;

  const body = await c.req.json<{ name?: string; email?: string; roleId?: string }>();
  const email = (body.email ?? '').trim().toLowerCase();
  if (!isValidEmail(email))
    return jsonError(c, 'Digite um endereço de e-mail válido.', 400, 'email');

  const db = getDb(c.env.DB);
  const role = (
    await db
      .select()
      .from(roles)
      .where(and(eq(roles.id, body.roleId ?? ''), eq(roles.orgId, session.orgId)))
      .limit(1)
  )[0];
  if (!role) return jsonError(c, 'Papel selecionado é inválido.', 400, 'roleId');

  const dupInvite = await db
    .select({ id: invitations.id })
    .from(invitations)
    .where(
      and(
        eq(invitations.orgId, session.orgId),
        eq(invitations.email, email),
        eq(invitations.status, 'pendente'),
      ),
    )
    .limit(1);
  if (dupInvite[0])
    return jsonError(c, 'Já existe um convite pendente para este e-mail.', 409, 'email');

  const inv = await createInvitation(db, {
    orgId: session.orgId,
    name: body.name ?? '',
    email,
    roleId: role.id,
  });

  const acceptUrl = `${getAppUrl(c)}/convite/${inv.rawToken}`;
  try {
    await sendEmail(
      c.env,
      actionEmail({
        to: email,
        subject: 'Você foi convidado para o Moldra',
        intro: `${session.userName} convidou você para a organização no Moldra. Aceite o convite pelo link abaixo (válido por 7 dias).`,
        url: acceptUrl,
        footer: 'Se você não esperava este convite, ignore esta mensagem.',
      }),
    );
  } catch (err) {
    await db.delete(invitations).where(eq(invitations.id, inv.inviteId));
    return emailFailureResponse(c, err);
  }

  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'usuario',
    action: 'Convite enviado',
    target: `${email} (${role.name})`,
    ip: c.get('requestIp'),
  });

  return c.json({ ok: true, inviteId: inv.inviteId }, 201);
});

invitesRoutes.post('/api/invites/accept', async (c) => {
  const body = await c.req.json<{ token?: string; name?: string; password?: string }>();
  if (!body.token) return jsonError(c, 'Token de convite ausente.', 400);
  if ((body.password ?? '').length < 8) {
    return jsonError(c, 'A senha precisa ter pelo menos 8 caracteres.', 400, 'password');
  }
  const db = getDb(c.env.DB);
  const res = await acceptInvitation(db, {
    rawToken: body.token,
    name: body.name ?? '',
    password: body.password ?? '',
  });
  if (!res.ok || !res.userId || !res.orgId) {
    return jsonError(c, res.error ?? 'Não foi possível aceitar o convite.', 400);
  }
  const created = await createSession(db, {
    userId: res.userId,
    orgId: res.orgId,
    mfaVerified: !res.mfaRequired,
    userAgent: c.req.header('user-agent') ?? '',
    ip: c.get('requestIp'),
    durationDays: 7,
  });
  setSessionCookie(c, created.rawToken, created.maxAgeSeconds);
  await recordAudit(db, {
    orgId: res.orgId,
    actorName: body.name?.trim() || res.email || 'Novo usuário',
    actorEmail: res.email ?? '',
    type: 'usuario',
    action: 'Convite aceito',
    target: res.email ?? res.userId,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true, redirectTo: res.mfaRequired ? '/login?mfa=1' : '/painel' });
});

invitesRoutes.post('/api/invites/:id/resend', async (c) => {
  const guard = await requirePermission(c, 'Usuários', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  const found = (
    await db
      .select()
      .from(invitations)
      .where(
        and(
          eq(invitations.id, c.req.param('id')),
          eq(invitations.orgId, session.orgId),
          eq(invitations.status, 'pendente'),
        ),
      )
      .limit(1)
  )[0];
  if (!found) return jsonError(c, 'Convite pendente não encontrado.', 404);
  const rawToken = randomHex(24);
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
  await db.update(invitations).set({ tokenHash, expiresAt }).where(eq(invitations.id, found.id));
  try {
    await sendEmail(
      c.env,
      actionEmail({
        to: found.email,
        subject: 'Você foi convidado para o Moldra',
        intro: `${session.userName} reenviou o convite para a organização no Moldra. Aceite pelo link abaixo (válido por 7 dias; o link anterior deixou de valer).`,
        url: `${getAppUrl(c)}/convite/${rawToken}`,
        footer: 'Se você não esperava este convite, ignore esta mensagem.',
      }),
    );
  } catch (err) {
    return emailFailureResponse(c, err);
  }
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'usuario',
    action: 'Convite reenviado',
    target: found.email,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true, expiresAt });
});

invitesRoutes.delete('/api/invites/:id', async (c) => {
  const guard = await requirePermission(c, 'Usuários', 'Excluir');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  const found = (
    await db
      .select()
      .from(invitations)
      .where(
        and(
          eq(invitations.id, c.req.param('id')),
          eq(invitations.orgId, session.orgId),
          eq(invitations.status, 'pendente'),
        ),
      )
      .limit(1)
  )[0];
  if (!found) return jsonError(c, 'Convite pendente não encontrado.', 404);
  await db.delete(invitations).where(eq(invitations.id, found.id));
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'usuario',
    action: 'Convite cancelado',
    target: found.email,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});
