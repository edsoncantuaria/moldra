import { and, eq } from 'drizzle-orm';
import { createId, hashPassword, randomHex, sha256Hex } from '../auth';
import type { AppDb } from '../db/client';
import { invitations, memberships, roles, users } from '../db/schema';
import { requiresMfa } from './sessoes';

const INVITE_TTL_DAYS = 7;

export async function createInvitation(
  db: AppDb,
  params: { orgId: string; name: string; email: string; roleId: string },
): Promise<{ inviteId: string; rawToken: string; expiresAt: string }> {
  const rawToken = randomHex(24);
  const tokenHash = await sha256Hex(rawToken);
  const inviteId = createId('inv');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + INVITE_TTL_DAYS * 86400 * 1000).toISOString();
  const fallbackName =
    params.name.trim() ||
    params.email
      .split('@')[0]
      ?.replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (m) => m.toUpperCase()) ||
    'Convidado';

  await db.insert(invitations).values({
    id: inviteId,
    orgId: params.orgId,
    name: fallbackName,
    email: params.email.toLowerCase().trim(),
    roleId: params.roleId,
    tokenHash,
    status: 'pendente',
    expiresAt,
    createdAt: now.toISOString(),
  });

  return { inviteId, rawToken, expiresAt };
}

export async function findPendingInvitationByToken(db: AppDb, rawToken: string) {
  const tokenHash = await sha256Hex(rawToken);
  const rows = await db
    .select({
      id: invitations.id,
      orgId: invitations.orgId,
      name: invitations.name,
      email: invitations.email,
      roleId: invitations.roleId,
      roleName: roles.name,
      status: invitations.status,
      expiresAt: invitations.expiresAt,
    })
    .from(invitations)
    .innerJoin(roles, eq(roles.id, invitations.roleId))
    .where(and(eq(invitations.tokenHash, tokenHash), eq(invitations.status, 'pendente')))
    .limit(1);
  const row = rows[0];
  if (!row || row.expiresAt <= new Date().toISOString()) return null;
  return row;
}

export async function acceptInvitation(
  db: AppDb,
  params: { rawToken: string; name: string; password: string },
): Promise<{
  ok: boolean;
  error?: string;
  userId?: string;
  orgId?: string;
  email?: string;
  mfaRequired?: boolean;
}> {
  const invite = await findPendingInvitationByToken(db, params.rawToken);
  if (!invite) {
    return { ok: false, error: 'Convite inválido ou expirado.' };
  }

  const nowIso = new Date().toISOString();
  const existingUsers = await db
    .select({ id: users.id, mfaEnabled: users.mfaEnabled, mfaSecret: users.mfaSecret })
    .from(users)
    .where(eq(users.email, invite.email))
    .limit(1);

  let userId = existingUsers[0]?.id;
  if (!userId) {
    userId = createId('usr');
    const passwordHash = await hashPassword(params.password);
    await db.insert(users).values({
      id: userId,
      name: params.name.trim() || invite.name,
      email: invite.email,
      passwordHash,
      mfaEnabled: 0,
      status: 'ativo',
      lastAccessAt: nowIso,
      createdAt: nowIso,
    });
  }

  const existingMem = await db
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.orgId, invite.orgId), eq(memberships.userId, userId)))
    .limit(1);

  if (!existingMem[0]) {
    await db.insert(memberships).values({
      id: createId('mem'),
      orgId: invite.orgId,
      userId,
      roleId: invite.roleId,
      status: 'ativo',
      createdAt: nowIso,
    });
  }

  await db
    .update(invitations)
    .set({ status: 'aceito', acceptedAt: nowIso })
    .where(eq(invitations.id, invite.id));

  const existing = existingUsers[0];
  const mfaRequired = existing ? requiresMfa(existing) : false;
  return { ok: true, userId, orgId: invite.orgId, email: invite.email, mfaRequired };
}
