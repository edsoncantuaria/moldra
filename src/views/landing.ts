import { PLANS_CATALOG } from '../billing/plans';
import { escapeHtml, renderPageShell } from './layout';

export interface LandingAppItem {
  id: string;
  name: string;
  clientId: string;
  loginsMonth: number;
}

const FEATURES: Array<[string, string, string]> = [
  ['Login e-mail/senha', 'PBKDF2-SHA256 via WebCrypto, força de senha e rate limit.', '/login'],
  ['Link mágico', 'Acesso sem senha por token de uso único (15 min).', '/login'],
  ['Google e GitHub', 'OAuth 2.0 real via env ou estado honesto não configurado.', '/login'],
  ['MFA TOTP + Passkeys', 'RFC 6238 com QR SVG no servidor, 10 códigos e WebAuthn.', '/seguranca'],
  [
    'SSO OAuth 2.0 / OIDC',
    'Endpoints /authorize, /token, /userinfo e /jwks.json (ES256).',
    '/consentimento',
  ],
  [
    'Aplicações e rotação',
    'client_secret exibido uma vez (hash no D1) e rotação auditada.',
    '/apps',
  ],
  [
    'RBAC por matriz',
    '4 papéis base + funções personalizadas com checagem no servidor.',
    '/papeis',
  ],
  [
    'Convites e usuários',
    'Convite por token com papel definido, bloqueio e redefinição.',
    '/usuarios',
  ],
  ['Sessões ativas', 'Token opaco em cookie HttpOnly e revogação imediata.', '/sessoes'],
  [
    'Auditoria com CSV/JSON',
    'Trilha persistida no D1 com filtros e exportação real.',
    '/auditoria',
  ],
  [
    'Recuperação de senha',
    'Fluxo real em 4 etapas com token de uso único e expiração.',
    '/recuperacao',
  ],
  ['Stripe + Mercado Pago', 'Cartão à vista/parcelado/50%+50% e Pix em modo sandbox.', '/planos'],
  [
    'Cloudflare Workers + D1',
    'Execução na borda com Drizzle ORM e migrations versionadas.',
    '/configuracoes',
  ],
  [
    'Testes e CI completo',
    'Vitest, Playwright e2e, lint, typecheck e wrangler dry-run.',
    '/painel',
  ],
];

