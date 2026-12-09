import { escapeHtml, renderAuthTopbar, renderPageShell } from './layout';

export function renderRecuperacaoPage(initialToken: string): string {
  const hasToken = Boolean(initialToken);
  const content = `${renderAuthTopbar('/login', 'Voltar ao login')}
  <main class="auth-center">
    <div class="auth-stack">
      <section class="auth-card ${hasToken ? 'hidden' : ''}" id="rec-step-1">
        <span class="badge badge-pendente mb-1">○ Passo 1 de 4</span>
        <h1 style="font-size:1.65rem;">Recuperar senha</h1>
        <p class="lead mb-2">Informe seu e-mail para gerar um link seguro de uso único.</p>
        <form id="form-rec-email" novalidate>
          <div class="field">
            <label for="rec-email">E-mail da conta</label>
            <input class="input" id="rec-email" type="email" placeholder="voce@empresa.com.br" required>
            <span class="field-error" id="err-rec-email"></span>
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg">Enviar link de recuperação</button>
        </form>
      </section>

      <section class="auth-card hidden" id="rec-step-2">
        <span class="badge badge-ativo mb-1">✓ Passo 2 de 4</span>
        <h2>E-mail enviado</h2>
        <p class="lead" id="rec-sent-text">Link de uso único válido por 30 minutos.</p>
        <div class="demo-hint mt-2 hidden" id="rec-demo-hint">
          <strong>Modo demonstração — sem SMTP configurado:</strong> clique abaixo para abrir o link real gerado pelo servidor.
        </div>
        <div class="flex gap-2 wrap mt-3">
          <button type="button" class="btn btn-primary hidden" id="btn-open-rec-link">Abrir link de redefinição</button>
          <button type="button" class="btn btn-soft" id="btn-rec-back">Trocar e-mail</button>
        </div>
      </section>

      <section class="auth-card ${hasToken ? '' : 'hidden'}" id="rec-step-3">
        <span class="badge badge-pendente mb-1">○ Passo 3 de 4</span>
        <h2>Definir nova senha</h2>
        <p class="lead mb-2">Escolha uma senha nova para encerrar sessões antigas com segurança.</p>
        <form id="form-rec-pass" novalidate data-token="${escapeHtml(initialToken)}">
          <div class="field">
            <label for="rec-pass">Nova senha</label>
            <input class="input" id="rec-pass" type="password" placeholder="Pelo menos 8 caracteres" required>
            <span class="field-error" id="err-rec-pass"></span>
          </div>
          <div class="field">
            <label for="rec-pass2">Confirmar nova senha</label>
            <input class="input" id="rec-pass2" type="password" placeholder="Repita a nova senha" required>
            <span class="field-error" id="err-rec-pass2"></span>
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg">Salvar nova senha</button>
        </form>
      </section>

      <section class="auth-card hidden" id="rec-step-4" style="text-align:center;">
        <div class="dial-clicking" style="display:flex;justify-content:center;margin-bottom:1rem;" data-dial-slot="84"></div>
        <span class="badge badge-ativo mb-1">✓ Concluído</span>
        <h2>Senha alterada</h2>
        <p class="lead mt-1">Sua senha foi atualizada e registrada na trilha de auditoria.</p>
        <div class="mt-3"><a href="/login" class="btn btn-primary btn-lg">Entrar com a nova senha</a></div>
      </section>
    </div>
  </main>`;

  return renderPageShell({
    title: 'Recuperar senha — Cofre',
    bodyClass: 'auth-page',
    pageAttr: 'recuperacao',
    content,
    scripts: ['/js/auth.js'],
  });
}

export function renderConvitePage(
  invite: {
    token: string;
    name: string;
    email: string;
    roleName: string;
    orgName: string;
  } | null,
): string {
  const body = invite
    ? `<section class="auth-card">
        <span class="badge badge-atual mb-1">● Convite para ${escapeHtml(invite.orgName)}</span>
        <h1 style="font-size:1.6rem;">Aceitar convite</h1>
        <p class="lead mb-2">Você foi convidado para entrar como <strong>${escapeHtml(invite.roleName)}</strong> (<span class="mono">${escapeHtml(invite.email)}</span>).</p>
        <form id="form-accept-invite" data-token="${escapeHtml(invite.token)}" novalidate>
          <div class="field">
            <label for="inv-acc-name">Seu nome</label>
            <input class="input" id="inv-acc-name" value="${escapeHtml(invite.name)}" required>
          </div>
          <div class="field">
            <label for="inv-acc-pass">Crie sua senha</label>
            <input class="input" id="inv-acc-pass" type="password" placeholder="Pelo menos 8 caracteres" required>
            <span class="field-error" id="err-inv-acc-pass"></span>
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg">Aceitar e entrar</button>
        </form>
      </section>`
    : `<section class="auth-card" style="text-align:center;">
        <span class="badge badge-alerta mb-1">! Convite expirado</span>
        <h1>Convite inválido ou já utilizado</h1>
        <p class="lead mt-1">Peça ao administrador da organização para enviar um novo convite.</p>
        <div class="mt-3"><a href="/login" class="btn btn-primary">Ir para o login</a></div>
      </section>`;

  return renderPageShell({
    title: 'Aceitar convite — Cofre',
    bodyClass: 'auth-page',
    pageAttr: 'convite',
    content: `${renderAuthTopbar('/login', 'Entrar')}<main class="auth-center"><div class="auth-stack">${body}</div></main>`,
    scripts: ['/js/auth.js'],
  });
}
