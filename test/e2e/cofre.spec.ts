import { expect, test, type Page } from '@playwright/test';
import { generateTotpCode } from '../../src/iam/mfa';

const DEMO_TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

function attachGuards(page: Page) {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(String(err)));
  page.on('response', (res) => {
    if (res.status() >= 500) failedRequests.push(`${res.status()} ${res.url()}`);
  });
  return { consoleErrors, failedRequests };
}

async function loginAsMariana(page: Page) {
  await page.goto('/login');
  await expect(page.locator('body')).not.toContainText('cofre-demo');
  await page.fill('#login-email', 'mariana@demo.cofre.app');
  await page.fill('#login-password', 'cofre-demo');
  await page.click('#btn-submit-login');
  await expect(page.locator('#step-mfa')).toBeVisible();
  const code = await generateTotpCode(DEMO_TOTP_SECRET);
  await page.fill('#mfa-code', code);
  await page.click('#form-mfa button[type="submit"]');
  await page.waitForURL('**/painel');
}

test('health endpoint e discovery OIDC respondem corretamente', async ({ request }) => {
  const health = await request.get('/health');
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: 'ok' });

  const discovery = await request.get('/.well-known/openid-configuration');
  expect(discovery.status()).toBe(200);
  const cfg = (await discovery.json()) as {
    jwks_uri: string;
    id_token_signing_alg_values_supported: string[];
  };
  expect(cfg.id_token_signing_alg_values_supported).toContain('ES256');

  const jwks = await request.get('/jwks.json');
  expect(jwks.status()).toBe(200);
  const jwksBody = (await jwks.json()) as { keys: Array<{ alg: string }> };
  expect(jwksBody.keys[0]?.alg).toBe('ES256');
});

test('landing PT/EN/ES, tema claro/escuro, reduced-motion e zero overflow em 1440/390', async ({
  page,
}) => {
  const guards = attachGuards(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  await expect(page.locator('h1')).toContainText('Um login para todos os seus apps');
  const overflowDesktop = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflowDesktop).toBe(false);

  await page.click('.lang-btn[data-lang="en"]');
  await expect(page.locator('h1')).toContainText('One login for all your apps');
  await page.click('.lang-btn[data-lang="es"]');
  await expect(page.locator('h1')).toContainText('Un inicio de sesión para todas tus apps');
  await page.click('.lang-btn[data-lang="pt"]');

  await page.click('[data-theme-toggle]');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.click('[data-theme-toggle]');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  const animCount = await page.evaluate(() => {
    const dial = document.querySelector('#hero-dial');
    if (!dial) return 0;
    const style = window.getComputedStyle(dial);
    return style.animationName === 'none' ? 0 : 1;
  });
  expect(animCount).toBe(0);

  await page.setViewportSize({ width: 390, height: 844 });
  const overflowMobile = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflowMobile).toBe(false);

  expect(guards.consoleErrors).toEqual([]);
  expect(guards.failedRequests).toEqual([]);
});

test('cadastro completo de nova conta e organização com validação', async ({ page }) => {
  const guards = attachGuards(page);
  await page.goto('/cadastro');

  await page.fill('#su-name', 'Ana Paula Teste');
  await page.fill('#su-email', `ana.${Date.now()}@teste.cofre.local`);
  await page.fill('#su-pass', 'SenhaForte2026!');
  await page.fill('#su-pass2', 'SenhaForte2026!');
  await page.check('#su-terms');
  await page.click('#form-signup button[type="submit"]');

  await expect(page.locator('#step-org')).toBeVisible();
  await page.fill('#org-name', 'Padaria Sol');
  await page.fill('#org-slug', `padaria-sol-${Date.now().toString().slice(-5)}`);
  await page.click('#form-org button[type="submit"]');

  await page.waitForURL('**/painel');
  await expect(page.locator('#greeting')).toContainText('Ana');
  expect(guards.consoleErrors).toEqual([]);
  expect(guards.failedRequests).toEqual([]);
});

