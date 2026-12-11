import type { Context, MiddlewareHandler } from 'hono';
import { EmailDeliveryError } from '../mail';
import { getDb } from '../db/client';
import { assertOrgPermission } from '../iam/rbac';
import { resolveSession } from '../iam/sessoes';
import type { AppEnv, PermissionAction, PermissionResource, SessionContext } from '../types';

export function getAppUrl(c: Context<AppEnv>): string {
  if (c.env.APP_URL) return c.env.APP_URL.replace(/\/$/, '');
  const u = new URL(c.req.url);
  return u.origin;
}

export function getRequestIp(c: Context<AppEnv>): string {
  return (
    c.req.header('cf-connecting-ip') ??
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
    '127.0.0.1'
  );
}

export function jsonError(c: Context<AppEnv>, message: string, status = 400, field?: string) {
  return c.json(
    { ok: false, error: message, field },
    status as 400 | 401 | 403 | 404 | 409 | 429 | 500 | 501 | 502 | 503,
  );
}

export const attachSessionMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('requestIp', getRequestIp(c));
  const db = getDb(c.env.DB);
  const session = await resolveSession(c, db);
  c.set('session', session);
  await next();
  return undefined;
};

export const csrfOriginGuard: MiddlewareHandler<AppEnv> = async (c, next) => {
  const method = c.req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    await next();
    return;
  }
  const path = new URL(c.req.url).pathname;
  if (path.startsWith('/api/webhooks/') || path === '/token') {
    await next();
    return;
  }
  const origin = c.req.header('origin');
  if (origin) {
    const reqOrigin = new URL(c.req.url).origin;
    const allowedOrigin = c.env.APP_URL ? new URL(c.env.APP_URL).origin : reqOrigin;
    if (origin !== reqOrigin && origin !== allowedOrigin) {
      return c.json({ ok: false, error: 'Origem da requisição não autorizada (CSRF).' }, 403);
    }
  }
  await next();
  return undefined;
};

export function requireAuthSession(c: Context<AppEnv>): SessionContext | null {
  const session = c.get('session');
  if (!session || !session.mfaVerified) return null;
  return session;
}

export async function requirePermission(
  c: Context<AppEnv>,
  resource: PermissionResource,
  action: PermissionAction,
): Promise<{ session: SessionContext } | { response: Response }> {
  const session = requireAuthSession(c);
  if (!session) {
    return {
      response: c.json({ ok: false, error: 'Sessão expirada. Faça login novamente.' }, 401),
    };
  }
  const db = getDb(c.env.DB);
  const allowed = await assertOrgPermission(db, session.orgId, session.roleId, resource, action);
  if (!allowed) {
    return {
      response: c.json(
        {
          ok: false,
          error: `Seu papel (${session.roleName}) não tem permissão para ${action} em ${resource}.`,
        },
        403,
      ),
    };
  }
  return { session };
}

export function emailFailureResponse(c: Context<AppEnv>, err: unknown): Response {
  if (!(err instanceof EmailDeliveryError)) throw err;
  console.error(err.message);
  if (err.kind === 'not_configured') {
    return jsonError(
      c,
      'O envio de e-mail não está configurado neste ambiente. Avise o administrador.',
      503,
    );
  }
  return jsonError(c, 'Não foi possível enviar o e-mail agora. Tente novamente em instantes.', 502);
}
