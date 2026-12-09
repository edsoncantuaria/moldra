import { renderAuthTopbar, renderPageShell } from './layout';

const GOOGLE_SVG = `<svg class="social-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"/><path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"/><path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>`;

const GITHUB_SVG = `<svg class="social-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z"/></svg>`;

export function renderLoginPage(social: { google: boolean; github: boolean }): string {
  const googleBtn = social.google
    ? `<a href="/auth/social/google" class="btn btn-outline btn-block">${GOOGLE_SVG}<span>Continuar com Google</span></a>`
    : `<div class="flex items-center gap-1" style="flex:1;">
        <button type="button" class="btn btn-outline btn-block" disabled aria-disabled="true">${GOOGLE_SVG}<span>Google (não configurado)</span></button>
        <button type="button" class="info-btn" aria-label="Sobre OAuth Google" aria-expanded="false"
          data-popover-title="Google OAuth não configurado"
          data-popover-body="Defina GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET em .dev.vars ou nas variáveis do Worker para habilitar o login real com Google.">i</button>
      </div>`;

  const githubBtn = social.github
    ? `<a href="/auth/social/github" class="btn btn-outline btn-block">${GITHUB_SVG}<span>Continuar com GitHub</span></a>`
    : `<div class="flex items-center gap-1" style="flex:1;">
        <button type="button" class="btn btn-outline btn-block" disabled aria-disabled="true">${GITHUB_SVG}<span>GitHub (não configurado)</span></button>
        <button type="button" class="info-btn" aria-label="Sobre OAuth GitHub" aria-expanded="false"
          data-popover-title="GitHub OAuth não configurado"
          data-popover-body="Defina GITHUB_CLIENT_ID e GITHUB_CLIENT_SECRET em .dev.vars ou nas variáveis do Worker para habilitar o login real com GitHub.">i</button>
      </div>`;

  const content = `${renderAuthTopbar('/cadastro', 'Criar conta')}
  <main class="auth-center">
    <div class="auth-stack">
      <section class="auth-card" id="step-credentials">
        <div class="flex items-center justify-between mb-1">
          <h1 style="font-size:1.7rem;">Entrar no Cofre</h1>
          <button type="button" class="info-btn" aria-label="Sobre os métodos de acesso" aria-expanded="false"
            data-popover-title="Autenticação protegida"
            data-popover-body="Suas senhas são verificadas com PBKDF2-SHA256 e sessões usam token opaco em cookie HttpOnly. Contas com MFA ativo solicitam código TOTP de 6 dígitos ou código de recuperação.">i</button>
        </div>
        <p class="lead mb-2">Acesse o console da sua organização ou autorize aplicações conectadas.</p>

        <form id="form-login" novalidate>
          <div class="field">
            <label for="login-email">E-mail</label>
            <input class="input" id="login-email" name="email" type="email" autocomplete="email" placeholder="voce@empresa.com.br" required>
            <span class="field-error" id="err-login-email"></span>
          </div>
          <div class="field" id="password-group">
            <div class="flex items-center justify-between">
              <label for="login-password">Senha</label>
              <a href="/recuperacao" style="font-size:0.82rem;color:var(--latao);font-weight:600;">Esqueci a senha</a>
            </div>
            <input class="input" id="login-password" name="password" type="password" autocomplete="current-password" placeholder="Sua senha" required>
            <span class="field-error" id="err-login-password"></span>
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg" id="btn-submit-login">Continuar</button>
        </form>

        <div class="flex items-center justify-between wrap gap-1 mt-2">
          <button type="button" class="btn btn-outline btn-sm" id="btn-toggle-magic">Entrar com link mágico</button>
          <button type="button" class="btn btn-outline btn-sm" id="btn-passkey-login">Entrar com passkey</button>
        </div>

        <div class="divider-line">ou continue com</div>
        <div style="display:flex;flex-direction:column;gap:0.55rem;">${googleBtn}${githubBtn}</div>
      </section>

      <section class="auth-card hidden" id="step-magic-sent">
        <div class="flex items-center gap-2 mb-1"><span class="badge badge-ativo">✓ Enviado</span></div>
        <h2 style="margin-bottom:0.4rem;">Link mágico gerado</h2>
        <p class="muted" id="magic-sent-desc">Verifique sua caixa de entrada e clique no link válido por 15 minutos.</p>
        <div class="demo-hint mt-2 hidden" id="magic-demo-box">
          <strong>Modo demonstração — sem SMTP configurado:</strong> abra o link de uso único abaixo para concluir o login.
        </div>
        <div class="flex gap-2 wrap mt-2">
          <a href="#" class="btn btn-primary hidden" id="btn-open-magic">Abrir link mágico</a>
          <button type="button" class="btn btn-soft" id="btn-back-login">Voltar</button>
        </div>
      </section>

      <section class="auth-card hidden" id="step-mfa">
        <span class="badge badge-pendente mb-1">○ Segunda etapa</span>
        <h2 style="margin-bottom:0.35rem;">Código de verificação</h2>
        <p class="muted mb-2">Digite os 6 dígitos do autenticador (ou um código de recuperação) de <strong id="mfa-email-label"></strong>.</p>
        <form id="form-mfa" novalidate>
          <div class="field">
            <label for="mfa-code">Código de 6 dígitos ou recuperação</label>
            <input class="input mono" id="mfa-code" autocomplete="one-time-code" maxlength="12" placeholder="000000" style="font-size:1.25rem;letter-spacing:0.2em;text-align:center;">
            <span class="field-error" id="err-mfa-code"></span>
          </div>
          <div class="flex gap-2 wrap">
            <button type="submit" class="btn btn-primary" style="flex:1;">Confirmar e destravar</button>
            <button type="button" class="btn btn-soft" id="btn-mfa-back">Voltar</button>
          </div>
        </form>
      </section>

      <section class="card">
        <div class="flex items-center justify-between wrap gap-2">
          <div>
            <h3>Fluxo de consentimento SSO</h3>
            <p class="muted" style="font-size:0.85rem;margin-top:0.2rem;">Veja como uma aplicação conectada solicita escopos via OAuth 2.0 / OIDC.</p>
          </div>
          <a href="/consentimento" class="btn btn-outline btn-sm">Abrir consentimento →</a>
        </div>
      </section>
    </div>
  </main>`;

  return renderPageShell({
    title: 'Entrar — Cofre',
    bodyClass: 'auth-page',
    pageAttr: 'login',
    content,
    scripts: ['/js/auth.js'],
  });
}

