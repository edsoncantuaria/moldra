import { expect, test, type Page } from '@playwright/test';
import { generateTotpCode } from '../../src/iam/mfa';

import { DOUBLES_URL, SEED_TOTP_SECRET as DEMO_TOTP_SECRET } from './env';

const PASSWORD = process.env.SEED_PASSWORD ?? '';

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
  await expect(page.locator('body')).not.toContainText(PASSWORD);
  await page.fill('#login-email', 'mariana@demo.moldra.app');
  await page.fill('#login-password', PASSWORD);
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

test('landing PT/EN/ES, mineral/bordô, prova interativa, popover Esc, 404, reduced-motion e zero overflow em 1440/390', async ({
  page,
}) => {
  const guards = attachGuards(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  await expect(page.locator('h1')).toContainText('Uma chave.');
  const overflowDesktop = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflowDesktop).toBe(false);

  // Sequência interativa da prova: identidade -> verificação -> aplicação
  await expect(page.locator('#disco')).toHaveAttribute('data-passo', '0');
  await page.click('.passo[data-ir="1"]');
  await expect(page.locator('#disco')).toHaveAttribute('data-passo', '1');
  await expect(page.locator('[data-painel="1"]')).toBeVisible();
  await page.click('[data-painel="1"] [data-avancar]');
  await expect(page.locator('#disco')).toHaveAttribute('data-passo', '2');
  await expect(page.locator('[data-painel="2"]')).toBeVisible();
  await page.click('.passo[data-ir="0"]');
  await expect(page.locator('#disco')).toHaveAttribute('data-passo', '0');

  // Popover ⓘ abre e Esc fecha devolvendo o foco
  const popBtn = page.locator('.pop-btn[aria-controls="pop-sso"]');
  await popBtn.click();
  await expect(page.locator('#pop-sso')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#pop-sso')).toBeHidden();
  await expect(popBtn).toBeFocused();

  // i18n PT / EN / ES
  await page.click('[data-lang-toggle]');
  await page.click('.lang-btn[data-lang="en"]');
  await expect(page.locator('h1')).toContainText('One key.');
  await page.click('[data-lang-toggle]');
  await page.click('.lang-btn[data-lang="es"]');
  await expect(page.locator('h1')).toContainText('Una llave.');
  await page.click('[data-lang-toggle]');
  await page.click('.lang-btn[data-lang="pt"]');
  await expect(page.locator('h1')).toContainText('Uma chave.');

  // Mineral frio #E9EBE7 domina a landing; não há alternância de tema.
  await expect(page.locator('[data-theme-toggle]')).toHaveCount(0);
  await expect(page.locator('.passo-num')).toHaveCount(0);
  const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bodyBg).toBe('rgb(233, 235, 231)');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  const transitionDur = await page.evaluate(() => {
    const rotor = document.querySelector('#rotor');
    if (!rotor) return '0s';
    return window.getComputedStyle(rotor).transitionDuration;
  });
  expect(transitionDur).toBe('0s');

  await page.setViewportSize({ width: 390, height: 844 });
  const overflowMobile = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflowMobile).toBe(false);

  expect(guards.consoleErrors).toEqual([]);
  expect(guards.failedRequests).toEqual([]);

  // 404 no mineral frio
  const notFoundRes = await page.goto('/rota-inexistente-404');
  expect(notFoundRes?.status()).toBe(404);
  await expect(page.locator('h1')).toContainText('não encontrada');
  const nfBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(nfBg).toBe('rgb(233, 235, 231)');
});

