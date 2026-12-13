import { expect, test, type Page } from '@playwright/test';
import { generateTotpCode } from '../../src/iam/mfa';

import { APP_PORT, SEED_TOTP_SECRET as DEMO_TOTP_SECRET } from './env';

const PASSWORD = process.env.SEED_PASSWORD ?? '';
const TINY_PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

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

test('login -> MFA -> painel sem animação bloqueante + invariantes visuais enterprise', async ({
  page,
}) => {
  const guards = attachGuards(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');

  // Ícones oficiais inline Google e GitHub
  await expect(page.locator('#step-credentials svg.social-icon')).toHaveCount(2);

  // Botão primário: raio contido de 6px e texto branco sobre tinta neutra
  const btnStyle = await page.locator('#btn-submit-login').evaluate((el) => {
    const cs = window.getComputedStyle(el);
    return { radius: cs.borderRadius, color: cs.color };
  });
  expect(btnStyle.radius).toBe('6px');
  expect(btnStyle.color).toBe('rgb(255, 255, 255)');

  // Login -> MFA -> Painel sem overlay bloqueante
  await page.fill('#login-email', 'mariana@demo.moldra.app');
  await page.fill('#login-password', PASSWORD);
  await page.click('#btn-submit-login');
  await expect(page.locator('#step-mfa')).toBeVisible();
  expect(await page.locator('#moldra-unlock-overlay').count()).toBe(0);

  const code = await generateTotpCode(DEMO_TOTP_SECRET);
  await page.fill('#mfa-code', code);
  await page.click('#form-mfa button[type="submit"]');
  await page.waitForURL('**/painel');
  expect(await page.locator('#moldra-unlock-overlay').count()).toBe(0);

  // Painel: marca decorativa oculta no padrão enterprise
  await expect(page.locator('.card-dial-ring')).toHaveCount(1);
  await expect(page.locator('.btn-vault')).toHaveCount(0);

  // Planos: retenção de auditoria + atalho da última fatura
  await page.goto('/planos');
  await expect(page.locator('#p-retention-txt')).toContainText('dias');
  await expect(page.locator('#btn-dl-last-inv')).toBeVisible();

  // Consentimento: monograma do app + text-wrap balance
  await page.goto('/consentimento');
  await expect(page.locator('.app-monogram')).toBeVisible();
  const titleWrap = await page
    .locator('.consent-title')
    .evaluate((el) => window.getComputedStyle(el).textWrap);
  expect(titleWrap).toBe('balance');

  expect(guards.consoleErrors).toEqual([]);
  expect(guards.failedRequests).toEqual([]);
});

test('console só aceita interação depois de os controles estarem ligados', async ({ page }) => {
  const guards = attachGuards(page);
  await page.goto('/login');
  await page.fill('#login-email', 'mariana@demo.moldra.app');
  await page.fill('#login-password', PASSWORD);
  await page.click('#btn-submit-login');
  await expect(page.locator('#step-mfa')).toBeVisible();
  await page.fill('#mfa-code', await generateTotpCode(DEMO_TOTP_SECRET));
  await page.click('#form-mfa button[type="submit"]');
  await page.waitForURL('**/painel');

  // Segura /api/me para clicar antes de o script da página ligar os botões
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/me', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/seguranca');
  await expect(page.locator('main.console-main')).toHaveAttribute('inert', '');

  const earlyClick = page.click('#btn-reconfig-mfa');
  await page.waitForTimeout(300);
  release();
  await earlyClick;
  await expect(page.locator('#totp-code')).toBeVisible();

  expect(guards.consoleErrors).toEqual([]);
  expect(guards.failedRequests).toEqual([]);
});

