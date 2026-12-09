(async function () {
  const C = window.Cofre;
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
    document.getElementById('greeting').textContent = 'Bom dia, ' + me.user.name.split(' ')[0];
    document.getElementById('greeting-sub').textContent = `${org.name} · Plano ${org.planName}`;
    document.getElementById('kpi-sessions').textContent = String(kpis.activeSessions);
    document.getElementById('kpi-apps').textContent = String(kpis.activeApps);
    document.getElementById('kpi-apps-meta').textContent = kpis.appsLimit ? `de ${kpis.appsLimit} no plano ${org.planName}` : `ilimitadas no plano ${org.planName}`;
    document.getElementById('kpi-users').textContent = String(kpis.activeUsers);
    document.getElementById('kpi-users-meta').textContent = `+ ${kpis.pendingInvites} convite(s) pendente(s)`;
    document.getElementById('kpi-sso').textContent = kpis.ssoLoginsMonth.toLocaleString('pt-BR');
    document.getElementById('score-badge').textContent = `● ${securityScore}/100`;

    const r = 46; const circ = 2 * Math.PI * r; const offset = circ * (1 - securityScore / 100);
    let ticks = '';
    for (let i = 0; i < 12; i++) ticks += `<line x1="60" y1="6" x2="60" y2="12" stroke="#B08D3C" stroke-width="${i % 3 === 0 ? 2.2 : 1.3}" transform="rotate(${i * 30} 60 60)"/>`;
    document.getElementById('security-dial-svg').innerHTML = `<svg width="128" height="128" viewBox="0 0 120 120" role="img" aria-label="Pontuação ${securityScore} de 100">
      <circle cx="60" cy="60" r="56" fill="none" stroke="var(--linha)" stroke-width="1.5"/>${ticks}
      <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--surface-soft)" stroke-width="8"/>
      <circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--latao)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 60 60)"/>
      <text x="60" y="58" text-anchor="middle" font-family="Source Serif 4, serif" font-weight="700" font-size="25" fill="var(--tinta)">${securityScore}</text>
      <text x="60" y="75" text-anchor="middle" font-family="Schibsted Grotesk, sans-serif" font-size="11" fill="var(--muted)">de 100</text></svg>`;

    const gapsHost = document.getElementById('security-gaps');
    gapsHost.innerHTML = gaps.length === 0
      ? `<div class="todo-item"><span><strong>Tudo em ordem</strong> — MFA completo e chaves em dia.</span>${C.badge('ativo')}</div>`
      : gaps.map((g) => `<div class="todo-item"><div><strong>${C.esc(g.label)}</strong><div class="muted" style="font-size:0.8rem;">${C.esc(g.detail)}</div></div><a href="${g.href}" class="btn btn-outline btn-sm">Resolver →</a></div>`).join('');

    document.getElementById('plan-card-name').textContent = org.planName;
    document.getElementById('plan-card-status').innerHTML = C.badge(org.subscriptionStatus === 'cancelando' ? 'pendente' : 'ativo');
    document.getElementById('plan-billing-line').textContent = org.subscriptionStatus === 'cancelando'
      ? `Cancela em ${org.nextBillingDate || 'fim do ciclo'} · acesso mantido até lá`
      : `Próxima cobrança: ${org.nextBillingDate || 'Plano Grátis'} · ${org.paymentMethod}`;

    document.getElementById('mau-text').textContent = kpis.mauLimit ? `${kpis.mauCurrent} / ${kpis.mauLimit}` : `${kpis.mauCurrent} · ilimitado`;
    document.getElementById('mau-bar').style.width = kpis.mauLimit ? `${Math.min(100, (kpis.mauCurrent / kpis.mauLimit) * 100).toFixed(1)}%` : '100%';
    document.getElementById('apps-usage-text').textContent = kpis.appsLimit ? `${kpis.activeApps} / ${kpis.appsLimit}` : `${kpis.activeApps} · ilimitadas`;
    document.getElementById('apps-usage-bar').style.width = kpis.appsLimit ? `${Math.min(100, (kpis.activeApps / kpis.appsLimit) * 100).toFixed(1)}%` : '100%';

    document.getElementById('recent-audit-body').innerHTML = recentAudit.map((ev) => `<tr class="${ev.severity === 'alerta' ? 'row-alert' : ''}">
      <td class="mono" style="white-space:nowrap;">${C.esc(ev.time)}</td><td>${C.esc(ev.actor)}</td>
      <td>${ev.severity === 'alerta' ? C.badge('alerta') + ' ' : ''}${C.esc(ev.action)}</td>
      <td class="muted">${C.esc(ev.target)}</td><td class="mono">${C.esc(ev.ip)}</td></tr>`).join('');
  }

  if (page === 'apps') {
    let apps = [];
    const showSecret = (title, cid, sec, note) => C.openModal({
      title, subtitle: 'Guarde agora — não mostraremos de novo',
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
              <button type="button" class="btn ${app.status === 'revogada' ? 'btn-soft' : 'btn-danger'} btn-block" id="dr-rev">${app.status === 'revogada' ? 'Reativar aplicação' : 'Revogar aplicação'}</button>
            </div>`,
          onMount(bd) {
            bd.querySelector('#dr-cp').addEventListener('click', () => C.copyText(app.clientId, 'client_id'));
            bd.querySelector('#dr-rot').addEventListener('click', async () => {
              const r = await C.api(`/api/apps/${app.id}/rotate`, { method: 'POST' });
              if (!r.ok) { C.toast(r.data.error, 'error'); return; }
              C.closeDrawer(); await loadApps();
              showSecret('Nova chave de ' + app.name, r.data.clientId, r.data.clientSecret, 'A chave anterior foi invalidada e auditada.');
            });
            bd.querySelector('#dr-rev').addEventListener('click', async () => {
              const r = await C.api(`/api/apps/${app.id}/revoke`, { method: 'POST' });
              if (!r.ok) { C.toast(r.data.error, 'error'); return; }
              C.closeDrawer(); await loadApps(); C.toast('Status da aplicação atualizado');
            });
          },
        });
      }));
    }

    const openNewApp = () => C.openModal({
      title: 'Nova aplicação OAuth', subtitle: 'Crie um cliente para conectar um novo app ao Cofre.',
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
    let users = []; let rolesList = [];
    const searchEl = document.getElementById('f-search'); const roleEl = document.getElementById('f-role'); const statusEl = document.getElementById('f-status');

    function renderUsers() {
      const q = C.norm(searchEl.value); const rf = roleEl.value; const sf = statusEl.value;
      const ativos = users.filter((u) => u.status === 'ativo').length;
      const pend = users.filter((u) => u.status === 'pendente').length;
      document.getElementById('users-summary').textContent = `${ativos} usuário(s) ativo(s) e ${pend} convite(s) pendente(s) na ${me.organization.name}.`;
      const filtered = users.filter((u) => (!q || C.norm(u.name + ' ' + u.email).includes(q)) && (!rf || u.role === rf) && (!sf || u.status === sf));
      const tbody = document.getElementById('users-tbody');
      tbody.innerHTML = filtered.length === 0
        ? `<tr><td colspan="6" class="muted" style="text-align:center;padding:1.5rem;">Nenhum usuário encontrado.</td></tr>`
        : filtered.map((u) => `<tr class="clickable ${u.status === 'ativo' && !u.mfaEnabled ? 'row-alert' : ''}" data-uid="${C.esc(u.id)}">
            <td><strong>${C.esc(u.name)}</strong></td><td class="mono">${C.esc(u.email)}</td><td>${C.esc(u.role)}</td>
            <td>${u.status === 'pendente' ? '<span class="muted">Aguardando</span>' : C.badge(u.mfaEnabled ? 'ativo' : 'alerta', u.mfaEnabled ? 'MFA ativo' : 'MFA inativo')}</td>
            <td>${C.badge(u.status)}</td><td class="muted">${C.esc(u.lastAccess)}</td></tr>`).join('');
      tbody.querySelectorAll('tr[data-uid]').forEach((row) => row.addEventListener('click', () => {
        const u = users.find((x) => x.id === row.dataset.uid);
        if (!u) return;
        C.openDrawer({
          title: u.name, subtitle: u.email,
          bodyHtml: `<div class="flex items-center justify-between"><span class="muted">Status</span>${C.badge(u.status)}</div>
            ${u.kind === 'user' ? `<div class="card-soft"><div class="field" style="margin:0;"><label for="dr-role">Papel</label><select class="select" id="dr-role">${rolesList.map((r) => `<option value="${C.esc(r.id)}" ${r.id === u.roleId ? 'selected' : ''}>${C.esc(r.name)}</option>`).join('')}</select></div></div>` : ''}
            <div style="display:flex;flex-direction:column;gap:0.55rem;">
              ${u.kind === 'user' ? `<button type="button" class="btn btn-soft btn-block" id="dr-rst">Enviar redefinição de senha</button>` : ''}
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
              if (r.ok) C.toast(r.data.demoLink ? 'Link de redefinição gerado (sem SMTP)' : 'E-mail de redefinição enviado');
            });
            const blk = bd.querySelector('#dr-blk');
            if (blk) blk.addEventListener('click', async () => {
              const r = await C.api(`/api/users/${u.id}/block`, { method: 'POST' });
              if (r.ok) { C.closeDrawer(); await loadUsers(); C.toast('Status do usuário atualizado'); }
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
          if (r.data.demoLink) {
            C.openModal({ title: 'Link do convite (sem SMTP)', bodyHtml: `<div class="secret-box"><span class="mono" style="font-size:0.78rem;word-break:break-all;">${C.esc(r.data.demoLink)}</span><button type="button" class="btn btn-soft btn-sm" id="cp-inv">Copiar</button></div>`, footHtml: `<button type="button" class="btn btn-primary" data-modal-close>Fechar</button>`, onMount(mb) { mb.querySelector('#cp-inv').addEventListener('click', () => C.copyText(r.data.demoLink, 'Link de convite')); } });
          } else C.toast('Convite enviado');
        });
      },
    });
    [searchEl, roleEl, statusEl].forEach((el) => { el.addEventListener('input', renderUsers); el.addEventListener('change', renderUsers); });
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
        return `<button type="button" class="card" data-rid="${C.esc(r.id)}" style="text-align:left;width:100%;border-color:${active ? 'var(--latao)' : 'var(--linha)'};border-width:${active ? '2px' : '1px'};">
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
      document.getElementById('matrix-role-badge').innerHTML = role.locked ? C.badge('bloqueado', 'Protegido') : C.badge('ativo', 'Editável');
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
