import { desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { createId, isValidDomain, isValidSlug } from '../auth';
import { getDb } from '../db/client';
import {
  auditLogs,
  invoices,
  memberships,
  oauthClients,
  organizations,
  roles,
  users,
} from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import { createDefaultRolesForOrg } from '../iam/rbac';
import { switchSessionOrganization } from '../iam/sessoes';
import type { AppEnv } from '../types';
import { jsonError, requireAuthSession, requirePermission } from './helpers';

export const orgRoutes = new Hono<AppEnv>();

orgRoutes.post('/api/orgs', async (c) => {
  const session = requireAuthSession(c);
  if (!session) return jsonError(c, 'Não autenticado.', 401);
  const body = await c.req.json<{ name?: string; slug?: string }>();
  const name = (body.name ?? '').trim();
  const slug = (body.slug ?? '').trim().toLowerCase();
  if (name.length < 2) return jsonError(c, 'Informe o nome da organização.', 400, 'name');
  if (!isValidSlug(slug)) return jsonError(c, 'Slug inválido.', 400, 'slug');

  const db = getDb(c.env.DB);
  const dup = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.slug, slug))
    .limit(1);
  if (dup[0]) return jsonError(c, 'Este slug já está em uso.', 409, 'slug');

  const orgId = createId('org');
  const nowIso = new Date().toISOString();
  await db.insert(organizations).values({
    id: orgId,
    name,
    slug,
    domain: `${slug}.moldra.local`,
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
  const { adminRoleId } = await createDefaultRolesForOrg(db, orgId);
  await db.insert(memberships).values({
    id: createId('mem'),
    orgId,
    userId: session.userId,
    roleId: adminRoleId,
    status: 'ativo',
    createdAt: nowIso,
  });
  await switchSessionOrganization(db, session.sessionId, session.userId, orgId);
  return c.json({ ok: true, orgId }, 201);
});

orgRoutes.post('/api/orgs/switch', async (c) => {
  const session = requireAuthSession(c);
  if (!session) return jsonError(c, 'Não autenticado.', 401);
  const body = await c.req.json<{ orgId?: string }>();
  const ok = await switchSessionOrganization(
    getDb(c.env.DB),
    session.sessionId,
    session.userId,
    body.orgId ?? '',
  );
  if (!ok) return jsonError(c, 'Organização não encontrada ou sem acesso.', 403);
  return c.json({ ok: true });
});

const MAX_LOGO_BYTES = 100 * 1024;
const LOGO_DATA_URL_RE = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/;

function validateLogoDataUrl(value: string | null): { valid: boolean; error?: string } {
  if (value === null || value === '') return { valid: true };
  const match = LOGO_DATA_URL_RE.exec(value);
  if (!match) {
    return { valid: false, error: 'Use uma imagem PNG, JPEG, WebP ou GIF válida.' };
  }
  const b64 = match[2] ?? '';
  const estimatedBytes =
    Math.floor((b64.length * 3) / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0);
  if (estimatedBytes > MAX_LOGO_BYTES) {
    return { valid: false, error: 'O logotipo deve ter no máximo 100 KB.' };
  }
  return { valid: true };
}

orgRoutes.patch('/api/org/settings', async (c) => {
  const guard = await requirePermission(c, 'Configurações', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;

  const body = await c.req.json<{
    name?: string;
    slug?: string;
    domain?: string;
    logoDataUrl?: string | null;
    loginMethods?: Record<string, boolean>;
    sessionPolicy?: { durationDays?: number; idleMinutes?: number };
  }>();
  const db = getDb(c.env.DB);
  const updates: Partial<typeof organizations.$inferInsert> = {};

  if (body.name !== undefined) {
    if (body.name.trim().length < 2)
      return jsonError(c, 'Informe o nome da organização.', 400, 'name');
    updates.name = body.name.trim();
  }
  if (body.slug !== undefined) {
    if (!isValidSlug(body.slug))
      return jsonError(c, 'Use letras minúsculas, números e hífen.', 400, 'slug');
    updates.slug = body.slug.trim().toLowerCase();
  }
  if (body.domain !== undefined) {
    if (!isValidDomain(body.domain))
      return jsonError(c, 'Informe um domínio válido.', 400, 'domain');
    updates.domain = body.domain.trim().toLowerCase();
  }
  if (body.logoDataUrl !== undefined) {
    const check = validateLogoDataUrl(body.logoDataUrl);
    if (!check.valid) return jsonError(c, check.error ?? 'Logotipo inválido.', 400, 'logoDataUrl');
    updates.logoDataUrl = body.logoDataUrl ? body.logoDataUrl : null;
  }
  if (body.loginMethods) {
    if (Object.values(body.loginMethods).filter(Boolean).length < 1) {
      return jsonError(c, 'Mantenha pelo menos um método de login ativo.', 400);
    }
    updates.loginMethodsJson = JSON.stringify(body.loginMethods);
  }
  if (body.sessionPolicy) {
    if (body.sessionPolicy.durationDays)
      updates.sessionDurationDays = body.sessionPolicy.durationDays;
    if (body.sessionPolicy.idleMinutes) updates.sessionIdleMinutes = body.sessionPolicy.idleMinutes;
  }

  await db.update(organizations).set(updates).where(eq(organizations.id, session.orgId));
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'seguranca',
    action: 'Configurações da organização salvas',
    target: updates.name ?? session.orgId,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});

orgRoutes.get('/api/org/export', async (c) => {
  const guard = await requirePermission(c, 'Configurações', 'Ver');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  const orgId = session.orgId;

  const [org, orgUsers, orgApps, orgRoles, orgAudit, orgInvoices] = await Promise.all([
    db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1),
    db
      .select({ id: users.id, name: users.name, email: users.email, status: memberships.status })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(eq(memberships.orgId, orgId)),
    db
      .select({
        id: oauthClients.id,
        name: oauthClients.name,
        clientId: oauthClients.clientId,
        status: oauthClients.status,
      })
      .from(oauthClients)
      .where(eq(oauthClients.orgId, orgId)),
    db.select().from(roles).where(eq(roles.orgId, orgId)),
    db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.orgId, orgId))
      .orderBy(desc(auditLogs.createdAt)),
    db.select().from(invoices).where(eq(invoices.orgId, orgId)).orderBy(desc(invoices.createdAt)),
  ]);

  await recordAudit(db, {
    orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'auditoria',
    action: 'Exportação completa (JSON)',
    target: org[0]?.name ?? orgId,
    ip: c.get('requestIp'),
  });

  const payload = {
    exportedAt: new Date().toISOString(),
    organization: org[0] ?? null,
    users: orgUsers,
    apps: orgApps,
    roles: orgRoles,
    auditEvents: orgAudit,
    invoices: orgInvoices,
  };
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="moldra-${org[0]?.slug ?? 'org'}-export.json"`,
    },
  });
});

orgRoutes.post('/api/org/schedule-delete', async (c) => {
  const guard = await requirePermission(c, 'Configurações', 'Excluir');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const body = await c.req.json<{ confirmName?: string }>();
  const db = getDb(c.env.DB);
  const org = (
    await db.select().from(organizations).where(eq(organizations.id, session.orgId)).limit(1)
  )[0];
  if (!org) return jsonError(c, 'Organização não encontrada.', 404);
  if ((body.confirmName ?? '').trim() !== org.name) {
    return jsonError(c, `Digite exatamente: ${org.name}`, 400, 'confirmName');
  }
  const scheduled = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
  await db
    .update(organizations)
    .set({ deletionScheduledAt: scheduled })
    .where(eq(organizations.id, org.id));
  await recordAudit(db, {
    orgId: org.id,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'seguranca',
    action: 'Exclusão de organização agendada',
    target: org.name,
    ip: c.get('requestIp'),
    severity: 'alerta',
  });
  return c.json({ ok: true, deletionScheduledAt: scheduled });
});

orgRoutes.post('/api/org/cancel-delete', async (c) => {
  const guard = await requirePermission(c, 'Configurações', 'Excluir');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  await db
    .update(organizations)
    .set({ deletionScheduledAt: null })
    .where(eq(organizations.id, session.orgId));
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'seguranca',
    action: 'Exclusão da organização cancelada',
    target: session.orgId,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});