test('passkeys client-side completo: registro e login com autenticador virtual WebAuthn', async ({
  page,
}) => {
  const guards = attachGuards(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });

  // WebAuthn exige domínio válido (localhost em vez de IP 127.0.0.1)
  const localOrigin = `http://localhost:${APP_PORT}`;

  // Login inicial para registrar passkey
  await page.goto(`${localOrigin}/login`);
  await page.fill('#login-email', 'mariana@demo.moldra.app');
  await page.fill('#login-password', PASSWORD);
  await page.click('#btn-submit-login');
  await expect(page.locator('#step-mfa')).toBeVisible();
  const code = await generateTotpCode(DEMO_TOTP_SECRET);
  await page.fill('#mfa-code', code);
  await page.click('#form-mfa button[type="submit"]');
  await page.waitForURL('**/painel');

  // Registrar passkey real via navigator.credentials.create
  await page.goto(`${localOrigin}/seguranca`);
  await page.click('#btn-add-passkey');
  await expect(page.locator('#passkeys-list')).toContainText('Passkey — Este dispositivo');

  // Sair e entrar usando a passkey registrada
  await page.request.post(`${localOrigin}/api/auth/logout`);
  await page.goto(`${localOrigin}/login`);
  await page.fill('#login-email', 'mariana@demo.moldra.app');
  await page.click('#btn-passkey-login');
  await page.waitForURL('**/painel');
  await expect(page.locator('#greeting')).toContainText('Mariana');

  // Limpeza da passkey criada no teste
  await page.goto(`${localOrigin}/seguranca`);
  const rmBtn = page.locator('[data-rm-pk]').last();
  if (await rmBtn.count()) await rmBtn.click();

  await cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId });
  expect(guards.consoleErrors).toEqual([]);
  expect(guards.failedRequests).toEqual([]);
});

test('upload de logo em Configurações persiste no D1, aparece no seletor e valida tipo/tamanho', async ({
  page,
}) => {
  const guards = attachGuards(page);
  await page.goto('/login');
  await page.fill('#login-email', 'mariana@demo.moldra.app');
  await page.fill('#login-password', PASSWORD);
  await page.click('#btn-submit-login');
  await expect(page.locator('#step-mfa')).toBeVisible();
  await page.fill('#mfa-code', await generateTotpCode(DEMO_TOTP_SECRET));
  await page.click('#form-mfa button[type="submit"]');
  await page.waitForURL('**/painel');

  await page.goto('/configuracoes');
  // setInputFiles não respeita inert: espera a página liberar, como um usuário faria
  await expect(page.locator('main.console-main')).not.toHaveAttribute('inert');
  const pngBuffer = Buffer.from(TINY_PNG_B64, 'base64');
  await page.setInputFiles('#cfg-logo', {
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: pngBuffer,
  });

  await expect(page.locator('#org-menu-btn img.org-logo-mini')).toBeVisible();
  await page.reload();
  await expect(page.locator('#org-menu-btn img.org-logo-mini')).toBeVisible();
  await expect(page.locator('#logo-preview img')).toBeVisible();

  // Validação server-side: rejeita tipo inválido e >100 KB
  const badType = await page.request.patch('/api/org/settings', {
    data: { logoDataUrl: 'data:text/html;base64,PGgxPk9pPC9oMT4=' },
  });
  expect(badType.status()).toBe(400);

  const tooBig = await page.request.patch('/api/org/settings', {
    data: { logoDataUrl: `data:image/png;base64,${'A'.repeat(150_000)}` },
  });
  expect(tooBig.status()).toBe(400);

  // Remover logo para restaurar estado limpo
  await page.click('#btn-remove-logo');
  await expect(page.locator('#org-menu-btn img.org-logo-mini')).toHaveCount(0);

  expect(guards.consoleErrors).toEqual([]);
  expect(guards.failedRequests).toEqual([]);
});

