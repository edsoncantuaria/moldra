import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { startLocalApp } from './lib/local-app.mjs';

const FRAMES_DIR = join(process.cwd(), '.gif-frames');
const OUT_GIF = join(process.cwd(), 'docs/assets/preview.gif');

async function main() {
  mkdirSync(join(process.cwd(), 'docs/assets'), { recursive: true });
  rmSync(FRAMES_DIR, { recursive: true, force: true });
  mkdirSync(FRAMES_DIR, { recursive: true });

  const app = await startLocalApp();
  const BASE_URL = app.baseUrl;
  let frame = 0;
  try {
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
    await app.login(page);
    await page.waitForTimeout(350);
    await snap(3);

    // 3. Consentimento SSO
    await page.goto(`${BASE_URL}/consentimento`, { waitUntil: 'networkidle' });
    await snap(2);
    await page.click('#btn-allow');
    await page.waitForSelector('#consent-done', { state: 'visible' });
    await snap(2);

    // 4. Planos -> Checkout
    await page.goto(`${BASE_URL}/planos`, { waitUntil: 'networkidle' });
    await snap(2);
    await page.goto(`${BASE_URL}/checkout-stripe?plan=empresarial`, { waitUntil: 'networkidle' });
    await snap(2);
    await page.goto(`${BASE_URL}/checkout-mp?plan=empresarial`, { waitUntil: 'networkidle' });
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
    app.stop();
    rmSync(FRAMES_DIR, { recursive: true, force: true });
  }
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
