// Sobe o Worker local semeado, com provedores dublês, só para gerar as imagens do README.
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { generateTotpCode } from '../../src/iam/mfa';
import { APP_PORT, APP_URL, appVars, SEED_TOTP_SECRET } from '../../test/e2e/env';

const STATE = '.wrangler/shots';

async function waitForHealth() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`${APP_URL}/health`);
      if (res.ok) return;
    } catch {
      // servidor ainda subindo
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Servidor local não respondeu em /health.');
}

export async function startLocalApp() {
  const password = randomUUID();
  const env = {
    ...process.env,
    SEED_PASSWORD: password,
    SEED_TOTP_SECRET,
    SEED_PERSIST_TO: STATE,
  };
  rmSync(STATE, { recursive: true, force: true });
  execFileSync('npm', ['run', 'db:migrate:local', '--', '--persist-to', STATE], { stdio: 'pipe' });
  execFileSync('npm', ['run', 'seed'], { stdio: 'pipe', env });

  const vars = Object.entries(appVars).flatMap(([key, value]) => ['--var', `${key}:${value}`]);
  const children = [
    ['tsx', 'test/e2e/doubles/server.ts'],
    ['wrangler', 'dev', '--port', String(APP_PORT), '--persist-to', STATE, ...vars],
  ].map((args) => spawn('npx', args, { stdio: 'pipe', detached: true }));
  const stop = () => {
    for (const child of children) if (child.pid) process.kill(-child.pid, 'SIGKILL');
  };

  const login = async (page) => {
    await page.fill('#login-email', 'mariana@demo.moldra.app');
    await page.fill('#login-password', password);
    await page.click('#btn-submit-login');
    await page.waitForSelector('#step-mfa', { state: 'visible' });
    await page.fill('#mfa-code', await generateTotpCode(SEED_TOTP_SECRET));
    await page.click('#form-mfa button[type="submit"]');
    await page.waitForURL('**/painel');
  };

  try {
    await waitForHealth();
  } catch (err) {
    stop();
    throw err;
  }
  return { baseUrl: APP_URL, login, stop };
}
