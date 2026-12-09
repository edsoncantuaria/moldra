import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const BASE_URL = 'http://127.0.0.1:8787';
const OUT_DIR = join(process.cwd(), 'docs/screenshots');
const FORBIDDEN = [
  { label: 'lorem ipsum', re: /lorem\s+ipsum/i },
  { label: 'undefined', re: /\bundefined\b/ },
  { label: 'NaN', re: /\bNaN\b/ },
  { label: '[object Object]', re: /\[object Object\]/ },
];
const DEMO_TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

async function generateTotp(secretBase32) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const cleaned = secretBase32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const ch of cleaned) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  const counter = Math.floor(Date.now() / 1000 / 30);
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setUint32(0, Math.floor(counter / 0x100000000), false);
  view.setUint32(4, counter >>> 0, false);
  const key = await crypto.subtle.importKey(
    'raw',
    new Uint8Array(bytes),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  );
  const hmac = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
  const offset = hmac[hmac.length - 1] & 0x0f;
  const bin =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(bin % 1_000_000).padStart(6, '0');
}

async function waitForHealth() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`${BASE_URL}/health`);
      if (res.ok) return;
    } catch {
      /* wait */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Servidor local não respondeu em /health.');
}

async function assertCleanText(page, name) {
  const text = await page.evaluate(() => document.body.innerText);
  for (const bad of FORBIDDEN) {
    if (bad.re.test(text)) {
      throw new Error(`Texto proibido "${bad.label}" detectado na captura "${name}".`);
    }
  }
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const server = spawn('npx', ['wrangler', 'dev', '--port', '8787'], {
    stdio: 'pipe',
    detached: true,
  });
  try {
    await waitForHealth();
    const browser = await chromium.launch();
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await ctx.newPage();

    const shoot = async (url, filename, waitSel) => {
      await page.goto(`${BASE_URL}${url}`, { waitUntil: 'networkidle' });
      if (waitSel) await page.waitForSelector(waitSel, { state: 'visible' });
      await page.waitForTimeout(300);
      await assertCleanText(page, filename);
      await page.screenshot({ path: join(OUT_DIR, filename) });
      process.stdout.write(`Screenshot: docs/screenshots/${filename}\n`);
    };

    await shoot('/', 'hero.png', 'h1');
    await shoot('/login', 'login.png', '#form-login');

    // Login real com TOTP
    await page.fill('#login-email', 'mariana@demo.cofre.app');
    await page.fill('#login-password', 'cofre-demo');
    await page.click('#btn-submit-login');
    await page.waitForSelector('#step-mfa', { state: 'visible' });
    await page.fill('#mfa-code', await generateTotp(DEMO_TOTP_SECRET));
    await page.click('#form-mfa button[type="submit"]');
    await page.waitForURL('**/painel');
    await page.waitForSelector('#kpi-apps', { state: 'visible' });
    await page.waitForTimeout(400);
    await assertCleanText(page, 'painel.png');
    await page.screenshot({ path: join(OUT_DIR, 'painel.png') });
    process.stdout.write('Screenshot: docs/screenshots/painel.png\n');

    await shoot('/consentimento', 'consentimento.png', '#consent-card');
    await shoot('/planos', 'planos.png', '#plans-grid');
    await shoot('/checkout-stripe?plan=empresarial', 'checkout-stripe.png', '#form-stripe');
    await shoot('/checkout-mp?plan=empresarial', 'checkout-mp.png', '#pix-qr');
    await shoot('/auditoria', 'auditoria.png', '#audit-tbody');

    // Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await shoot('/painel', 'mobile.png', '#kpi-apps');

    // OG 1280x640
    await page.setViewportSize({ width: 1280, height: 640 });
    await shoot('/', 'og.png', 'h1');

    await browser.close();
  } finally {
    if (server.pid) {
      try {
        process.kill(-server.pid, 'SIGKILL');
      } catch {
        server.kill('SIGKILL');
      }
    }
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
