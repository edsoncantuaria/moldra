import { and, desc, eq, isNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { getInitials } from '../auth';
import { getPlanById } from '../billing/plans';
import { getDb } from '../db/client';
import {
  auditLogs,
  invitations,
  memberships,
  oauthClients,
  organizations,
  sessions,
  users,
} from '../db/schema';
import { formatAuditTime } from '../iam/auditoria';
import type { AppEnv } from '../types';
import { jsonError, requireAuthSession } from './helpers';

export const dashboardRoutes = new Hono<AppEnv>();

dashboardRoutes.get('/api/me', async (c) => {
  const session = requireAuthSession(c);
  if (!session) return jsonError(c, 'Não autenticado.', 401);
  const db = getDb(c.env.DB);

  const org = (
    await db.select().from(organizations).where(eq(organizations.id, session.orgId)).limit(1)
  )[0];
  if (!org) return jsonError(c, 'Organização não encontrada.', 404);

  const myOrgs = await db
    .select({
      id: organizations.id,
      name: organizations.name,
      slug: organizations.slug,
      logoDataUrl: organizations.logoDataUrl,
    })
    .from(memberships)
    .innerJoin(organizations, eq(organizations.id, memberships.orgId))
    .where(eq(memberships.userId, session.userId));

  const plan = getPlanById(org.planId);
  return c.json({
    ok: true,
    user: {
      id: session.userId,
      name: session.userName,
      initials: getInitials(session.userName),
      email: session.userEmail,
      role: session.roleName,
    },
    organization: {
      id: org.id,
      name: org.name,
      slug: org.slug,
      domain: org.domain,
      planId: org.planId,
      planName: plan?.name ?? org.planId,
      subscriptionStatus: org.subscriptionStatus,
      nextBillingDate: org.nextBillingDate,
      paymentMethod: org.paymentMethod,
      loginMethods: JSON.parse(org.loginMethodsJson) as Record<string, boolean>,
      sessionPolicy: {
        durationDays: org.sessionDurationDays,
        idleMinutes: org.sessionIdleMinutes,
      },
      logoDataUrl: org.logoDataUrl ?? null,
      deletionScheduledAt: org.deletionScheduledAt,
      createdAt: org.createdAt,
    },
    organizations: myOrgs,
  });
});

dashboardRoutes.get('/api/dashboard', async (c) => {
  const session = requireAuthSession(c);
  if (!session) return jsonError(c, 'Não autenticado.', 401);
  const db = getDb(c.env.DB);
  const orgId = session.orgId;

  const org = (
    await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1)
  )[0];
  if (!org) return jsonError(c, 'Organização não encontrada.', 404);
  const plan = getPlanById(org.planId);

  const [orgUsers, orgInvites, orgApps, orgSessions, recentAudit] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        mfaEnabled: users.mfaEnabled,
        status: memberships.status,
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(eq(memberships.orgId, orgId)),
    db
      .select({ id: invitations.id })
      .from(invitations)
      .where(and(eq(invitations.orgId, orgId), eq(invitations.status, 'pendente'))),
    db.select().from(oauthClients).where(eq(oauthClients.orgId, orgId)),
    db
      .select({ id: sessions.id })
      .from(sessions)
      .where(and(eq(sessions.orgId, orgId), isNull(sessions.revokedAt))),
    db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.orgId, orgId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(5),
  ]);

  const activeUsers = orgUsers.filter((u) => u.status === 'ativo');
  const activeApps = orgApps.filter((a) => a.status === 'ativo');
  const ssoLoginsMonth = orgApps.reduce((acc, a) => acc + a.loginsMonth, 0);

  const gaps: Array<{ label: string; detail: string; href: string }> = [];
  const noMfaUser = activeUsers.find((u) => u.mfaEnabled === 0);
  if (noMfaUser) {
    gaps.push({
      label: `Ativar MFA de ${noMfaUser.name.split(' ')[0]}`,
      detail: 'Conta ativa ainda entra somente com senha.',
      href: '/usuarios',
    });
  }
  const staleCutoffMs = Date.now() - 90 * 86400 * 1000;
  const staleApp = activeApps.find((a) => new Date(a.secretRotatedAt).getTime() < staleCutoffMs);
  if (staleApp) {
    gaps.push({
      label: `Girar a chave do ${staleApp.name}`,
      detail: 'client_secret com mais de 90 dias sem rotação.',
      href: '/apps',
    });
  }
  const securityScore = Math.max(0, 100 - gaps.length * 9);

  return c.json({
    ok: true,
    kpis: {
      activeSessions: orgSessions.length,
      activeApps: activeApps.length,
      appsLimit: plan?.limits.apps ?? null,
      activeUsers: activeUsers.length,
      pendingInvites: orgInvites.length,
      ssoLoginsMonth,
      mauCurrent: Math.max(activeUsers.length, org.isDemo ? 312 : activeUsers.length),
      mauLimit: plan?.limits.mau ?? null,
    },
    securityScore,
    gaps,
    recentAudit: recentAudit.map((ev) => ({
      id: ev.id,
      time: formatAuditTime(ev.createdAt).time,
      actor: ev.actorName,
      action: ev.action,
      target: ev.target,
      ip: ev.ip,
      severity: ev.severity,
    })),
  });
});
