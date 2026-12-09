import { and, eq, isNull, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import {
  createId,
  getSocialProvidersStatus,
  hashPassword,
  isValidEmail,
  isValidSlug,
  sha256Hex,
  verifyPassword,
} from '../auth';
import { getDb } from '../db/client';
import { memberships, organizations, recoveryCodes, sessions, users } from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import { verifyTotpCode } from '../iam/mfa';
import { checkRateLimit } from '../iam/rate-limit';
import { createDefaultRolesForOrg } from '../iam/rbac';
import {
  clearSessionCookie,
  createSession,
  markSessionMfaVerified,
  setSessionCookie,
} from '../iam/sessoes';
import type { AppEnv } from '../types';
import { getAppUrl, jsonError } from './helpers';

export const authRoutes = new Hono<AppEnv>();

authRoutes.get('/api/auth/providers', (c) => {
  return c.json({ ok: true, providers: getSocialProvidersStatus(c.env) });
});

authRoutes.post('/api/auth/register', async (c) => {
  const db = getDb(c.env.DB);
  const rl = await checkRateLimit(db, `register:${c.get('requestIp')}`, 10, 300);
  if (!rl.allowed) return jsonError(c, 'Muitas tentativas de cadastro. Aguarde.', 429);

  const body = await c.req.json<{
    name?: string;
    email?: string;
    password?: string;
    orgName?: string;
    orgSlug?: string;
  }>();
  const name = (body.name ?? '').trim();
  const email = (body.email ?? '').trim().toLowerCase();
  const password = body.password ?? '';
  const orgName = (body.orgName ?? '').trim();
  const orgSlug = (body.orgSlug ?? '').trim().toLowerCase();

  if (name.length < 2) return jsonError(c, 'Informe seu nome completo.', 400, 'name');
  if (!isValidEmail(email)) return jsonError(c, 'Digite um e-mail válido.', 400, 'email');
  if (password.length < 8)
    return jsonError(c, 'A senha precisa ter pelo menos 8 caracteres.', 400, 'password');
  if (orgName.length < 2) return jsonError(c, 'Informe o nome da organização.', 400, 'orgName');
  if (!isValidSlug(orgSlug)) {
    return jsonError(
      c,
      'Use apenas letras minúsculas, números e hífen (2 a 40 caracteres).',
      400,
      'orgSlug',
    );
  }

  const existingUser = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existingUser[0]) return jsonError(c, 'Este e-mail já está cadastrado.', 409, 'email');

  const existingOrg = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.slug, orgSlug))
    .limit(1);
  if (existingOrg[0])
    return jsonError(c, 'Este identificador (slug) já está em uso.', 409, 'orgSlug');

  const nowIso = new Date().toISOString();
  const userId = createId('usr');
  const orgId = createId('org');
  const passwordHash = await hashPassword(password);

  await db.insert(organizations).values({
    id: orgId,
    name: orgName,
    slug: orgSlug,
    domain: `${orgSlug}.cofre.local`,
    planId: 'gratis',
    subscriptionStatus: 'ativo',
    loginMethodsJson: JSON.stringify({
      password: true,
      magicLink: true,
      google: true,
      github: true,
    }),
    sessionDurationDays: 7,
    sessionIdleMinutes: 30,
    isDemo: 0,
    createdAt: nowIso,
  });

  await db.insert(users).values({
    id: userId,
    name,
    email,
    passwordHash,
    mfaEnabled: 0,
    status: 'ativo',
    lastAccessAt: nowIso,
    createdAt: nowIso,
  });

  const { adminRoleId } = await createDefaultRolesForOrg(db, orgId);
  await db.insert(memberships).values({
    id: createId('mem'),
    orgId,
    userId,
    roleId: adminRoleId,
    status: 'ativo',
    createdAt: nowIso,
  });

  const created = await createSession(db, {
    userId,
    orgId,
    mfaVerified: true,
    userAgent: c.req.header('user-agent') ?? '',
    ip: c.get('requestIp'),
    durationDays: 7,
  });
  setSessionCookie(c, created.rawToken, created.maxAgeSeconds);

  await recordAudit(db, {
    orgId,
    actorName: name,
    actorEmail: email,
    type: 'usuario',
    action: 'Organização criada',
    target: `${orgName} (${orgSlug})`,
    ip: c.get('requestIp'),
  });

  return c.json({ ok: true, redirectTo: '/painel' }, 201);
});

