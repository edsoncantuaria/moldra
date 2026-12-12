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

test('login -> MFA -> painel sem animação bloqueante + invariantes visuais Neon', async ({
  page,
}) => {
  const guards = attachGuards(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');

  // Ícones oficiais inline Google e GitHub
  await expect(page.locator('#step-credentials svg.social-icon')).toHaveCount(2);

  // Botão primário: raio 9px (8-10px) e texto verde-cofre profundo #0F261C
  const btnStyle = await page.locator('#btn-submit-login').evaluate((el) => {
    const cs = window.getComputedStyle(el);
    return { radius: cs.borderRadius, color: cs.color };
  });
  expect(btnStyle.radius).toBe('9px');
  expect(btnStyle.color).toBe('rgb(15, 38, 28)');

  // Login -> MFA -> Painel sem overlay bloqueante do disco de 6 cliques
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

  // Painel: sem marca d'água nos KPIs, apenas no card-âncora de pontuação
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