export function renderCadastroPage(): string {
  const content = `${renderAuthTopbar('/login', 'Já tenho conta')}
  <main class="auth-center">
    <div class="auth-stack">
      <section class="auth-card" id="step-account">
        <span class="badge badge-pendente mb-1">○ Passo 1 de 2</span>
        <h1 style="font-size:1.7rem;">Criar sua conta</h1>
        <p class="lead mb-2">Comece no plano Grátis e conecte seus primeiros apps em minutos.</p>
        <form id="form-signup" novalidate>
          <div class="field">
            <label for="su-name">Nome completo</label>
            <input class="input" id="su-name" type="text" placeholder="Seu nome completo" required>
            <span class="field-error" id="err-su-name"></span>
          </div>
          <div class="field">
            <label for="su-email">E-mail de trabalho</label>
            <input class="input" id="su-email" type="email" placeholder="voce@empresa.com.br" required>
            <span class="field-error" id="err-su-email"></span>
          </div>
          <div class="field">
            <label for="su-pass">Senha</label>
            <input class="input" id="su-pass" type="password" placeholder="Pelo menos 8 caracteres" required>
            <div class="strength-bar" aria-hidden="true">
              <span class="strength-seg" id="str-1"></span>
              <span class="strength-seg" id="str-2"></span>
              <span class="strength-seg" id="str-3"></span>
            </div>
            <span class="field-hint" id="str-label">Força da senha: digite para avaliar</span>
            <span class="field-error" id="err-su-pass"></span>
          </div>
          <div class="field">
            <label for="su-pass2">Confirmar senha</label>
            <input class="input" id="su-pass2" type="password" placeholder="Repita a senha" required>
            <span class="field-error" id="err-su-pass2"></span>
          </div>
          <div class="field">
            <div class="flex items-center gap-1">
              <label class="check-row" for="su-terms">
                <input type="checkbox" id="su-terms">
                <span>Li e aceito os termos de uso do Cofre</span>
              </label>
              <button type="button" class="info-btn" aria-label="Resumo dos termos de uso" aria-expanded="false"
                data-popover-title="Termos em português claro"
                data-popover-body="Você continua dono dos dados dos seus usuários e pode exportar tudo em JSON ou CSV quando quiser. Cobranças operam apenas em modo teste/sandbox.">i</button>
            </div>
            <span class="field-error" id="err-su-terms"></span>
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg">Continuar</button>
        </form>
      </section>

      <section class="auth-card hidden" id="step-org">
        <span class="badge badge-pendente mb-1">○ Passo 2 de 2</span>
        <h2 style="margin-bottom:0.35rem;">Criar organização</h2>
        <p class="lead mb-2">A organização agrupa seus usuários, papéis, aplicações OAuth e faturas.</p>
        <form id="form-org" novalidate>
          <div class="field">
            <label for="org-name">Nome da organização</label>
            <input class="input" id="org-name" type="text" placeholder="Ex.: Minha Empresa" required>
            <span class="field-error" id="err-org-name"></span>
          </div>
          <div class="field">
            <label for="org-slug">Identificador (slug)</label>
            <input class="input mono" id="org-slug" type="text" placeholder="minha-empresa" required>
            <span class="field-hint">Usado nas URLs de login e callback da organização.</span>
            <span class="field-error" id="err-org-slug"></span>
          </div>
          <div class="flex gap-2 wrap">
            <button type="submit" class="btn btn-primary" style="flex:1;">Concluir e abrir console</button>
            <button type="button" class="btn btn-soft" id="btn-back-account">Voltar</button>
          </div>
        </form>
      </section>
    </div>
  </main>`;

  return renderPageShell({
    title: 'Criar conta — Cofre',
    bodyClass: 'auth-page',
    pageAttr: 'cadastro',
    content,
    scripts: ['/js/auth.js'],
  });
}
