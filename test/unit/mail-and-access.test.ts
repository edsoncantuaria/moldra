import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { sendEmail } from '../../src/mail';
import type { SmtpSocket } from '../../src/mail/smtp';
import { createTestApp, registerOwner, type TestApp } from './helpers/app';

const EMAIL = 'dona@empresa.test';
const RESEND = { RESEND_API_KEY: 're_unit', EMAIL_FROM: 'Moldra <nao-responda@moldra.test>' };

let testApp: TestApp;

beforeAll(async () => {
  testApp = await createTestApp();
  await registerOwner(testApp, EMAIL);
});
afterAll(() => testApp.dispose());
afterEach(() => vi.unstubAllGlobals());

const post = (path: string, body: object, env = {}) =>
  testApp.request(path, { method: 'POST', body: JSON.stringify(body) }, env);

function fakeSmtp(replies: string[], sent: string[]): SmtpSocket {
  const encoder = new TextEncoder();
  let push: (line: string) => void = () => undefined;
  const next = () => {
    const reply = replies.shift();
    if (reply) push(`${reply}\r\n`);
  };
  return {
    readable: new ReadableStream<Uint8Array>({
      start(controller) {
        push = (line) => controller.enqueue(encoder.encode(line));
        next();
      },
    }),
    writable: new WritableStream<Uint8Array>({
      write(chunk) {
        sent.push(new TextDecoder().decode(chunk));
        next();
      },
    }),
    startTls() {
      throw new Error('não usado');
    },
    close: async () => undefined,
  };
}

describe('E-mail por SMTP', () => {
  const env = {
    SMTP_HOST: 'smtp.test',
    SMTP_SECURITY: 'none',
    SMTP_USER: 'u',
    SMTP_PASS: 'p',
    SMTP_FROM: 'Moldra <nao-responda@moldra.test>',
  };
  const message = { to: EMAIL, subject: 'Olá', text: 'corpo', html: '<p>corpo</p>' };

  it('autentica e entrega a mensagem', async () => {
    const sent: string[] = [];
    const replies = ['220 ok', '250 AUTH PLAIN', '235 ok', '250 ok', '250 ok', '354 go', '250 ok'];
    await sendEmail(env, message, async () => fakeSmtp(replies, sent));
    expect(sent.join('')).toContain('AUTH PLAIN');
    expect(sent.join('')).toContain(`RCPT TO:<${EMAIL}>`);
  });

  it('propaga a recusa do servidor', async () => {
    const replies = ['220 ok', '250 AUTH PLAIN', '535 credencial inválida'];
    await expect(sendEmail(env, message, async () => fakeSmtp(replies, []))).rejects.toThrow(
      /Falha ao enviar/,
    );
  });
});

describe('Recuperação de senha e link mágico', () => {
  const paths = ['/api/auth/recovery/request', '/api/auth/magic-link'];

  it('sem provedor de e-mail responde 503, para conta existente ou não', async () => {
    for (const path of paths) {
      for (const email of [EMAIL, 'ninguem@empresa.test']) {
        expect((await post(path, { email })).status).toBe(503);
      }
    }
  });

  it('nunca devolve token nem link ao navegador', async () => {
    let mail = '';
    vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
      mail = String(init?.body ?? '');
      return Response.json({ id: 'email_1' });
    });
    for (const path of paths) {
      const res = await post(path, { email: EMAIL }, RESEND);
      expect(await res.json()).toEqual({ ok: true });
      expect(mail).toContain('token=');
    }
  });

  it('falha do provedor vira erro, nunca ok', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }));
    const res = await post(paths[0] ?? '', { email: EMAIL }, RESEND);
    expect(res.status).toBe(502);
  });
});

describe('SSO e login social em produção', () => {
  it('não gera chave OIDC efêmera fora do desenvolvimento', async () => {
    expect((await testApp.request('/jwks.json')).status).toBe(503);
    const dev = await testApp.request('/jwks.json', {}, { APP_ENV: 'development' });
    expect(dev.status).toBe(200);
  });

  const google = { GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' };

  function stubGoogle(email: string, verified: boolean): void {
    vi.stubGlobal('fetch', async (url: string) =>
      url.includes('/token')
        ? Response.json({ access_token: 'at' })
        : Response.json({ email, email_verified: verified }),
    );
  }

  async function callback(state: string, sentState = state): Promise<Response> {
    return testApp.request(
      `/auth/social/google/callback?code=c&state=${sentState}`,
      { headers: { cookie: `moldra_oauth_state=${state}` } },
      google,
    );
  }

  it('entra só com state válido e e-mail verificado de conta existente', async () => {
    stubGoogle(EMAIL, true);
    expect((await callback('abc')).headers.get('location')).toBe('/painel');
    expect((await callback('abc', 'xyz')).headers.get('location')).toBe('/login?error=social');
    stubGoogle(EMAIL, false);
    expect((await callback('abc')).headers.get('location')).toBe('/login?error=social');
    stubGoogle('estranho@empresa.test', true);
    expect((await callback('abc')).headers.get('location')).toBe('/login?error=social');
  });
});
