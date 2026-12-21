import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { createId, normalizeSearch } from '../auth';
import { getDb } from '../db/client';
import { invitations, memberships, roles } from '../db/schema';
import { recordAudit } from '../iam/auditoria';
import { PERMISSION_ACTIONS, PERMISSION_RESOURCES, parsePermissionMatrix } from '../iam/rbac';
import type { AppEnv, PermissionMatrix } from '../types';
import { jsonError, requirePermission } from './helpers';

export const rolesRoutes = new Hono<AppEnv>();

rolesRoutes.get('/api/roles', async (c) => {
  const guard = await requirePermission(c, 'Papéis', 'Ver');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);

  const [orgRoles, orgMembers] = await Promise.all([
    db.select().from(roles).where(eq(roles.orgId, session.orgId)),
    db
      .select({ roleId: memberships.roleId })
      .from(memberships)
      .where(eq(memberships.orgId, session.orgId)),
  ]);

  return c.json({
    ok: true,
    resources: PERMISSION_RESOURCES,
    actions: PERMISSION_ACTIONS,
    roles: orgRoles.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      locked: r.locked === 1,
      userCount: orgMembers.filter((m) => m.roleId === r.id).length,
      permissions: parsePermissionMatrix(r.permissionsJson),
    })),
  });
});

rolesRoutes.post('/api/roles', async (c) => {
  const guard = await requirePermission(c, 'Papéis', 'Criar');
  if ('response' in guard) return guard.response;
  const { session } = guard;

  const body = await c.req.json<{
    name?: string;
    description?: string;
    permissions?: PermissionMatrix;
  }>();
  const name = (body.name ?? '').trim();
  if (name.length < 2) return jsonError(c, 'Informe um nome para a função.', 400, 'name');

  const db = getDb(c.env.DB);
  const existing = await db.select().from(roles).where(eq(roles.orgId, session.orgId));
  if (existing.some((r) => normalizeSearch(r.name) === normalizeSearch(name))) {
    return jsonError(c, 'Já existe um papel com esse nome.', 409, 'name');
  }

  const sanitized = parsePermissionMatrix(JSON.stringify(body.permissions ?? {}));
  const id = createId('role');
  await db.insert(roles).values({
    id,
    orgId: session.orgId,
    name,
    description: (body.description ?? '').trim() || 'Função personalizada da organização.',
    locked: 0,
    permissionsJson: JSON.stringify(sanitized),
    createdAt: new Date().toISOString(),
  });

  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'seguranca',
    action: 'Função criada',
    target: name,
    ip: c.get('requestIp'),
  });

  return c.json({ ok: true, id }, 201);
});

rolesRoutes.patch('/api/roles/:id/permissions', async (c) => {
  const guard = await requirePermission(c, 'Papéis', 'Editar');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const roleId = c.req.param('id');
  const db = getDb(c.env.DB);

  const found = (
    await db
      .select()
      .from(roles)
      .where(and(eq(roles.id, roleId), eq(roles.orgId, session.orgId)))
      .limit(1)
  )[0];
  if (!found) return jsonError(c, 'Papel não encontrado.', 404);
  if (found.locked === 1) {
    return jsonError(c, 'O papel Administrador é protegido e não pode ser alterado.', 403);
  }

  const body = await c.req.json<{ permissions?: PermissionMatrix; summary?: string }>();
  const sanitized = parsePermissionMatrix(JSON.stringify(body.permissions ?? {}));

  await db
    .update(roles)
    .set({ permissionsJson: JSON.stringify(sanitized) })
    .where(eq(roles.id, found.id));

  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'seguranca',
    action: 'Permissão atualizada',
    target: body.summary ? `${found.name}: ${body.summary}` : found.name,
    ip: c.get('requestIp'),
  });

  return c.json({ ok: true });
});

rolesRoutes.delete('/api/roles/:id', async (c) => {
  const guard = await requirePermission(c, 'Papéis', 'Excluir');
  if ('response' in guard) return guard.response;
  const { session } = guard;
  const db = getDb(c.env.DB);
  const found = (
    await db
      .select()
      .from(roles)
      .where(and(eq(roles.id, c.req.param('id')), eq(roles.orgId, session.orgId)))
      .limit(1)
  )[0];
  if (!found) return jsonError(c, 'Papel não encontrado.', 404);
  if (found.locked === 1)
    return jsonError(c, 'O papel Administrador é protegido e não pode ser excluído.', 403);
  const members = await db
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.roleId, found.id), eq(memberships.orgId, session.orgId)))
    .limit(1);
  if (members[0])
    return jsonError(
      c,
      'Papel em uso por usuário da organização. Mova o usuário para outro papel antes de excluir.',
      409,
    );
  const pending = await db
    .select({ id: invitations.id })
    .from(invitations)
    .where(
      and(
        eq(invitations.roleId, found.id),
        eq(invitations.orgId, session.orgId),
        eq(invitations.status, 'pendente'),
      ),
    )
    .limit(1);
  if (pending[0])
    return jsonError(
      c,
      'Papel em uso por convite pendente. Cancele o convite antes de excluir.',
      409,
    );
  await db.delete(roles).where(eq(roles.id, found.id));
  await recordAudit(db, {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    type: 'seguranca',
    action: 'Função excluída',
    target: found.name,
    ip: c.get('requestIp'),
  });
  return c.json({ ok: true });
});
