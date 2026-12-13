import { PLANS_CATALOG } from '../billing/plans';
import { escapeHtml, renderPageShell } from './layout';

export interface LandingAppItem {
  id: string;
  name: string;
  clientId: string;
  loginsMonth: number;
}

type Feature = [title: string, desc: string, href: string];

const FEATURE_GROUPS: Array<{ title: string; items: Feature[] }> = [
  {
    title: 'Acesso',
    items: [
      ['Login e-mail/senha', 'PBKDF2-SHA256 via WebCrypto, força de senha e rate limit.', '/login'],
      ['Link mágico', 'Acesso sem senha por token de uso único (15 min).', '/login'],
      ['Google e GitHub', 'OAuth 2.0 real via env ou estado honesto não configurado.', '/login'],
      [
        'MFA TOTP + Passkeys',
        'RFC 6238 com QR SVG no servidor, 10 códigos e WebAuthn.',
        '/seguranca',
      ],
    ],
  },
  {
    title: 'Protocolo',
    items: [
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
    ],
  },
  {
    title: 'Governança',
    items: [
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
    ],
  },
  {
    title: 'Cobrança e plataforma',
    items: [
      [
        'Stripe + Mercado Pago',
        'Cartão à vista/parcelado/50%+50% e Pix via Mercado Pago.',
        '/planos',
      ],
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
    ],
  },
];

const ENDPOINTS: Array<[path: string, role: string]> = [
  ['/.well-known/openid-configuration', 'Descoberta'],
  ['/authorize', 'Consentimento e código de uso único'],
  ['/token', 'Troca do código por JWT ES256 e refresh'],
  ['/userinfo', 'Claims do usuário autorizado'],
  ['/jwks.json', 'Chaves públicas para validar os tokens'],
];

const STEPS: Array<[key: string, title: string, desc: string, href: string, cta: string]> = [
  [
    'stepSignup',
    'Cadastre',
    'Organização, usuários, convites e papéis (RBAC por matriz) já vêm modelados no D1.',
    '/cadastro',
    'Criar organização',
  ],
  [
    'stepSignin',
    'Entre',
    'Senha, link mágico, Google ou GitHub, com TOTP, passkeys e sessões HttpOnly revogáveis.',
    '/login',
    'Abrir o console',
  ],
  [
    'stepConnect',
    'Conecte',
    'Seus produtos pedem acesso por OAuth 2.0 / OIDC e o usuário vê uma tela de consentimento pronta.',
    '/consentimento',
    'Ver o consentimento',
  ],
];

function renderHeroNodes(apps: LandingAppItem[]): string {
  return apps
    .map((app, idx) => {
      const angle = Math.round(-90 + (360 / apps.length) * idx);
      return `<li class="orbit-slot" style="--a:${angle}deg;">
        <a href="/consentimento?app=${encodeURIComponent(app.id)}" class="orbit-app ${idx === 0 ? 'lit' : ''}" data-orbit-idx="${idx}">
          <span class="dot" aria-hidden="true"></span>
          <span>${escapeHtml(app.name)}</span>
          <span class="mono orbit-count">${app.loginsMonth}</span>
        </a>
      </li>`;
    })
    .join('');
}

function renderConnectedApps(apps: LandingAppItem[]): string {
  return apps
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
}

function renderSteps(): string {
  return STEPS.map(
    ([key, title, desc, href, cta], idx) =>
      `<li class="step" data-ring="${idx + 1}">
        <span class="step-index mono" aria-hidden="true">0${idx + 1}</span>
        <div>
          <h3 data-i18n="${key}">${escapeHtml(title)}</h3>
          <p class="muted">${escapeHtml(desc)}</p>
          <a class="step-link" href="${href}">${escapeHtml(cta)} →</a>
        </div>
      </li>`,
  ).join('');
}

function renderFeatureGroups(): string {
  return FEATURE_GROUPS.map(
    (group, idx) =>
      `<div class="feat-group reveal">
        <h3 class="feat-head"><span class="ring-mark ring-mark-${idx + 1}" aria-hidden="true"></span>${escapeHtml(group.title)}</h3>
        <ul class="feat-list">
          ${group.items
            .map(
              ([title, desc, href]) =>
                `<li><a href="${href}"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(desc)}</span></a></li>`,
            )
            .join('')}
        </ul>
      </div>`,
  ).join('');
}

