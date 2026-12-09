import type { RegistrationResponseJSON } from '@simplewebauthn/server';
import { and, eq, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { createId, hashPassword, sha256Hex, verifyPassword } from '../auth';
import { getDb } from '../db/client';
import { authTokens, passkeys, recoveryCodes, sessions, users } from '../db/schema';
import { formatAuditTime, recordAudit } from '../iam/auditoria';
import {
  buildOtpAuthUri,
  formatManualSecret,
  generateRecoveryCodes,
  generateTotpSecret,
  renderQrSvg,
  verifyTotpCode,
} from '../iam/mfa';
import { beginPasskeyRegistration, finishPasskeyRegistration } from '../iam/passkeys';
import type { AppEnv } from '../types';
import { jsonError, requireAuthSession } from './helpers';

export const securityRoutes = new Hono<AppEnv>();

securityRoutes.get('/api/security/profile', async (c) => {
  const session = requireAuthSession(c);
  if (!session) return jsonError(c, 'Não autenticado.', 401);
  const db = getDb(c.env.DB);
  const [userRow, pkRows, sesRows] = await Promise.all([
    db.select().from(users).where(eq(users.id, session.userId)).limit(1),
    db.select().from(passkeys).where(eq(passkeys.userId, session.userId)),
    db
      .select()
      .from(sessions)
      .where(and(eq(sessions.orgId, session.orgId), isNull(sessions.revokedAt))),
  ]);
  const u = userRow[0];
  if (!u) return jsonError(c, 'Usuário não encontrado.', 404);
  return c.json({
    ok: true,
    mfaEnabled: u.mfaEnabled === 1,
    passkeys: pkRows.map((p) => ({
      id: p.id,
      label: p.label,
      addedAt: formatAuditTime(p.createdAt).date,
      lastUsed: formatAuditTime(p.lastUsedAt).time,
    })),
    sessionsCount: sesRows.length,
  });
});

securityRoutes.post('/api/security/mfa/setup', async (c) => {
  const session = requireAuthSession(c);
  if (!session) return jsonError(c, 'Não autenticado.', 401);
  const db = getDb(c.env.DB);
  const secret = generateTotpSecret();
  const uri = buildOtpAuthUri(session.userEmail, secret);
  const qrSvg = renderQrSvg(uri, 180);
  const now = new Date();
  await db.insert(authTokens).values({
    id: createId('tok'),
    userId: session.userId,
    email: session.userEmail,
    kind: 'mfa_pending',
    tokenHash: await sha256Hex(secret),
    payloadJson: JSON.stringify({ secret }),
    expiresAt: new Date(now.getTime() + 15 * 60 * 1000).toISOString(),
    createdAt: now.toISOString(),
  });
  return c.json({ ok: true, secret, manualKey: formatManualSecret(secret), qrSvg });
});

securityRoutes.post('/api/security/mfa/confirm', async (c) => {
  const session = requireAuthSession(c);
  if (!session) return jsonError(c, 'Não autenticado.', 401);
  const body = await c.req.json<{ secret?: string; code?: string }>();
  const secret = (body.secret ?? '').trim();
  const code = (body.code ?? '').replace(/\D/g, '');
  if (!secret || code.length !== 6)
    return jsonError(c, 'Informe o código de 6 dígitos.', 400, 'code');

  const db = getDb(c.env.DB);
  const nowIso = new Date().toISOString();
  const pending = (
    await db
      .select()
      .from(authTokens)
      .where(
        and(
          eq(authTokens.userId, session.userId),
          eq(authTokens.kind, 'mfa_pending'),
          eq(authTokens.tokenHash, await sha256Hex(secret)),
          isNull(authTokens.usedAt),
        ),
      )
      .limit(1)
  )[0];
  if (!pending || pending.expiresAt <= nowIso) {
    return jsonError(c, 'Sessão de configuração MFA expirada. Inicie novamente.', 400, 'code');
  }

  const valid = await verifyTotpCode(secret, code);
  if (!valid)
    return jsonError(c, 'Código TOTP incorreto. Verifique o relógio do autenticador.', 400, 'code');

  await db.update(authTokens).set({ usedAt: nowIso }).where(eq(authTokens.id, pending.id));
  await db
    .update(users)
    .set({ mfaEnabled: 1, mfaSecret: secret })
    .where(eq(users.id, session.userId));
  await db.delete(recoveryCodes).where(eq(recoveryCodes.userId, session.userId));

  const generated = await generateRecoveryCodes(10);
  for (const hash of generated.hashes) {
    await db.insert(recoveryCodes).values({
      id: createId('rec'),
      userId: session.userId,
      codeHash: hash,
      createdAt: nowIso,
    });
  }

  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'seguranca',
    action: 'MFA reconfigurado',
    target: 'Novos códigos de recuperação gerados',
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true, recoveryCodes: generated.plain });
});

securityRoutes.post('/api/security/password', async (c) => {
  const session = requireAuthSession(c);
  if (!session) return jsonError(c, 'Não autenticado.', 401);
  const body = await c.req.json<{ currentPassword?: string; newPassword?: string }>();
  const db = getDb(c.env.DB);
  const user = (await db.select().from(users).where(eq(users.id, session.userId)).limit(1))[0];
  if (!user) return jsonError(c, 'Usuário não encontrado.', 404);

  if (!(await verifyPassword(body.currentPassword ?? '', user.passwordHash))) {
    return jsonError(c, 'Senha atual incorreta.', 400, 'currentPassword');
  }
  if ((body.newPassword ?? '').length < 8) {
    return jsonError(c, 'A nova senha precisa ter no mínimo 8 caracteres.', 400, 'newPassword');
  }
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(body.newPassword ?? '') })
    .where(eq(users.id, user.id));
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'seguranca',
    action: 'Senha alterada',
    target: 'Própria conta',
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});

securityRoutes.post('/api/security/passkeys/register/options', async (c) => {
  const session = requireAuthSession(c);
  if (!session) return jsonError(c, 'Não autenticado.', 401);
  const origin = new URL(c.req.url).origin;
  const options = await beginPasskeyRegistration(getDb(c.env.DB), origin, {
    id: session.userId,
    email: session.userEmail,
    name: session.userName,
  });
  return c.json({ ok: true, options });
});

securityRoutes.post('/api/security/passkeys/register/verify', async (c) => {
  const session = requireAuthSession(c);
  if (!session) return jsonError(c, 'Não autenticado.', 401);
  const body = await c.req.json<{
    challenge?: string;
    label?: string;
    response?: RegistrationResponseJSON;
  }>();
  if (!body.challenge || !body.response) return jsonError(c, 'Payload WebAuthn incompleto.', 400);
  const db = getDb(c.env.DB);
  const origin = new URL(c.req.url).origin;
  const res = await finishPasskeyRegistration(
    db,
    origin,
    session.userId,
    body.challenge,
    body.label ?? '',
    body.response,
  );
  if (!res.verified) return jsonError(c, res.error ?? 'Falha ao registrar passkey.', 400);
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'seguranca',
    action: 'Passkey adicionada',
    target: body.label || 'Passkey WebAuthn',
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true, id: res.passkeyId });
});

securityRoutes.delete('/api/security/passkeys/:id', async (c) => {
  const session = requireAuthSession(c);
  if (!session) return jsonError(c, 'Não autenticado.', 401);
  const db = getDb(c.env.DB);
  await db
    .delete(passkeys)
    .where(and(eq(passkeys.id, c.req.param('id')), eq(passkeys.userId, session.userId)));
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'seguranca',
    action: 'Passkey removida',
    target: c.req.param('id'),
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});
