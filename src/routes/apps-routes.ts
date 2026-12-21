import { and, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { createId, normalizeSearch, randomHex, sha256Hex } from '../auth';
import { getPlanById } from '../billing/plans';
import { getDb } from '../db/client';
import { oauthClients, organizations } from '../db/schema';
import { formatAuditTime, recordAudit } from '../iam/auditoria';
import type { AppEnv } from '../types';
import { jsonError, requirePermission } from './helpers';

export const appsRoutes = new Hono<AppEnv>();

appsRoutes.get('/api/apps', async (c) => {
  const guard = await requirePermission(c, 'Aplicações', 'Ver');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  const rows = await db
    .select()
    .from(oauthClients)
    .where(eq(oauthClients.orgId, session.orgId))
    .orderBy(desc(oauthClients.createdAt));

  const staleCutoff = Date.now() - 90 * 86400 * 1000;
  return c.json({
    ok: true,
    apps: rows.map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description,
      clientId: a.clientId,
      redirectUris: JSON.parse(a.redirectUrisJson) as string[],
      scopes: JSON.parse(a.scopesJson) as string[],
      loginsMonth: a.loginsMonth,
      createdAt: formatAuditTime(a.createdAt).date,
      lastLogin: a.loginsMonth > 0 ? formatAuditTime(a.lastLoginAt).time : 'Ainda sem logins',
      secretRotatedAt: formatAuditTime(a.secretRotatedAt).date,
      needsRotation: new Date(a.secretRotatedAt).getTime() < staleCutoff,
      status: a.status,
    })),
  });
});

appsRoutes.post('/api/apps', async (c) => {
  const guard = await requirePermission(c, 'Aplicações', 'Criar');
  if ('response' in guard) return guard.response;
  const { session } = guard;

  const body = await c.req.json<{
    name?: string;
    description?: string;
    redirectUri?: string;
    scopes?: string[];
  }>();
  const name = (body.name ?? '').trim();
  const redirectUri = (body.redirectUri ?? '').trim();
  const scopes = (body.scopes ?? []).filter((s) =>
    ['openid', 'profile', 'email', 'offline_access'].includes(s),
  );

  if (name.length < 2) return jsonError(c, 'Informe o nome da aplicação.', 400, 'name');
  if (!/^https?:\/\/.+/.test(redirectUri)) {
    return jsonError(
      c,
      'A URI de redirecionamento deve começar com https:// ou http://.',
      400,
      'redirectUri',
    );
  }
  if (scopes.length === 0) return jsonError(c, 'Selecione pelo menos um escopo.', 400, 'scopes');

  const db = getDb(c.env.DB);
  const org = (
    await db.select().from(organizations).where(eq(organizations.id, session.orgId)).limit(1)
  )[0];
  const plan = org ? getPlanById(org.planId) : undefined;
  if (plan?.limits.apps !== null && plan?.limits.apps !== undefined) {
    const activeCount = (
      await db
        .select({ id: oauthClients.id })
        .from(oauthClients)
        .where(and(eq(oauthClients.orgId, session.orgId), eq(oauthClients.status, 'ativo')))
    ).length;
    if (activeCount >= plan.limits.apps) {
      return jsonError(
        c,
        `Limite de ${plan.limits.apps} aplicações do plano ${plan.name} atingido. Faça upgrade em Planos.`,
        403,
      );
    }
  }

  const slug =
    normalizeSearch(name)
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 10) || 'app';
  const clientId = `cli_${slug}_${randomHex(4)}`;
  const rawSecret = `sec_moldra_${randomHex(20)}`;
  const nowIso = new Date().toISOString();
  const appId = createId('app');

  await db.insert(oauthClients).values({
    id: appId,
    orgId: session.orgId,
    name,
    description: (body.description ?? '').trim() || 'Aplicação conectada via OIDC.',
    clientId,
    clientSecretHash: await sha256Hex(rawSecret),
    redirectUrisJson: JSON.stringify([redirectUri]),
    scopesJson: JSON.stringify(scopes),
    loginsMonth: 0,
    lastLoginAt: nowIso,
    secretRotatedAt: nowIso,
    status: 'ativo',
    createdAt: nowIso,
  });

  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'aplicacao',
    action: 'Aplicação criada',
    target: `${name} (${clientId})`,
    ip: c.get('requestIp'),
  });

  return c.json({ ok: true, id: appId, clientId, clientSecret: rawSecret }, 201);
});

