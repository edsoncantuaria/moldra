import { describe, expect, it } from 'vitest';
import {
  evaluatePasswordStrength,
  hashPassword,
  isValidDomain,
  isValidEmail,
  isValidSlug,
  verifyPassword,
} from '../../src/auth';
import {
  buildOtpAuthUri,
  generateRecoveryCodes,
  generateTotpCode,
  generateTotpSecret,
  renderQrSvg,
  verifyTotpCode,
} from '../../src/iam/mfa';
import { finishPasskeyAuthentication } from '../../src/iam/passkeys';
import type { AppDb } from '../../src/db/client';
import type { AuthenticationResponseJSON } from '@simplewebauthn/server';

describe('Autenticação e senhas (PBKDF2-SHA256)', () => {
  it('gera hash PBKDF2-SHA256 e valida a senha correta', async () => {
    const hash = await hashPassword('SenhaForte#2026');
    expect(hash.startsWith('pbkdf2_sha256$100000$')).toBe(true);
    expect(await verifyPassword('SenhaForte#2026', hash)).toBe(true);
  });

  it('rejeita senha incorreta contra hash válido', async () => {
    const hash = await hashPassword('SenhaForte#2026');
    expect(await verifyPassword('SenhaErrada#2026', hash)).toBe(false);
  });

  it('rejeita hash malformado ou com iterações abaixo do mínimo', async () => {
    expect(await verifyPassword('qualquer', 'md5$1234')).toBe(false);
    expect(await verifyPassword('qualquer', 'pbkdf2_sha256$100$aa$bb')).toBe(false);
  });

  it('avalia força de senha em níveis 0, 1, 2 e 3', () => {
    expect(evaluatePasswordStrength('').score).toBe(0);
    expect(evaluatePasswordStrength('abc').score).toBe(1);
    expect(evaluatePasswordStrength('Abcdefgh').score).toBe(2);
    expect(evaluatePasswordStrength('MoldraSeguro2026!').score).toBe(3);
  });

  it('valida formatos de e-mail, slug e domínio', () => {
    expect(isValidEmail('mariana@demo.moldra.app')).toBe(true);
    expect(isValidEmail('invalido@')).toBe(false);
    expect(isValidSlug('torra-clara')).toBe(true);
    expect(isValidSlug('Torra Clara!')).toBe(false);
    expect(isValidDomain('demo.moldra.app')).toBe(true);
    expect(isValidDomain('localhost')).toBe(false);
  });
});

describe('MFA TOTP (RFC 6238) e códigos de recuperação', () => {
  it('gera código TOTP de 6 dígitos determinístico segundo o vetor RFC 6238', async () => {
    const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // ASCII "12345678901234567890"
    const code = await generateTotpCode(secret, 59_000);
    expect(code).toBe('287082');
  });

  it('verifica código TOTP válido na janela atual e rejeita código incorreto', async () => {
    const secret = generateTotpSecret();
    const now = 1_765_285_200_000;
    const code = await generateTotpCode(secret, now);
    expect(await verifyTotpCode(secret, code, now)).toBe(true);
    expect(await verifyTotpCode(secret, '000000', now)).toBe(false);
  });

  it('gera URI otpauth:// e QR Code em SVG sem dependência externa', () => {
    const secret = generateTotpSecret();
    const uri = buildOtpAuthUri('mariana@demo.moldra.app', secret);
    expect(uri).toContain('otpauth://totp/');
    expect(uri).toContain(`secret=${secret}`);
    const svg = renderQrSvg(uri, 160);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('</svg>');
  });

  it('gera 10 códigos de recuperação únicos com seus hashes SHA-256', async () => {
    const res = await generateRecoveryCodes(10);
    expect(res.plain).toHaveLength(10);
    expect(res.hashes).toHaveLength(10);
    expect(new Set(res.plain).size).toBe(10);
    expect(res.hashes[0]).toMatch(/^[a-f0-9]{64}$/);
  });

  it('rejeita autenticação WebAuthn com challenge ausente ou expirado no banco', async () => {
    const fakeDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [],
          }),
        }),
      }),
    } as unknown as AppDb;
    const res = await finishPasskeyAuthentication(
      fakeDb,
      'http://127.0.0.1:8787',
      'forged-challenge',
      { id: 'cred_1' } as unknown as AuthenticationResponseJSON,
    );
    expect(res.verified).toBe(false);
    expect(res.error).toContain('expirado ou inválido');
  });
});