function renderPlans(): string {
  return PLANS_CATALOG.plans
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
              ${p.features.map((f) => `<li><span aria-hidden="true" style="color:var(--ok);">✓</span><span>${escapeHtml(f)}</span></li>`).join('')}
            </ul>
          </div>
          <div class="mt-2">
            <a href="${p.id === 'gratis' ? '/cadastro' : `/checkout-stripe?plan=${encodeURIComponent(p.id)}`}" class="btn ${p.id === 'pro' ? 'btn-primary' : 'btn-outline'} btn-block">
              ${p.id === 'gratis' ? 'Começar no Grátis' : `Assinar plano ${escapeHtml(p.name)}`}
            </a>
          </div>
        </div>`,
    )
    .join('');
}

export function renderLandingPage(apps: LandingAppItem[], appUrl: string): string {
  const endpointsHtml = ENDPOINTS.map(
    ([path, role]) =>
      `<div class="endpoint"><dt class="mono">${escapeHtml(path)}</dt><dd>${escapeHtml(role)}</dd></div>`,
  ).join('');

  const content = `<header class="landing-header">
    <div class="landing-header-inner">
      <a class="brand-mark" href="/">
        <span class="dial-mini" data-dial-slot="28"></span>
        <span>Moldra</span>
      </a>
      <nav class="landing-nav" aria-label="Navegação principal">
        <a href="#como-funciona" data-i18n="navHow">Como funciona</a>
        <a href="#sso" data-i18n="navSso">Protocolo</a>
        <a href="#recursos" data-i18n="navFeatures">Recursos</a>
        <a href="#planos" data-i18n="navPlans">Planos</a>
        <a href="#faq" data-i18n="navFaq">Perguntas</a>
      </nav>
      <div class="flex items-center gap-2 wrap">
        <div class="lang-switch">
          <button type="button" class="lang-toggle" data-lang-toggle aria-haspopup="listbox" aria-expanded="false" aria-label="Idioma: Português"><img class="lang-flag" data-lang-flag src="/img/flags/br.svg" alt="" aria-hidden="true"><span data-lang-code>BR</span><span class="lang-caret" aria-hidden="true"></span></button>
          <div class="lang-menu" role="listbox" aria-label="Idioma" data-lang-menu hidden>
            <button type="button" class="lang-btn active" role="option" aria-selected="true" data-lang="pt"><img class="lang-flag" src="/img/flags/br.svg" alt="" aria-hidden="true"><span>Português</span><span class="lang-check" data-lang-check aria-hidden="true">✓</span></button>
            <button type="button" class="lang-btn" role="option" aria-selected="false" data-lang="en"><img class="lang-flag" src="/img/flags/us.svg" alt="" aria-hidden="true"><span>English</span></button>
            <button type="button" class="lang-btn" role="option" aria-selected="false" data-lang="es"><img class="lang-flag" src="/img/flags/es.svg" alt="" aria-hidden="true"><span>Español</span></button>
          </div>
        </div>
        <a class="btn btn-primary btn-sm" href="/login" data-i18n="navEnter">Entrar</a>
      </div>
    </div>
  </header>

  <main>
    <section class="hero-section">
      <div class="hero-stage">
        <div id="hero-dial" class="hero-rings dial-spinning" data-hero-dial-slot="1000"></div>
        <div class="hero-core">
          <span class="badge badge-atual" data-i18n="heroTag">Base para SaaS · IAM · SSO · Cobrança</span>
          <h1 data-i18n="heroTitle">Identidade e cobrança prontas. Você constrói o produto.</h1>
          <p class="hero-sub" data-i18n="heroSub">Moldra é a base para construir um SaaS: OAuth 2.0 / OIDC, RBAC, auditoria, passkeys, MFA e cobrança por Stripe e Mercado Pago, em Cloudflare Workers + D1.</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" href="/cadastro" data-i18n="heroCtaPrimary">Criar conta grátis</a>
            <a class="btn btn-outline btn-lg" href="/login" data-i18n="heroCtaSecondary">Abrir o console</a>
          </div>
          <a class="hero-link" href="/consentimento" data-i18n="heroSsoLink">Ver o fluxo de consentimento →</a>
        </div>
        <ul class="hero-nodes" id="hero-apps-ring" aria-label="Aplicações conectadas a esta instância">${renderHeroNodes(apps)}</ul>
      </div>
    </section>

    <section class="landing-section" id="como-funciona">
      <div class="ring-rule" aria-hidden="true"></div>
      <div class="container how-grid">
        <figure class="rings-figure reveal" aria-hidden="true">
          <svg viewBox="0 0 400 400">
            <circle class="rf-ring rf-3" cx="200" cy="200" r="190"/>
            <circle class="rf-ring rf-2" cx="200" cy="200" r="130"/>
            <circle class="rf-ring rf-1" cx="200" cy="200" r="70"/>
            <circle class="rf-core" cx="200" cy="200" r="14"/>
            <text x="200" y="128" text-anchor="middle" class="rf-num">01</text>
            <text x="200" y="68" text-anchor="middle" class="rf-num">02</text>
            <text x="200" y="8" text-anchor="middle" class="rf-num">03</text>
          </svg>
        </figure>
        <div>
          <h2 data-i18n="howTitle">Cadastre · Entre · Conecte</h2>
          <p class="lead" data-i18n="howSub">Três anéis, do núcleo para fora: o usuário cria a conta uma vez e entra em qualquer aplicação autorizada.</p>
          <ol class="steps">${renderSteps()}</ol>
        </div>
      </div>
    </section>

    <section class="landing-section" id="sso">
      <div class="ring-rule" aria-hidden="true"></div>
      <div class="container sso-grid">
        <div>
          <div class="page-head-title">
            <h2 data-i18n="ssoTitle">Um provedor OIDC, todos os seus apps</h2>
            <button type="button" class="info-btn" aria-label="Sobre o consentimento OIDC" aria-expanded="false"
              data-popover-title="Como o consentimento OIDC funciona"
              data-popover-body="Quando você abre um app conectado, ele redireciona para /authorize com client_id e escopos. O Moldra confirma sua sessão, exibe o consentimento e emite um código de uso único trocado em /token por JWT ES256.">i</button>
          </div>
          <p class="lead" data-i18n="ssoSub">Qualquer app OAuth 2.0 / OpenID Connect se conecta pelos endpoints padrão. As chaves são ES256 e o client_secret aparece uma única vez.</p>
          <dl class="endpoints">${endpointsHtml}</dl>
          <a href="/consentimento" class="btn btn-outline btn-sm mt-2">Abrir tela de consentimento →</a>
        </div>
        <div>
          <h3 class="apps-head" data-i18n="ssoApps">Aplicações conectadas a esta instância</h3>
          <div class="apps-list">${renderConnectedApps(apps)}</div>
        </div>
      </div>
    </section>

    <section class="landing-section" id="recursos">
      <div class="ring-rule" aria-hidden="true"></div>
      <div class="container">
        <div class="page-head">
          <div><h2 data-i18n="featTitle">O que vem dentro</h2><p class="lead" data-i18n="featSub">Escopo real implementado em Cloudflare Workers + D1, sem módulo fantasma.</p></div>
          <a href="/painel" class="btn btn-soft btn-sm">Abrir console</a>
        </div>
        <div class="feat-grid">${renderFeatureGroups()}</div>
      </div>
    </section>

    <section class="landing-section" id="planos">
      <div class="ring-rule" aria-hidden="true"></div>
      <div class="container">
        <div class="page-head">
          <div>
            <h2 data-i18n="plansTitle">Planos</h2>
            <p class="lead" data-i18n="plansNote">Preços mensais em reais, pagos no cartão ou Pix.</p>
          </div>
          <div class="flex gap-1 wrap">
            <a href="/checkout-stripe" class="btn btn-soft btn-sm">Pagar com Stripe (cartão)</a>
            <a href="/checkout-mp" class="btn btn-soft btn-sm">Pagar com Mercado Pago (Pix)</a>
          </div>
        </div>
        <div class="grid-12">${renderPlans()}</div>
      </div>
    </section>

    <section class="landing-section" id="faq">
      <div class="ring-rule" aria-hidden="true"></div>
      <div class="container" style="max-width:860px;">
        <h2 data-i18n="faqTitle" style="margin-bottom:1.1rem;">Perguntas diretas</h2>
        <div id="faq-list"></div>
      </div>
    </section>

    <section class="cta-final">
      <div class="cta-rings" aria-hidden="true"></div>
      <div class="container cta-body reveal">
        <h2 data-i18n="ctaFinalTitle">Comece pela base, construa o resto</h2>
        <p data-i18n="ctaFinalSub">Suba o Worker, abra o console, teste o consentimento OIDC e cobre assinaturas em cartão ou Pix.</p>
        <div class="flex gap-2 wrap" style="justify-content:center;">
          <a class="btn btn-primary btn-lg" href="/login" data-i18n="heroCtaSecondary">Abrir o console</a>
          <a class="btn btn-outline btn-lg" href="/cadastro">Criar conta</a>
        </div>
      </div>
    </section>
  </main>

  <footer class="landing-footer">
    <div class="container flex items-center justify-between wrap gap-2">
      <div><strong>Moldra</strong> — base de IAM/SSO e cobrança por Edson Cantuária · <a href="https://edsondev.com.br" target="_blank" rel="noopener noreferrer">edsondev.com.br</a></div>
      <div class="flex items-center gap-2 wrap">
        <span>Pagamentos por Stripe e Mercado Pago.</span>
        <a href="https://github.com/edsoncantuaria/edsoncantuaria/issues/11" target="_blank" rel="noopener noreferrer">Issue #11</a>
      </div>
    </div>
  </footer>`;

  return renderPageShell({
    title: 'Moldra — Base de IAM/SSO e cobrança para construir seu SaaS',
    canonicalUrl: `${appUrl}/`,
    pageAttr: 'landing',
    content,
    scripts: ['/js/landing.js'],
  });
}
