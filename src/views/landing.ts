import { PLANS_CATALOG } from '../billing/plans';
import { escapeHtml, renderPageShell } from './layout';

export interface LandingAppItem {
  id: string;
  name: string;
  clientId: string;
  loginsMonth: number;
}

function renderDialApps(apps: LandingAppItem[]): string {
  const names =
    apps.length >= 3
      ? apps.slice(0, 3).map((a) => a.name)
      : ['Painel', 'Financeiro', 'Administração'];

  return names
    .map((name, idx) => {
      const allowed = idx < 2;
      return `<li>
        <span>${escapeHtml(name)}</span>
        <span class="tag ${allowed ? 'ok' : 'nao'}" data-i18n="${allowed ? 'tagAllowed' : 'tagDenied'}">
          ${
            allowed
              ? '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4"/></svg><span>Autorizado</span>'
              : '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg><span>Sem acesso</span>'
          }
        </span>
      </li>`;
    })
    .join('');
}

function renderPlanRows(): string {
  const ringClass = ['', ' meio', ' nucleo'];
  return PLANS_CATALOG.plans
    .map((p, idx) => {
      const href =
        p.id === 'gratis' ? '/cadastro' : `/checkout-stripe?plan=${encodeURIComponent(p.id)}`;
      const limitText =
        p.limits.mau && p.limits.apps
          ? `Até ${p.limits.mau.toLocaleString('pt-BR')} MAU · ${p.limits.apps} apps · auditoria ${p.limits.auditRetentionDays}d`
          : `MAU e apps ilimitados · auditoria ${p.limits.auditRetentionDays}d`;

      return `<article class="camada plano-linha${p.id === 'pro' ? ' destaque' : ''}">
        <span class="camada-anel${ringClass[idx] ?? ''}" aria-hidden="true"></span>
        <div class="plano-info">
          <div class="plano-topo">
            <h3>${escapeHtml(p.name)}</h3>
            ${p.id === 'pro' ? '<span class="tag revisao" data-i18n="planPopular">● Mais usado</span>' : ''}
          </div>
          <p>${escapeHtml(p.summary)}</p>
          <p class="plano-limite mono">${escapeHtml(limitText)}</p>
        </div>
        <div class="plano-acao">
          <div class="plano-preco"><strong>${escapeHtml(p.priceLabel)}</strong><span>${escapeHtml(p.period)}</span></div>
          <a class="plano-link" href="${href}" data-i18n="${p.id === 'gratis' ? 'planStart' : 'planChoose'}">${p.id === 'gratis' ? 'Começar →' : 'Assinar →'}</a>
        </div>
      </article>`;
    })
    .join('');
}

