import { eq } from 'drizzle-orm';
import { Hono, type Context } from 'hono';
import { getSocialProvidersStatus } from '../auth';
import { getDb } from '../db/client';
import { oauthClients, organizations } from '../db/schema';
import { findPendingInvitationByToken } from '../iam/convites';
import type { AppEnv } from '../types';
import { renderConfiguracoesPage, renderSegurancaPage } from '../views/account-views';
import { renderCadastroPage, renderLoginPage } from '../views/auth-views';
import { renderCheckoutStripePage, renderPlanosPage } from '../views/billing-views';
import { renderCheckoutMpPage } from '../views/checkout-mp-view';
import { renderConvitePage, renderRecuperacaoPage } from '../views/recovery-invite-views';
import { renderConsentimentoPage } from '../views/consent-view';
import {
  renderAuditoriaPage,
  renderPapeisPage,
  renderSessoesPage,
} from '../views/console-gov-views';
import { renderAppsPage, renderPainelPage, renderUsuariosPage } from '../views/console-main-views';
import { renderLandingPage } from '../views/landing';
import { getAppUrl, requireAuthSession } from './helpers';

export const pageRoutes = new Hono<AppEnv>();

const HTML_REDIRECTS: Record<string, string> = {
  'index.html': '/',
  'login.html': '/login',
  'cadastro.html': '/cadastro',
  'consentimento.html': '/consentimento',
  'recuperacao.html': '/recuperacao',
  'painel.html': '/painel',
  'apps.html': '/apps',
  'usuarios.html': '/usuarios',
  'papeis.html': '/papeis',
  'sessoes.html': '/sessoes',
  'auditoria.html': '/auditoria',
  'seguranca.html': '/seguranca',
  'planos.html': '/planos',
  'checkout-stripe.html': '/checkout-stripe',
  'checkout-mp.html': '/checkout-mp',
  'configuracoes.html': '/configuracoes',
};

for (const [legacy, clean] of Object.entries(HTML_REDIRECTS)) {
  pageRoutes.get(`/${legacy}`, (c) => {
    const qs = new URL(c.req.url).search;
    return c.redirect(`${clean}${qs}`, 302);
  });
}

pageRoutes.get('/', async (c) => {
  const db = getDb(c.env.DB);
  const demoOrgs = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.isDemo, 1))
    .limit(1);
  const orgId = demoOrgs[0]?.id;
  const apps = orgId
    ? await db
        .select({
          id: oauthClients.id,
          name: oauthClients.name,
          clientId: oauthClients.clientId,
          loginsMonth: oauthClients.loginsMonth,
        })
        .from(oauthClients)
        .where(eq(oauthClients.orgId, orgId))
        .limit(5)
    : [];
  return c.html(renderLandingPage(apps, getAppUrl(c)));
});

pageRoutes.get('/login', (c) => c.html(renderLoginPage(getSocialProvidersStatus(c.env))));
pageRoutes.get('/cadastro', (c) => c.html(renderCadastroPage()));
pageRoutes.get('/recuperacao', (c) => c.html(renderRecuperacaoPage(c.req.query('token') ?? '')));

pageRoutes.get('/convite/:token', async (c) => {
  const token = c.req.param('token');
  const db = getDb(c.env.DB);
  const inv = await findPendingInvitationByToken(db, token);
  if (!inv) return c.html(renderConvitePage(null), 404);
  const org = (
    await db.select().from(organizations).where(eq(organizations.id, inv.orgId)).limit(1)
  )[0];
  return c.html(
    renderConvitePage({
      token,
      name: inv.name,
      email: inv.email,
      roleName: inv.roleName,
      orgName: org?.name ?? 'Organização',
    }),
  );
});

pageRoutes.get('/consentimento', async (c) => {
  const db = getDb(c.env.DB);
  const session = requireAuthSession(c);
  let orgId = session?.orgId;
  if (!orgId) {
    const demo = (
      await db.select().from(organizations).where(eq(organizations.isDemo, 1)).limit(1)
    )[0];
    orgId = demo?.id;
  }
  const org = orgId
    ? (await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1))[0]
    : null;
  const allApps = orgId
    ? await db.select().from(oauthClients).where(eq(oauthClients.orgId, orgId))
    : [];

  const qClientId = c.req.query('client_id');
  const qAppId = c.req.query('app');
  const selected =
    allApps.find((a) => (qClientId && a.clientId === qClientId) || (qAppId && a.id === qAppId)) ??
    allApps[0];

  const appData = selected
    ? {
        id: selected.id,
        name: selected.name,
        description: selected.description,
        clientId: selected.clientId,
        redirectUri:
          c.req.query('redirect_uri') ||
          ((JSON.parse(selected.redirectUrisJson) as string[])[0] ??
            'https://app.moldra.local/callback'),
        scopes:
          c.req.query('scope')?.split(/\s+/).filter(Boolean) ??
          (JSON.parse(selected.scopesJson) as string[]),
      }
    : {
        id: 'app_demo',
        name: 'Aplicação OIDC',
        description: 'Cadastre uma aplicação em Aplicações para testar o fluxo OIDC.',
        clientId: 'cli_demo',
        redirectUri: 'https://app.moldra.local/callback',
        scopes: ['openid', 'profile', 'email'],
      };

  return c.html(
    renderConsentimentoPage({
      app: appData,
      allApps: allApps.map((a) => ({ id: a.id, name: a.name, clientId: a.clientId })),
      orgName: org?.name ?? 'Moldra',
      user: session ? { name: session.userName, email: session.userEmail } : null,
      state: c.req.query('state') ?? '',
      nonce: c.req.query('nonce') ?? '',
    }),
  );
});

function requirePageSession(c: Context<AppEnv>, html: string) {
  const session = requireAuthSession(c);
  if (!session) {
    const nextPath = encodeURIComponent(new URL(c.req.url).pathname + new URL(c.req.url).search);
    return c.redirect(`/login?next=${nextPath}`, 302);
  }
  return c.html(html);
}

pageRoutes.get('/painel', (c) => requirePageSession(c, renderPainelPage()));
pageRoutes.get('/apps', (c) => requirePageSession(c, renderAppsPage()));
pageRoutes.get('/usuarios', (c) => requirePageSession(c, renderUsuariosPage()));
pageRoutes.get('/papeis', (c) => requirePageSession(c, renderPapeisPage()));
pageRoutes.get('/sessoes', (c) => requirePageSession(c, renderSessoesPage()));
pageRoutes.get('/auditoria', (c) => requirePageSession(c, renderAuditoriaPage()));
pageRoutes.get('/seguranca', (c) => requirePageSession(c, renderSegurancaPage()));
pageRoutes.get('/planos', (c) => requirePageSession(c, renderPlanosPage()));
pageRoutes.get('/checkout-stripe', (c) => requirePageSession(c, renderCheckoutStripePage()));
pageRoutes.get('/checkout-mp', (c) => requirePageSession(c, renderCheckoutMpPage()));
pageRoutes.get('/configuracoes', (c) => requirePageSession(c, renderConfiguracoesPage()));
