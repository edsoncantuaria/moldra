import { and, eq, isNull, ne } from 'drizzle-orm';
import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { createId, randomHex, sha256Hex } from '../auth';
import type { AppDb } from '../db/client';
import { memberships, organizations, roles, sessions, users } from '../db/schema';
import type { AppEnv, SessionContext } from '../types';

export const SESSION_COOKIE_NAME = 'moldra_session';

export function parseUserAgent(ua: string): { device: string; os: string; browser: string } {
  const lower = ua.toLowerCase();
  const os =
    lower.includes('iphone') || lower.includes('ipad')
      ? 'iOS'
      : lower.includes('android')
        ? 'Android'
        : lower.includes('mac os')
          ? 'macOS'
          : lower.includes('windows')
            ? 'Windows'
            : 'Linux';
  const browser = lower.includes('edg/')
    ? 'Edge'
    : lower.includes('firefox')
      ? 'Firefox'
      : lower.includes('safari') && !lower.includes('chrome')
        ? 'Safari'
        : 'Chrome';
  const device = os === 'iOS' ? 'iPhone' : os === 'Android' ? 'Android' : 'Este computador';
  return { device, os, browser };
}

export function setSessionCookie(
  c: Context<AppEnv>,
  rawToken: string,
  maxAgeSeconds: number,
): void {
  const isHttps = c.req.url.startsWith('https://');
  setCookie(c, SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'Lax',
    path: '/',
    maxAge: maxAgeSeconds,
  });
}

export function clearSessionCookie(c: Context<AppEnv>): void {
  deleteCookie(c, SESSION_COOKIE_NAME, { path: '/' });
}

export async function createSession(
  db: AppDb,
  params: {
    userId: string;
    orgId: string;
    mfaVerified: boolean;
    userAgent: string;
    ip: string;
    durationDays: number;
  },
): Promise<{ sessionId: string; rawToken: string; maxAgeSeconds: number }> {
  const rawToken = randomHex(32);
  const tokenHash = await sha256Hex(rawToken);
  const sessionId = createId('ses');
  const now = new Date();
  const maxAgeSeconds = Math.max(1, params.durationDays) * 86400;
  const expiresAt = new Date(now.getTime() + maxAgeSeconds * 1000).toISOString();
  const parsed = parseUserAgent(params.userAgent);

  await db.insert(sessions).values({
    id: sessionId,
    userId: params.userId,
    orgId: params.orgId,
    tokenHash,
    mfaVerified: params.mfaVerified ? 1 : 0,
    device: parsed.device,
    os: parsed.os,
    browser: parsed.browser,
    city: 'Local',
    ip: params.ip,
    lastActivityAt: now.toISOString(),
    expiresAt,
    createdAt: now.toISOString(),
  });

  return { sessionId, rawToken, maxAgeSeconds };
}

export async function resolveSession(
  c: Context<AppEnv>,
  db: AppDb,
): Promise<SessionContext | null> {
  const rawToken = getCookie(c, SESSION_COOKIE_NAME);
  if (!rawToken) return null;
  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();

  const rows = await db
    .select({
      sessionId: sessions.id,
      userId: sessions.userId,
      orgId: sessions.orgId,
      mfaVerified: sessions.mfaVerified,
      expiresAt: sessions.expiresAt,
      revokedAt: sessions.revokedAt,
      userEmail: users.email,
      userName: users.name,
      userStatus: users.status,
      membershipStatus: memberships.status,
      roleId: roles.id,
      roleName: roles.name,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .innerJoin(
      memberships,
      and(eq(memberships.userId, sessions.userId), eq(memberships.orgId, sessions.orgId)),
    )
    .innerJoin(roles, eq(memberships.roleId, roles.id))
    .where(and(eq(sessions.tokenHash, tokenHash), isNull(sessions.revokedAt)))
    .limit(1);

  const row = rows[0];
  if (
    !row ||
    row.expiresAt <= nowIso ||
    row.userStatus === 'bloqueado' ||
    row.membershipStatus === 'bloqueado'
  ) {
    return null;
  }

  await db.update(sessions).set({ lastActivityAt: nowIso }).where(eq(sessions.id, row.sessionId));

  return {
    sessionId: row.sessionId,
    userId: row.userId,
    orgId: row.orgId,
    userEmail: row.userEmail,
    userName: row.userName,
    roleId: row.roleId,
    roleName: row.roleName,
    mfaVerified: row.mfaVerified === 1,
  };
}

export async function markSessionMfaVerified(db: AppDb, sessionId: string): Promise<void> {
  await db.update(sessions).set({ mfaVerified: 1 }).where(eq(sessions.id, sessionId));
}

export async function revokeSessionById(
  db: AppDb,
  sessionId: string,
  orgId: string,
): Promise<boolean> {
  const nowIso = new Date().toISOString();
  const found = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(and(eq(sessions.id, sessionId), eq(sessions.orgId, orgId), isNull(sessions.revokedAt)))
    .limit(1);
  if (!found[0]) return false;
  await db.update(sessions).set({ revokedAt: nowIso }).where(eq(sessions.id, sessionId));
  return true;
}

export async function revokeOtherSessions(
  db: AppDb,
  currentSessionId: string,
  orgId: string,
): Promise<number> {
  const nowIso = new Date().toISOString();
  const others = await db
    .select({ id: sessions.id })
    .from(sessions)
    .where(
      and(eq(sessions.orgId, orgId), ne(sessions.id, currentSessionId), isNull(sessions.revokedAt)),
    );
  if (others.length === 0) return 0;
  await db
    .update(sessions)
    .set({ revokedAt: nowIso })
    .where(
      and(eq(sessions.orgId, orgId), ne(sessions.id, currentSessionId), isNull(sessions.revokedAt)),
    );
  return others.length;
}

export async function switchSessionOrganization(
  db: AppDb,
  sessionId: string,
  userId: string,
  targetOrgId: string,
): Promise<boolean> {
  const mem = await db
    .select({ id: memberships.id, status: memberships.status })
    .from(memberships)
    .innerJoin(organizations, eq(organizations.id, memberships.orgId))
    .where(and(eq(memberships.userId, userId), eq(memberships.orgId, targetOrgId)))
    .limit(1);
  if (!mem[0] || mem[0].status === 'bloqueado') return false;
  await db.update(sessions).set({ orgId: targetOrgId }).where(eq(sessions.id, sessionId));
  return true;
}

export function requiresMfa(user: { mfaEnabled: number; mfaSecret: string | null }): boolean {
  return user.mfaEnabled === 1 && Boolean(user.mfaSecret);
}
