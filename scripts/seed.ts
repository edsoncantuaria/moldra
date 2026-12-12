import { execFileSync } from 'node:child_process';
import { writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { hashPassword, randomHex, sha256Hex } from '../src/auth';
import { generateTotpSecret } from '../src/iam/mfa';
import { DEFAULT_ROLES } from '../src/iam/rbac';

// Nenhuma credencial fica no repositório: vem do ambiente ou é sorteada e mostrada uma vez.
const password = process.env.SEED_PASSWORD || randomHex(9);
const totpSecret = process.env.SEED_TOTP_SECRET || generateTotpSecret();
const recoveryCode = `SEED-${randomHex(4).toUpperCase()}`;
const persistTo = process.env.SEED_PERSIST_TO;

function sqlStr(value: string | null): string {
  if (value === null) return 'NULL';
  return `'${value.replace(/'/g, "''")}'`;
}

async function main(): Promise<void> {
  if (process.env.APP_ENV === 'production') {
    process.stderr.write('Seed recusado em APP_ENV=production.\n');
    process.exit(1);
  }

  const now = new Date('2026-12-09T10:32:00-03:00').toISOString();
  const staleDate = new Date('2026-08-12T10:00:00-03:00').toISOString();
  const futureSession = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
  const futureInvite = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
  const passHash = await hashPassword(password);
  const recHash = await sha256Hex(recoveryCode);
  const demoClientSecretHash = await sha256Hex(randomHex(24));

  const statements: string[] = [
    'DELETE FROM payments;',
    'DELETE FROM webhook_events;',
    'DELETE FROM invoice_installments;',
    'DELETE FROM invoices;',
    'DELETE FROM audit_logs;',
    'DELETE FROM invitations;',
    'DELETE FROM oauth_refresh_tokens;',
    'DELETE FROM oauth_codes;',
    'DELETE FROM oauth_clients;',
    'DELETE FROM auth_tokens;',
    'DELETE FROM passkeys;',
    'DELETE FROM recovery_codes;',
    'DELETE FROM sessions;',
    'DELETE FROM memberships;',
    'DELETE FROM roles;',
    'DELETE FROM users;',
    'DELETE FROM organizations;',
    'DELETE FROM rate_limits;',
  ];

  const orgId = 'org_torra_clara';
  statements.push(
    `INSERT INTO organizations (id, name, slug, domain, plan_id, subscription_status, cancel_reason, next_billing_date, payment_method, login_methods_json, session_duration_days, session_idle_minutes, is_demo, created_at) VALUES (${sqlStr(orgId)}, 'Torra Clara Cafés', 'torra-clara', 'demo.moldra.app', 'pro', 'ativo', '', '09/01/2027', 'Visa •••• 4242', ${sqlStr(JSON.stringify({ password: true, magicLink: true, google: true, github: true }))}, 7, 30, 1, ${sqlStr(staleDate)});`,
  );

  const roleIds: Record<string, string> = {};
  for (const r of DEFAULT_ROLES) {
    const rid = `role_${r.key}_demo`;
    roleIds[r.name] = rid;
    statements.push(
      `INSERT INTO roles (id, org_id, name, description, locked, permissions_json, created_at) VALUES (${sqlStr(rid)}, ${sqlStr(orgId)}, ${sqlStr(r.name)}, ${sqlStr(r.description)}, ${r.locked ? 1 : 0}, ${sqlStr(JSON.stringify(r.permissions))}, ${sqlStr(staleDate)});`,
    );
  }

  const demoUsers = [
    {
      id: 'usr_mariana',
      name: 'Mariana Lopes',
      email: 'mariana@demo.moldra.app',
      role: 'Administrador',
      mfa: 1,
      secret: totpSecret,
    },
    {
      id: 'usr_rafael',
      name: 'Rafael Torres',
      email: 'rafael@demo.moldra.app',
      role: 'Gerente',
      mfa: 1,
      secret: totpSecret,
    },
    {
      id: 'usr_camila',
      name: 'Camila Duarte',
      email: 'camila@demo.moldra.app',
      role: 'Operador',
      mfa: 0,
      secret: null,
    },
    {
      id: 'usr_joao',
      name: 'João Pedro Almeida',
      email: 'joao@demo.moldra.app',
      role: 'Leitor',
      mfa: 1,
      secret: totpSecret,
    },
    {
      id: 'usr_beatriz',
      name: 'Beatriz Nogueira',
      email: 'beatriz@demo.moldra.app',
      role: 'Gerente',
      mfa: 1,
      secret: totpSecret,
    },
  ];

  for (const u of demoUsers) {
    statements.push(
      `INSERT INTO users (id, name, email, password_hash, mfa_enabled, mfa_secret, status, last_access_at, created_at) VALUES (${sqlStr(u.id)}, ${sqlStr(u.name)}, ${sqlStr(u.email)}, ${sqlStr(passHash)}, ${u.mfa}, ${sqlStr(u.secret)}, 'ativo', ${sqlStr(now)}, ${sqlStr(staleDate)});`,
    );
    statements.push(
      `INSERT INTO memberships (id, org_id, user_id, role_id, status, created_at) VALUES (${sqlStr(`mem_${u.id}`)}, ${sqlStr(orgId)}, ${sqlStr(u.id)}, ${sqlStr(roleIds[u.role] ?? 'role_leitor_demo')}, 'ativo', ${sqlStr(staleDate)});`,
    );
  }

  statements.push(
    `INSERT INTO recovery_codes (id, user_id, code_hash, created_at) VALUES ('rec_demo_1', 'usr_mariana', ${sqlStr(recHash)}, ${sqlStr(now)});`,
  );

  const demoInvites = [
    {
      id: 'inv_fernanda',
      name: 'Fernanda Alves',
      email: 'fernanda@demo.moldra.app',
      role: 'Gerente',
    },
    {
      id: 'inv_lucas',
      name: 'Lucas Mendes',
      email: 'lucas@demo.moldra.app',
      role: 'Operador',
    },
  ];
  for (const inv of demoInvites) {
    const th = await sha256Hex(randomHex(24));
    statements.push(
      `INSERT INTO invitations (id, org_id, name, email, role_id, token_hash, status, expires_at, created_at) VALUES (${sqlStr(inv.id)}, ${sqlStr(orgId)}, ${sqlStr(inv.name)}, ${sqlStr(inv.email)}, ${sqlStr(roleIds[inv.role] ?? 'role_operador_demo')}, ${sqlStr(th)}, 'pendente', ${sqlStr(futureInvite)}, ${sqlStr(now)});`,
    );
  }

  const demoApps = [
    {
      id: 'app_nulva',
      name: 'Nulva',
      desc: 'Gestão financeira e conciliação de parcelas.',
      cid: 'cli_nulva_9f3a2c8e',
      uri: 'https://nulva.demo.moldra.app/auth/callback',
      logins: 342,
      rot: now,
    },
    {
      id: 'app_dia20',
      name: 'Dia 20',
      desc: 'Fechamento recorrente e controle de vencimentos.',
      cid: 'cli_dia20_4d7b1e5a',
      uri: 'https://dia20.demo.moldra.app/auth/callback',
      logins: 218,
      rot: now,
    },
    {
      id: 'app_bancada',
      name: 'Bancada',
      desc: 'Ordem de serviço e acompanhamento técnico.',
      cid: 'cli_bancada_8c2e6f10',
      uri: 'https://bancada.demo.moldra.app/auth/callback',
      logins: 156,
      rot: now,
    },
    {
      id: 'app_zelo',
      name: 'Zelo',
      desc: 'Atendimento e histórico de chamados.',
      cid: 'cli_zelo_2a9d5b44',
      uri: 'https://zelo.demo.moldra.app/auth/callback',
      logins: 98,
      rot: now,
    },
    {
      id: 'app_bipra',
      name: 'Bipra',
      desc: 'Frente de caixa das lojas físicas.',
      cid: 'cli_bipra_7e1c3a99',
      uri: 'https://bipra.demo.moldra.app/auth/callback',
      logins: 401,
      rot: staleDate,
    },
  ];
  for (const a of demoApps) {
    statements.push(
      `INSERT INTO oauth_clients (id, org_id, name, description, client_id, client_secret_hash, redirect_uris_json, scopes_json, logins_month, last_login_at, secret_rotated_at, status, created_at) VALUES (${sqlStr(a.id)}, ${sqlStr(orgId)}, ${sqlStr(a.name)}, ${sqlStr(a.desc)}, ${sqlStr(a.cid)}, ${sqlStr(demoClientSecretHash)}, ${sqlStr(JSON.stringify([a.uri]))}, ${sqlStr(JSON.stringify(['openid', 'profile', 'email']))}, ${a.logins}, ${sqlStr(now)}, ${sqlStr(a.rot)}, 'ativo', ${sqlStr(staleDate)});`,
    );
  }

  const demoSessions = [
    {
      id: 'ses_demo_1',
      uid: 'usr_mariana',
      dev: 'iPhone 15',
      os: 'iOS',
      br: 'Safari',
      city: 'Rio de Janeiro',
      ip: '177.82.19.44',
    },
    {
      id: 'ses_demo_2',
      uid: 'usr_mariana',
      dev: 'MacBook Pro',
      os: 'macOS',
      br: 'Chrome',
      city: 'São Paulo',
      ip: '187.44.12.90',
    },
    {
      id: 'ses_demo_3',
      uid: 'usr_rafael',
      dev: 'Firefox no Windows',
      os: 'Windows',
      br: 'Firefox',
      city: 'Belo Horizonte',
      ip: '201.18.90.12',
    },
    {
      id: 'ses_demo_4',
      uid: 'usr_beatriz',
      dev: 'Linux Workstation',
      os: 'Linux',
      br: 'Chrome',
      city: 'Curitiba',
      ip: '191.52.88.14',
    },
  ];
  for (const s of demoSessions) {
    const th = await sha256Hex(`seed-token-${s.id}`);
    statements.push(
      `INSERT INTO sessions (id, user_id, org_id, token_hash, mfa_verified, device, os, browser, city, ip, last_activity_at, expires_at, created_at) VALUES (${sqlStr(s.id)}, ${sqlStr(s.uid)}, ${sqlStr(orgId)}, ${sqlStr(th)}, 1, ${sqlStr(s.dev)}, ${sqlStr(s.os)}, ${sqlStr(s.br)}, ${sqlStr(s.city)}, ${sqlStr(s.ip)}, ${sqlStr(now)}, ${sqlStr(futureSession)}, ${sqlStr(now)});`,
    );
  }

  const demoAudits: Array<[string, string, string, string, string, string, string]> = [
    [
      'aud_1',
      'Mariana Lopes',
      'autenticacao',
      'Login realizado',
      'Console Moldra (MFA)',
      '187.44.12.90',
      'normal',
    ],
    [
      'aud_2',
      'Mariana Lopes',
      'auditoria',
      'Exportação de CSV',
      'Log de auditoria (últimos 30 dias)',
      '187.44.12.90',
      'normal',
    ],
    [
      'aud_3',
      'Camila Duarte',
      'autenticacao',
      'Login com senha errada',
      '2 tentativas consecutivas',
      '189.104.33.17',
      'alerta',
    ],
    [
      'aud_4',
      'Rafael Torres',
      'aplicacao',
      'Chave girada (client_secret)',
      'Aplicação Bancada',
      '177.25.61.8',
      'normal',
    ],
    [
      'aud_5',
      'Mariana Lopes',
      'sessao',
      'Sessão revogada',
      'Safari em iPad (Curitiba)',
      '187.44.12.90',
      'normal',
    ],
    [
      'aud_6',
      'Mariana Lopes',
      'cobranca',
      'Pagamento aprovado (Stripe)',
      'Fatura #2026-11-001 (R$ 49,00)',
      '187.44.12.90',
      'normal',
    ],
    [
      'aud_7',
      'Rafael Torres',
      'aplicacao',
      'Aplicação criada',
      'Zelo (cli_zelo_2a9d5b44)',
      '177.25.61.8',
      'normal',
    ],
    [
      'aud_8',
      'Mariana Lopes',
      'usuario',
      'Convite enviado',
      'fernanda@demo.moldra.app (Gerente)',
      '187.44.12.90',
      'normal',
    ],
    [
      'aud_9',
      'Mariana Lopes',
      'usuario',
      'Papel alterado',
      'João Pedro Almeida → Leitor',
      '187.44.12.90',
      'normal',
    ],
    [
      'aud_10',
      'Beatriz Nogueira',
      'seguranca',
      'MFA ativado',
      'Aplicativo autenticador (TOTP)',
      '191.52.88.14',
      'normal',
    ],
    [
      'aud_11',
      'Rafael Torres',
      'seguranca',
      'Senha alterada',
      'Própria conta',
      '177.25.61.8',
      'normal',
    ],
    [
      'aud_12',
      'Mariana Lopes',
      'cobranca',
      'Plano alterado',
      'Grátis → Pro (R$ 49/mês)',
      '187.44.12.90',
      'normal',
    ],
  ];
  for (const [id, actor, type, action, target, ip, sev] of demoAudits) {
    statements.push(
      `INSERT INTO audit_logs (id, org_id, actor_name, type, action, target, ip, severity, created_at) VALUES (${sqlStr(id)}, ${sqlStr(orgId)}, ${sqlStr(actor)}, ${sqlStr(type)}, ${sqlStr(action)}, ${sqlStr(target)}, ${sqlStr(ip)}, ${sqlStr(sev)}, ${sqlStr(now)});`,
    );
  }

  const demoInvoices = [
    {
      id: 'inv_2026_11',
      code: '#2026-11-001',
      date: '09/11/2026',
      method: 'Stripe •••• 4242',
      prov: 'stripe',
    },
    {
      id: 'inv_2026_10',
      code: '#2026-10-001',
      date: '09/10/2026',
      method: 'Stripe •••• 4242',
      prov: 'stripe',
    },
    {
      id: 'inv_2026_09',
      code: '#2026-09-001',
      date: '09/09/2026',
      method: 'Stripe •••• 4242',
      prov: 'stripe',
    },
    {
      id: 'inv_2026_08',
      code: '#2026-08-001',
      date: '12/08/2026',
      method: 'Mercado Pago Pix',
      prov: 'mercadopago',
    },
  ];
  for (const inv of demoInvoices) {
    statements.push(
      `INSERT INTO invoices (id, org_id, code, plan_id, plan_name, provider, payment_mode, method_label, amount_cents, installments_count, status, due_date, paid_at, created_at) VALUES (${sqlStr(inv.id)}, ${sqlStr(orgId)}, ${sqlStr(inv.code)}, 'pro', 'Pro', ${sqlStr(inv.prov)}, 'avista', ${sqlStr(inv.method)}, 4900, 1, 'pago', ${sqlStr(inv.date)}, ${sqlStr(now)}, ${sqlStr(now)});`,
    );
  }

  const tmpSql = join(process.cwd(), '.seed-local.sql');
  writeFileSync(tmpSql, statements.join('\n') + '\n', 'utf-8');
  try {
    const args = ['wrangler', 'd1', 'execute', 'cofre-db', '--local', '--file', tmpSql];
    if (persistTo) args.push('--persist-to', persistTo);
    execFileSync('npx', args, { stdio: 'inherit' });
  } finally {
    unlinkSync(tmpSql);
  }
  process.stdout.write('Seed local concluído (Torra Clara Cafés, dados fictícios).\n');
  if (!process.env.SEED_PASSWORD) {
    process.stdout.write(
      `Acesso local: mariana@demo.moldra.app\nSenha: ${password}\nSegredo TOTP: ${totpSecret}\nCódigo de recuperação: ${recoveryCode}\n`,
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