test('clean UX onda B2: painel, drawers, menus, filtros e planos', async ({ page }) => {
  const guards = attachGuards(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  await page.fill('#login-email', 'mariana@demo.moldra.app');
  await page.fill('#login-password', PASSWORD);
  await page.click('#btn-submit-login');
  await expect(page.locator('#step-mfa')).toBeVisible();
  await page.fill('#mfa-code', await generateTotpCode(DEMO_TOTP_SECRET));
  await page.click('#form-mfa button[type="submit"]');
  await page.waitForURL('**/painel');

  // Painel: título estático, saudação no subtítulo, 1 CTA + menu ⋯, sem ⓘ no header
  await expect(page.locator('h1')).toHaveText('Painel');
  await expect(page.locator('#greeting')).toContainText('Mariana');
  await expect(page.locator('.page-head .info-btn')).toHaveCount(0);
  await expect(page.locator('.page-actions a.btn-primary')).toHaveText('Convidar usuário');
  await page.click('.page-actions [data-more-trigger]');
  await expect(page.locator('.page-actions .dropdown-menu')).toBeVisible();
  await expect(page.locator('.page-actions .dropdown-menu')).toContainText('Criar aplicação');
  await page.keyboard.press('Escape');

  // Apenas 2 KPIs acionáveis (Sessões ativas, Usuários) + linha discreta com apps/SSO
  await expect(page.locator('.kpi-strip .kpi-tile')).toHaveCount(2);
  await expect(page.locator('.panel-meta-strip')).toContainText('aplicações');
  await expect(page.locator('.panel-meta-strip')).toContainText('logins SSO/mês');

  // Selo de score clicável abre drawer de pendências de segurança
  await page.click('#score-seal');
  await expect(page.locator('.drawer-panel')).toBeVisible();
  await expect(page.locator('#moldra-drawer-title')).toHaveText('Pendências de segurança');
  await page.click('[data-drawer-close]');
  await expect(page.locator('.drawer-panel')).toBeHidden();

  // Plano colapsado em 1 linha com drawer de medidores sob demanda
  await expect(page.locator('#plan-mau-summary')).toContainText('MAU');
  await page.click('#btn-plan-usage-drawer');
  await expect(page.locator('.drawer-panel')).toBeVisible();
  await expect(page.locator('.drawer-panel .meter')).toHaveCount(2);
  await page.click('[data-drawer-close]');

  // Usuários: busca única + combobox próprio (ui-select) + chip removível
  await page.goto('/usuarios');
  await expect(page.locator('main.console-main')).not.toHaveAttribute('inert');
  await page.locator('.filter-combo-wrap .ui-select-btn').click();
  await page.getByRole('option', { name: 'Administrador' }).click();
  await expect(page.locator('#f-active-chips')).toContainText('Papel: Administrador');
  await page.click('#f-active-chips [data-clear-role-chip="0"]');
  await expect(page.locator('#f-active-chips')).toBeEmpty();
  await expect(page.locator('.filter-combo-wrap .ui-select-text')).toHaveText('Todos os papéis');

  // Auditoria: 1 CTA CSV + JSON no menu ⋯ + filtros sob demanda com chips removíveis
  await page.goto('/auditoria');
  await expect(page.locator('main.console-main')).not.toHaveAttribute('inert');
  await expect(page.locator('#btn-export-csv')).toBeVisible();
  await page.click('.page-actions [data-more-trigger]');
  await expect(page.locator('#btn-export-json-audit')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.click('#btn-audit-filters');
  await expect(page.locator('#audit-filters-panel')).toBeVisible();
  await page
    .locator('#audit-filters-panel .filter-combo-wrap')
    .first()
    .locator('.ui-select-btn')
    .click();
  await page.getByRole('option', { name: 'Autenticação' }).click();
  await expect(page.locator('#audit-active-chips')).toContainText('Tipo: Autenticação');
  await page.click('#audit-active-chips [data-rm-chip="0"]');
  await expect(page.locator('#audit-active-chips')).toBeEmpty();

  // Planos: 1 CTA primário contextual no header + Pix no card Forma de pagamento + status só no ⓘ
  await page.goto('/planos');
  await expect(page.locator('main.console-main')).not.toHaveAttribute('inert');
  await expect(page.locator('.page-actions a.btn-primary')).toHaveCount(1);
  await expect(page.locator('.page-actions [data-more-menu]')).toHaveCount(0);
  await expect(page.locator('#btn-pay-pix-card')).toBeVisible();
  await expect(page.locator('#billing-mode-hint')).toHaveCount(0);
  await page.click('#btn-providers-info');
  await expect(page.locator('.popover-box.open')).toContainText('Stripe:');
  await page.keyboard.press('Escape');

  expect(guards.consoleErrors).toEqual([]);
  expect(guards.failedRequests).toEqual([]);
});
