import { describe, expect, it } from 'vitest';
import {
  buildOpenIdConfiguration,
  getOidcSigningKey,
  parseRequestedScopes,
  signJwtEs256,
  verifyJwtEs256,
} from '../../src/iam/oidc';
import { canPerform, DEFAULT_ROLES, parsePermissionMatrix } from '../../src/iam/rbac';
import { filterAuditRows, serializeAuditCsv, type AuditRow } from '../../src/iam/auditoria';

describe('Provedor OIDC (ES256 e discovery)', () => {
  it('assina e valida JWT ES256 usando WebCrypto e rejeita token adulterado', async () => {
    const kp = await getOidcSigningKey();
    const now = Math.floor(Date.now() / 1000);
    const jwt = await signJwtEs256(
      { sub: 'usr_1', iss: 'https://moldra.local', aud: 'cli_quita', iat: now, exp: now + 300 },
      kp,
    );
    const claims = await verifyJwtEs256(jwt, kp.publicJwk);
    expect(claims?.sub).toBe('usr_1');

    const tampered = jwt.slice(0, -2) + (jwt.endsWith('AA') ? 'BB' : 'AA');
    expect(await verifyJwtEs256(tampered, kp.publicJwk)).toBeNull();
  });

  it('rejeita JWT expirado na verificação', async () => {
    const kp = await getOidcSigningKey();
    const past = Math.floor(Date.now() / 1000) - 60;
    const jwt = await signJwtEs256({ sub: 'usr_1', exp: past }, kp);
    expect(await verifyJwtEs256(jwt, kp.publicJwk)).toBeNull();
  });

  it('publica discovery OpenID Connect com endpoints padrão e ES256', () => {
    const cfg = buildOpenIdConfiguration('https://moldra.edsondev.com.br/');
    expect(cfg.issuer).toBe('https://moldra.edsondev.com.br');
    expect(cfg.authorization_endpoint).toBe('https://moldra.edsondev.com.br/authorize');
    expect(cfg.token_endpoint).toBe('https://moldra.edsondev.com.br/token');
    expect(cfg.jwks_uri).toBe('https://moldra.edsondev.com.br/jwks.json');
    expect(cfg.id_token_signing_alg_values_supported).toEqual(['ES256']);
  });

  it('filtra escopos solicitados mantendo apenas os permitidos no cliente', () => {
    const granted = parseRequestedScopes('openid email admin_secret', [
      'openid',
      'profile',
      'email',
    ]);
    expect(granted).toEqual(['openid', 'email']);
  });
});

describe('RBAC e Auditoria', () => {
  it('define 4 papéis base com Administrador protegido e Leitor somente leitura', () => {
    expect(DEFAULT_ROLES.map((r) => r.name)).toEqual([
      'Administrador',
      'Gerente',
      'Operador',
      'Leitor',
    ]);
    const admin = DEFAULT_ROLES.find((r) => r.name === 'Administrador');
    const leitor = DEFAULT_ROLES.find((r) => r.name === 'Leitor');
    expect(admin?.locked).toBe(true);
    expect(canPerform(admin!.permissions, 'Configurações', 'Excluir')).toBe(true);
    expect(canPerform(leitor!.permissions, 'Auditoria', 'Ver')).toBe(true);
    expect(canPerform(leitor!.permissions, 'Usuários', 'Excluir')).toBe(false);
  });

  it('faz parse seguro de matriz JSON inválida retornando tudo falso', () => {
    const matrix = parsePermissionMatrix('{invalido');
    expect(canPerform(matrix, 'Usuários', 'Ver')).toBe(false);
  });

  it('filtra eventos de auditoria sem acento e exporta CSV com BOM UTF-8', () => {
    const rows: AuditRow[] = [
      {
        id: 'a1',
        orgId: 'o1',
        actorName: 'João Pedro',
        actorEmail: 'joao@demo.moldra.app',
        type: 'aplicacao',
        action: 'Aplicação criada',
        target: 'Quita',
        ip: '127.0.0.1',
        severity: 'normal',
        createdAt: '2026-12-09T13:00:00.000Z',
      },
    ];
    expect(filterAuditRows(rows, { q: 'joao aplicacao' })).toHaveLength(1);
    expect(filterAuditRows(rows, { type: 'cobranca' })).toHaveLength(0);
    const csv = serializeAuditCsv(rows);
    expect(csv.startsWith('\uFEFFHora,Ator,Tipo')).toBe(true);
    expect(csv).toContain('"João Pedro"');
  });
});