test('fluxo completo autenticado: MFA, painel, apps, OIDC token/userinfo, billing sandbox, sessões e auditoria', async ({
  page,
  request,
}) => {
  const guards = attachGuards(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginAsMariana(page);

  await expect(page.locator('#greeting')).toContainText('Mariana');
  await expect(page.locator('#kpi-apps')).toHaveText('5');

  // Apps + criação + consentimento SSO + troca real em /token e /userinfo
  await page.goto('/apps');
  await expect(page.locator('#apps-tbody')).toContainText('Quita');
  await page.click('#btn-new-app');
  await page.fill('#na-name', 'App E2E');
  await page.fill('#na-uri', 'https://e2e.cofre.local/callback');
  await page.click('#form-new-app button[type="submit"]');
  await expect(page.locator('.modal-box')).toContainText('client_secret');
  const clientId =
    (await page.locator('.modal-box .secret-box .mono').nth(0).textContent())?.trim() ?? '';
  const clientSecret =
    (await page.locator('.modal-box .secret-box .mono').nth(1).textContent())?.trim() ?? '';
  await page.click('[data-modal-close]');

  await page.goto(`/consentimento?client_id=${encodeURIComponent(clientId)}`);
  await page.click('#btn-allow');
  await expect(page.locator('#consent-done')).toBeVisible();
  const oidcCode = (await page.locator('#done-code').textContent())?.trim() ?? '';
  expect(oidcCode.startsWith('cofre_code_')).toBe(true);

  const tokenNoUri = await request.post('/token', {
    data: {
      grant_type: 'authorization_code',
      code: oidcCode,
      client_id: clientId,
      client_secret: clientSecret,
    },
  });
  expect(tokenNoUri.status()).toBe(400);

  const tokenRes = await request.post('/token', {
    data: {
      grant_type: 'authorization_code',
      code: oidcCode,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: 'https://e2e.cofre.local/callback',
    },
  });
  expect(tokenRes.status()).toBe(200);
  const tokens = (await tokenRes.json()) as { access_token: string; id_token: string };
  expect(tokens.access_token.split('.')).toHaveLength(3);

  // Reuso do mesmo authorization code deve falhar
  const replayCodeRes = await request.post('/token', {
    data: {
      grant_type: 'authorization_code',
      code: oidcCode,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: 'https://e2e.cofre.local/callback',
    },
  });
  expect(replayCodeRes.status()).toBe(400);

  const userinfoRes = await request.get('/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  expect(userinfoRes.status()).toBe(200);
  const userinfo = (await userinfoRes.json()) as { email: string };
  expect(userinfo.email).toBe('mariana@demo.cofre.app');

  // Girar chave (client_secret) no drawer do app
  await page.goto('/apps');
  await page.locator('#apps-tbody tr', { hasText: 'App E2E' }).first().click();
  await page.click('#dr-rot');
  await expect(page.locator('.modal-box')).toContainText('Nova chave');
  await page.click('[data-modal-close]');

  // Checkout Stripe: recusa + aprovação
  await page.goto('/checkout-stripe?plan=empresarial');
  await page.click('#fill-fail');
  await page.click('#btn-pay-stripe');
  await expect(page.locator('#stripe-fail-card')).toBeVisible();
  await page.click('#btn-retry-stripe');
  await page.click('#fill-ok');
  await page.click('#btn-pay-stripe');
  await expect(page.locator('#stripe-success-card')).toBeVisible();

  // Checkout Mercado Pago Pix
  await page.goto('/checkout-mp?plan=empresarial');
  await page.click('#btn-sim-pix');
  await expect(page.locator('#mp-success-card')).toBeVisible();

  // Planos: recibo + cancelar + reativar
  await page.goto('/planos');
  await expect(page.locator('#invoices-tbody')).toContainText('Empresarial');
  const receiptHref = await page
    .locator('#invoices-tbody a[href*="/receipt"]')
    .first()
    .getAttribute('href');
  expect(receiptHref).toBeTruthy();
  const receiptRes = await page.request.get(receiptHref!);
  expect(receiptRes.status()).toBe(200);
  expect(await receiptRes.text()).toContain('COFRE');
  await page.click('#btn-cancel-sub');
  await page.selectOption('#c-reason', 'Projeto pausado temporariamente');
  await page.click('#form-csub button[type="submit"]');
  await expect(page.locator('#cancel-banner')).toBeVisible();
  await page.click('#btn-react');
  await expect(page.locator('#cancel-banner')).toBeHidden();

  // Sessões: revogar uma sessão
  await page.goto('/sessoes');
  const firstRevoke = page.locator('[data-rev]').first();
  if (await firstRevoke.count()) {
    await firstRevoke.click();
  }

  // Auditoria: filtrar e verificar CSV endpoint
  await page.goto('/auditoria');
  await expect(page.locator('#audit-tbody')).toContainText('Login SSO autorizado');
  const csvRes = await page.request.get('/api/audit?format=csv');
  expect(csvRes.status()).toBe(200);
  expect(await csvRes.text()).toContain('Hora,Ator,Tipo');

  // Topbar mobile 390px sem overflow e sem sobreposição entre org-switcher e tema
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/painel');
  const mobileLayout = await page.evaluate(() => {
    const orgBtn = document.getElementById('org-menu-btn')?.getBoundingClientRect();
    const themeBtn = document.querySelector('[data-theme-toggle]')?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      overlap: Boolean(orgBtn && themeBtn && orgBtn.right > themeBtn.left),
    };
  });
  expect(mobileLayout.overflow).toBe(false);
  expect(mobileLayout.overlap).toBe(false);

  expect(guards.consoleErrors).toEqual([]);
  expect(guards.failedRequests).toEqual([]);
});

test('segurança: isolamento multi-org (IDOR), CSRF Origin e validação de MFA setup', async ({
  browser,
}) => {
  const ctxA = await browser.newContext();
  const pageA = await ctxA.newPage();
  await loginAsMariana(pageA);

  const meA = (await (await pageA.request.get('/api/me')).json()) as {
    organization: { id: string };
    user: { id: string };
  };
  const appsA = (await (await pageA.request.get('/api/apps')).json()) as {
    apps: Array<{ id: string }>;
  };
  const billingA = (await (await pageA.request.get('/api/billing')).json()) as {
    invoices: Array<{ id: string }>;
  };
  const orgAId = meA.organization.id;
  const appAId = appsA.apps[0]!.id;
  const userAId = meA.user.id;
  const invAId = billingA.invoices[0]!.id;

  // Contexto B: nova conta em organização separada
  const ctxB = await browser.newContext();
  const pageB = await ctxB.newPage();
  const ts = Date.now();
  const regRes = await pageB.request.post('/api/auth/register', {
    data: {
      name: 'Carlos Isolado',
      email: `carlos.${ts}@orgb.cofre.local`,
      password: 'SenhaForte2026!',
      orgName: 'Org B Isolada',
      orgSlug: `org-b-${ts.toString().slice(-6)}`,
    },
  });
  expect(regRes.status()).toBe(201);

  // Tentativas de IDOR da Org B contra recursos da Org A
  expect((await pageB.request.post('/api/orgs/switch', { data: { orgId: orgAId } })).status()).toBe(
    403,
  );
  expect((await pageB.request.post(`/api/apps/${appAId}/rotate`)).status()).toBe(404);
  expect((await pageB.request.post(`/api/apps/${appAId}/revoke`)).status()).toBe(404);
  expect((await pageB.request.post(`/api/users/${userAId}/block`)).status()).toBe(404);
  expect((await pageB.request.delete(`/api/users/${userAId}`)).status()).toBe(404);
  expect((await pageB.request.get(`/api/billing/invoices/${invAId}/receipt`)).status()).toBe(404);
  expect(
    (
      await pageB.request.post(`/api/billing/invoices/${invAId}/refund`, {
        data: { reason: 'Tentativa IDOR' },
      })
    ).status(),
  ).toBe(404);

  // CSRF Origin cross-origin bloqueado
  const csrfRes = await pageB.request.post('/api/billing/downgrade', {
    headers: { Origin: 'https://evil.example' },
  });
  expect(csrfRes.status()).toBe(403);

  // MFA confirm sem /setup prévio (secret arbitrário) deve ser rejeitado
  const fakeSecret = 'JBSWY3DPEHPK3PXP';
  const validCode = await generateTotpCode(fakeSecret);
  const mfaRes = await pageB.request.post('/api/security/mfa/confirm', {
    data: { secret: fakeSecret, code: validCode },
  });
  expect(mfaRes.status()).toBe(400);

  await ctxA.close();
  await ctxB.close();
});
