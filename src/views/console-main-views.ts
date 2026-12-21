import { renderConsolePage } from './layout';

export function renderPainelPage(): string {
  return renderConsolePage(
    'painel',
    'Painel',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1>Painel</h1>
          <button type="button" class="sec-score-seal" id="score-seal" aria-haspopup="dialog" aria-label="Abrir pendências e detalhes de segurança">
            <span class="sec-score-ring" id="score-seal-ring" aria-hidden="true"></span>
            <span id="score-badge">Segurança —/100</span>
          </button>
        </div>
        <p class="lead" id="greeting"></p>
      </div>
      <div class="page-actions">
        <a href="/usuarios?invite=1" class="btn btn-primary">Convidar usuário</a>
        <div class="more-menu-wrap" data-more-menu>
          <button type="button" class="btn btn-outline btn-more" data-more-trigger aria-haspopup="menu" aria-expanded="false" aria-label="Mais ações">⋯</button>
          <div class="dropdown-menu" role="menu">
            <a class="dropdown-item" href="/apps?new=1" role="menuitem">Criar aplicação</a>
            <a class="dropdown-item" href="/auditoria" role="menuitem">Ver auditoria</a>
            <a class="dropdown-item" href="/consentimento" role="menuitem">Testar SSO</a>
            <a class="dropdown-item" href="/planos" role="menuitem">Gerenciar plano</a>
          </div>
        </div>
      </div>
    </div>

    <section class="vault-dial-stage" aria-label="Postura de segurança">
      <div data-ring-slot></div>
      <div class="vault-dial-core">
        <button type="button" class="vault-dial-trigger" id="btn-open-security-drawer" aria-label="Abrir detalhes de segurança">
          <div id="security-dial-svg"></div>
        </button>
        <div class="vault-dial-meta">
          <span class="vault-dial-label">Postura de segurança</span>
          <span id="gaps-count-badge"></span>
        </div>
      </div>
      <div class="vault-gaps-list" id="security-gaps"></div>
    </section>

    <section class="kpi-strip kpi-strip-2 mt-3" aria-label="Indicadores acionáveis">
      <a href="/sessoes" class="kpi-tile">
        <span class="kpi-label">Sessões ativas</span>
        <strong class="kpi-value" id="kpi-sessions">—</strong>
        <span class="kpi-meta">gerenciar sessões</span>
      </a>
      <a href="/usuarios" class="kpi-tile" id="kpi-users-tile">
        <span class="kpi-label">Usuários</span>
        <strong class="kpi-value" id="kpi-users">—</strong>
        <span class="kpi-meta" id="kpi-users-meta">—</span>
      </a>
    </section>

    <section class="panel-meta-strip mt-2" aria-label="Resumo da organização e plano">
      <div class="panel-meta-group">
        <a href="/apps" class="panel-meta-item"><strong class="mono" id="kpi-apps">—</strong> aplicações <span class="muted" id="kpi-apps-meta"></span></a>
        <span class="panel-meta-sep" aria-hidden="true">·</span>
        <a href="/auditoria" class="panel-meta-item"><strong class="mono" id="kpi-sso">—</strong> logins SSO/mês</a>
      </div>
      <div class="panel-meta-group panel-plan-inline">
        <span>Plano <strong id="plan-card-name">—</strong></span>
        <span id="plan-card-status"></span>
        <span class="panel-meta-sep" aria-hidden="true">·</span>
        <span class="mono" id="plan-mau-summary">—</span>
        <button type="button" class="btn-inline-link" id="btn-plan-usage-drawer">Ver consumo</button>
        <a href="/planos" class="btn btn-outline btn-sm">Gerenciar plano</a>
      </div>
    </section>

    <section class="card mt-3">
      <div class="card-head">
        <h2>Atividade recente</h2>
        <a href="/auditoria" class="btn btn-soft btn-sm">Abrir log completo</a>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Hora</th><th>Ator</th><th>Ação</th><th>Alvo</th><th>IP</th></tr></thead>
          <tbody id="recent-audit-body"></tbody>
        </table>
      </div>
    </section>`,
    ['/js/console-iam.js'],
  );
}

export function renderAppsPage(): string {
  return renderConsolePage(
    'apps',
    'Aplicações',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1>Aplicações conectadas</h1>
          <button type="button" class="info-btn" aria-label="Sobre clientes OAuth" aria-expanded="false"
            data-popover-title="Clientes OAuth 2.0 / OIDC"
            data-popover-body="Cada aplicação cadastrada recebe um client_id público e um client_secret exibido uma única vez (apenas o hash SHA-256 é salvo no D1). Você pode girar a chave ou revogar o acesso imediatamente.">i</button>
        </div>
        <p class="lead">Gerencie clientes OAuth, URIs de redirecionamento, escopos e rotação de chaves.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" id="btn-new-app">Criar aplicação</button>
      </div>
    </div>
    <section class="card">
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr><th>Aplicação</th><th>client_id</th><th>Escopos</th><th>Logins/mês</th><th>Último login</th><th>Status</th></tr>
          </thead>
          <tbody id="apps-tbody"></tbody>
        </table>
      </div>
    </section>`,
    ['/js/console-iam.js'],
  );
}

export function renderUsuariosPage(): string {
  return renderConsolePage(
    'usuarios',
    'Usuários',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1>Usuários e convites</h1>
          <button type="button" class="info-btn" aria-label="Sobre usuários" aria-expanded="false"
            data-popover-title="Gestão de identidades"
            data-popover-body="A busca ignora acentos. Clique em qualquer pessoa para abrir a gaveta de detalhes, alterar papel, bloquear o acesso ou enviar uma redefinição de senha.">i</button>
        </div>
        <p class="lead" id="users-summary">Carregando usuários da organização...</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" id="btn-invite">Convidar usuário</button>
      </div>
    </div>
    <section class="card">
      <div class="filter-row-clean">
        <input class="input filter-search" id="f-search" type="search" placeholder="Buscar por nome ou e-mail...">
        <div class="chip-group" id="f-status-chips" role="group" aria-label="Filtrar por status">
          <button type="button" class="filter-chip active" data-status-chip="">Todos</button>
          <button type="button" class="filter-chip" data-status-chip="ativo">Ativo</button>
          <button type="button" class="filter-chip" data-status-chip="pendente">Pendente</button>
          <button type="button" class="filter-chip" data-status-chip="bloqueado">Bloqueado</button>
          <button type="button" class="filter-chip" data-status-chip="sem-mfa">Sem MFA</button>
        </div>
        <div class="filter-combo-wrap">
          <select class="select" id="f-role" aria-label="Filtrar por papel"><option value="">Todos os papéis</option></select>
        </div>
        <div class="chip-group" id="f-active-chips"></div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>MFA</th><th>Status</th><th>Último acesso</th></tr></thead>
          <tbody id="users-tbody"></tbody>
        </table>
      </div>
    </section>`,
    ['/js/console-iam.js'],
  );
}
