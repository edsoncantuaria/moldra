import { Hono } from 'hono';
import { OidcNotConfiguredError } from './iam/oidc';
import { appsRoutes } from './routes/apps-routes';
import { authRecoveryRoutes } from './routes/auth-recovery-routes';
import { authRoutes } from './routes/auth-routes';
import { billingRoutes } from './routes/billing-routes';
import { checkoutRoutes } from './routes/checkout-routes';
import { dashboardRoutes } from './routes/dashboard-routes';
import { attachSessionMiddleware, csrfOriginGuard } from './routes/helpers';
import { invitesRoutes } from './routes/invites-routes';
import { invoiceRoutes } from './routes/invoice-routes';
import { oidcRoutes } from './routes/oidc-routes';
import { oidcTokenRoutes } from './routes/oidc-token-routes';
import { orgRoutes } from './routes/org-routes';
import { pageRoutes } from './routes/pages';
import { passkeyAuthRoutes } from './routes/passkey-auth-routes';
import { rolesRoutes } from './routes/roles-routes';
import { securityRoutes } from './routes/security-routes';
import { sessionsAuditRoutes } from './routes/sessions-audit-routes';
import { socialRoutes } from './routes/social-routes';
import { usersRoutes } from './routes/users-routes';
import { webhookRoutes } from './routes/webhook-routes';
import type { AppEnv } from './types';
import { renderNotFoundPage } from './views/layout';

const app = new Hono<AppEnv>();

app.get('/health', (c) => c.json({ status: 'ok' }));

app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
});

app.use('*', csrfOriginGuard);
app.use('*', attachSessionMiddleware);

app.route('/', oidcRoutes);
app.route('/', oidcTokenRoutes);
app.route('/', authRoutes);
app.route('/', authRecoveryRoutes);
app.route('/', socialRoutes);
app.route('/', passkeyAuthRoutes);
app.route('/', dashboardRoutes);
app.route('/', orgRoutes);
app.route('/', appsRoutes);
app.route('/', invitesRoutes);
app.route('/', usersRoutes);
app.route('/', rolesRoutes);
app.route('/', sessionsAuditRoutes);
app.route('/', securityRoutes);
app.route('/', billingRoutes);
app.route('/', checkoutRoutes);
app.route('/', invoiceRoutes);
app.route('/', webhookRoutes);
app.route('/', pageRoutes);

app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) {
    return c.json({ ok: false, error: 'Endpoint não encontrado.' }, 404);
  }
  return c.html(renderNotFoundPage(), 404);
});

app.onError((err, c) => {
  if (err instanceof OidcNotConfiguredError) {
    console.error(err.message);
    return c.json({ ok: false, error: 'SSO não está configurado neste ambiente.' }, 503);
  }
  console.error('Unhandled worker error:', err);
  if (c.req.path.startsWith('/api/')) {
    return c.json({ ok: false, error: 'Erro interno no servidor.' }, 500);
  }
  return c.text('Erro interno no servidor.', 500);
});

export default app;