export function renderLandingPage(apps: LandingAppItem[], appUrl: string): string {
  const content = `<header class="topo">
  <a class="marca" href="/" aria-label="Moldra — início">
    <svg class="marca-anel" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17"/><circle cx="20" cy="20" r="10.5"/><circle class="ponto" cx="20" cy="20" r="3.2"/><path d="M20 3v6"/></svg>
    <span>Moldra</span>
  </a>
  <nav class="nav" aria-label="Seções">
    <a href="#acesso" data-i18n="navAccess">Acesso</a>
    <a href="#camadas" data-i18n="navLayers">Camadas</a>
    <a href="#planos" data-i18n="navPlans">Planos</a>
  </nav>
  <div class="topo-dir">
    <div class="lang-switch">
      <button type="button" class="lang-toggle" data-lang-toggle aria-haspopup="listbox" aria-expanded="false" aria-label="Idioma: Português">
        <img class="lang-flag" data-lang-flag src="/img/flags/br.svg" alt="" aria-hidden="true">
        <span data-lang-code>BR</span>
        <span class="lang-caret" aria-hidden="true"></span>
      </button>
      <div class="lang-menu" role="listbox" aria-label="Idioma" data-lang-menu hidden>
        <button type="button" class="lang-btn active" role="option" aria-selected="true" data-lang="pt"><img class="lang-flag" src="/img/flags/br.svg" alt="" aria-hidden="true"><span>Português</span><span class="lang-check" data-lang-check aria-hidden="true">✓</span></button>
        <button type="button" class="lang-btn" role="option" aria-selected="false" data-lang="en"><img class="lang-flag" src="/img/flags/us.svg" alt="" aria-hidden="true"><span>English</span></button>
        <button type="button" class="lang-btn" role="option" aria-selected="false" data-lang="es"><img class="lang-flag" src="/img/flags/es.svg" alt="" aria-hidden="true"><span>Español</span></button>
      </div>
    </div>
    <a class="entrar" href="/login" data-i18n="navEnter">Entrar</a>
  </div>
</header>

<main>
  <section class="hero" id="acesso">
    <div class="hero-texto">
      <p class="olho" data-i18n="heroEyebrow">IAM · SSO · MFA</p>
      <h1 data-i18n-html="heroTitle">Uma chave.<br>Todas as <em>portas.</em></h1>
      <p class="sub">
        <span data-i18n="heroSub">Login único para cada aplicação, com papel e registro em cada entrada.</span>
        <span class="pop-wrap">
          <button class="pop-btn" type="button" aria-expanded="false" aria-controls="pop-sso" aria-label="O que é login único">i</button>
          <span class="pop" id="pop-sso" role="note" hidden data-i18n="popSso">SSO: a pessoa entra uma vez e o Moldra confirma identidade, verificação e permissão antes de abrir cada aplicação. Sessões podem ser revogadas a qualquer momento.</span>
        </span>
      </p>
      <div class="acoes">
        <a class="cta" href="/cadastro"><span data-i18n="ctaPrimary">Configurar acesso</span> <span aria-hidden="true">→</span></a>
        <a class="secundario" href="#camadas" data-i18n="ctaSecondary">Ver papéis e auditoria</a>
      </div>
      <p class="estado-linha">
        <span class="selo"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4"/></svg><span data-i18n="statusBadge">Verificado</span></span>
        <span data-i18n="statusText">identidade, MFA e permissão antes de abrir.</span>
      </p>
    </div>

    <div class="disco-wrap">
      <div class="disco" id="disco" data-passo="0">
        <svg class="disco-svg" viewBox="0 0 800 800" aria-hidden="true">
          <circle class="anel anel-externo" cx="400" cy="400" r="388"/>
          <circle class="anel anel-tracos" cx="400" cy="400" r="362"/>
          <g class="rotor" id="rotor">
            <circle class="anel anel-rotor" cx="400" cy="400" r="322"/>
            <circle class="anel anel-dentes" cx="400" cy="400" r="300"/>
            <path class="marcador" d="M400 50 L412 76 L400 94 L388 76 Z"/>
            <circle class="rebite" cx="400" cy="112" r="7"/>
            <circle class="rebite" cx="688" cy="400" r="7"/>
            <circle class="rebite" cx="400" cy="688" r="7"/>
            <circle class="rebite" cx="112" cy="400" r="7"/>
          </g>
          <circle class="anel anel-ouro" cx="400" cy="400" r="262"/>
          <circle class="anel anel-interno" cx="400" cy="400" r="238"/>
          <path class="arco-progresso" id="arco" d="M400 138 A262 262 0 0 1 627 531" />
        </svg>

        <div class="centro" aria-live="polite">
          <article class="painel ativo" data-painel="0">
            <p class="painel-passo" data-i18n="step01Label">01 · Identidade</p>
            <h2 data-i18n="step01Title">Entrar uma vez</h2>
            <label class="campo"><span data-i18n="step01Field">E-mail de trabalho</span><input type="email" value="ana@empresa.exemplo" autocomplete="email" aria-label="E-mail de exemplo"></label>
            <button class="painel-btn" type="button" data-avancar data-i18n="step01Btn">Continuar com passkey</button>
            <p class="painel-nota"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 5v3l2 2"/></svg><span data-i18n="step01Note">Exemplo interativo · sessão única</span></p>
          </article>

          <article class="painel" data-painel="1" hidden>
            <p class="painel-passo" data-i18n="step02Label">02 · Verificação</p>
            <h2 data-i18n="step02Title">Confirmar quem entra</h2>
            <div class="codigo mono" aria-label="Código de verificação de seis dígitos"><span>4</span><span>8</span><span>2</span><i></i><span>9</span><span>1</span><span>7</span></div>
            <button class="painel-btn" type="button" data-avancar data-i18n="step02Btn">Confirmar código</button>
            <p class="painel-nota ok"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4"/></svg><span data-i18n="step02Note">Passkey reconhecida neste aparelho</span></p>
          </article>

          <article class="painel" data-painel="2" hidden>
            <p class="painel-passo" data-i18n="step03Label">03 · Aplicação</p>
            <h2 data-i18n="step03Title">Só o que o papel permite</h2>
            <ul class="apps">${renderDialApps(apps)}</ul>
            <p class="painel-nota" data-i18n-html="step03Note">Papel: <strong>Operação</strong> · sessão revogável · auditado</p>
          </article>
        </div>
      </div>

      <div class="orbita" role="group" aria-label="Sequência de acesso">
        <button class="passo ativo" type="button" data-ir="0" aria-pressed="true"><span class="passo-num">01</span> <span data-i18n="orbit01">Identidade</span></button>
        <button class="passo" type="button" data-ir="1" aria-pressed="false"><span class="passo-num">02</span> <span data-i18n="orbit02">Verificação</span></button>
        <button class="passo" type="button" data-ir="2" aria-pressed="false"><span class="passo-num">03</span> <span data-i18n="orbit03">Aplicação</span></button>
      </div>
    </div>

    <div class="hero-rodape" aria-label="Capacidades">
      <span><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="7" cy="7" r="3.4"/><path d="M2.5 17c.8-2.6 2.5-4 4.5-4s3.7 1.4 4.5 4M13 4.5a3.4 3.4 0 0 1 0 6"/></svg><span data-i18n="cap01">Papéis e permissões</span></span>
      <span><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="12" rx="6"/><circle cx="10" cy="10" r="2.4"/></svg><span data-i18n="cap02">Sessões revogáveis</span></span>
      <span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3h10v14H5zM8 7h4M8 10.5h4M8 14h2.5"/></svg><span data-i18n="cap03">Auditoria de cada entrada</span></span>
    </div>
  </section>

  <section class="camadas revela" id="camadas">
    <div class="camadas-cab">
      <p class="olho escuro" data-i18n="layersEyebrow">Camadas do anel</p>
      <h2 data-i18n-html="layersTitle">Cada volta do disco,<br>uma <em>trava</em> a mais.</h2>
    </div>
    <div class="camada-lista">
      <article class="camada">
        <span class="camada-anel" aria-hidden="true"></span>
        <div>
          <h3 data-i18n="layer1Title">Papéis</h3>
          <p data-i18n="layer1Desc">Permissão por função, não por pessoa solta.</p>
        </div>
        <span class="tag ok"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4"/></svg><span data-i18n="layer1Tag">Ativo</span></span>
      </article>
      <article class="camada">
        <span class="camada-anel meio" aria-hidden="true"></span>
        <div>
          <h3 data-i18n="layer2Title">Sessões</h3>
          <p data-i18n="layer2Desc">Aparelho, local e revogação em um gesto.</p>
        </div>
        <span class="tag ok"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4"/></svg><span data-i18n="layer2Tag">Sob controle</span></span>
      </article>
      <article class="camada">
        <span class="camada-anel nucleo" aria-hidden="true"></span>
        <div>
          <h3 data-i18n="layer3Title">Auditoria</h3>
          <p>
            <span data-i18n="layer3Desc">Quem entrou, onde e com qual papel.</span>
            <span class="pop-wrap">
              <button class="pop-btn claro" type="button" aria-expanded="false" aria-controls="pop-aud" aria-label="O que a auditoria registra">i</button>
              <span class="pop claro" id="pop-aud" role="note" hidden data-i18n="popAud">Entradas, recusas, troca de papel e revogação de sessão ficam registradas com ator, aplicação e horário, prontas para exportação em CSV ou JSON.</span>
            </span>
          </p>
        </div>
        <span class="tag revisao"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 5v3l2 2"/></svg><span data-i18n="layer3Tag">Registrado</span></span>
      </article>
    </div>
  </section>

  <section class="camadas planos-faixa revela" id="planos">
    <div class="camadas-cab">
      <p class="olho escuro" data-i18n="plansEyebrow">Planos</p>
      <h2 data-i18n-html="plansTitle">Um cofre por<br><em>etapa</em> da operação.</h2>
      <p class="planos-apoio" data-i18n="plansNote">Mensal em reais, no cartão ou Pix.</p>
    </div>
    <div class="camada-lista">
      ${renderPlanRows()}
    </div>
  </section>

  <section class="fecho revela" id="configurar">
    <svg class="fecho-anel" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="94"/><circle cx="100" cy="100" r="66"/><circle cx="100" cy="100" r="38"/><path d="M100 6v22"/></svg>
    <h2 data-i18n-html="closingTitle">Girar a chave<br>é <em>entrar.</em></h2>
    <p data-i18n="closingSub">Identidade, verificação e permissão em uma sequência só.</p>
    <a class="cta" href="/cadastro"><span data-i18n="ctaPrimary">Configurar acesso</span> <span aria-hidden="true">→</span></a>
  </section>
</main>

<footer class="rodape">
  <span data-i18n="footerLeft">Moldra — identidade e acesso</span>
  <span class="rodape-dir">
    <span data-i18n="footerRight">SSO · MFA · Passkeys · Auditoria</span>
    <span aria-hidden="true">·</span>
    <a href="/consentimento" data-i18n="footerOidc">Fluxo OIDC</a>
  </span>
</footer>`;

  return renderPageShell({
    title: 'Moldra — Uma chave. Todas as portas.',
    description:
      'Login único, MFA, passkeys, papéis e auditoria para todas as aplicações em Cloudflare Workers e D1.',
    canonicalUrl: `${appUrl}/`,
    ogImage: `${appUrl}/og.png`,
    bodyClass: 'landing-page',
    pageAttr: 'landing',
    extraStyles: ['/css/landing.css'],
    content,
    scripts: ['/js/landing.js'],
  });
}