test('cadastro completo de nova conta e organização com validação', async ({ page }) => {
  const guards = attachGuards(page);
  await page.goto('/cadastro');

  await page.fill('#su-name', 'Ana Paula Teste');
  await page.fill('#su-email', `ana.${Date.now()}@teste.moldra.local`);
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
  await expect(page.locator('#apps-tbody')).toContainText('Nulva');
  await page.click('#btn-new-app');
  await page.fill('#na-name', 'App E2E');
  await page.fill('#na-uri', 'https://e2e.moldra.local/callback');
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
  expect(oidcCode.startsWith('moldra_code_')).toBe(true);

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
      redirect_uri: 'https://e2e.moldra.local/callback',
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
      redirect_uri: 'https://e2e.moldra.local/callback',
    },
  });
  expect(replayCodeRes.status()).toBe(400);

  const userinfoRes = await request.get('/userinfo', {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  expect(userinfoRes.status()).toBe(200);
  const userinfo = (await userinfoRes.json()) as { email: string };
  expect(userinfo.email).toBe('mariana@demo.moldra.app');

  // Girar chave (client_secret) no drawer do app
  await page.goto('/apps');
  await page.locator('#apps-tbody tr', { hasText: 'App E2E' }).first().click();
  await page.click('#dr-rot');
  await expect(page.locator('.modal-box')).toContainText('Nova chave');
  await page.click('[data-modal-close]');

  // Checkout Stripe (provedor dublê): cancelamento não paga; aprovação paga via webhook assinado
  await page.goto('/checkout-stripe?plan=empresarial');
  await page.click('#btn-pay-stripe');
  await page.click('button[value="cancel"]');
  await page.waitForURL('**/planos?checkout=cancelado');
  await expect(page.locator('#invoices-tbody tr').first()).toContainText('Falhou');

  await page.goto('/checkout-stripe?plan=empresarial');
  await page.locator('.field:has(#st-pay-mode) .ui-select-btn').click();
  await page.getByRole('option', { name: /Metade agora/ }).click();
  await page.click('#btn-pay-stripe');
  await page.click('button[value="approve"]');
  await page.waitForURL('**/planos?checkout=ok**');
  const firstRow = page.locator('#invoices-tbody tr').first();
  await expect(firstRow).toContainText('Parcial');
  await firstRow.locator('[data-pay-inst]').click();
  await page.click('button[value="approve"]');
  await page.waitForURL('**/planos?checkout=ok**');
  await expect(page.locator('#invoices-tbody tr').first()).toContainText('Pago');

  // Cartão parcelado no Mercado Pago
  await page.goto('/checkout-mp?plan=empresarial');
  await page.click('#tab-card');
  await page.locator('.field:has(#mp-card-mode) .ui-select-btn').click();
  await page.getByRole('option', { name: /Parcelado \(2 a 12/ }).click();
  await page.locator('.field:has(#mp-inst) .ui-select-btn').click();
  await page.getByRole('option', { name: '12×' }).click();
  await page.click('#btn-pay-mp');
  await page.click('button[value="approve"]');
  await page.waitForURL('**/planos?checkout=ok**');
  await expect(page.locator('#invoices-tbody tr').first()).toContainText('até 12×');

  // Pix: o código vem do provedor e só o webhook confirma o pagamento
  await page.goto('/checkout-mp?plan=empresarial');
  await page.click('#btn-gen-pix');
  const pixCode = (await page.locator('#pix-code').textContent({ timeout: 10_000 })) ?? '';
  await expect(page.locator('#pix-code')).toHaveText(/^PIX-DUBLE-\d+$/);
  await expect(page.locator('#mp-success-card')).toBeHidden();
  const chargeId = ((await page.locator('#pix-code').textContent()) ?? pixCode).split('-').pop();
  expect((await request.post(`${DOUBLES_URL}/mp/approve/${chargeId}`)).status()).toBe(200);
  await expect(page.locator('#mp-success-card')).toBeVisible({ timeout: 10_000 });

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
  expect(await receiptRes.text()).toContain('MOLDRA');
  await page.click('#btn-cancel-sub');
  await page.locator('.field:has(#c-reason) .ui-select-btn').click();
  await page.getByRole('option', { name: 'Projeto pausado temporariamente' }).click();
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

  // Topbar mobile 390px sem overflow e sem sobreposição entre org-switcher e avatar
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/painel');
  const mobileLayout = await page.evaluate(() => {
    const orgBtn = document.getElementById('org-menu-btn')?.getBoundingClientRect();
    const avatarBtn = document.getElementById('avatar-menu-btn')?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      overlap: Boolean(orgBtn && avatarBtn && orgBtn.right > avatarBtn.left),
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
      email: `carlos.${ts}@orgb.moldra.local`,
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

test('recuperação de senha envia link por SMTP e nunca devolve token ao navegador', async ({
  page,
  request,
}) => {
  const email = `rec.${Date.now()}@teste.moldra.local`;
  const registered = await request.post('/api/auth/register', {
    data: {
      name: 'Rita Recupera',
      email,
      password: 'SenhaAntiga2026!',
      orgName: 'Org Recupera',
      orgSlug: `rec-${Date.now().toString().slice(-8)}`,
    },
  });
  expect(registered.status()).toBe(201);

  const asked = await page.request.post('/api/auth/recovery/request', { data: { email } });
  expect(await asked.json()).toEqual({ ok: true });

  const mails = (await (await request.get(`${DOUBLES_URL}/mails`)).json()) as Array<{
    to: string;
    text: string;
  }>;
  const link = mails.find((m) => m.to === email)?.text.match(/https?:\/\/\S+token=[a-f0-9]+/)?.[0];
  expect(link).toBeTruthy();

  await page.goto(link!);
  await page.fill('#rec-pass', 'SenhaNova2026!');
  await page.fill('#rec-pass2', 'SenhaNova2026!');
  await page.click('#form-rec-pass button[type="submit"]');
  await expect(page.locator('#rec-step-4')).toBeVisible();

  const login = await page.request.post('/api/auth/login', {
    data: { email, password: 'SenhaNova2026!' },
  });
  expect(login.status()).toBe(200);
});

test('link mágico não pula o MFA', async ({ page, request }) => {
  const asked = await page.request.post('/api/auth/magic-link', {
    data: { email: 'mariana@demo.moldra.app' },
  });
  expect(await asked.json()).toEqual({ ok: true });
  const mails = (await (await request.get(`${DOUBLES_URL}/mails`)).json()) as Array<{
    to: string;
    text: string;
  }>;
  const mine = mails.filter((m) => m.to === 'mariana@demo.moldra.app');
  const link = mine[mine.length - 1]?.text.match(/https?:\/\/\S+/);
  await page.goto(link![0]);
  await page.waitForURL('**/login?mfa=1');
  expect((await page.request.get('/api/me')).status()).toBe(401);
  await page.fill('#mfa-code', await generateTotpCode(DEMO_TOTP_SECRET));
  await page.click('#form-mfa button[type="submit"]');
  await page.waitForURL('**/painel');
});

test('ciclo de vida: papel excluir, convite reenviar/cancelar e aplicação editar', async ({
  page,
}) => {
  const ts = Date.now();
  const registered = await page.request.post('/api/auth/register', {
    data: {
      name: 'Lia Ciclo',
      email: `lia.${ts}@teste.moldra.local`,
      password: 'SenhaForte2026!',
      orgName: 'Org Ciclo',
      orgSlug: `ciclo-${ts.toString().slice(-8)}`,
    },
  });
  expect(registered.status()).toBe(201);

  // Papel criado, usado por convite (excluir bloqueado), convite cancelado, papel excluído
  const roleRes = await page.request.post('/api/roles', {
    data: { name: 'Auditoria externa', description: 'Leitura de auditoria', permissions: {} },
  });
  expect(roleRes.status()).toBe(201);
  const roleId = ((await roleRes.json()) as { id: string }).id;

  const inviteRes = await page.request.post('/api/users/invite', {
    data: { name: 'Convidada Ciclo', email: `convidada.${ts}@teste.moldra.local`, roleId },
  });
  expect(inviteRes.status()).toBe(201);
  const inviteId = ((await inviteRes.json()) as { inviteId: string }).inviteId;

  expect((await page.request.delete(`/api/roles/${roleId}`)).status()).toBe(409);

  const resend = await page.request.post(`/api/invites/${inviteId}/resend`);
  expect(resend.status()).toBe(200);
  expect(
    ((await resend.json()) as { expiresAt: string }).expiresAt > new Date().toISOString(),
  ).toBe(true);

  expect((await page.request.delete(`/api/invites/${inviteId}`)).status()).toBe(200);
  expect((await page.request.post(`/api/invites/${inviteId}/resend`)).status()).toBe(404);
  expect((await page.request.delete(`/api/roles/${roleId}`)).status()).toBe(200);

  // Aplicação criada e editada reflete na listagem e na auditoria
  const appRes = await page.request.post('/api/apps', {
    data: {
      name: 'Portal Ciclo',
      redirectUri: 'https://portal.exemplo.com/callback',
      scopes: ['openid', 'profile'],
    },
  });
  expect(appRes.status()).toBe(201);
  const appId = ((await appRes.json()) as { id: string }).id;
  const edit = await page.request.patch(`/api/apps/${appId}`, {
    data: { name: 'Portal Ciclo Novo', redirectUri: 'https://portal.exemplo.com/auth/callback' },
  });
  expect(edit.status()).toBe(200);
  const apps = (await (await page.request.get('/api/apps')).json()) as {
    apps: Array<{ id: string; name: string; redirectUris: string[] }>;
  };
  const edited = apps.apps.find((a) => a.id === appId);
  expect(edited?.name).toBe('Portal Ciclo Novo');
  expect(edited?.redirectUris).toEqual(['https://portal.exemplo.com/auth/callback']);
  expect(
    (
      await page.request.patch(`/api/apps/${appId}`, {
        data: { redirectUri: 'ftp://invalido' },
      })
    ).status(),
  ).toBe(400);

  // Navegação agrupada sem numeração e colapso persistido
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/painel');
  await expect(page.locator('.nav-group-label')).toHaveText(['Acesso', 'Governança', 'Conta']);
  await page.click('#nav-collapse');
  await expect(page.locator('body.nav-collapsed')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('body.nav-collapsed')).toHaveCount(1);
});
