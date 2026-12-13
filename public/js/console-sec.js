(async function () {
  const C = window.Moldra;
  if (!C) return;
  const page = document.body.dataset.page;
  if (!['sessoes', 'auditoria', 'seguranca'].includes(page)) return;
  const me = await C.mountConsole();
  if (!me) return;

  if (page === 'sessoes') {
    async function loadSessions() {
      const res = await C.api('/api/sessions');
      if (!res.ok) return;
      const list = res.data.sessions;
      const others = list.filter((s) => !s.current);
      document.getElementById('sessions-lead').textContent = `${list.length} sessão(ões) ativa(s) no momento.`;
      document.getElementById('btn-revoke-others').disabled = others.length === 0;
      const host = document.getElementById('sessions-list');
      host.innerHTML = list.map((s) => `<div class="col-6 card">
        <div class="flex items-center justify-between gap-2 wrap mb-1">
          <div><h2 style="font-size:1.15rem;">${C.esc(s.device)}</h2><div class="muted" style="font-size:0.85rem;">${C.esc(s.os)} · ${C.esc(s.browser)}</div></div>
          ${s.current ? C.badge('atual') : C.badge('ativo')}
        </div>
        <div class="card-soft mt-2" style="font-size:0.85rem;display:grid;grid-template-columns:1fr 1fr;gap:0.55rem;">
          <div><div class="muted">Cidade</div><strong>${C.esc(s.city)}</strong></div>
          <div><div class="muted">IP</div><strong class="mono">${C.esc(s.ip)}</strong></div>
          <div><div class="muted">Última atividade</div><strong>${C.esc(s.lastActivity)}</strong></div>
          <div><div class="muted">Conta</div><strong class="mono" style="font-size:0.78rem;">${C.esc(s.userEmail)}</strong></div>
        </div>
        <div class="mt-2">${s.current ? '<span class="muted" style="font-size:0.82rem;">Sessão em uso neste navegador</span>' : `<button type="button" class="btn btn-soft btn-sm" data-rev="${C.esc(s.id)}">Revogar sessão</button>`}</div>
      </div>`).join('');
      host.querySelectorAll('[data-rev]').forEach((b) => b.addEventListener('click', async () => {
        const r = await C.api(`/api/sessions/${b.dataset.rev}`, { method: 'DELETE' });
        if (r.ok) { await loadSessions(); C.toast('Sessão revogada'); }
      }));
    }
    document.getElementById('btn-revoke-others').addEventListener('click', () => C.openModal({
      title: 'Revogar todas as outras sessões?',
      subtitle: 'Todos os demais dispositivos serão desconectados imediatamente.',
      bodyHtml: '<p>Apenas esta sessão permanecerá conectada.</p>',
      footHtml: '<button type="button" class="btn btn-soft" data-modal-close>Cancelar</button><button type="button" class="btn btn-danger" id="cf-rev-all">Revogar todas as outras</button>',
      onMount(bd) {
        bd.querySelector('#cf-rev-all').addEventListener('click', async () => {
          const r = await C.api('/api/sessions/revoke-others', { method: 'POST' });
          C.closeModal();
          if (r.ok) { await loadSessions(); C.toast('Outras sessões revogadas'); }
        });
      },
    }));
    await loadSessions();
  }

  if (page === 'auditoria') {
    const searchEl = document.getElementById('a-search');
    const typeEl = document.getElementById('a-type');
    const actorEl = document.getElementById('a-actor');
    const periodEl = document.getElementById('a-period');
    const filtersBtn = document.getElementById('btn-audit-filters');
    const filtersPanel = document.getElementById('audit-filters-panel');
    const chipsEl = document.getElementById('audit-active-chips');

    if (filtersBtn && filtersPanel) {
      filtersBtn.addEventListener('click', () => {
        const open = filtersPanel.classList.toggle('hidden') === false;
        filtersBtn.setAttribute('aria-expanded', String(open));
      });
    }

    function clearSelect(el) {
      el.value = '';
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function renderFilterChips() {
      if (!chipsEl) return;
      const active = [];
      if (typeEl.value) active.push({ label: 'Tipo: ' + typeEl.selectedOptions[0].textContent, clear: () => clearSelect(typeEl) });
      if (actorEl.value) active.push({ label: 'Usuário: ' + actorEl.value, clear: () => clearSelect(actorEl) });
      if (periodEl.value) active.push({ label: 'Data: ' + periodEl.value, clear: () => clearSelect(periodEl) });
      if (filtersBtn) filtersBtn.textContent = active.length ? `Filtros (${active.length})` : 'Filtros';
      chipsEl.innerHTML = active.map((f, i) => `<button type="button" class="filter-chip active" data-rm-chip="${i}">${C.esc(f.label)} ×</button>`).join('');
      chipsEl.querySelectorAll('[data-rm-chip]').forEach((b) => b.addEventListener('click', () => {
        active[Number(b.dataset.rmChip)].clear();
      }));
    }

    function buildQuery() {
      const p = new URLSearchParams();
      if (searchEl.value.trim()) p.set('q', searchEl.value.trim());
      if (typeEl.value) p.set('type', typeEl.value);
      if (actorEl.value) p.set('actor', actorEl.value);
      if (periodEl.value) p.set('period', periodEl.value);
      return p.toString();
    }

    async function loadAudit(initFilters) {
      renderFilterChips();
      const qs = buildQuery();
      const res = await C.api('/api/audit' + (qs ? '?' + qs : ''));
      if (!res.ok) return;
      const rows = res.data.events;
      if (initFilters) {
        const actors = Array.from(new Set(rows.map((r) => r.actor)));
        actorEl.innerHTML = '<option value="">Todos os usuários</option>' + actors.map((a) => `<option value="${C.esc(a)}">${C.esc(a)}</option>`).join('');
        const dates = Array.from(new Set(rows.map((r) => r.date)));
        periodEl.innerHTML = '<option value="">Todo o período</option>' + dates.map((d) => `<option value="${C.esc(d)}">${C.esc(d)}</option>`).join('');
      }
      document.getElementById('audit-lead').textContent = `Exibindo ${rows.length} evento(s) persistido(s) no D1.`;
      const tbody = document.getElementById('audit-tbody');
      const hasFilters = Boolean(qs);
      tbody.innerHTML = rows.length === 0
        ? `<tr><td colspan="5"><div class="empty-state"><p class="muted">Nenhum evento encontrado.</p>${hasFilters ? '<button type="button" class="btn btn-outline btn-sm" id="btn-clear-audit-filters">Limpar filtros</button>' : ''}</div></td></tr>`
        : rows.map((ev) => `<tr class="${ev.severity === 'alerta' ? 'row-alert' : ''}">
            <td class="mono" style="white-space:nowrap;">${C.esc(ev.time)}</td>
            <td><strong>${C.esc(ev.actor)}</strong></td>
            <td>${ev.severity === 'alerta' ? C.badge('alerta') + ' ' : ''}${C.esc(ev.action)}</td>
            <td class="muted">${C.esc(ev.target)}</td><td class="mono">${C.esc(ev.ip)}</td></tr>`).join('');
      const clr = document.getElementById('btn-clear-audit-filters');
      if (clr) clr.addEventListener('click', () => { searchEl.value = ''; typeEl.value = ''; actorEl.value = ''; periodEl.value = ''; [typeEl, actorEl, periodEl].forEach((el) => el.dispatchEvent(new Event('change', { bubbles: true }))); });
    }
    [searchEl, typeEl, actorEl, periodEl].forEach((el) => { el.addEventListener('input', () => loadAudit(false)); el.addEventListener('change', () => loadAudit(false)); });
    document.getElementById('btn-export-csv').addEventListener('click', () => {
      const qs = buildQuery();
      window.location.href = '/api/audit?format=csv' + (qs ? '&' + qs : '');
      C.toast('Exportação CSV iniciada');
    });
    document.getElementById('btn-export-json-audit').addEventListener('click', () => {
      const qs = buildQuery();
      window.location.href = '/api/audit?format=json' + (qs ? '&' + qs : '');
      C.toast('Exportação JSON iniciada');
    });
    await loadAudit(true);
  }

  if (page === 'seguranca') {
    document.getElementById('sec-user-lead').textContent = `${me.user.name} · ${me.user.email} · ${me.user.role}`;
    async function loadProfile() {
      const res = await C.api('/api/security/profile');
      if (!res.ok) return;
      document.getElementById('mfa-status-badge').innerHTML = C.badge(res.data.mfaEnabled ? 'ativo' : 'pendente', res.data.mfaEnabled ? 'MFA ativo' : 'MFA inativo');
      document.getElementById('sec-sessions-preview').innerHTML = `<strong>${res.data.sessionsCount} sessão(ões) ativa(s) na organização</strong>`;
      const host = document.getElementById('passkeys-list');
      host.innerHTML = res.data.passkeys.length === 0
        ? '<p class="muted" style="font-size:0.86rem;">Nenhuma passkey cadastrada.</p>'
        : res.data.passkeys.map((pk) => `<div class="todo-item"><div><strong>${C.esc(pk.label)}</strong><div class="muted" style="font-size:0.78rem;">Adicionada em ${C.esc(pk.addedAt)}</div></div><button type="button" class="btn btn-soft btn-sm" data-rm-pk="${C.esc(pk.id)}">Remover</button></div>`).join('');
      host.querySelectorAll('[data-rm-pk]').forEach((b) => b.addEventListener('click', async () => {
        await C.api(`/api/security/passkeys/${b.dataset.rmPk}`, { method: 'DELETE' });
        await loadProfile(); C.toast('Passkey removida');
      }));
    }

    document.getElementById('btn-reconfig-mfa').addEventListener('click', async () => {
      const setup = await C.api('/api/security/mfa/setup', { method: 'POST' });
      if (!setup.ok) { C.toast(setup.data.error, 'error'); return; }
      C.openModal({
        title: 'Configurar aplicativo autenticador (TOTP)',
        subtitle: 'Escaneie o QR SVG gerado no servidor ou copie a chave manual.',
        bodyHtml: `<div style="display:flex;flex-direction:column;align-items:center;gap:0.85rem;">
          <div style="padding:0.75rem;background:#FFF;border-radius:12px;border:1px solid var(--linha);">${setup.data.qrSvg}</div>
          <div class="secret-box" style="width:100%;"><span class="mono">${C.esc(setup.data.manualKey)}</span><button type="button" class="btn btn-soft btn-sm" id="cp-totp">Copiar</button></div></div>
          <form id="form-totp" class="mt-2" novalidate><div class="field"><label for="totp-code">Código de 6 dígitos</label>
          <input class="input mono" id="totp-code" inputmode="numeric" maxlength="6" style="text-align:center;letter-spacing:0.2em;"><span class="field-error"></span></div>
          <div class="modal-foot"><button type="button" class="btn btn-soft" data-modal-close>Cancelar</button><button type="submit" class="btn btn-primary">Confirmar e gerar códigos</button></div></form>`,
        onMount(bd) {
          bd.querySelector('#cp-totp').addEventListener('click', () => C.copyText(setup.data.secret, 'Chave TOTP'));
          bd.querySelector('#form-totp').addEventListener('submit', async (e) => {
            e.preventDefault();
            const inp = bd.querySelector('#totp-code');
            const r = await C.api('/api/security/mfa/confirm', { method: 'POST', body: JSON.stringify({ secret: setup.data.secret, code: inp.value }) });
            if (!r.ok) { C.setFieldError(inp, r.data.error); return; }
            await loadProfile();
            const codes = r.data.recoveryCodes;
            C.openModal({
              title: 'Códigos de recuperação (exibição única)',
              subtitle: 'Guarde estes 10 códigos — apenas o hash fica salvo no servidor.',
              bodyHtml: `<div class="recovery-grid">${codes.map((x) => `<div class="recovery-code">${C.esc(x)}</div>`).join('')}</div>
                <div class="flex gap-2 wrap"><button type="button" class="btn btn-soft" id="cp-rec">Copiar todos</button><button type="button" class="btn btn-outline" id="dl-rec">Baixar .txt</button></div>`,
              footHtml: '<button type="button" class="btn btn-primary" data-modal-close>Já guardei</button>',
              onMount(mb) {
                mb.querySelector('#cp-rec').addEventListener('click', () => C.copyText(codes.join('\n'), 'Códigos'));
                mb.querySelector('#dl-rec').addEventListener('click', () => {
                  const blob = new Blob(['Moldra — Códigos de recuperação\n\n' + codes.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
                  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'moldra-codigos-recuperacao.txt'; a.click();
                });
              },
            });
          });
        },
      });
    });

    document.getElementById('btn-add-passkey').addEventListener('click', async () => {
      if (!window.PublicKeyCredential || !navigator.credentials) {
        C.toast('WebAuthn não suportado neste navegador.', 'error');
        return;
      }
      try {
        const optRes = await C.api('/api/security/passkeys/register/options', { method: 'POST' });
        if (!optRes.ok) { C.toast(optRes.data.error, 'error'); return; }
        const opts = optRes.data.options;
        const publicKey = {
          ...opts,
          challenge: C.b64uToBuf(opts.challenge),
          user: { ...opts.user, id: C.b64uToBuf(opts.user.id) },
          excludeCredentials: (opts.excludeCredentials || []).map((item) => ({
            ...item,
            id: C.b64uToBuf(item.id),
          })),
        };
        const cred = await navigator.credentials.create({ publicKey });
        if (!cred) { C.toast('Registro de passkey cancelado.', 'error'); return; }
        const transports = cred.response.getTransports ? cred.response.getTransports() : [];
        const payload = {
          id: cred.id,
          rawId: C.bufToB64u(cred.rawId),
          type: cred.type,
          response: {
            clientDataJSON: C.bufToB64u(cred.response.clientDataJSON),
            attestationObject: C.bufToB64u(cred.response.attestationObject),
            transports,
          },
          clientExtensionResults: cred.getClientExtensionResults ? cred.getClientExtensionResults() : {},
        };
        const verRes = await C.api('/api/security/passkeys/register/verify', {
          method: 'POST',
          body: JSON.stringify({ challenge: opts.challenge, label: 'Passkey — Este dispositivo', response: payload }),
        });
        if (!verRes.ok) { C.toast(verRes.data.error, 'error'); return; }
        await loadProfile();
        C.toast('Passkey registrada com sucesso');
      } catch (err) {
        C.toast(err && err.name === 'NotAllowedError' ? 'Registro de passkey cancelado.' : 'Falha ao registrar passkey.', 'error');
      }
    });

    const openChangePass = document.getElementById('btn-open-change-pass');
    if (openChangePass) {
      openChangePass.addEventListener('click', () => C.openModal({
        title: 'Alterar senha',
        subtitle: 'Informe sua senha atual e escolha uma nova senha com pelo menos 8 caracteres.',
        bodyHtml: `<form id="form-change-pass" novalidate>
          <div class="field"><label for="cp-current">Senha atual</label><input class="input" id="cp-current" type="password" required><span class="field-error" id="err-cp-current"></span></div>
          <div class="field"><label for="cp-new">Nova senha</label><input class="input" id="cp-new" type="password" placeholder="Pelo menos 8 caracteres" required><span class="field-error" id="err-cp-new"></span></div>
          <div class="field"><label for="cp-confirm">Confirmar nova senha</label><input class="input" id="cp-confirm" type="password" placeholder="Repita a nova senha" required><span class="field-error" id="err-cp-confirm"></span></div>
          <div class="modal-foot"><button type="button" class="btn btn-soft" data-modal-close>Cancelar</button><button type="submit" class="btn btn-primary">Atualizar senha</button></div>
        </form>`,
        onMount(bd) {
          bd.querySelector('#form-change-pass').addEventListener('submit', async (e) => {
            e.preventDefault();
            const cur = bd.querySelector('#cp-current'); const nw = bd.querySelector('#cp-new'); const cf = bd.querySelector('#cp-confirm');
            if (cf.value !== nw.value) { C.setFieldError(cf, 'A confirmação não confere.'); return; }
            const r = await C.api('/api/security/password', { method: 'POST', body: JSON.stringify({ currentPassword: cur.value, newPassword: nw.value }) });
            if (!r.ok) { C.setFieldError(r.data.field === 'currentPassword' ? cur : nw, r.data.error); return; }
            C.closeModal();
            C.toast('Senha atualizada com sucesso');
          });
        },
      }));
    }
    await loadProfile();
  }
})();
