import { readFileSync } from 'node:fs';
import type { D1Database } from '@cloudflare/workers-types';
import { getPlatformProxy } from 'wrangler';
import app from '../../../src/index';
import type { Env } from '../../../src/types';

export interface TestApp {
  db: D1Database;
  env: Env;
  request: (path: string, init?: RequestInit, env?: Partial<Env>) => Promise<Response>;
  dispose: () => Promise<void>;
}

/** Worker completo sobre um D1 local em memória, com o schema real do projeto. */
export async function createTestApp(vars: Partial<Env> = {}): Promise<TestApp> {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({ persist: false });
  const db = proxy.env.DB;
  const statements = readFileSync('schema.sql', 'utf-8')
    .replace(/--.*$/gm, '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const statement of statements) await db.prepare(statement).run();

  const env: Env = { DB: db, ...vars };
  return {
    db,
    env,
    request: async (path, init, override) => app.request(path, init, { ...env, ...override }),
    dispose: () => proxy.dispose(),
  };
}

export async function registerOwner(
  testApp: TestApp,
  email = 'dona@empresa.test',
): Promise<string> {
  const res = await testApp.request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Dona da Conta',
      email,
      password: 'SenhaForte2026!',
      orgName: 'Empresa Teste',
      orgSlug: `empresa-${Math.random().toString(36).slice(2, 8)}`,
    }),
  });
  return (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

export async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}
