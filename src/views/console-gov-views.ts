import { renderConsolePage } from './layout';

export function renderPapeisPage(): string {
  return renderConsolePage(
    'papeis',
    'Papéis e permissões',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1>Papéis e permissões (RBAC)</h1>
          <button type="button" class="info-btn" aria-label="Sobre o papel Administrador" aria-expanded="false"
            data-popover-title="Por que Administrador não é editável?"
            data-popover-body="O papel Administrador mantém sempre acesso total para impedir que a organização fique sem acesso a si mesma. Todas as permissões são verificadas no servidor a cada requisição.">i</button>
        </div>
        <p class="lead">Defina o que cada função pode ver, criar, editar ou excluir na organização.</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" id="btn-new-role">Criar função</button>
      </div>
    </div>
    <section class="grid-12">
      <div class="col-4" style="display:flex;flex-direction:column;gap:0.75rem;" id="roles-list"></div>
      <div class="col-8 card">
        <div class="card-head">
          <div>
            <h2 id="matrix-role-name">Carregando...</h2>
            <p class="muted" id="matrix-role-desc" style="font-size:0.86rem;margin-top:0.2rem;"></p>
          </div>
          <span id="matrix-role-badge"></span>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Recurso</th>
                <th style="text-align:center;">Ver</th>
                <th style="text-align:center;">Criar</th>
                <th style="text-align:center;">Editar</th>
                <th style="text-align:center;">Excluir</th>
              </tr>
            </thead>
            <tbody id="matrix-tbody"></tbody>
          </table>
        </div>
      </div>
    </section>`,
    ['/js/console-iam.js'],
  );
}

export function renderSessoesPage(): string {
  return renderConsolePage(
    'sessoes',
    'Sessões ativas',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1>Sessões ativas</h1>
          <button type="button" class="info-btn" aria-label="Sobre sessões" aria-expanded="false"
            data-popover-title="Encerramento imediato"
            data-popover-body="Revogar uma sessão invalida o hash do token imediatamente no banco D1. O dispositivo precisará autenticar novamente.">i</button>
        </div>
        <p class="lead" id="sessions-lead">Carregando sessões conectadas...</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-danger" id="btn-revoke-others">Revogar todas as outras</button>
      </div>
    </div>
    <section class="grid-12 stagger" id="sessions-list"></section>`,
    ['/js/console-sec.js'],
  );
}

export function renderAuditoriaPage(): string {
  return renderConsolePage(
    'auditoria',
    'Auditoria',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1>Log de auditoria</h1>
          <button type="button" class="info-btn" aria-label="Sobre retenção de auditoria" aria-expanded="false"
            data-popover-title="Trilha persistida no D1"
            data-popover-body="Cada ação administrativa e de segurança é gravada no banco D1. Exporte o recorte filtrado em CSV ou JSON a qualquer momento.">i</button>
        </div>
        <p class="lead" id="audit-lead">Carregando eventos registrados...</p>
      </div>
      <div class="page-actions">
        <button type="button" class="btn btn-primary" id="btn-export-csv">Exportar CSV</button>
        <div class="more-menu-wrap" data-more-menu>
          <button type="button" class="btn btn-outline btn-more" data-more-trigger aria-haspopup="menu" aria-expanded="false" aria-label="Mais ações">⋯</button>
          <div class="dropdown-menu" role="menu">
            <button type="button" class="dropdown-item" id="btn-export-json-audit" role="menuitem">Exportar JSON</button>
          </div>
        </div>
      </div>
    </div>
    <section class="card">
      <div class="filter-row-clean">
        <input class="input filter-search" id="a-search" type="search" placeholder="Buscar ação, alvo ou IP...">
        <button type="button" class="btn btn-outline btn-sm" id="btn-audit-filters" aria-expanded="false" aria-controls="audit-filters-panel">Filtros</button>
        <div class="chip-group" id="audit-active-chips"></div>
      </div>
      <div class="filter-panel hidden" id="audit-filters-panel">
        <div class="filter-combo-wrap">
          <select class="select" id="a-type" aria-label="Tipo de evento">
            <option value="">Todos os tipos</option>
            <option value="autenticacao">Autenticação</option>
            <option value="aplicacao">Aplicação</option>
            <option value="usuario">Usuário</option>
            <option value="sessao">Sessão</option>
            <option value="seguranca">Segurança</option>
            <option value="cobranca">Cobrança</option>
            <option value="auditoria">Auditoria</option>
          </select>
        </div>
        <div class="filter-combo-wrap">
          <select class="select" id="a-actor" aria-label="Usuário"><option value="">Todos os usuários</option></select>
        </div>
        <div class="filter-combo-wrap">
          <select class="select" id="a-period" aria-label="Período"><option value="">Todo o período</option></select>
        </div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Hora</th><th>Ator</th><th>Ação</th><th>Alvo</th><th>IP</th></tr></thead>
          <tbody id="audit-tbody"></tbody>
        </table>
      </div>
    </section>`,
    ['/js/console-sec.js'],
  );
}
