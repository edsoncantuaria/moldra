import { and, eq, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { createId, hashPassword, isValidEmail, randomHex, sha256Hex } from '../auth';
import { getDb } from '../db/client';
import { authTokens, memberships, organizations, sessions, users } from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import { checkRateLimit } from '../iam/rate-limit';
import { createSession, requiresMfa, setSessionCookie } from '../iam/sessoes';
import type { AppEnv } from '../types';
import { EmailDeliveryError, isEmailConfigured, sendEmail } from '../mail';
import { actionEmail } from '../mail/templates';
import { emailFailureResponse, getAppUrl, jsonError } from './helpers';

export const authRecoveryRoutes = new Hono<AppEnv>();

authRecoveryRoutes.post('/api/auth/magic-link', async (c) => {
  const db = getDb(c.env.DB);
  const ip = c.get('requestIp');
  const rl = await checkRateLimit(db, `magic:${ip}`, 10, 300);
  if (!rl.allowed) return jsonError(c, 'Limite de envio atingido. Aguarde.', 429);

  const body = await c.req.json<{ email?: string }>();
  const email = (body.email ?? '').trim().toLowerCase();
  if (!isValidEmail(email))
    return jsonError(c, 'Digite um endereço de e-mail válido.', 400, 'email');

  if (!isEmailConfigured(c.env)) {
    return emailFailureResponse(c, new EmailDeliveryError('SMTP ausente.', 'not_configured'));
  }

  const user = (await db.select().from(users).where(eq(users.email, email)).limit(1))[0];
  if (!user || user.status === 'bloqueado') {
    return c.json({ ok: true });
  }

  const rawToken = randomHex(24);
  const now = new Date();
  await db.insert(authTokens).values({
    id: createId('tok'),
    userId: user.id,
    email: user.email,
    kind: 'magic_link',
    tokenHash: await sha256Hex(rawToken),
    expiresAt: new Date(now.getTime() + 15 * 60 * 1000).toISOString(),
    createdAt: now.toISOString(),
  });

  const magicUrl = `${getAppUrl(c)}/api/auth/magic-link/consume?token=${rawToken}`;
  try {
    await sendEmail(
      c.env,
      actionEmail({
        to: user.email,
        subject: 'Seu link mágico — Moldra',
        intro:
          'Use o link abaixo para entrar no Moldra. Ele vale por 15 minutos e só pode ser usado uma vez.',
        url: magicUrl,
        footer: 'Se você não pediu este acesso, ignore esta mensagem.',
      }),
    );
  } catch (err) {
    return emailFailureResponse(c, err);
  }
  return c.json({ ok: true });
});

authRecoveryRoutes.get('/api/auth/magic-link/consume', async (c) => {
  const rawToken = c.req.query('token') ?? '';
  if (!rawToken) return c.redirect('/login?error=token');
  const db = getDb(c.env.DB);
  const tokenHash = await sha256Hex(rawToken);
  const tok = (
    await db
      .select()
      .from(authTokens)
      .where(and(eq(authTokens.tokenHash, tokenHash), eq(authTokens.kind, 'magic_link')))
      .limit(1)
  )[0];
  const nowIso = new Date().toISOString();
  if (!tok || tok.usedAt || tok.expiresAt <= nowIso || !tok.userId) {
    return c.redirect('/login?error=token');
  }

  const user = (await db.select().from(users).where(eq(users.id, tok.userId)).limit(1))[0];
  if (!user || user.status === 'bloqueado') return c.redirect('/login?error=token');

  await db.update(authTokens).set({ usedAt: nowIso }).where(eq(authTokens.id, tok.id));
  const mem = (
    await db
      .select({ orgId: memberships.orgId, durationDays: organizations.sessionDurationDays })
      .from(memberships)
      .innerJoin(organizations, eq(organizations.id, memberships.orgId))
      .where(and(eq(memberships.userId, tok.userId), ne(memberships.status, 'bloqueado')))
      .limit(1)
  )[0];
  if (!mem) return c.redirect('/login?error=org');

  const created = await createSession(db, {
    userId: tok.userId,
    orgId: mem.orgId,
    mfaVerified: !requiresMfa(user),
    userAgent: c.req.header('user-agent') ?? '',
    ip: c.get('requestIp'),
    durationDays: mem.durationDays,
  });
  setSessionCookie(c, created.rawToken, created.maxAgeSeconds);
  await recordAudit(db, {
    orgId: mem.orgId,
    actorName: tok.email,
    actorEmail: tok.email,
    type: 'autenticacao',
    action: 'Login por link mágico',
    target: 'Console Moldra',
    ip: c.get('requestIp'),
  });
  return c.redirect(requiresMfa(user) ? '/login?mfa=1' : '/painel');
});

authRecoveryRoutes.post('/api/auth/recovery/request', async (c) => {
  const db = getDb(c.env.DB);
  const ip = c.get('requestIp');
  const rl = await checkRateLimit(db, `recovery:${ip}`, 10, 300);
  if (!rl.allowed) return jsonError(c, 'Muitas solicitações. Aguarde alguns minutos.', 429);

  const body = await c.req.json<{ email?: string }>();
  const email = (body.email ?? '').trim().toLowerCase();
  if (!isValidEmail(email)) return jsonError(c, 'Digite um e-mail válido.', 400, 'email');

  if (!isEmailConfigured(c.env)) {
    return emailFailureResponse(c, new EmailDeliveryError('SMTP ausente.', 'not_configured'));
  }

  const user = (await db.select().from(users).where(eq(users.email, email)).limit(1))[0];
  if (!user) return c.json({ ok: true });

  const rawToken = randomHex(24);
  const now = new Date();
  await db.insert(authTokens).values({
    id: createId('tok'),
    userId: user.id,
    email: user.email,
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
        to: user.email,
        subject: 'Redefinir senha — Moldra',
        intro:
          'Use o link abaixo para redefinir sua senha. Ele vale por 30 minutos e só pode ser usado uma vez.',
        url: resetUrl,
        footer:
          'Se você não pediu a redefinição, ignore esta mensagem: sua senha continua a mesma.',
      }),
    );
  } catch (err) {
    return emailFailureResponse(c, err);
  }
  return c.json({ ok: true });
});

