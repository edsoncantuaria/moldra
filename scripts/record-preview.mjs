import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const BASE_URL = 'http://127.0.0.1:8787';
const FRAMES_DIR = join(process.cwd(), '.gif-frames');
const OUT_GIF = join(process.cwd(), 'docs/assets/preview.gif');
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
      const r = await fetch(`${BASE_URL}/health`);
      if (r.ok) return;
    } catch {
      /* wait */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Servidor local não respondeu em /health.');
}

async function main() {
  mkdirSync(join(process.cwd(), 'docs/assets'), { recursive: true });
  rmSync(FRAMES_DIR, { recursive: true, force: true });
  mkdirSync(FRAMES_DIR, { recursive: true });

  const server = spawn('npx', ['wrangler', 'dev', '--port', '8787'], {
    stdio: 'pipe',
    detached: true,
  });
  let frame = 0;
  try {
    await waitForHealth();
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });

    const snap = async (repeat = 2) => {
      for (let i = 0; i < repeat; i += 1) {
        frame += 1;
        await page.screenshot({
          path: join(FRAMES_DIR, `frame_${String(frame).padStart(3, '0')}.png`),
        });
      }
    };

    // 1. Landing & cadastro
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await snap(3);
    await page.goto(`${BASE_URL}/cadastro`, { waitUntil: 'networkidle' });
    await snap(2);

    // 2. Login + MFA
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await page.fill('#login-email', 'mariana@demo.cofre.app');
    await page.fill('#login-password', 'cofre-demo');
    await snap(2);
    await page.click('#btn-submit-login');
    await page.waitForSelector('#step-mfa', { state: 'visible' });
    await page.fill('#mfa-code', await generateTotp(DEMO_TOTP_SECRET));
    await snap(2);
    await page.click('#form-mfa button[type="submit"]');
    await page.waitForURL('**/painel');
    await page.waitForTimeout(350);
    await snap(3);

    // 3. Consentimento SSO
    await page.goto(`${BASE_URL}/consentimento`, { waitUntil: 'networkidle' });
    await snap(2);
    await page.click('#btn-allow');
    await page.waitForSelector('#consent-done', { state: 'visible' });
    await snap(2);

    // 4. Planos -> Checkout Stripe teste -> Recibo
    await page.goto(`${BASE_URL}/planos`, { waitUntil: 'networkidle' });
    await snap(2);
    await page.goto(`${BASE_URL}/checkout-stripe?plan=empresarial`, { waitUntil: 'networkidle' });
    await page.click('#fill-ok');
    await snap(2);
    await page.click('#btn-pay-stripe');
    await page.waitForSelector('#stripe-success-card', { state: 'visible' });
    await snap(3);

    await browser.close();

    const palette = join(FRAMES_DIR, 'palette.png');
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-framerate',
        '2.5',
        '-i',
        join(FRAMES_DIR, 'frame_%03d.png'),
        '-vf',
        'scale=760:-1:flags=lanczos,palettegen=stats_mode=diff',
        palette,
      ],
      { stdio: 'pipe' },
    );
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-framerate',
        '2.5',
        '-i',
        join(FRAMES_DIR, 'frame_%03d.png'),
        '-i',
        palette,
        '-lavfi',
        'scale=760:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3',
        '-loop',
        '0',
        OUT_GIF,
      ],
      { stdio: 'pipe' },
    );

    const sizeKb = Math.round(statSync(OUT_GIF).size / 1024);
    process.stdout.write(`GIF gerado: docs/assets/preview.gif (${sizeKb} KB, ${frame} quadros)\n`);
  } finally {
    if (server.pid) {
      try {
        process.kill(-server.pid, 'SIGKILL');
      } catch {
        server.kill('SIGKILL');
      }
    }
    rmSync(FRAMES_DIR, { recursive: true, force: true });
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
