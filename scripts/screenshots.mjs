import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { startLocalApp } from './lib/local-app.mjs';

const OUT_DIR = join(process.cwd(), 'docs/screenshots');
const FORBIDDEN = [
  { label: 'lorem ipsum', re: /lorem\s+ipsum/i },
  { label: 'undefined', re: /\bundefined\b/ },
  { label: 'NaN', re: /\bNaN\b/ },
  { label: '[object Object]', re: /\[object Object\]/ },
];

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
  const app = await startLocalApp();
  const BASE_URL = app.baseUrl;
  try {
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

    await app.login(page);
    await page.waitForSelector('#kpi-apps', { state: 'visible' });
    await page.waitForTimeout(400);
    await assertCleanText(page, 'painel.png');
    await page.screenshot({ path: join(OUT_DIR, 'painel.png') });
    process.stdout.write('Screenshot: docs/screenshots/painel.png\n');

    await shoot('/consentimento', 'consentimento.png', '#consent-card');
    await shoot('/planos', 'planos.png', '#plans-grid');
    await shoot('/checkout-stripe?plan=empresarial', 'checkout-stripe.png', '#form-stripe');
    await shoot('/checkout-mp?plan=empresarial', 'checkout-mp.png', '#btn-gen-pix');
    await shoot('/auditoria', 'auditoria.png', '#audit-tbody');

    // Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await shoot('/painel', 'mobile.png', '#kpi-apps');

    // OG 1280x640
    await page.setViewportSize({ width: 1280, height: 640 });
    await shoot('/', 'og.png', 'h1');

    await browser.close();
  } finally {
    app.stop();
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