export function renderLandingPage(apps: LandingAppItem[], appUrl: string): string {
  const orbitHtml = apps
    .map(
      (app, idx) =>
        `<a href="/consentimento?app=${encodeURIComponent(app.id)}" class="orbit-app ${idx === 0 ? 'lit' : ''}" data-orbit-idx="${idx}">
          <span class="dot" aria-hidden="true"></span>
          <span>${escapeHtml(app.name)}</span>
          <span class="mono" style="font-size:0.72rem;opacity:0.75;">${app.loginsMonth}</span>
        </a>`,
    )
    .join('');

  const hubAppsHtml = apps
    .map(
      (app) =>
        `<a href="/consentimento?app=${encodeURIComponent(app.id)}" class="todo-item">
          <div>
            <strong>${escapeHtml(app.name)}</strong>
            <div class="mono muted" style="font-size:0.76rem;">${escapeHtml(app.clientId)}</div>
          </div>
          <span class="badge badge-ativo">✓ ${app.loginsMonth}/mês</span>
        </a>`,
    )
    .join('');

  const featuresHtml = FEATURES.map(
    ([title, desc, href]) =>
      `<a href="${href}" class="col-4 card" style="display:block;">
        <h3 style="font-size:1.02rem;margin-bottom:0.35rem;">${escapeHtml(title)}</h3>
        <p class="muted" style="font-size:0.86rem;">${escapeHtml(desc)}</p>
      </a>`,
  ).join('');

  const plansHtml = PLANS_CATALOG.plans
    .map(
      (p) =>
        `<div class="col-4 card plan-card ${p.id === 'pro' ? 'current' : ''}">
          <div>
            <div class="flex items-center justify-between">
              <h3>${escapeHtml(p.name)}</h3>
              ${p.id === 'pro' ? '<span class="badge badge-atual">● Mais usado</span>' : ''}
            </div>
            <div class="mt-1">
              <span class="plan-price">${escapeHtml(p.priceLabel)}</span>
              <span class="muted">${escapeHtml(p.period)}</span>
            </div>
            <p class="muted mt-1" style="font-size:0.86rem;">${escapeHtml(p.summary)}</p>
            <ul class="plan-features">
              ${p.features.map((f) => `<li><span aria-hidden="true" style="color:var(--latao);">✓</span><span>${escapeHtml(f)}</span></li>`).join('')}
            </ul>
          </div>
          <div class="mt-2">
            <a href="${p.id === 'gratis' ? '/cadastro' : `/checkout-stripe?plan=${encodeURIComponent(p.id)}`}" class="btn ${p.id === 'pro' ? 'btn-primary' : 'btn-outline'} btn-block">
              ${p.id === 'gratis' ? 'Começar no Grátis' : `Testar plano ${escapeHtml(p.name)}`}
            </a>
          </div>
        </div>`,
    )
    .join('');

  const content = `<header class="landing-header">
    <div class="landing-header-inner">
      <a class="brand-mark" href="/">
        <span class="dial-mini" data-dial-slot="28"></span>
        <span>Cofre</span>
      </a>
      <nav class="landing-nav" aria-label="Navegação principal">
        <a href="#como-funciona" data-i18n="navHow">Como funciona</a>
        <a href="#sso" data-i18n="navSso">SSO</a>
        <a href="#recursos" data-i18n="navFeatures">Recursos</a>
        <a href="#planos" data-i18n="navPlans">Planos</a>
        <a href="#faq" data-i18n="navFaq">Perguntas</a>
      </nav>
      <div class="flex items-center gap-2 wrap">
        <div class="lang-switch" role="group" aria-label="Idioma">
          <button type="button" class="lang-btn active" data-lang="pt">PT</button>
          <button type="button" class="lang-btn" data-lang="en">EN</button>
          <button type="button" class="lang-btn" data-lang="es">ES</button>
        </div>
        <button type="button" class="btn btn-soft btn-sm" data-theme-toggle aria-pressed="false">
          <span aria-hidden="true">◐</span>
          <span data-theme-label>Escuro</span>
        </button>
        <a class="btn btn-primary btn-sm" href="/login" data-i18n="navEnter">Entrar</a>
      </div>
    </div>
  </header>

  <main>
    <section class="hero-section">
      <div class="container hero-grid">
        <div>
          <span class="badge badge-atual" style="margin-bottom:0.9rem;">IAM · Single Sign-On · Cloudflare Workers + D1</span>
          <h1 data-i18n="heroTitle">Um login para todos os seus apps</h1>
          <p class="hero-sub" data-i18n="heroSub">Cofre centraliza autenticação, SSO OIDC, papéis, auditoria e cobrança em Cloudflare Workers e D1 — feito para servir todos os seus produtos com uma única conta.</p>
          <div class="flex items-center gap-2 wrap mt-3">
            <a class="btn btn-primary btn-lg" href="/cadastro" data-i18n="heroCtaPrimary">Criar conta grátis</a>
            <a class="btn btn-soft btn-lg" href="/login" style="background:rgba(244,241,232,0.12);color:#F4F1E8;" data-i18n="heroCtaSecondary">Entrar no console</a>
          </div>
          <p style="margin-top:1.1rem;font-size:0.84rem;color:#B6C2B5;">
            <span data-i18n="heroDemoLead">Ambiente pronto com seed de demonstração da</span> <strong style="color:#F4F1E8;">Torra Clara Cafés</strong>.
            <a href="/consentimento" style="color:var(--latao-claro);text-decoration:underline;white-space:nowrap;" data-i18n="heroSsoLink">Testar o consentimento SSO →</a>
          </p>
        </div>
        <div class="hero-orbit" aria-label="Disco do cofre conectado às aplicações">
          <div id="hero-dial" class="dial-spinning" data-hero-dial-slot="172"></div>
          <div style="font-size:0.84rem;color:#CBD5C8;text-align:center;" data-i18n="heroDialCaption">
            Uma sessão verificada autoriza cada aplicação em sequência
          </div>
          <div class="hero-apps-ring" id="hero-apps-ring">${orbitHtml}</div>
        </div>
      </div>
    </section>

    <section class="landing-section" id="como-funciona">
      <div class="container">
        <div class="page-head">
          <div>
            <h2 data-i18n="howTitle">Cadastre · Entre · Conecte</h2>
            <p class="lead" data-i18n="howSub">Três verbos, zero rodeio: o usuário cria a conta uma vez e entra em qualquer aplicação autorizada.</p>
          </div>
        </div>
        <div class="grid-12 stagger">
          <div class="col-4 card">
            <div class="flex items-center justify-between mb-1"><h3>1. Cadastre</h3><span class="badge badge-ativo">✓ Organização</span></div>
            <p class="muted" style="font-size:0.88rem;margin-bottom:0.9rem;">Crie a organização, convide a equipe e defina papéis sem repetir cadastro por sistema.</p>
            <div class="frame-preview">
              <div class="frame-bar"><span>Cofre · Usuários</span><span class="mono">torra-clara</span></div>
              <div class="frame-body" style="font-size:0.8rem;display:flex;flex-direction:column;gap:0.45rem;">
                <div class="flex items-center justify-between"><span><strong>Mariana Lopes</strong> · Administrador</span><span class="badge badge-ativo">✓ Ativo</span></div>
                <div class="flex items-center justify-between"><span><strong>Rafael Torres</strong> · Gerente</span><span class="badge badge-ativo">✓ Ativo</span></div>
                <div class="flex items-center justify-between"><span><strong>Fernanda Alves</strong> · Convite</span><span class="badge badge-pendente">○ Pendente</span></div>
              </div>
            </div>
          </div>
          <div class="col-4 card">
            <div class="flex items-center justify-between mb-1"><h3>2. Entre</h3><span class="badge badge-ativo">✓ MFA + Passkey</span></div>
            <p class="muted" style="font-size:0.88rem;margin-bottom:0.9rem;">Senha, link mágico, Google ou GitHub protegidos por TOTP, passkeys e sessões controladas.</p>
            <div class="frame-preview">
              <div class="frame-bar"><span>Cofre · Verificação</span><span class="mono">TOTP</span></div>
              <div class="frame-body" style="font-size:0.8rem;display:flex;flex-direction:column;gap:0.5rem;">
                <div class="muted">Sessão HttpOnly + RFC 6238</div>
                <div style="padding:0.45rem 0.65rem;border-radius:8px;background:var(--surface-soft);border:1px solid var(--linha);text-align:center;" class="mono">• • • • • •</div>
                <div class="flex items-center justify-between"><span class="muted">Revogação imediata</span><span class="badge badge-atual">● Esta sessão</span></div>
              </div>
            </div>
          </div>
          <div class="col-4 card">
            <div class="flex items-center justify-between mb-1"><h3>3. Conecte</h3><span class="badge badge-ativo">✓ OIDC</span></div>
            <p class="muted" style="font-size:0.88rem;margin-bottom:0.9rem;">Cada app pede só os escopos necessários em uma tela clara de consentimento.</p>
            <div class="frame-preview">
              <div class="frame-bar"><span>Cofre · Consentimento</span><span class="mono">Quita</span></div>
              <div class="frame-body" style="font-size:0.8rem;display:flex;flex-direction:column;gap:0.55rem;">
                <div><strong>Quita</strong> solicita acesso à sua conta</div>
                <div class="scope-list"><span class="scope-tag">openid</span><span class="scope-tag">profile</span><span class="scope-tag">email</span></div>
                <div class="flex gap-1"><a href="/consentimento" class="btn btn-primary btn-sm">Permitir</a><a href="/apps" class="btn btn-soft btn-sm">Ver apps</a></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="landing-section alt" id="sso">
      <div class="container">
        <div class="page-head">
          <div class="page-head-title">
            <h2>Um login, todos os apps</h2>
            <button type="button" class="info-btn" aria-label="Sobre o consentimento OIDC" aria-expanded="false"
              data-popover-title="Como o consentimento OIDC funciona"
              data-popover-body="Quando você abre um app conectado, ele redireciona para /authorize com client_id e escopos. O Cofre confirma sua sessão, exibe o consentimento e emite um código de uso único trocado em /token por JWT ES256.">i</button>
          </div>
          <a href="/consentimento" class="btn btn-outline btn-sm">Abrir tela de consentimento →</a>
        </div>
        <div class="hub-diagram">
          <div class="card">
            <h3 style="margin-bottom:0.65rem;">Identidade única</h3>
            <p class="muted" style="font-size:0.88rem;margin-bottom:0.85rem;">Sua conta carrega papel, MFA, política de sessão e assinatura da organização.</p>
            <div class="card-soft" style="font-size:0.84rem;">
              <strong>Torra Clara Cafés (demo)</strong><br>
              <span class="mono muted">/.well-known/openid-configuration</span>
              <div class="flex gap-1 wrap mt-1"><span class="badge badge-ativo">✓ ES256</span><span class="badge badge-atual">● OIDC</span></div>
            </div>
          </div>
          <div class="flex items-center justify-between" style="flex-direction:column;gap:0.6rem;text-align:center;">
            <div data-dial-slot="78"></div>
            <span class="mono" style="font-size:0.78rem;color:var(--muted);">OAuth 2.0 / OIDC</span>
          </div>
          <div class="card">
            <h3 style="margin-bottom:0.65rem;">Aplicações conectadas (demo)</h3>
            <div style="display:flex;flex-direction:column;gap:0.5rem;">${hubAppsHtml}</div>
          </div>
        </div>
      </div>
    </section>

    <section class="landing-section" id="recursos">
      <div class="container">
        <div class="page-head">
          <div><h2>O que vem dentro</h2><p class="lead">Escopo real implementado em Cloudflare Workers + D1, sem módulo fantasma.</p></div>
          <a href="/painel" class="btn btn-soft btn-sm">Abrir console</a>
        </div>
        <div class="grid-12">${featuresHtml}</div>
      </div>
    </section>

    <section class="landing-section alt" id="planos">
      <div class="container">
        <div class="page-head">
          <div>
            <div class="flex items-center gap-2 wrap">
              <h2 data-i18n="plansTitle">Planos de demonstração</h2>
              <span class="badge badge-pendente">○ Valores de demonstração, a confirmar</span>
            </div>
            <p class="lead" data-i18n="plansNote">${escapeHtml(PLANS_CATALOG.demoNotice)}</p>
          </div>
          <div class="flex gap-1 wrap">
            <a href="/checkout-stripe" class="btn btn-soft btn-sm">Testar Stripe (cartão)</a>
            <a href="/checkout-mp" class="btn btn-soft btn-sm">Testar Mercado Pago (Pix)</a>
          </div>
        </div>
        <div class="grid-12">${plansHtml}</div>
      </div>
    </section>

    <section class="landing-section" id="faq">
      <div class="container" style="max-width:860px;">
        <h2 data-i18n="faqTitle" style="margin-bottom:1.1rem;">Perguntas diretas</h2>
        <div id="faq-list"></div>
      </div>
    </section>

    <section class="landing-section alt" style="border-bottom:0;">
      <div class="container">
        <div class="card" style="background:var(--verde-cofre);color:#F4F1E8;border-color:var(--verde-profundo);padding:2rem;">
          <div class="flex items-center justify-between wrap gap-3">
            <div>
              <h2 style="color:#F4F1E8;" data-i18n="ctaFinalTitle">Abra o cofre em modo demonstração</h2>
              <p style="color:#CBD5C8;margin-top:0.45rem;max-width:56ch;" data-i18n="ctaFinalSub">Explore o console da organização, teste o consentimento SSO e valide cobranças sandbox em cartão ou Pix.</p>
            </div>
            <div class="flex gap-2 wrap">
              <a class="btn btn-primary btn-lg" href="/login">Entrar no console</a>
              <a class="btn btn-soft btn-lg" href="/cadastro" style="background:rgba(244,241,232,0.12);color:#F4F1E8;">Criar conta</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>

  <footer class="landing-footer">
    <div class="container flex items-center justify-between wrap gap-2">
      <div><strong>Cofre</strong> — IAM com SSO por Edson Cantuária · <a href="https://edsondev.com.br" target="_blank" rel="noopener noreferrer">edsondev.com.br</a></div>
      <div class="flex items-center gap-2 wrap">
        <span>Cobrança apenas em modo teste/sandbox.</span>
        <a href="https://github.com/edsoncantuaria/edsoncantuaria/issues/11" target="_blank" rel="noopener noreferrer">Issue #11</a>
      </div>
    </div>
  </footer>`;

  return renderPageShell({
    title: 'Cofre — Um login para todos os seus apps',
    canonicalUrl: `${appUrl}/`,
    pageAttr: 'landing',
    content,
    scripts: ['/js/landing.js'],
  });
}
