import { renderConsolePage } from './layout';

export function renderPainelPage(): string {
  return renderConsolePage(
    'painel',
    'Painel',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1 id="greeting">Carregando painel...</h1>
          <span class="sec-score-seal" id="score-seal" title="Pontuação de segurança da organização">
            <span class="sec-score-ring" id="score-seal-ring" aria-hidden="true"></span>
            <span id="score-badge">Segurança —/100</span>
          </span>
          <button type="button" class="info-btn" aria-label="Sobre o painel" aria-expanded="false"
            data-popover-title="Resumo da organização"
            data-popover-body="Os números abaixo refletem os dados reais persistidos no D1 para a sua organização ativa. Ações em Aplicações, Usuários, Sessões e Planos atualizam este painel automaticamente.">i</button>
        </div>
        <p class="lead" id="greeting-sub">Carregando resumo da organização...</p>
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

    <section class="card card-anchor" aria-label="Pendências de segurança">
      <div data-ring-slot></div>
      <div class="card-head">
        <div class="card-head-left">
          <h2>Pendências de segurança</h2>
          <button type="button" class="info-btn" aria-label="Como a pontuação é calculada" aria-expanded="false"
            data-popover-title="Pontuação de segurança"
            data-popover-body="A nota soma cobertura de MFA da equipe e rotação de chaves OAuth abaixo de 90 dias. Resolva os itens abaixo para chegar a 100/100.">i</button>
        </div>
        <span id="gaps-count-badge"></span>
      </div>
      <div class="security-dial-box">
        <div id="security-dial-svg" style="flex-shrink:0;"></div>
        <div style="flex:1;min-width:220px;display:flex;flex-direction:column;gap:0.5rem;" id="security-gaps"></div>
      </div>
    </section>

    <section class="kpi-strip mt-3" aria-label="Indicadores acionáveis">
      <a href="/sessoes" class="kpi-tile">
        <span class="kpi-label">Sessões ativas</span>
        <strong class="kpi-value" id="kpi-sessions">—</strong>
        <span class="kpi-meta">gerenciar sessões</span>
      </a>
      <a href="/apps" class="kpi-tile">
        <span class="kpi-label">Aplicações</span>
        <strong class="kpi-value" id="kpi-apps">—</strong>
        <span class="kpi-meta" id="kpi-apps-meta">carregando...</span>
      </a>
      <a href="/usuarios" class="kpi-tile" id="kpi-users-tile">
        <span class="kpi-label">Usuários</span>
        <strong class="kpi-value" id="kpi-users">—</strong>
        <span class="kpi-meta" id="kpi-users-meta">carregando...</span>
      </a>
      <a href="/auditoria" class="kpi-tile">
        <span class="kpi-label">Logins SSO/mês</span>
        <strong class="kpi-value" id="kpi-sso">—</strong>
        <span class="kpi-meta">OAuth 2.0 / OIDC</span>
      </a>
    </section>

    <section class="grid-12 mt-3">
      <div class="col-8 card">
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
      </div>

      <div class="col-4 card plan-card">
        <div>
          <div class="card-head">
            <div class="card-head-left">
              <h2>Plano <span id="plan-card-name">—</span></h2>
              <span id="plan-card-status"></span>
            </div>
          </div>
          <p class="muted" style="font-size:0.86rem;margin-bottom:1rem;" id="plan-billing-line">Carregando assinatura...</p>
          <div class="mb-2">
            <div class="flex items-center justify-between" style="font-size:0.85rem;margin-bottom:0.35rem;">
              <span>Usuários ativos no mês (MAU)</span>
              <strong class="mono" id="mau-text">—</strong>
            </div>
            <div class="meter"><div class="meter-fill" id="mau-bar" style="width:0%;"></div></div>
          </div>
          <div>
            <div class="flex items-center justify-between" style="font-size:0.85rem;margin-bottom:0.35rem;">
              <span>Aplicações OAuth</span>
              <strong class="mono" id="apps-usage-text">—</strong>
            </div>
            <div class="meter"><div class="meter-fill" id="apps-usage-bar" style="width:0%;"></div></div>
          </div>
        </div>
        <div class="mt-2">
          <a href="/planos" class="btn btn-outline btn-sm btn-block">Gerenciar plano</a>
        </div>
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
