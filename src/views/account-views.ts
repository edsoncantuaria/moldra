import { renderConsolePage } from './layout';

export function renderSegurancaPage(): string {
  return renderConsolePage(
    'seguranca',
    'Segurança e perfil',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1>Segurança da conta</h1>
          <button type="button" class="info-btn" aria-label="Sobre MFA e passkeys" aria-expanded="false"
            data-popover-title="Camadas de proteção"
            data-popover-body="Mantenha TOTP (RFC 6238) e passkeys (WebAuthn) ativos. Os 10 códigos de recuperação são gravados apenas como hash SHA-256 e exibidos uma única vez.">i</button>
        </div>
        <p class="lead" id="sec-user-lead">Carregando dados da conta...</p>
      </div>
    </div>

    <section class="grid-12">
      <div class="col-6 card">
        <div class="card-head">
          <h2>Autenticação em duas etapas (MFA)</h2>
          <span id="mfa-status-badge"></span>
        </div>
        <p class="muted" style="font-size:0.88rem;margin-bottom:1rem;">Seu aplicativo autenticador gera códigos temporários de 6 dígitos a cada 30 segundos.</p>
        <div class="flex gap-2 wrap">
          <button type="button" class="btn btn-primary" id="btn-reconfig-mfa">Configurar / Reconfigurar MFA</button>
        </div>
      </div>

      <div class="col-6 card">
        <div class="card-head">
          <h2>Passkeys (WebAuthn)</h2>
          <button type="button" class="btn btn-outline btn-sm" id="btn-add-passkey">Adicionar passkey</button>
        </div>
        <p class="muted" style="font-size:0.88rem;margin-bottom:0.85rem;">Entre usando biometria do computador, celular ou chave física USB compatível com WebAuthn.</p>
        <div id="passkeys-list" style="display:flex;flex-direction:column;gap:0.55rem;"></div>
      </div>

      <div class="col-6 card">
        <h2 style="margin-bottom:0.35rem;">Alterar senha</h2>
        <p class="muted mb-2" style="font-size:0.86rem;">Informe sua senha atual e escolha uma nova senha com pelo menos 8 caracteres.</p>
        <form id="form-change-pass" novalidate>
          <div class="field">
            <label for="cp-current">Senha atual</label>
            <input class="input" id="cp-current" type="password" required>
            <span class="field-error" id="err-cp-current"></span>
          </div>
          <div class="field">
            <label for="cp-new">Nova senha</label>
            <input class="input" id="cp-new" type="password" placeholder="Pelo menos 8 caracteres" required>
            <span class="field-error" id="err-cp-new"></span>
          </div>
          <div class="field">
            <label for="cp-confirm">Confirmar nova senha</label>
            <input class="input" id="cp-confirm" type="password" placeholder="Repita a nova senha" required>
            <span class="field-error" id="err-cp-confirm"></span>
          </div>
          <button type="submit" class="btn btn-primary">Atualizar senha</button>
        </form>
      </div>

      <div class="col-6 card flex" style="flex-direction:column;justify-content:space-between;gap:1rem;">
        <div>
          <h2 style="margin-bottom:0.35rem;">Sessões e dispositivos</h2>
          <p class="muted" style="font-size:0.88rem;">Veja onde sua conta está aberta agora e encerre dispositivos desconhecidos em um clique.</p>
          <div class="card-soft mt-2" id="sec-sessions-preview"></div>
        </div>
        <div>
          <a href="/sessoes" class="btn btn-soft">Gerenciar sessões e dispositivos →</a>
        </div>
      </div>
    </section>`,
    ['/js/console-sec.js'],
  );
}

export function renderConfiguracoesPage(): string {
  return renderConsolePage(
    'configuracoes',
    'Configurações',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1>Configurações da organização</h1>
          <button type="button" class="info-btn" aria-label="Sobre configurações" aria-expanded="false"
            data-popover-title="Escopo da organização"
            data-popover-body="Alterações em métodos de login e política de sessão valem para todos os usuários e aplicações conectadas desta organização.">i</button>
        </div>
        <p class="lead">Identidade da organização, métodos de acesso, política de sessão e exportação de dados.</p>
      </div>
    </div>

    <section class="grid-12">
      <div class="col-6 card">
        <h2 style="margin-bottom:0.85rem;">Organização</h2>
        <form id="form-org-cfg" novalidate>
          <div class="flex items-center gap-2 mb-2">
            <div id="logo-preview" style="width:52px;height:52px;border-radius:12px;background:var(--verde-cofre);color:var(--latao-claro);display:flex;align-items:center;justify-content:center;font-family:var(--font-display);font-weight:700;font-size:1.2rem;overflow:hidden;flex-shrink:0;">CF</div>
            <div>
              <div class="flex gap-1 wrap">
                <label for="cfg-logo" class="btn btn-outline btn-sm" style="cursor:pointer;">Enviar logotipo</label>
                <button type="button" class="btn btn-soft btn-sm hidden" id="btn-remove-logo">Remover</button>
              </div>
              <input type="file" id="cfg-logo" accept="image/png,image/jpeg,image/webp,image/gif" class="sr-only">
              <div class="muted" style="font-size:0.76rem;margin-top:0.25rem;">PNG, JPEG, WebP ou GIF até 100 KB — salvo no console e no seletor.</div>
            </div>
          </div>
          <div class="field">
            <label for="cfg-name">Nome da organização</label>
            <input class="input" id="cfg-name" required>
            <span class="field-error" id="err-cfg-name"></span>
          </div>
          <div class="form-row">
            <div class="field">
              <label for="cfg-slug">Slug</label>
              <input class="input mono" id="cfg-slug" required>
              <span class="field-error" id="err-cfg-slug"></span>
            </div>
            <div class="field">
              <label for="cfg-domain">Domínio verificado</label>
              <input class="input mono" id="cfg-domain" required>
              <span class="field-error" id="err-cfg-domain"></span>
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Salvar organização</button>
        </form>
      </div>

      <div class="col-6 card">
        <h2 style="margin-bottom:0.35rem;">Métodos de login</h2>
        <p class="muted mb-2" style="font-size:0.86rem;">Escolha como os usuários entram na tela de autenticação da organização.</p>
        <div id="login-methods-list" style="display:flex;flex-direction:column;gap:0.65rem;"></div>
        <div id="pass-warning" class="demo-hint mt-2 hidden">
          <strong>Aviso:</strong> E-mail e senha está desligado. Confirme que sua equipe utiliza outro método ativo.
        </div>
      </div>

      <div class="col-6 card">
        <h2 style="margin-bottom:0.35rem;">Política de sessão</h2>
        <p class="muted mb-2" style="font-size:0.86rem;">Define quando uma sessão expira automaticamente.</p>
        <div class="form-row">
          <div class="field">
            <label for="pol-duration">Duração máxima da sessão</label>
            <select class="select" id="pol-duration">
              <option value="1">1 dia</option>
              <option value="7">7 dias</option>
              <option value="14">14 dias</option>
              <option value="30">30 dias</option>
            </select>
          </div>
          <div class="field">
            <label for="pol-idle">Tempo de inatividade</label>
            <select class="select" id="pol-idle">
              <option value="15">15 minutos</option>
              <option value="30">30 minutos</option>
              <option value="60">1 hora</option>
              <option value="240">4 horas</option>
            </select>
          </div>
        </div>
      </div>

      <div class="col-6 card" style="border-color:var(--perigo);">
        <div class="flex items-center justify-between gap-2 mb-1">
          <h2>Zona de perigo</h2>
          <span class="badge badge-alerta">! Irreversível</span>
        </div>
        <p class="muted mb-2" style="font-size:0.86rem;">Exporte uma cópia completa antes de encerrar a organização.</p>
        <div id="delete-scheduled-banner" class="demo-hint mb-2 hidden"></div>
        <div style="display:flex;flex-direction:column;gap:0.65rem;">
          <div class="todo-item">
            <div>
              <strong>Exportar todos os dados</strong>
              <div class="muted" style="font-size:0.8rem;">Baixa organização, usuários, apps, papéis, faturas e auditoria em JSON.</div>
            </div>
            <button type="button" class="btn btn-soft btn-sm" id="btn-export-json">Baixar JSON</button>
          </div>
          <div class="todo-item">
            <div>
              <strong>Apagar organização</strong>
              <div class="muted" style="font-size:0.8rem;">Revoga clientes OAuth e agenda exclusão dos registros com confirmação pelo nome.</div>
            </div>
            <button type="button" class="btn btn-danger btn-sm" id="btn-delete-org">Apagar</button>
          </div>
        </div>
      </div>
    </section>`,
    ['/js/console-billing.js'],
  );
}
