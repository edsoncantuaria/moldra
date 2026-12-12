import type { AuthenticationResponseJSON } from '@simplewebauthn/server';
import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { getDb } from '../db/client';
import { memberships, organizations, users } from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import { beginPasskeyAuthentication, finishPasskeyAuthentication } from '../iam/passkeys';
import { checkRateLimit } from '../iam/rate-limit';
import { createSession, setSessionCookie } from '../iam/sessoes';
import type { AppEnv } from '../types';
import { jsonError } from './helpers';

export const passkeyAuthRoutes = new Hono<AppEnv>();

passkeyAuthRoutes.post('/api/auth/passkey/options', async (c) => {
  const db = getDb(c.env.DB);
  const ip = c.get('requestIp');
  const rl = await checkRateLimit(db, `passkey-opt:${ip}`, 20, 300);
  if (!rl.allowed) {
    return jsonError(c, `Muitas tentativas. Aguarde ${rl.retryAfterSeconds}s.`, 429);
  }
  const body = await c.req.json<{ email?: string }>().catch(() => ({ email: '' }));
  const email = (body.email ?? '').trim().toLowerCase();
  const origin = new URL(c.req.url).origin;
  const options = await beginPasskeyAuthentication(db, origin, email);
  return c.json({ ok: true, options });
});

passkeyAuthRoutes.post('/api/auth/passkey/verify', async (c) => {
  const db = getDb(c.env.DB);
  const ip = c.get('requestIp');
  const rl = await checkRateLimit(db, `passkey-ver:${ip}`, 20, 300);
  if (!rl.allowed) {
    return jsonError(c, `Muitas tentativas. Aguarde ${rl.retryAfterSeconds}s.`, 429);
  }
  const body = await c.req.json<{
    challenge?: string;
    response?: AuthenticationResponseJSON;
  }>();
  if (!body.challenge || !body.response) {
    return jsonError(c, 'Payload WebAuthn incompleto.', 400);
  }

  const origin = new URL(c.req.url).origin;
  const res = await finishPasskeyAuthentication(db, origin, body.challenge, body.response);
  if (!res.verified || !res.userId) {
    return jsonError(c, res.error ?? 'Falha ao autenticar com passkey.', 401);
  }

  const user = (await db.select().from(users).where(eq(users.id, res.userId)).limit(1))[0];
  if (!user || user.status === 'bloqueado') {
    return jsonError(c, 'Conta indisponível ou bloqueada.', 403);
  }

  const mem = (
    await db
      .select()
      .from(memberships)
      .where(and(eq(memberships.userId, user.id), eq(memberships.status, 'ativo')))
      .limit(1)
  )[0];
  if (!mem) return jsonError(c, 'Usuário sem organização ativa.', 403);

  const org = (
    await db.select().from(organizations).where(eq(organizations.id, mem.orgId)).limit(1)
  )[0];
  const created = await createSession(db, {
    userId: user.id,
    orgId: mem.orgId,
    mfaVerified: true,
    userAgent: c.req.header('user-agent') ?? '',
    ip,
    durationDays: org?.sessionDurationDays ?? 7,
  });
  setSessionCookie(c, created.rawToken, created.maxAgeSeconds);
  await db
    .update(users)
    .set({ lastAccessAt: new Date().toISOString() })
    .where(eq(users.id, user.id));

  await recordAudit(db, {
    orgId: mem.orgId,
    actorName: user.name,
    actorEmail: user.email,
    type: 'autenticacao',
    action: 'Login com passkey (WebAuthn)',
    target: 'Console Moldra',
    ip,
  });

  return c.json({ ok: true, redirectTo: '/painel' });
});