appsRoutes.post('/api/apps/:id/rotate', async (c) => {
  const guard = await requirePermission(c, 'Aplicações', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  const appId = c.req.param('id');

  const rows = await db
    .select()
    .from(oauthClients)
    .where(and(eq(oauthClients.id, appId), eq(oauthClients.orgId, session.orgId)))
    .limit(1);
  const app = rows[0];
  if (!app) return jsonError(c, 'Aplicação não encontrada.', 404);

  const rawSecret = `sec_moldra_${randomHex(20)}`;
  const nowIso = new Date().toISOString();
  await db
    .update(oauthClients)
    .set({ clientSecretHash: await sha256Hex(rawSecret), secretRotatedAt: nowIso })
    .where(eq(oauthClients.id, app.id));

  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'aplicacao',
    action: 'Chave girada (client_secret)',
    target: `Aplicação ${app.name}`,
    ip: c.get('requestIp'),
  });

  return c.json({ ok: true, clientId: app.clientId, clientSecret: rawSecret });
});

appsRoutes.post('/api/apps/:id/revoke', async (c) => {
  const guard = await requirePermission(c, 'Aplicações', 'Excluir');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  const appId = c.req.param('id');

  const rows = await db
    .select()
    .from(oauthClients)
    .where(and(eq(oauthClients.id, appId), eq(oauthClients.orgId, session.orgId)))
    .limit(1);
  const app = rows[0];
  if (!app) return jsonError(c, 'Aplicação não encontrada.', 404);

  const nextStatus = app.status === 'revogada' ? 'ativo' : 'revogada';
  await db.update(oauthClients).set({ status: nextStatus }).where(eq(oauthClients.id, app.id));

  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'aplicacao',
    action: nextStatus === 'revogada' ? 'Aplicação revogada' : 'Aplicação reativada',
    target: `${app.name} (${app.clientId})`,
    ip: c.get('requestIp'),
  });

  return c.json({ ok: true, status: nextStatus });
});

appsRoutes.patch('/api/apps/:id', async (c) => {
  const guard = await requirePermission(c, 'Aplicações', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  const found = (
    await db
      .select()
      .from(oauthClients)
      .where(and(eq(oauthClients.id, c.req.param('id')), eq(oauthClients.orgId, session.orgId)))
      .limit(1)
  )[0];
  if (!found) return jsonError(c, 'Aplicação não encontrada.', 404);
  const body = await c.req.json<{
    name?: string;
    description?: string;
    redirectUri?: string;
    scopes?: string[];
  }>();
  const name = (body.name ?? found.name).trim();
  const redirectUri = (body.redirectUri ?? '').trim();
  const scopes = (body.scopes ?? []).filter((s) =>
    ['openid', 'profile', 'email', 'offline_access'].includes(s),
  );
  if (name.length < 2) return jsonError(c, 'Informe o nome da aplicação.', 400, 'name');
  if (redirectUri && !/^https?:\/\/.+/.test(redirectUri)) {
    return jsonError(
      c,
      'A URI de redirecionamento deve começar com https:// ou http://.',
      400,
      'redirectUri',
    );
  }
  if (body.scopes !== undefined && scopes.length === 0) {
    return jsonError(c, 'Selecione pelo menos um escopo.', 400, 'scopes');
  }
  await db
    .update(oauthClients)
    .set({
      name,
      description: (body.description ?? found.description).trim() || found.description,
      redirectUrisJson: redirectUri ? JSON.stringify([redirectUri]) : found.redirectUrisJson,
      scopesJson: body.scopes !== undefined ? JSON.stringify(scopes) : found.scopesJson,
    })
    .where(eq(oauthClients.id, found.id));
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'aplicacao',
    action: 'Aplicação editada',
    target: `${name} (${found.clientId})`,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});
