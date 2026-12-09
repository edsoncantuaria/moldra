import { renderConsolePage } from './layout';

export function renderPainelPage(): string {
  return renderConsolePage(
    'painel',
    'Painel',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1 id="greeting">Carregando painel...</h1>
          <button type="button" class="info-btn" aria-label="Sobre o painel" aria-expanded="false"
            data-popover-title="Resumo da organização"
            data-popover-body="Os números abaixo refletem os dados reais persistidos no D1 para a sua organização ativa. Ações em Aplicações, Usuários, Sessões e Planos atualizam este painel automaticamente.">i</button>
        </div>
        <p class="lead" id="greeting-sub">Carregando resumo da organização...</p>
      </div>
      <div class="page-actions">
        <a href="/usuarios?invite=1" class="btn btn-primary">Convidar usuário</a>
        <a href="/apps?new=1" class="btn btn-outline">Nova aplicação</a>
        <a href="/auditoria" class="btn btn-soft">Ver auditoria</a>
      </div>
    </div>

    <section class="grid-12 stagger" aria-label="Indicadores principais">
      <a href="/sessoes" class="col-3 card">
        <div class="kpi-label">Sessões ativas</div>
        <div class="kpi-value" id="kpi-sessions">—</div>
        <div class="kpi-meta">clique para gerenciar</div>
      </a>
      <a href="/apps" class="col-3 card">
        <div class="kpi-label">Aplicações conectadas</div>
        <div class="kpi-value" id="kpi-apps">—</div>
        <div class="kpi-meta" id="kpi-apps-meta">carregando...</div>
      </a>
      <a href="/usuarios" class="col-3 card">
        <div class="kpi-label">Usuários</div>
        <div class="kpi-value" id="kpi-users">—</div>
        <div class="kpi-meta" id="kpi-users-meta">carregando...</div>
      </a>
      <a href="/auditoria" class="col-3 card">
        <div class="kpi-label">Logins SSO no mês</div>
        <div class="kpi-value" id="kpi-sso">—</div>
        <div class="kpi-meta">via OAuth 2.0 / OIDC</div>
      </a>
    </section>

    <section class="grid-12 mt-3">
      <div class="col-7 card card-anchor">
        <div data-ring-slot></div>
        <div class="card-head">
          <div class="card-head-left">
            <h2>Pontuação de segurança</h2>
            <button type="button" class="info-btn" aria-label="Como a pontuação é calculada" aria-expanded="false"
              data-popover-title="Medidor do disco"
              data-popover-body="A nota soma cobertura de MFA da equipe e rotação de chaves OAuth abaixo de 90 dias. Resolva os itens ao lado para chegar a 100/100.">i</button>
          </div>
          <span class="badge badge-atual" id="score-badge">● —/100</span>
        </div>
        <div class="security-dial-box">
          <div id="security-dial-svg" style="flex-shrink:0;"></div>
          <div style="flex:1;min-width:220px;display:flex;flex-direction:column;gap:0.6rem;" id="security-gaps"></div>
        </div>
      </div>

      <div class="col-5 card plan-card">
        <div>
          <div class="card-head">
            <div class="card-head-left">
              <h2>Plano <span id="plan-card-name">—</span></h2>
              <span id="plan-card-status"></span>
            </div>
            <a href="/planos" class="btn btn-soft btn-sm">Ver planos</a>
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
        <div class="flex gap-1 wrap mt-2">
          <a href="/planos" class="btn btn-primary btn-sm">Gerenciar plano</a>
          <a href="/consentimento" class="btn btn-soft btn-sm">Testar SSO</a>
        </div>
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
        <button type="button" class="btn btn-primary" id="btn-new-app">Nova aplicação</button>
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
      <div class="filter-bar">
        <input class="input" id="f-search" type="search" placeholder="Buscar por nome ou e-mail (sem acento)...">
        <select class="select" id="f-role" aria-label="Filtrar por papel"><option value="">Todos os papéis</option></select>
        <select class="select" id="f-status" aria-label="Filtrar por status">
          <option value="">Todos os status</option>
          <option value="ativo">Ativo</option>
          <option value="pendente">Pendente</option>
          <option value="bloqueado">Bloqueado</option>
        </select>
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
