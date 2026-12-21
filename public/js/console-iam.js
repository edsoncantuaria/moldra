(async function () {
  const C = window.Moldra;
  if (!C) return;
  const page = document.body.dataset.page;
  if (!['painel', 'apps', 'usuarios', 'papeis'].includes(page)) return;
  const me = await C.mountConsole();
  if (!me) return;

  if (page === 'painel') {
    const res = await C.api('/api/dashboard');
    if (!res.ok) return;
    const { kpis, securityScore, gaps, recentAudit } = res.data;
    const org = me.organization;
    const firstName = me.user.name.split(' ')[0];
    document.getElementById('greeting').textContent = `Bom dia, ${firstName} · ${org.name}`;
    document.getElementById('kpi-sessions').textContent = String(kpis.activeSessions);
    document.getElementById('kpi-apps').textContent = String(kpis.activeApps);
    document.getElementById('kpi-apps-meta').textContent = kpis.appsLimit ? `(de ${kpis.appsLimit})` : '';
    document.getElementById('kpi-users').textContent = String(kpis.activeUsers);
    document.getElementById('kpi-users-meta').textContent = kpis.pendingInvites > 0
      ? `+ ${kpis.pendingInvites} convite(s) pendente(s)`
      : 'nenhum convite pendente';
    const usersTile = document.getElementById('kpi-users-tile');
    if (usersTile && kpis.pendingInvites > 0) usersTile.classList.add('kpi-tile-alert');
    document.getElementById('kpi-sso').textContent = kpis.ssoLoginsMonth.toLocaleString('pt-BR');

    // Disco dentado pequeno coerente com a identidade verde-cofre e ouro contido
    
    document.getElementById('score-badge').textContent = `Segurança ${securityScore}/100`;
    const sealRing = document.getElementById('score-seal-ring');
    if (sealRing) sealRing.innerHTML = '<span aria-hidden="true" style="display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--accent);"></span>';
    const gapsBadge = document.getElementById('gaps-count-badge');
    if (gapsBadge) {
      gapsBadge.innerHTML = gaps.length === 0
        ? C.badge('ativo', 'Em dia')
        : C.badge('pendente', `${gaps.length} pendência${gaps.length > 1 ? 's' : ''}`);
    }

    const renderDialSvg = () => `<div role="img" aria-label="Pontuação ${securityScore} de 100" style="background:#4A1F2B;color:#F5EDEE;border-radius:6px;padding:18px 22px;text-align:left;min-width:132px;">
        <div style="font-size:2rem;font-weight:600;line-height:1;font-variant-numeric:tabular-nums;">${securityScore}<span style="font-size:.95rem;color:#D8C3C9;">/100</span></div>
        <div style="font-size:.78rem;color:#D8C3C9;margin-top:6px;letter-spacing:.06em;text-transform:uppercase;">Postura de segurança</div></div>`;

    const renderGapsHtml = () => (gaps.length === 0
      ? `<div class="todo-item"><span><strong>Tudo em ordem</strong> — MFA completo e chaves em dia.</span><a href="/auditoria" class="btn btn-outline btn-sm">Ver auditoria</a></div>`
      : gaps.map((g) => `<div class="todo-item"><div><strong>${C.esc(g.label)}</strong><div class="muted" style="font-size:0.8rem;">${C.esc(g.detail)}</div></div><a href="${g.href}" class="btn btn-outline btn-sm">Resolver →</a></div>`).join(''));

    document.getElementById('security-dial-svg').innerHTML = renderDialSvg();
    document.getElementById('security-gaps').innerHTML = renderGapsHtml();

    const openSecurityDrawer = () => C.openDrawer({
      title: 'Pendências de segurança',
      subtitle: `Pontuação atual: ${securityScore}/100 · ${org.name}`,
      bodyHtml: `<div class="security-dial-box" style="justify-content:center;padding:8px 0;">
          ${renderDialSvg()}
        </div>
        <p class="muted" style="font-size:12px;">A nota soma cobertura de MFA da equipe e rotação de chaves OAuth abaixo de 90 dias. Resolva os itens abaixo para chegar a 100/100.</p>
        <div style="display:flex;flex-direction:column;gap:0.5rem;">${renderGapsHtml()}</div>
        <div class="mt-1"><a href="/auditoria" class="btn btn-outline btn-sm btn-block">Ver log de auditoria</a></div>`,
    });
    const scoreSealBtn = document.getElementById('score-seal');
    if (scoreSealBtn) scoreSealBtn.addEventListener('click', openSecurityDrawer);
    const dialTriggerBtn = document.getElementById('btn-open-security-drawer');
    if (dialTriggerBtn) dialTriggerBtn.addEventListener('click', openSecurityDrawer);

    document.getElementById('plan-card-name').textContent = org.planName;
    document.getElementById('plan-card-status').innerHTML = C.badge(org.subscriptionStatus === 'cancelando' ? 'pendente' : 'ativo');
    const mauSummary = kpis.mauLimit ? `${kpis.mauCurrent}/${kpis.mauLimit} MAU` : `${kpis.mauCurrent} MAU`;
    const planMauEl = document.getElementById('plan-mau-summary');
    if (planMauEl) planMauEl.textContent = mauSummary;

    const billingLine = org.subscriptionStatus === 'cancelando'
      ? `Cancela em ${org.nextBillingDate || 'fim do ciclo'} · acesso mantido até lá`
      : `Próxima cobrança: ${org.nextBillingDate || 'Plano Grátis'} · ${org.paymentMethod}`;
    const mauText = kpis.mauLimit ? `${kpis.mauCurrent} / ${kpis.mauLimit}` : `${kpis.mauCurrent} · ilimitado`;
    const mauPct = kpis.mauLimit ? `${Math.min(100, (kpis.mauCurrent / kpis.mauLimit) * 100).toFixed(1)}%` : '100%';
    const appsUsageText = kpis.appsLimit ? `${kpis.activeApps} / ${kpis.appsLimit}` : `${kpis.activeApps} · ilimitadas`;
    const appsUsagePct = kpis.appsLimit ? `${Math.min(100, (kpis.activeApps / kpis.appsLimit) * 100).toFixed(1)}%` : '100%';

    const openPlanUsageDrawer = () => C.openDrawer({
      title: `Plano ${org.planName}`,
      subtitle: billingLine,
      bodyHtml: `<div class="flex items-center justify-between"><span class="muted">Status da assinatura</span>${C.badge(org.subscriptionStatus === 'cancelando' ? 'pendente' : 'ativo')}</div>
        <div class="card-soft">
          <div class="flex items-center justify-between" style="font-size:12px;margin-bottom:6px;">
            <span>Usuários ativos no mês (MAU)</span>
            <strong class="mono">${C.esc(mauText)}</strong>
          </div>
          <div class="meter"><div class="meter-fill" style="width:${mauPct};"></div></div>
        </div>
        <div class="card-soft">
          <div class="flex items-center justify-between" style="font-size:12px;margin-bottom:6px;">
            <span>Aplicações OAuth</span>
            <strong class="mono">${C.esc(appsUsageText)}</strong>
          </div>
          <div class="meter"><div class="meter-fill" style="width:${appsUsagePct};"></div></div>
        </div>
        <a href="/planos" class="btn btn-primary btn-block">Gerenciar plano</a>`,
    });
    const planUsageBtn = document.getElementById('btn-plan-usage-drawer');
    if (planUsageBtn) planUsageBtn.addEventListener('click', openPlanUsageDrawer);

    document.getElementById('recent-audit-body').innerHTML = recentAudit.map((ev) => `<tr class="${ev.severity === 'alerta' ? 'row-alert' : ''}">
      <td class="mono" style="white-space:nowrap;">${C.esc(ev.time)}</td><td>${C.esc(ev.actor)}</td>
      <td>${ev.severity === 'alerta' ? C.badge('alerta') + ' ' : ''}${C.esc(ev.action)}</td>
      <td class="muted">${C.esc(ev.target)}</td><td class="mono">${C.esc(ev.ip)}</td></tr>`).join('');
  }

  if (page === 'apps') {
    let apps = [];
    const showSecret = (title, cid, sec, note) => C.openModal({
      title, subtitle: 'Guarde agora — não será exibido de novo',
      bodyHtml: `<div class="demo-hint mb-2">${C.esc(note)}</div>
        <div class="field"><label>client_id</label><div class="secret-box"><span class="mono" style="word-break:break-all;">${C.esc(cid)}</span><button type="button" class="btn btn-soft btn-sm" id="cp-cid">Copiar</button></div></div>
        <div class="field"><label>client_secret (exibição única)</label><div class="secret-box"><span class="mono" style="word-break:break-all;">${C.esc(sec)}</span><button type="button" class="btn btn-soft btn-sm" id="cp-sec">Copiar</button></div></div>`,
      footHtml: `<button type="button" class="btn btn-primary" data-modal-close>Já guardei o segredo</button>`,
      onMount(bd) { bd.querySelector('#cp-cid').addEventListener('click', () => C.copyText(cid, 'client_id')); bd.querySelector('#cp-sec').addEventListener('click', () => C.copyText(sec, 'client_secret')); },
    });

    async function loadApps() {
      const res = await C.api('/api/apps');
      if (!res.ok) return;
      apps = res.data.apps;
      const tbody = document.getElementById('apps-tbody');
      if (apps.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><p class="muted">Nenhuma aplicação conectada ainda.</p><button type="button" class="btn btn-primary btn-sm" id="btn-empty-new-app">Criar aplicação</button></div></td></tr>`;
        const eb = document.getElementById('btn-empty-new-app');
        if (eb) eb.addEventListener('click', openNewApp);
        return;
      }
      tbody.innerHTML = apps.map((a) => `<tr class="clickable" data-app-id="${C.esc(a.id)}">
        <td><strong>${C.esc(a.name)}</strong>${a.needsRotation ? `<div class="mt-1">${C.badge('pendente', 'Girar chave')}</div>` : ''}</td>
        <td><span class="mono">${C.esc(a.clientId)}</span></td><td>${C.scopeTags(a.scopes)}</td>
        <td class="num-display">${a.loginsMonth}</td><td class="muted">${C.esc(a.lastLogin)}</td><td>${C.badge(a.status)}</td></tr>`).join('');
      tbody.querySelectorAll('tr[data-app-id]').forEach((row) => row.addEventListener('click', () => {
        const app = apps.find((x) => x.id === row.dataset.appId);
        if (!app) return;
        C.openDrawer({
          title: app.name, subtitle: app.description,
          bodyHtml: `<div class="flex items-center justify-between"><span class="muted">Status</span>${C.badge(app.status)}</div>
            <div class="card-soft"><div class="muted" style="font-size:0.78rem;">client_id</div><div class="flex items-center justify-between gap-2 mt-1"><span class="mono">${C.esc(app.clientId)}</span><button type="button" class="btn btn-soft btn-sm" id="dr-cp">Copiar</button></div></div>
            <div class="card-soft"><div class="muted" style="font-size:0.78rem;">URIs de redirecionamento</div><div class="mono mt-1" style="font-size:0.8rem;">${app.redirectUris.map(C.esc).join('<br>')}</div></div>
            <div><div class="muted mb-1" style="font-size:0.82rem;">Escopos</div>${C.scopeTags(app.scopes)}</div>
            <div style="display:flex;flex-direction:column;gap:0.55rem;">
              <a href="/consentimento?app=${encodeURIComponent(app.id)}" class="btn btn-primary btn-block">Testar consentimento SSO</a>
              <button type="button" class="btn btn-outline btn-block" id="dr-rot">Girar chave (client_secret)</button>
              <button type="button" class="btn btn-soft btn-block" id="dr-edit">Editar aplicação</button>
              <button type="button" class="btn ${app.status === 'revogada' ? 'btn-soft' : 'btn-danger'} btn-block" id="dr-rev">${app.status === 'revogada' ? 'Reativar aplicação' : 'Revogar aplicação'}</button>
            </div>`,
          onMount(bd) {
            bd.querySelector('#dr-cp').addEventListener('click', () => C.copyText(app.clientId, 'client_id'));
            bd.querySelector('#dr-edit').addEventListener('click', () => C.openModal({
              title: 'Editar aplicação', subtitle: 'Nome, descrição e URI de redirecionamento.',
              bodyHtml: `<form id="form-edit-app" novalidate>
                <div class="field"><label for="ea-name">Nome</label><input class="input" id="ea-name" value="${C.esc(app.name)}" required><span class="field-error"></span></div>
                <div class="field"><label for="ea-desc">Descrição</label><input class="input" id="ea-desc" value="${C.esc(app.description)}"></div>
                <div class="field"><label for="ea-uri">URI de redirecionamento</label><input class="input mono" id="ea-uri" value="${C.esc(app.redirectUris[0] || '')}" required><span class="field-error"></span></div>
                <div class="modal-foot"><button type="button" class="btn btn-soft" data-modal-close>Cancelar</button><button type="submit" class="btn btn-primary">Salvar aplicação</button></div></form>`,
              onMount(mbd) {
                mbd.querySelector('#form-edit-app').addEventListener('submit', async (e) => {
                  e.preventDefault();
                  const r = await C.api(`/api/apps/${app.id}`, { method: 'PATCH', body: JSON.stringify({ name: mbd.querySelector('#ea-name').value, description: mbd.querySelector('#ea-desc').value, redirectUri: mbd.querySelector('#ea-uri').value }) });
                  if (!r.ok) { C.toast(r.data.error, 'error'); return; }
                  C.closeModal(); C.closeDrawer(); await loadApps(); C.toast('Aplicação atualizada');
                });
              },
            }));
            bd.querySelector('#dr-rot').addEventListener('click', async () => {
              const r = await C.api(`/api/apps/${app.id}/rotate`, { method: 'POST' });
              if (!r.ok) { C.toast(r.data.error, 'error'); return; }
              C.closeDrawer(); await loadApps();
              showSecret('Nova chave de ' + app.name, r.data.clientId, r.data.clientSecret, 'A chave anterior foi invalidada e auditada.');
            });
            bd.querySelector('#dr-rev').addEventListener('click', async () => {
              const r = await C.api(`/api/apps/${app.id}/revoke`, { method: 'POST' });
              if (!r.ok) { C.toast(r.data.error, 'error'); return; }
              C.closeDrawer(); await loadApps(); C.toast('Status da aplicação atualizado', { actionLabel: 'Ver auditoria', actionHref: '/auditoria' });
            });
          },
        });
      }));
    }

    const openNewApp = () => C.openModal({
      title: 'Nova aplicação OAuth', subtitle: 'Crie um cliente para conectar um novo app ao Moldra.',
      bodyHtml: `<form id="form-new-app" novalidate>
        <div class="field"><label for="na-name">Nome da aplicação</label><input class="input" id="na-name" required><span class="field-error"></span></div>
        <div class="field"><label for="na-uri">URI de redirecionamento</label><input class="input mono" id="na-uri" placeholder="https://app.exemplo.com/callback" required><span class="field-error"></span></div>
        <div class="field"><label>Escopos</label><div class="flex gap-2 wrap mt-1">
          <label class="check-row"><input type="checkbox" name="scope" value="openid" checked> openid</label>
          <label class="check-row"><input type="checkbox" name="scope" value="profile" checked> profile</label>
          <label class="check-row"><input type="checkbox" name="scope" value="email" checked> email</label>
          <label class="check-row"><input type="checkbox" name="scope" value="offline_access"> offline_access</label>
        </div></div>
        <div class="modal-foot"><button type="button" class="btn btn-soft" data-modal-close>Cancelar</button><button type="submit" class="btn btn-primary">Criar aplicação</button></div></form>`,
      onMount(bd) {
        bd.querySelector('#form-new-app').addEventListener('submit', async (e) => {
          e.preventDefault();
          const nameEl = bd.querySelector('#na-name'); const uriEl = bd.querySelector('#na-uri');
          const scopes = Array.from(bd.querySelectorAll('input[name="scope"]:checked')).map((x) => x.value);
          const r = await C.api('/api/apps', { method: 'POST', body: JSON.stringify({ name: nameEl.value, redirectUri: uriEl.value, scopes }) });
          if (!r.ok) { C.setFieldError(r.data.field === 'redirectUri' ? uriEl : nameEl, r.data.error); return; }
          C.closeModal(); await loadApps();
          showSecret('Aplicação criada', r.data.clientId, r.data.clientSecret, 'Apenas o hash SHA-256 fica salvo no banco D1.');
        });
      },
    });
    document.getElementById('btn-new-app').addEventListener('click', openNewApp);
    await loadApps();
    if (new URLSearchParams(window.location.search).get('new') === '1') openNewApp();
  }

  if (page === 'usuarios') {
    let users = []; let rolesList = []; let statusFilter = '';
    const searchEl = document.getElementById('f-search'); const roleEl = document.getElementById('f-role');
    const chipsWrap = document.getElementById('f-status-chips');
    const activeChipsEl = document.getElementById('f-active-chips');

    function setRoleFilter(val) {
      roleEl.value = val;
      roleEl.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function setStatusFilter(val) {
      statusFilter = val;
      if (chipsWrap) {
        chipsWrap.querySelectorAll('[data-status-chip]').forEach((b) => {
          b.classList.toggle('active', b.dataset.statusChip === statusFilter);
        });
      }
      renderUsers();
    }

    function renderActiveChips() {
      if (!activeChipsEl) return;
      const chips = [];
      if (roleEl.value) chips.push({ label: 'Papel: ' + roleEl.value, clear: () => setRoleFilter('') });
      activeChipsEl.innerHTML = chips.map((c, i) => `<button type="button" class="filter-chip active" data-clear-role-chip="${i}">${C.esc(c.label)} ×</button>`).join('');
      activeChipsEl.querySelectorAll('[data-clear-role-chip]').forEach((b) => b.addEventListener('click', () => {
        chips[Number(b.dataset.clearRoleChip)].clear();
      }));
    }

    function renderUsers() {
      renderActiveChips();
      const q = C.norm(searchEl.value); const rf = roleEl.value; const sf = statusFilter;
      const ativos = users.filter((u) => u.status === 'ativo').length;
      const pend = users.filter((u) => u.status === 'pendente').length;
      document.getElementById('users-summary').textContent = `${ativos} usuário(s) ativo(s) e ${pend} convite(s) pendente(s) na ${me.organization.name}.`;
      const filtered = users.filter((u) => {
        if (q && !C.norm(u.name + ' ' + u.email).includes(q)) return false;
        if (rf && u.role !== rf) return false;
        if (sf === 'sem-mfa') return u.status === 'ativo' && !u.mfaEnabled;
        if (sf && u.status !== sf) return false;
        return true;
      });
      const tbody = document.getElementById('users-tbody');
      const hasFilters = Boolean(q || rf || sf);
      tbody.innerHTML = filtered.length === 0
        ? `<tr><td colspan="6"><div class="empty-state"><p class="muted">${hasFilters ? 'Nenhum usuário corresponde aos filtros atuais.' : 'Nenhum usuário cadastrado ainda.'}</p>${hasFilters ? '<button type="button" class="btn btn-outline btn-sm" id="btn-clear-user-filters">Limpar filtros</button>' : '<button type="button" class="btn btn-primary btn-sm" id="btn-empty-invite">Convidar usuário</button>'}</div></td></tr>`
        : filtered.map((u) => `<tr class="clickable ${u.status === 'ativo' && !u.mfaEnabled ? 'row-alert' : ''}" data-uid="${C.esc(u.id)}">
            <td><strong>${C.esc(u.name)}</strong></td><td class="mono">${C.esc(u.email)}</td><td>${C.esc(u.role)}</td>
            <td>${u.status === 'pendente' ? '<span class="muted">Aguardando</span>' : C.badge(u.mfaEnabled ? 'ativo' : 'alerta', u.mfaEnabled ? 'MFA ativo' : 'MFA inativo')}</td>
            <td>${C.badge(u.status)}</td><td class="muted">${C.esc(u.lastAccess)}</td></tr>`).join('');
      const clrBtn = document.getElementById('btn-clear-user-filters');
      if (clrBtn) clrBtn.addEventListener('click', () => { searchEl.value = ''; setRoleFilter(''); setStatusFilter(''); });
      const empInv = document.getElementById('btn-empty-invite');
      if (empInv) empInv.addEventListener('click', openInvite);
      tbody.querySelectorAll('tr[data-uid]').forEach((row) => row.addEventListener('click', () => {
        const u = users.find((x) => x.id === row.dataset.uid);
        if (!u) return;
        C.openDrawer({
          title: u.name, subtitle: u.email,
          bodyHtml: `<div class="flex items-center justify-between"><span class="muted">Status</span>${C.badge(u.status)}</div>
            ${u.kind === 'user' ? `<div class="card-soft"><div class="field" style="margin:0;"><label for="dr-role">Papel</label><select class="select" id="dr-role">${rolesList.map((r) => `<option value="${C.esc(r.id)}" ${r.id === u.roleId ? 'selected' : ''}>${C.esc(r.name)}</option>`).join('')}</select></div></div>` : ''}
            <div style="display:flex;flex-direction:column;gap:0.55rem;">
              ${u.kind === 'user' ? `<button type="button" class="btn btn-soft btn-block" id="dr-rst">Enviar redefinição de senha</button>` : ''}
              ${u.kind !== 'user' ? `<button type="button" class="btn btn-soft btn-block" id="dr-resend">Reenviar convite (nova validade de 7 dias)</button>
              <button type="button" class="btn btn-danger btn-block" id="dr-cancel-invite">Cancelar convite</button>` : ''}
              ${!u.isCurrentUser && u.kind === 'user' ? `<button type="button" class="btn btn-outline btn-block" id="dr-blk">${u.status === 'bloqueado' ? 'Desbloquear' : 'Bloquear usuário'}</button>` : ''}
              ${!u.isCurrentUser ? `<button type="button" class="btn btn-danger btn-block" id="dr-del">Remover da organização</button>` : ''}
            </div>`,
          onMount(bd) {
            const rSel = bd.querySelector('#dr-role');
            if (rSel) rSel.addEventListener('change', async () => {
              const r = await C.api(`/api/users/${u.id}/role`, { method: 'PATCH', body: JSON.stringify({ roleId: rSel.value }) });
              if (!r.ok) { C.toast(r.data.error, 'error'); return; }
              await loadUsers(); C.toast('Papel atualizado');
            });
            const rst = bd.querySelector('#dr-rst');
            if (rst) rst.addEventListener('click', async () => {
              const r = await C.api(`/api/users/${u.id}/reset-password`, { method: 'POST' });
              if (r.ok) C.toast('E-mail de redefinição enviado'); else C.toast(r.data.error, 'error');
            });
            const blk = bd.querySelector('#dr-blk');
            if (blk) blk.addEventListener('click', async () => {
              const r = await C.api(`/api/users/${u.id}/block`, { method: 'POST' });
              if (r.ok) { C.closeDrawer(); await loadUsers(); C.toast('Status do usuário atualizado'); }
            });
            const resend = bd.querySelector('#dr-resend');
            if (resend) resend.addEventListener('click', async () => {
              const r = await C.api(`/api/invites/${u.id}/resend`, { method: 'POST' });
              if (r.ok) { C.closeDrawer(); await loadUsers(); C.toast('Convite reenviado com nova validade'); } else C.toast(r.data.error, 'error');
            });
            const cancelInvite = bd.querySelector('#dr-cancel-invite');
            if (cancelInvite) cancelInvite.addEventListener('click', async () => {
              const r = await C.api(`/api/invites/${u.id}`, { method: 'DELETE' });
              if (r.ok) { C.closeDrawer(); await loadUsers(); C.toast('Convite cancelado'); } else C.toast(r.data.error, 'error');
            });
            const del = bd.querySelector('#dr-del');
            if (del) del.addEventListener('click', async () => {
              const r = await C.api(`/api/users/${u.id}`, { method: 'DELETE' });
              if (r.ok) { C.closeDrawer(); await loadUsers(); C.toast('Usuário removido'); }
            });
          },
        });
      }));
    }

    async function loadUsers() {
      const res = await C.api('/api/users');
      if (!res.ok) return;
      users = res.data.users; rolesList = res.data.roles;
      const cur = roleEl.value;
      roleEl.innerHTML = `<option value="">Todos os papéis</option>` + rolesList.map((r) => `<option value="${C.esc(r.name)}">${C.esc(r.name)}</option>`).join('');
      roleEl.value = cur;
      renderUsers();
    }

    const openInvite = () => C.openModal({
      title: 'Convidar usuário', subtitle: 'Gera convite válido por 7 dias com o papel escolhido.',
      bodyHtml: `<form id="form-inv" novalidate>
        <div class="field"><label for="inv-name">Nome (opcional)</label><input class="input" id="inv-name"></div>
        <div class="field"><label for="inv-email">E-mail</label><input class="input" id="inv-email" type="email" required><span class="field-error"></span></div>
        <div class="field"><label for="inv-role">Papel</label><select class="select" id="inv-role">${rolesList.map((r) => `<option value="${C.esc(r.id)}">${C.esc(r.name)}</option>`).join('')}</select></div>
        <div class="modal-foot"><button type="button" class="btn btn-soft" data-modal-close>Cancelar</button><button type="submit" class="btn btn-primary">Enviar convite</button></div></form>`,
      onMount(bd) {
        bd.querySelector('#form-inv').addEventListener('submit', async (e) => {
          e.preventDefault();
          const emailEl = bd.querySelector('#inv-email');
          const r = await C.api('/api/users/invite', { method: 'POST', body: JSON.stringify({ name: bd.querySelector('#inv-name').value, email: emailEl.value, roleId: bd.querySelector('#inv-role').value }) });
          if (!r.ok) { C.setFieldError(emailEl, r.data.error); return; }
          C.closeModal(); await loadUsers();
          C.toast('Convite enviado', { actionLabel: 'Ver pendentes', onAction: () => setStatusFilter('pendente') });
        });
      },
    });
    [searchEl, roleEl].forEach((el) => { el.addEventListener('input', renderUsers); el.addEventListener('change', renderUsers); });
    if (chipsWrap) {
      chipsWrap.querySelectorAll('[data-status-chip]').forEach((b) => {
        b.addEventListener('click', () => setStatusFilter(b.dataset.statusChip || ''));
      });
    }
    document.getElementById('btn-invite').addEventListener('click', openInvite);
    await loadUsers();
    if (new URLSearchParams(window.location.search).get('invite') === '1') openInvite();
  }

  if (page === 'papeis') {
    let rolesData = []; let resources = []; let actions = []; let selectedId = '';
    function renderRoles() {
      const host = document.getElementById('roles-list');
      host.innerHTML = rolesData.map((r) => {
        const active = r.id === selectedId;
        return `<button type="button" class="card" data-rid="${C.esc(r.id)}" style="text-align:left;width:100%;border-color:${active ? 'var(--ouro)' : 'var(--linha)'};border-width:${active ? '2px' : '1px'};">
          <div class="flex items-center justify-between gap-2"><strong>${C.esc(r.name)}</strong><span class="badge ${active ? 'badge-atual' : 'badge-pendente'}">${r.userCount} usuário(s)</span></div>
          <p class="muted mt-1" style="font-size:0.83rem;">${C.esc(r.description)}</p></button>`;
      }).join('');
      host.querySelectorAll('[data-rid]').forEach((b) => b.addEventListener('click', () => { selectedId = b.dataset.rid; renderRoles(); renderMatrix(); }));
    }
    function renderMatrix() {
      const role = rolesData.find((r) => r.id === selectedId) || rolesData[0];
      if (!role) return;
      document.getElementById('matrix-role-name').textContent = role.name;
      document.getElementById('matrix-role-desc').textContent = role.description;
      document.getElementById('matrix-role-badge').innerHTML = (role.locked ? C.badge('bloqueado', 'Protegido') : C.badge('ativo', 'Editável')) + (role.locked ? '' : ' <button type="button" class="btn btn-danger btn-sm" id="btn-delete-role">Excluir papel</button>');
      const delRole = document.getElementById('btn-delete-role');
      if (delRole) delRole.addEventListener('click', async () => {
        const r = await C.api(`/api/roles/${role.id}`, { method: 'DELETE' });
        if (!r.ok) { C.toast(r.data.error, 'error'); return; }
        selectedId = ''; await loadRoles(); C.toast('Papel excluído');
      });
      const tbody = document.getElementById('matrix-tbody');
      tbody.innerHTML = resources.map((res) => `<tr><td><strong>${C.esc(res)}</strong></td>${actions.map((act) => `<td style="text-align:center;"><input type="checkbox" data-res="${C.esc(res)}" data-act="${C.esc(act)}" ${role.permissions[res]?.[act] ? 'checked' : ''} ${role.locked ? 'disabled' : ''}></td>`).join('')}</tr>`).join('');
      if (!role.locked) {
        tbody.querySelectorAll('input[type="checkbox"]').forEach((cb) => cb.addEventListener('change', async () => {
          role.permissions[cb.dataset.res][cb.dataset.act] = cb.checked;
          const r = await C.api(`/api/roles/${role.id}/permissions`, { method: 'PATCH', body: JSON.stringify({ permissions: role.permissions, summary: `${cb.dataset.act} em ${cb.dataset.res}` }) });
          C.toast(r.ok ? 'Permissão salva no servidor' : r.data.error, r.ok ? '' : 'error');
        }));
      }
    }
    async function loadRoles() {
      const res = await C.api('/api/roles');
      if (!res.ok) return;
      rolesData = res.data.roles; resources = res.data.resources; actions = res.data.actions;
      if (!selectedId && rolesData[1]) selectedId = rolesData[1].id;
      renderRoles(); renderMatrix();
    }
    document.getElementById('btn-new-role').addEventListener('click', () => C.openModal({
      title: 'Nova função', subtitle: 'Crie um papel personalizado.',
      bodyHtml: `<form id="form-nr" novalidate><div class="field"><label for="nr-name">Nome</label><input class="input" id="nr-name" required><span class="field-error"></span></div>
        <div class="field"><label for="nr-desc">Descrição</label><input class="input" id="nr-desc"></div>
        <div class="modal-foot"><button type="button" class="btn btn-soft" data-modal-close>Cancelar</button><button type="submit" class="btn btn-primary">Criar função</button></div></form>`,
      onMount(bd) {
        bd.querySelector('#form-nr').addEventListener('submit', async (e) => {
          e.preventDefault();
          const nameEl = bd.querySelector('#nr-name');
          const r = await C.api('/api/roles', { method: 'POST', body: JSON.stringify({ name: nameEl.value, description: bd.querySelector('#nr-desc').value, permissions: {} }) });
          if (!r.ok) { C.setFieldError(nameEl, r.data.error); return; }
          selectedId = r.data.id; C.closeModal(); await loadRoles(); C.toast('Função criada');
        });
      },
    }));
    await loadRoles();
  }
})();
