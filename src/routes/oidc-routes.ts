import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { createId, randomHex, sha256Hex } from '../auth';
import { getDb } from '../db/client';
import { oauthClients, oauthCodes } from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import { buildOpenIdConfiguration, getOidcSigningKey, parseRequestedScopes } from '../iam/oidc';
import type { AppEnv } from '../types';
import { getAppUrl, jsonError, requireAuthSession } from './helpers';

export const oidcRoutes = new Hono<AppEnv>();

oidcRoutes.get('/.well-known/openid-configuration', (c) => {
  return c.json(buildOpenIdConfiguration(getAppUrl(c)));
});

oidcRoutes.get('/jwks.json', async (c) => {
  const keyPair = await getOidcSigningKey(c.env);
  return c.json({ keys: [keyPair.publicJwk] });
});

oidcRoutes.get('/authorize', async (c) => {
  const clientId = c.req.query('client_id') ?? '';
  const redirectUri = c.req.query('redirect_uri') ?? '';
  const scope = c.req.query('scope') ?? 'openid profile email';
  const state = c.req.query('state') ?? '';
  const nonce = c.req.query('nonce') ?? '';
  const responseType = c.req.query('response_type') ?? 'code';

  if (responseType !== 'code') {
    return jsonError(c, 'response_type não suportado (use code).', 400);
  }
  const db = getDb(c.env.DB);
  const clientRows = await db
    .select()
    .from(oauthClients)
    .where(and(eq(oauthClients.clientId, clientId), eq(oauthClients.status, 'ativo')))
    .limit(1);
  const client = clientRows[0];
  if (!client) return jsonError(c, 'Cliente OAuth inválido ou revogado.', 400);

  const allowedUris = JSON.parse(client.redirectUrisJson) as string[];
  if (redirectUri && !allowedUris.includes(redirectUri)) {
    return jsonError(c, 'redirect_uri não cadastrada para este cliente.', 400);
  }

  const session = requireAuthSession(c);
  if (!session) {
    const nextUrl = encodeURIComponent(c.req.url);
    return c.redirect(`/login?next=${nextUrl}`);
  }

  const params = new URLSearchParams({
    client_id: client.clientId,
    redirect_uri: redirectUri || (allowedUris[0] ?? ''),
    scope,
    state,
    nonce,
  });
  return c.redirect(`/consentimento?${params.toString()}`);
});

oidcRoutes.post('/api/oidc/consent', async (c) => {
  const session = requireAuthSession(c);
  if (!session) return jsonError(c, 'Faça login para autorizar aplicações.', 401);

  const body = await c.req.json<{
    clientId?: string;
    redirectUri?: string;
    scope?: string;
    state?: string;
    nonce?: string;
    decision?: 'allow' | 'deny';
  }>();
  const db = getDb(c.env.DB);
  const clientRows = await db
    .select()
    .from(oauthClients)
    .where(
      and(eq(oauthClients.clientId, body.clientId ?? ''), eq(oauthClients.orgId, session.orgId)),
    )
    .limit(1);
  const client = clientRows[0];
  if (!client || client.status !== 'ativo') {
    return jsonError(c, 'Aplicação OAuth não encontrada ou revogada.', 404);
  }

  const allowedUris = JSON.parse(client.redirectUrisJson) as string[];
  const targetUri =
    body.redirectUri && allowedUris.includes(body.redirectUri)
      ? body.redirectUri
      : (allowedUris[0] ?? '');

  if (body.decision === 'deny') {
    await recordAudit(db, {
      orgId: session.orgId,
      actorName: session.userName,
      actorEmail: session.userEmail,
      type: 'autenticacao',
      action: 'Consentimento SSO negado',
      target: `${client.name} (${client.clientId})`,
      ip: c.get('requestIp'),
    });
    return c.json({ ok: true, denied: true, redirectTo: '/login?denied=1' });
  }

  const allowedScopes = JSON.parse(client.scopesJson) as string[];
  const grantedScopes = parseRequestedScopes(body.scope ?? allowedScopes.join(' '), allowedScopes);
  const rawCode = `moldra_code_${randomHex(20)}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 60 * 1000).toISOString();

  await db.insert(oauthCodes).values({
    id: createId('ocd'),
    codeHash: await sha256Hex(rawCode),
    clientId: client.clientId,
    userId: session.userId,
    orgId: session.orgId,
    redirectUri: targetUri,
    scope: grantedScopes.join(' '),
    nonce: body.nonce || null,
    expiresAt,
    createdAt: now.toISOString(),
  });

  await db
    .update(oauthClients)
    .set({ loginsMonth: client.loginsMonth + 1, lastLoginAt: now.toISOString() })
    .where(eq(oauthClients.id, client.id));

  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'autenticacao',
    action: 'Login SSO autorizado',
    target: `${client.name} (${grantedScopes.join(', ')})`,
    ip: c.get('requestIp'),
  });

  const sep = targetUri.includes('?') ? '&' : '?';
  const callbackUrl = `${targetUri}${sep}code=${encodeURIComponent(rawCode)}${body.state ? `&state=${encodeURIComponent(body.state)}` : ''}`;
  return c.json({
    ok: true,
    code: rawCode,
    callbackUrl,
    redirectUri: targetUri,
    appName: client.name,
  });
});