authRoutes.post('/api/auth/login', async (c) => {
  const db = getDb(c.env.DB);
  const ip = c.get('requestIp');
  const rl = await checkRateLimit(db, `login:${ip}`, 20, 300);
  if (!rl.allowed) {
    return jsonError(
      c,
      `Muitas tentativas. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
      429,
    );
  }

  const body = await c.req.json<{ email?: string; password?: string }>();
  const email = (body.email ?? '').trim().toLowerCase();
  const password = body.password ?? '';

  if (!isValidEmail(email))
    return jsonError(c, 'Digite um endereço de e-mail válido.', 400, 'email');
  if (password.length < 6) return jsonError(c, 'Digite sua senha.', 400, 'password');

  const user = (await db.select().from(users).where(eq(users.email, email)).limit(1))[0];
  if (!user || user.status === 'bloqueado') {
    return jsonError(c, 'E-mail ou senha não conferem.', 401, 'password');
  }

  const mem = (
    await db
      .select({ orgId: memberships.orgId, durationDays: organizations.sessionDurationDays })
      .from(memberships)
      .innerJoin(organizations, eq(organizations.id, memberships.orgId))
      .where(and(eq(memberships.userId, user.id), ne(memberships.status, 'bloqueado')))
      .limit(1)
  )[0];
  if (!mem) return jsonError(c, 'Conta sem organização ativa.', 403);

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    await recordAudit(db, {
      orgId: mem.orgId,
      actorName: user.name,
      actorEmail: user.email,
      type: 'autenticacao',
      action: 'Login com senha errada',
      target: 'Tentativa bloqueada no console',
      ip,
      severity: 'alerta',
    });
    return jsonError(c, 'E-mail ou senha não conferem.', 401, 'password');
  }

  const requiresMfa = user.mfaEnabled === 1 && Boolean(user.mfaSecret);
  const created = await createSession(db, {
    userId: user.id,
    orgId: mem.orgId,
    mfaVerified: !requiresMfa,
    userAgent: c.req.header('user-agent') ?? '',
    ip,
    durationDays: mem.durationDays,
  });
  setSessionCookie(c, created.rawToken, created.maxAgeSeconds);
  await db
    .update(users)
    .set({ lastAccessAt: new Date().toISOString() })
    .where(eq(users.id, user.id));

  if (!requiresMfa) {
    await recordAudit(db, {
      orgId: mem.orgId,
      actorName: user.name,
      actorEmail: user.email,
      type: 'autenticacao',
      action: 'Login realizado',
      target: 'Console Cofre (senha)',
      ip,
    });
  }

  return c.json({ ok: true, requiresMfa, email: user.email, redirectTo: '/painel' });
});

authRoutes.post('/api/auth/mfa/verify', async (c) => {
  const session = c.get('session');
  if (!session) return jsonError(c, 'Sessão de login expirada. Entre novamente.', 401);

  const db = getDb(c.env.DB);
  const ip = c.get('requestIp');
  const rl = await checkRateLimit(db, `mfa:${session.userId}:${ip}`, 10, 300);
  if (!rl.allowed) return jsonError(c, 'Muitas tentativas de MFA. Aguarde alguns minutos.', 429);

  const body = await c.req.json<{ code?: string }>();
  const rawCode = (body.code ?? '').trim();
  const digits = rawCode.replace(/\D/g, '');
  if (!rawCode)
    return jsonError(c, 'Digite o código de 6 dígitos ou código de recuperação.', 400, 'code');

  const user = (await db.select().from(users).where(eq(users.id, session.userId)).limit(1))[0];
  if (!user || !user.mfaSecret) return jsonError(c, 'MFA não está configurado nesta conta.', 400);

  let ok = digits.length === 6 ? await verifyTotpCode(user.mfaSecret, digits) : false;
  if (!ok) {
    const codeHash = await sha256Hex(rawCode.toUpperCase());
    const rec = (
      await db
        .select()
        .from(recoveryCodes)
        .where(
          and(
            eq(recoveryCodes.userId, user.id),
            eq(recoveryCodes.codeHash, codeHash),
            isNull(recoveryCodes.usedAt),
          ),
        )
        .limit(1)
    )[0];
    if (rec) {
      await db
        .update(recoveryCodes)
        .set({ usedAt: new Date().toISOString() })
        .where(eq(recoveryCodes.id, rec.id));
      ok = true;
    }
  }
  if (!ok) return jsonError(c, 'Código incorreto ou expirado. Tente novamente.', 401, 'code');

  await markSessionMfaVerified(db, session.sessionId);
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'autenticacao',
    action: 'Login realizado',
    target: 'Console Cofre (MFA)',
    ip,
  });
  return c.json({ ok: true, redirectTo: '/painel' });
});

authRoutes.post('/api/auth/logout', async (c) => {
  const session = c.get('session');
  if (session) {
    await getDb(c.env.DB)
      .update(sessions)
      .set({ revokedAt: new Date().toISOString() })
      .where(eq(sessions.id, session.sessionId));
  }
  clearSessionCookie(c);
  return c.json({ ok: true });
});

authRoutes.get('/auth/social/:provider', (c) => {
  const provider = c.req.param('provider');
  const status = getSocialProvidersStatus(c.env);
  const appUrl = getAppUrl(c);
  if (provider === 'google' && status.google) {
    const params = new URLSearchParams({
      client_id: c.env.GOOGLE_CLIENT_ID ?? '',
      redirect_uri: `${appUrl}/auth/social/google/callback`,
      response_type: 'code',
      scope: 'openid email profile',
    });
    return c.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  }
  if (provider === 'github' && status.github) {
    const params = new URLSearchParams({
      client_id: c.env.GITHUB_CLIENT_ID ?? '',
      redirect_uri: `${appUrl}/auth/social/github/callback`,
      scope: 'read:user user:email',
    });
    return c.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
  }
  return jsonError(c, `Provedor ${provider} não configurado neste ambiente.`, 501);
});
