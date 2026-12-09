import { and, eq } from 'drizzle-orm';
import { createId } from '../auth';
import type { AppDb } from '../db/client';
import { roles } from '../db/schema';
import type { PermissionAction, PermissionMatrix, PermissionResource } from '../types';

export const PERMISSION_RESOURCES: PermissionResource[] = [
  'Usuários',
  'Aplicações',
  'Papéis',
  'Sessões',
  'Auditoria',
  'Planos e faturas',
  'Configurações',
];

export const PERMISSION_ACTIONS: PermissionAction[] = ['Ver', 'Criar', 'Editar', 'Excluir'];

function fullMatrix(): PermissionMatrix {
  const out = {} as PermissionMatrix;
  for (const res of PERMISSION_RESOURCES) {
    out[res] = { Ver: true, Criar: true, Editar: true, Excluir: true };
  }
  return out;
}

function makeMatrix(
  overrides: Partial<Record<PermissionResource, Partial<Record<PermissionAction, boolean>>>>,
): PermissionMatrix {
  const out = {} as PermissionMatrix;
  for (const res of PERMISSION_RESOURCES) {
    const ov = overrides[res] ?? {};
    out[res] = {
      Ver: ov.Ver ?? false,
      Criar: ov.Criar ?? false,
      Editar: ov.Editar ?? false,
      Excluir: ov.Excluir ?? false,
    };
  }
  return out;
}

export interface DefaultRoleDef {
  key: string;
  name: string;
  description: string;
  locked: boolean;
  permissions: PermissionMatrix;
}

export const DEFAULT_ROLES: DefaultRoleDef[] = [
  {
    key: 'admin',
    name: 'Administrador',
    description: 'Controle completo da organização, cobrança e segurança.',
    locked: true,
    permissions: fullMatrix(),
  },
  {
    key: 'gerente',
    name: 'Gerente',
    description: 'Gerencia usuários, aplicações OAuth, sessões e acompanha auditoria.',
    locked: false,
    permissions: makeMatrix({
      Usuários: { Ver: true, Criar: true, Editar: true, Excluir: false },
      Aplicações: { Ver: true, Criar: true, Editar: true, Excluir: true },
      Papéis: { Ver: true },
      Sessões: { Ver: true, Editar: true, Excluir: true },
      Auditoria: { Ver: true },
      'Planos e faturas': { Ver: true },
      Configurações: { Ver: true, Editar: true },
    }),
  },
  {
    key: 'operador',
    name: 'Operador',
    description: 'Opera convites, apoia usuários e revoga sessões suspeitas.',
    locked: false,
    permissions: makeMatrix({
      Usuários: { Ver: true, Criar: true, Editar: true },
      Aplicações: { Ver: true },
      Papéis: { Ver: true },
      Sessões: { Ver: true, Excluir: true },
      Auditoria: { Ver: true },
    }),
  },
  {
    key: 'leitor',
    name: 'Leitor',
    description: 'Acesso somente leitura para acompanhamento e conformidade.',
    locked: false,
    permissions: makeMatrix({
      Usuários: { Ver: true },
      Aplicações: { Ver: true },
      Papéis: { Ver: true },
      Sessões: { Ver: true },
      Auditoria: { Ver: true },
      'Planos e faturas': { Ver: true },
      Configurações: { Ver: true },
    }),
  },
];

export function parsePermissionMatrix(jsonStr: string): PermissionMatrix {
  try {
    const parsed = JSON.parse(jsonStr) as Partial<PermissionMatrix>;
    return makeMatrix(parsed);
  } catch {
    return makeMatrix({});
  }
}

export function canPerform(
  matrix: PermissionMatrix,
  resource: PermissionResource,
  action: PermissionAction,
): boolean {
  return Boolean(matrix[resource]?.[action]);
}

export async function createDefaultRolesForOrg(
  db: AppDb,
  orgId: string,
): Promise<{ adminRoleId: string; roleIdsByName: Record<string, string> }> {
  const now = new Date().toISOString();
  const roleIdsByName: Record<string, string> = {};
  let adminRoleId = '';

  for (const def of DEFAULT_ROLES) {
    const id = createId('role');
    roleIdsByName[def.name] = id;
    if (def.key === 'admin') adminRoleId = id;
    await db.insert(roles).values({
      id,
      orgId,
      name: def.name,
      description: def.description,
      locked: def.locked ? 1 : 0,
      permissionsJson: JSON.stringify(def.permissions),
      createdAt: now,
    });
  }

  return { adminRoleId, roleIdsByName };
}

export async function assertOrgPermission(
  db: AppDb,
  orgId: string,
  roleId: string,
  resource: PermissionResource,
  action: PermissionAction,
): Promise<boolean> {
  const rows = await db
    .select({ locked: roles.locked, permissionsJson: roles.permissionsJson })
    .from(roles)
    .where(and(eq(roles.id, roleId), eq(roles.orgId, orgId)))
    .limit(1);
  const role = rows[0];
  if (!role) return false;
  if (role.locked === 1) return true;
  const matrix = parsePermissionMatrix(role.permissionsJson);
  return canPerform(matrix, resource, action);
}
