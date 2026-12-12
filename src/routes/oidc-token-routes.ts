import { and, eq, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { createId, randomHex, sha256Hex, timingSafeEqual } from '../auth';
import { getDb } from '../db/client';
import {
  memberships,
  oauthClients,
  oauthCodes,
  oauthRefreshTokens,
  organizations,
  roles,
  users,
} from '../db/schema';
import { getOidcSigningKey, signJwtEs256, verifyJwtEs256 } from '../iam/oidc';
import { checkRateLimit } from '../iam/rate-limit';
import type { AppEnv } from '../types';
import { getAppUrl } from './helpers';

export const oidcTokenRoutes = new Hono<AppEnv>();

oidcTokenRoutes.post('/token', async (c) => {
  const db = getDb(c.env.DB);
  const rl = await checkRateLimit(db, `token:${c.get('requestIp')}`, 40, 300);
  if (!rl.allowed) return c.json({ error: 'rate_limit_exceeded' }, 429);

  const contentType = c.req.header('content-type') ?? '';
  let params: Record<string, string> = {};
  if (contentType.includes('application/json')) {
    params = (await c.req.json<Record<string, string>>()) ?? {};
  } else {
    const fd = await c.req.parseBody();
    for (const [k, v] of Object.entries(fd)) {
      if (typeof v === 'string') params[k] = v;
    }
  }

  let clientId = params.client_id ?? '';
  let clientSecret = params.client_secret ?? '';
  const authHeader = c.req.header('authorization') ?? '';
  if (authHeader.startsWith('Basic ')) {
    const decoded = atob(authHeader.slice(6));
    const idx = decoded.indexOf(':');
    if (idx > 0) {
      clientId = decodeURIComponent(decoded.slice(0, idx));
      clientSecret = decodeURIComponent(decoded.slice(idx + 1));
    }
  }

  const clientRows = await db
    .select()
    .from(oauthClients)
    .where(and(eq(oauthClients.clientId, clientId), eq(oauthClients.status, 'ativo')))
    .limit(1);
  const client = clientRows[0];
  if (!client) return c.json({ error: 'invalid_client' }, 401);

  const secretHash = await sha256Hex(clientSecret);
  if (!timingSafeEqual(secretHash, client.clientSecretHash)) {
    return c.json({ error: 'invalid_client' }, 401);
  }

  const grantType = params.grant_type ?? '';
  const nowIso = new Date().toISOString();
  let userId = '';
  let orgId = '';
  let scope = '';
  let nonce: string | null = null;

  if (grantType === 'authorization_code') {
    const codeHash = await sha256Hex(params.code ?? '');
    const codeRows = await db
      .select()
      .from(oauthCodes)
      .where(and(eq(oauthCodes.codeHash, codeHash), eq(oauthCodes.clientId, client.clientId)))
      .limit(1);
    const row = codeRows[0];
    if (!row || row.usedAt || row.expiresAt <= nowIso) {
      return c.json({ error: 'invalid_grant' }, 400);
    }
    if (!params.redirect_uri || params.redirect_uri !== row.redirectUri) {
      return c.json({ error: 'invalid_grant' }, 400);
    }
    await db.update(oauthCodes).set({ usedAt: nowIso }).where(eq(oauthCodes.id, row.id));
    userId = row.userId;
    orgId = row.orgId;
    scope = row.scope;
    nonce = row.nonce;
  } else if (grantType === 'refresh_token') {
    const tokenHash = await sha256Hex(params.refresh_token ?? '');
    const refRows = await db
      .select()
      .from(oauthRefreshTokens)
      .where(
        and(
          eq(oauthRefreshTokens.tokenHash, tokenHash),
          eq(oauthRefreshTokens.clientId, client.clientId),
          isNull(oauthRefreshTokens.revokedAt),
        ),
      )
      .limit(1);
    const row = refRows[0];
    if (!row || row.expiresAt <= nowIso) return c.json({ error: 'invalid_grant' }, 400);
    userId = row.userId;
    orgId = row.orgId;
    scope = row.scope;
  } else {
    return c.json({ error: 'unsupported_grant_type' }, 400);
  }

  const userRows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      roleName: roles.name,
      orgSlug: organizations.slug,
    })
    .from(users)
    .innerJoin(memberships, and(eq(memberships.userId, users.id), eq(memberships.orgId, orgId)))
    .innerJoin(roles, eq(roles.id, memberships.roleId))
    .innerJoin(organizations, eq(organizations.id, orgId))
    .where(eq(users.id, userId))
    .limit(1);
  const u = userRows[0];
  if (!u) return c.json({ error: 'invalid_grant' }, 400);

  const keyPair = await getOidcSigningKey(c.env);
  const nowSec = Math.floor(Date.now() / 1000);
  const baseClaims: Record<string, unknown> = {
    iss: getAppUrl(c),
    sub: u.id,
    aud: client.clientId,
    iat: nowSec,
    exp: nowSec + 3600,
    scope,
    org_id: orgId,
    org_slug: u.orgSlug,
    role: u.roleName,
    name: u.name,
    email: u.email,
  };
  if (nonce) baseClaims.nonce = nonce;

  const accessToken = await signJwtEs256(baseClaims, keyPair);
  const idToken = await signJwtEs256({ ...baseClaims, token_use: 'id' }, keyPair);
  const rawRefresh = `moldra_ref_${randomHex(24)}`;
  await db.insert(oauthRefreshTokens).values({
    id: createId('ort'),
    tokenHash: await sha256Hex(rawRefresh),
    clientId: client.clientId,
    userId: u.id,
    orgId,
    scope,
    expiresAt: new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
    createdAt: nowIso,
  });

  return c.json({
    token_type: 'Bearer',
    expires_in: 3600,
    access_token: accessToken,
    id_token: idToken,
    refresh_token: rawRefresh,
    scope,
  });
});

oidcTokenRoutes.get('/userinfo', async (c) => {
  const authHeader = c.req.header('authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return c.json({ error: 'invalid_token' }, 401);
  const keyPair = await getOidcSigningKey(c.env);
  const claims = await verifyJwtEs256(authHeader.slice(7).trim(), keyPair.publicJwk);
  if (!claims) return c.json({ error: 'invalid_token' }, 401);

  return c.json({
    sub: claims.sub,
    name: claims.name,
    email: claims.email,
    org_id: claims.org_id,
    role: claims.role,
  });
});
