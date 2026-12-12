import { and, eq, ne } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import { randomHex } from '../auth';
import { getDb } from '../db/client';
import { memberships, organizations, users } from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import { createSession, requiresMfa, setSessionCookie } from '../iam/sessoes';
import { fetchVerifiedEmail, socialProvider, type SocialProvider } from '../iam/social';
import type { AppEnv } from '../types';
import { getAppUrl, jsonError } from './helpers';

export const socialRoutes = new Hono<AppEnv>();

const STATE_COOKIE = 'moldra_oauth_state';

function callbackUrl(c: Context<AppEnv>, provider: string): string {
  return `${getAppUrl(c)}/auth/social/${provider}/callback`;
}

socialRoutes.get('/auth/social/:provider', (c) => {
  const provider = c.req.param('provider');
  const spec = socialProvider(c.env, provider);
  if (!spec) return jsonError(c, `Provedor ${provider} não configurado neste ambiente.`, 501);
  const state = randomHex(16);
  setCookie(c, STATE_COOKIE, state, {
    httpOnly: true,
    secure: getAppUrl(c).startsWith('https:'),
    sameSite: 'Lax',
    path: '/auth/social',
    maxAge: 600,
  });
  const params = new URLSearchParams({
    client_id: spec.clientId,
    redirect_uri: callbackUrl(c, provider),
    response_type: 'code',
    scope: spec.scope,
    state,
  });
  return c.redirect(`${spec.authorizeUrl}?${params.toString()}`);
});

socialRoutes.get('/auth/social/:provider/callback', async (c) => {
  const provider = c.req.param('provider') as SocialProvider;
  const failure = '/login?error=social';
  const state = c.req.query('state');
  const code = c.req.query('code');
  if (!socialProvider(c.env, provider) || !code || !state) return c.redirect(failure);
  if (state !== getCookie(c, STATE_COOKIE)) return c.redirect(failure);

  const email = await fetchVerifiedEmail(c.env, provider, code, callbackUrl(c, provider));
  if (!email) return c.redirect(failure);
  const db = getDb(c.env.DB);
  const user = (await db.select().from(users).where(eq(users.email, email)).limit(1))[0];
  if (!user || user.status === 'bloqueado') return c.redirect(failure);
  const mem = (
    await db
      .select({
        orgId: memberships.orgId,
        durationDays: organizations.sessionDurationDays,
        loginMethodsJson: organizations.loginMethodsJson,
      })
      .from(memberships)
      .innerJoin(organizations, eq(organizations.id, memberships.orgId))
      .where(and(eq(memberships.userId, user.id), ne(memberships.status, 'bloqueado')))
      .limit(1)
  )[0];
  if (!mem) return c.redirect(failure);
  const methods = JSON.parse(mem.loginMethodsJson) as Partial<Record<SocialProvider, boolean>>;
  if (methods[provider] === false) return c.redirect(failure);

  const created = await createSession(db, {
    userId: user.id,
    orgId: mem.orgId,
    mfaVerified: !requiresMfa(user),
    userAgent: c.req.header('user-agent') ?? '',
    ip: c.get('requestIp'),
    durationDays: mem.durationDays,
  });
  setSessionCookie(c, created.rawToken, created.maxAgeSeconds);
  await recordAudit(db, {
    orgId: mem.orgId,
    actorName: user.name,
    actorEmail: user.email,
    type: 'autenticacao',
    action: `Login social (${provider})`,
    target: 'Console Moldra',
    ip: c.get('requestIp'),
  });
  return c.redirect(requiresMfa(user) ? '/login?mfa=1' : '/painel');
});
