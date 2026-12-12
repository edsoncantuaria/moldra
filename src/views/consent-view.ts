import { escapeHtml, renderAuthTopbar, renderPageShell } from './layout';

export interface ConsentViewData {
  app: {
    id: string;
    name: string;
    description: string;
    clientId: string;
    redirectUri: string;
    scopes: string[];
  };
  allApps: Array<{ id: string; name: string; clientId: string }>;
  orgName: string;
  user: { name: string; email: string } | null;
  state: string;
  nonce: string;
}

function getAppMonogram(name: string): string {
  const map: Record<string, string> = {
    Nulva: 'N',
    'Dia 20': '20',
    Bancada: 'B',
    Zelo: 'Z',
    Bipra: 'Bi',
  };
  return map[name.trim()] ?? name.trim().slice(0, 2).toUpperCase();
}

export function renderConsentimentoPage(data: ConsentViewData): string {
  const scopesHtml = data.app.scopes
    .map((s) => `<span class="scope-tag">${escapeHtml(s)}</span>`)
    .join('');

  const quickAppsHtml = data.allApps
    .map(
      (a) =>
        `<a href="/consentimento?app=${encodeURIComponent(a.id)}" class="filter-chip ${a.id === data.app.id ? 'active' : ''}">${escapeHtml(a.name)}</a>`,
    )
    .join('');

  const userBox = data.user
    ? `<div class="card-soft mt-2 flex items-center justify-between wrap gap-2">
        <div>
          <div style="font-size:0.78rem;color:var(--muted);">Entrando como</div>
          <strong>${escapeHtml(data.user.name)}</strong>
          <div class="mono muted" style="font-size:0.8rem;">${escapeHtml(data.user.email)}</div>
        </div>
        <a href="/login" class="btn btn-soft btn-sm">Trocar de conta</a>
      </div>`
    : `<div class="demo-hint mt-2">
        Você ainda não está autenticado. <a href="/login?next=${encodeURIComponent(`/consentimento?app=${data.app.id}`)}" style="text-decoration:underline;font-weight:600;">Entre no Moldra</a> para autorizar esta aplicação.
      </div>`;

  const content = `${renderAuthTopbar('/painel', 'Painel')}
  <main class="auth-center">
    <div class="auth-stack">
      <section class="auth-card" id="consent-card"
        data-client-id="${escapeHtml(data.app.clientId)}"
        data-redirect-uri="${escapeHtml(data.app.redirectUri)}"
        data-scope="${escapeHtml(data.app.scopes.join(' '))}"
        data-state="${escapeHtml(data.state)}"
        data-nonce="${escapeHtml(data.nonce)}"
        data-app-name="${escapeHtml(data.app.name)}">
        <div class="flex items-center justify-between mb-1">
          <span class="badge badge-atual">● Single Sign-On (OIDC)</span>
          <button type="button" class="info-btn" aria-label="Sobre o consentimento" aria-expanded="false"
            data-popover-title="O que significa permitir?"
            data-popover-body="Você autoriza esta aplicação a receber um código OIDC de uso único, trocado por um token JWT assinado em ES256 pelo Moldra. Sua senha nunca é enviada à aplicação.">i</button>
        </div>

        <div class="consent-lockup mt-1" aria-label="Aplicação solicitante e Moldra">
          <span class="consent-brand-badge">
            <span class="app-monogram" aria-hidden="true">${escapeHtml(getAppMonogram(data.app.name))}</span>
            <span>${escapeHtml(data.app.name)}</span>
          </span>
          <span class="consent-link-arrow" aria-hidden="true">⇄</span>
          <span class="consent-brand-badge">
            <span style="display:inline-flex;" data-dial-slot="22"></span>
            <span>Moldra</span>
          </span>
        </div>

        <h1 class="consent-title"><strong>${escapeHtml(data.app.name)}</strong> quer acessar sua conta Moldra</h1>
        <p class="lead">${escapeHtml(data.app.description)}</p>

        <div class="card-soft mt-2">
          <div style="font-size:0.84rem;font-weight:600;margin-bottom:0.5rem;">Permissões solicitadas (escopos)</div>
          <div class="scope-list">${scopesHtml}</div>
          <ul style="margin:0.7rem 0 0;padding-left:1.1rem;font-size:0.84rem;color:var(--muted);display:flex;flex-direction:column;gap:0.25rem;">
            <li>Confirmar sua identidade na organização <strong>${escapeHtml(data.orgName)}</strong> (<span class="mono">openid</span>)</li>
            <li>Ler seu nome de exibição e papel (<span class="mono">profile</span>)</li>
            <li>Ler seu endereço de e-mail verificado (<span class="mono">email</span>)</li>
          </ul>
        </div>

        ${userBox}

        <div class="muted mt-2" style="font-size:0.78rem;">
          Redirecionamento verificado: <span class="mono">${escapeHtml(data.app.redirectUri)}</span>
        </div>

        <div class="flex gap-2 mt-3 wrap">
          <button type="button" class="btn btn-primary btn-lg" id="btn-allow" style="flex:1;" ${data.user ? '' : 'disabled'}>Permitir</button>
          <button type="button" class="btn btn-soft btn-lg" id="btn-deny" style="flex:1;" ${data.user ? '' : 'disabled'}>Negar</button>
        </div>
      </section>

      <section class="auth-card hidden" id="consent-done" style="text-align:center;">
        <div style="display:flex;justify-content:center;margin-bottom:1rem;" data-dial-slot="72"></div>
        <span class="badge badge-ativo mb-1">✓ Acesso autorizado</span>
        <h2 id="done-title">Você entrou no ${escapeHtml(data.app.name)}</h2>
        <p class="lead" id="done-countdown">Código de autorização OIDC emitido</p>
        <div class="card-soft mt-2" style="text-align:left;">
          <div class="muted" style="font-size:0.78rem;">Código OIDC (troca em POST /token)</div>
          <div class="mono" id="done-code" style="font-size:0.78rem;word-break:break-all;margin-top:0.25rem;"></div>
        </div>
        <p class="muted mt-2" style="font-size:0.83rem;">Destino verificado: <span class="mono" id="done-uri"></span></p>
        <div class="flex gap-2 mt-3 wrap" style="justify-content:center;">
          <a href="/painel" class="btn btn-primary">Ir para o painel do Moldra</a>
          <a href="/apps" class="btn btn-soft">Ver aplicações</a>
        </div>
      </section>

      <div class="card-soft flex items-center justify-between wrap gap-2" style="font-size:0.83rem;">
        <span class="muted">Testar outro app conectado:</span>
        <div class="flex gap-1 wrap">${quickAppsHtml}</div>
      </div>
    </div>
  </main>`;

  return renderPageShell({
    title: 'Autorizar acesso SSO — Moldra',
    bodyClass: 'auth-page',
    pageAttr: 'consentimento',
    content,
    scripts: ['/js/auth.js'],
  });
}