authRecoveryRoutes.post('/api/auth/recovery/confirm', async (c) => {
  const body = await c.req.json<{ token?: string; password?: string }>();
  const rawToken = (body.token ?? '').trim();
  const password = body.password ?? '';
  if (!rawToken) return jsonError(c, 'Token de recuperação ausente.', 400);
  if (password.length < 8) {
    return jsonError(c, 'A nova senha precisa ter pelo menos 8 caracteres.', 400, 'password');
  }

  const db = getDb(c.env.DB);
  const tokenHash = await sha256Hex(rawToken);
  const tok = (
    await db
      .select()
      .from(authTokens)
      .where(and(eq(authTokens.tokenHash, tokenHash), eq(authTokens.kind, 'password_reset')))
      .limit(1)
  )[0];
  const nowIso = new Date().toISOString();
  if (!tok || tok.usedAt || tok.expiresAt <= nowIso || !tok.userId) {
    return jsonError(c, 'Link de recuperação inválido ou expirado.', 400);
  }

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(password) })
    .where(eq(users.id, tok.userId));
  await db.update(authTokens).set({ usedAt: nowIso }).where(eq(authTokens.id, tok.id));
  await db.update(sessions).set({ revokedAt: nowIso }).where(eq(sessions.userId, tok.userId));

  const mem = (
    await db
      .select({ orgId: memberships.orgId })
      .from(memberships)
      .where(eq(memberships.userId, tok.userId))
      .limit(1)
  )[0];
  if (mem) {
    await recordAudit(db, {
      orgId: mem.orgId,
      actorName: tok.email,
      actorEmail: tok.email,
      type: 'seguranca',
      action: 'Senha recuperada',
      target: tok.email,
      ip: c.get('requestIp'),
    });
  }
  return c.json({ ok: true });
});
