(function () {
  const CONSOLE_NAV = [
    { id: 'painel', label: 'Painel', href: '/painel' },
    { id: 'apps', label: 'Aplicações', href: '/apps' },
    { id: 'usuarios', label: 'Usuários', href: '/usuarios' },
    { id: 'papeis', label: 'Papéis', href: '/papeis' },
    { id: 'sessoes', label: 'Sessões', href: '/sessoes' },
    { id: 'auditoria', label: 'Auditoria', href: '/auditoria' },
    { id: 'seguranca', label: 'Segurança', href: '/seguranca' },
    { id: 'planos', label: 'Planos', href: '/planos' },
    { id: 'configuracoes', label: 'Configurações', href: '/configuracoes' },
  ];

  const NAV_ICONS = {
    painel: '<rect width="7" height="9" x="3" y="3" rx="1" /> <rect width="7" height="5" x="14" y="3" rx="1" /> <rect width="7" height="9" x="14" y="12" rx="1" /> <rect width="7" height="5" x="3" y="16" rx="1" />',
    apps: '<rect width="7" height="7" x="3" y="3" rx="1" /> <rect width="7" height="7" x="14" y="3" rx="1" /> <rect width="7" height="7" x="14" y="14" rx="1" /> <rect width="7" height="7" x="3" y="14" rx="1" />',
    usuarios: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /> <path d="M16 3.128a4 4 0 0 1 0 7.744" /> <path d="M22 21v-2a4 4 0 0 0-3-3.87" /> <circle cx="9" cy="7" r="4" />',
    papeis: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /> <path d="m9 12 2 2 4-4" />',
    sessoes: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /> <path d="M3 3v5h5" /> <path d="M12 7v5l4 2" />',
    auditoria: '<path d="M15 12h-5" /> <path d="M15 8h-5" /> <path d="M19 17V5a2 2 0 0 0-2-2H4" /> <path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3" />',
    seguranca: '<circle cx="12" cy="16" r="1" /> <rect x="3" y="10" width="18" height="12" rx="2" /> <path d="M7 10V7a5 5 0 0 1 10 0v3" />',
    planos: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" /> <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />',
    configuracoes: '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" /> <circle cx="12" cy="12" r="3" />',
  };
  const navIcon = (id) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NAV_ICONS[id] || ''}</svg>`;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function norm(str) {
    return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  // Marca: Fingerprint (Lucide, pacote de ícones) sobre quadrado bordô.
  const FINGERPRINT = '<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" /> <path d="M14 13.12c0 2.38 0 6.38-1 8.88" /> <path d="M17.29 21.02c.12-.6.43-2.3.5-3.02" /> <path d="M2 12a10 10 0 0 1 18-6" /> <path d="M2 16h.01" /> <path d="M21.8 16c.2-2 .131-5.354 0-6" /> <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" /> <path d="M8.65 22c.21-.66.45-1.32.57-2" /> <path d="M9 6.8a6 6 0 0 1 9 5.2v2" />';
  function dialSVG(size) {
    const s = size || 32;
    return `<span class="brand-glyph" style="width:${s}px;height:${s}px" aria-hidden="true"><svg width="${Math.round(s*0.68)}" height="${Math.round(s*0.68)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${FINGERPRINT}</svg></span>`;
  }
  function heroDialSVG() { return ''; }

  function b64uToBuf(b64u) {
    const pad = '='.repeat((4 - (b64u.length % 4)) % 4);
    const b64 = (b64u + pad).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(b64);
    const arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    return arr.buffer;
  }

  function bufToB64u(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function ringDecorSVG() { return ''; }

  function badge(status, customText) {
    const map = {
      ativo: { cls: 'badge-ativo', icon: '✓', text: 'Ativo' },
      pago: { cls: 'badge-pago', icon: '✓', text: 'Pago' },
      parcial: { cls: 'badge-pendente', icon: '◐', text: 'Parcial' },
      pendente: { cls: 'badge-pendente', icon: '○', text: 'Pendente' },
      bloqueado: { cls: 'badge-bloqueado', icon: '■', text: 'Bloqueado' },
      revogada: { cls: 'badge-revogada', icon: '◌', text: 'Revogada' },
      estornado: { cls: 'badge-revogada', icon: '◌', text: 'Estornado' },
      falhou: { cls: 'badge-falhou', icon: '!', text: 'Falhou' },
      alerta: { cls: 'badge-alerta', icon: '!', text: 'Alerta' },
      atual: { cls: 'badge-atual', icon: '●', text: 'Esta sessão' },
    };
    const item = map[status] || { cls: 'badge-pendente', icon: '•', text: status };
    return `<span class="badge ${item.cls}"><span aria-hidden="true">${item.icon}</span>${esc(customText || item.text)}</span>`;
  }

  function scopeTags(scopes) {
    return `<div class="scope-list">${(scopes || []).map((s) => `<span class="scope-tag">${esc(s)}</span>`).join('')}</div>`;
  }

  let toastContainer = null;
  function toast(message, typeOrOpts) {
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.className = 'toast-stack';
      toastContainer.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastContainer);
    }
    const opts = typeof typeOrOpts === 'string' ? { type: typeOrOpts } : (typeOrOpts || {});
    const el = document.createElement('div');
    el.className = 'toast' + (opts.type === 'error' ? ' error' : '');
    el.setAttribute('role', 'status');
    const actionHtml = opts.actionLabel
      ? (opts.actionHref
          ? `<a class="toast-action" href="${esc(opts.actionHref)}">${esc(opts.actionLabel)}</a>`
          : `<button type="button" class="toast-action" data-toast-action>${esc(opts.actionLabel)}</button>`)
      : '';
    el.innerHTML = `<span>${esc(message)}</span>${actionHtml}<button type="button" class="popover-close" data-toast-close aria-label="Fechar aviso" style="background:rgba(255,255,255,0.16);color:#fff;">×</button>`;
    const remove = () => el.parentNode && el.parentNode.removeChild(el);
    el.querySelector('[data-toast-close]').addEventListener('click', remove);
    const actBtn = el.querySelector('[data-toast-action]');
    if (actBtn && typeof opts.onAction === 'function') {
      actBtn.addEventListener('click', () => { opts.onAction(); remove(); });
    }
    toastContainer.appendChild(el);
    setTimeout(remove, opts.actionLabel ? 6000 : 4000);
  }

  let popBox = null; let popBd = null; let activePopBtn = null;
  function closePopover() {
    if (popBox) popBox.classList.remove('open');
    if (popBd) popBd.classList.remove('open');
    if (activePopBtn) { activePopBtn.setAttribute('aria-expanded', 'false'); activePopBtn = null; }
  }
  function openPopover(btn) {
    if (!popBd) {
      popBd = document.createElement('div'); popBd.className = 'popover-backdrop';
      popBd.addEventListener('click', closePopover); document.body.appendChild(popBd);
    }
    if (!popBox) {
      popBox = document.createElement('div'); popBox.className = 'popover-box';
      popBox.setAttribute('role', 'dialog'); document.body.appendChild(popBox);
    }
    if (activePopBtn === btn && popBox.classList.contains('open')) { closePopover(); return; }
    closePopover();
    popBox.innerHTML = `<div class="popover-title"><span>${esc(btn.dataset.popoverTitle || 'Informação')}</span><button type="button" class="popover-close" aria-label="Fechar explicação">×</button></div><div>${esc(btn.dataset.popoverBody || '')}</div>`;
    popBox.querySelector('.popover-close').addEventListener('click', closePopover);
    popBox.classList.add('open'); activePopBtn = btn; btn.setAttribute('aria-expanded', 'true');
    if (window.innerWidth <= 640) { popBd.classList.add('open'); return; }
    const rect = btn.getBoundingClientRect();
    const boxW = Math.min(320, window.innerWidth - 32);
    const left = Math.max(16, Math.min(rect.left, window.innerWidth - boxW - 16));
    const boxH = popBox.offsetHeight || 140;
    const top = rect.bottom + 8 + boxH > window.innerHeight - 16 ? Math.max(16, rect.top - boxH - 8) : rect.bottom + 8;
    popBox.style.left = left + 'px'; popBox.style.top = top + 'px';
  }

  let modalBd = null;
  function closeModal() { if (modalBd) { modalBd.classList.remove('open'); modalBd.innerHTML = ''; } }
  function openModal(opts) {
    if (!modalBd) {
      modalBd = document.createElement('div'); modalBd.className = 'modal-backdrop';
      modalBd.addEventListener('click', (e) => { if (e.target === modalBd) closeModal(); });
      document.body.appendChild(modalBd);
    }
    modalBd.innerHTML = `<div class="modal-box" role="alertdialog" aria-modal="true" aria-labelledby="moldra-modal-title">
      <div class="modal-head"><div><h2 id="moldra-modal-title">${esc(opts.title || '')}</h2>${opts.subtitle ? `<p class="lead">${esc(opts.subtitle)}</p>` : ''}</div>
      <button type="button" class="popover-close" data-modal-close aria-label="Fechar janela">×</button></div>
      <div class="modal-body">${opts.bodyHtml || ''}</div>${opts.footHtml ? `<div class="modal-foot">${opts.footHtml}</div>` : ''}</div>`;
    modalBd.querySelectorAll('[data-modal-close]').forEach((el) => el.addEventListener('click', closeModal));
    modalBd.classList.add('open');
    if (typeof opts.onMount === 'function') opts.onMount(modalBd);
  }

  let drawerBd = null;
  function closeDrawer() { if (drawerBd) { drawerBd.classList.remove('open'); drawerBd.innerHTML = ''; } }
  function openDrawer(opts) {
    if (!drawerBd) {
      drawerBd = document.createElement('div'); drawerBd.className = 'drawer-backdrop';
      drawerBd.addEventListener('click', (e) => { if (e.target === drawerBd) closeDrawer(); });
      document.body.appendChild(drawerBd);
    }
    drawerBd.innerHTML = `<div class="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="moldra-drawer-title">
      <div class="modal-head" style="margin-bottom:0;"><div><h2 id="moldra-drawer-title">${esc(opts.title || '')}</h2>${opts.subtitle ? `<p class="lead">${esc(opts.subtitle)}</p>` : ''}</div>
      <button type="button" class="popover-close" data-drawer-close aria-label="Fechar gaveta">×</button></div>
      <div class="drawer-body" style="display:flex;flex-direction:column;gap:0.95rem;">${opts.bodyHtml || ''}</div></div>`;
    drawerBd.querySelectorAll('[data-drawer-close]').forEach((el) => el.addEventListener('click', closeDrawer));
    drawerBd.classList.add('open');
    if (typeof opts.onMount === 'function') opts.onMount(drawerBd);
  }

  function unlockAndGo(url, title, subtitle) {
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { if (url) window.location.href = url; return; }
    let ov = document.getElementById('moldra-unlock-overlay');
    if (!ov) { ov = document.createElement('div'); ov.id = 'moldra-unlock-overlay'; ov.className = 'vault-unlock-overlay'; document.body.appendChild(ov); }
    ov.innerHTML = `<div class="dial-clicking">${dialSVG(96)}</div>
      <div class="unlock-drawer"><div style="font-family:var(--font-display);font-size:1.3rem;font-weight:600;">${esc(title || 'Acesso liberado')}</div>
      <div style="font-size:0.88rem;color:#D8C3C9;margin-top:0.2rem;">${esc(subtitle || 'Abrindo console...')}</div></div>`;
    ov.classList.add('open');
    setTimeout(() => { if (url) window.location.href = url; else ov.classList.remove('open'); }, 750);
  }

  function setFieldError(input, msg) {
    if (!input) return;
    const errEl = input.parentElement && input.parentElement.querySelector('.field-error');
    if (errEl && !errEl.id) errEl.id = 'err-' + (input.id || Math.random().toString(36).slice(2, 8));
    if (errEl) input.setAttribute('aria-describedby', errEl.id);
    if (msg) {
      input.setAttribute('aria-invalid', 'true');
      if (errEl) { errEl.textContent = msg; errEl.setAttribute('role', 'alert'); }
    } else {
      input.removeAttribute('aria-invalid');
      if (errEl) { errEl.textContent = ''; errEl.removeAttribute('role'); }
    }
  }

  async function api(path, opts) {
    const res = await fetch(path, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(opts && opts.headers ? opts.headers : {}) },
      ...opts,
    });
    const data = await res.json().catch(() => ({ ok: false, error: 'Resposta inválida do servidor.' }));
    return { status: res.status, ok: res.ok, data };
  }

  function copyText(text, label) {
    const done = () => toast((label || 'Texto') + ' copiado');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(done);
    } else done();
  }

  async function mountConsole() {
    const host = document.getElementById('console-header');
    if (!host) return null;
    const pageId = host.dataset.activeNav || 'painel';
    const res = await api('/api/me');
    if (!res.ok) { window.location.href = '/login'; return null; }
    const { user, organization: org, organizations: orgs } = res.data;
    const NAV_GROUPS = [['Acesso', ['painel', 'apps', 'usuarios', 'papeis']], ['Governança', ['sessoes', 'auditoria', 'seguranca']], ['Conta', ['planos', 'configuracoes']]];
    const navHtml = NAV_GROUPS.map(([group, ids]) => `<div class="nav-group"><span class="nav-group-label">${group}</span>` + ids.map((id) => { const item = CONSOLE_NAV.find((n) => n.id === id); return `<a class="nav-chip" href="${item.href}" data-tip="${esc(item.label)}" aria-label="${esc(item.label)}" ${item.id === pageId ? 'aria-current="page"' : ''}>${navIcon(item.id)}<span class="nav-chip-label">${esc(item.label)}</span></a>`; }).join('') + '</div>').join('');
    const orgIcon = (o) => o.logoDataUrl
      ? `<img class="org-logo-mini" src="${esc(o.logoDataUrl)}" alt="">`
      : '<span class="org-dot" aria-hidden="true"></span>';
    const orgSwitchItems = (orgs || []).map((o) => `<button type="button" class="dropdown-item" data-switch-org="${esc(o.id)}" role="menuitem"><span class="flex items-center gap-1">${orgIcon(o)}<span>${esc(o.name)}</span></span><span>${o.id === org.id ? '✓' : ''}</span></button>`).join('');
    host.innerHTML = `<header class="topbar"><div class="topbar-inner"><div class="topbar-left">
      <a class="brand-mark" href="/painel"><span class="dial-mini">${dialSVG(20)}</span><span>Moldra</span></a>
      <div class="org-switcher"><button type="button" class="org-btn" id="org-menu-btn" aria-haspopup="menu" aria-expanded="false">
      ${orgIcon(org)}<span class="org-label">${esc(org.name)}</span><span aria-hidden="true" style="font-size:0.7rem;">▾</span></button>
      <div class="dropdown-menu left" id="org-menu" role="menu"><div class="dropdown-header"><strong>${esc(org.name)}</strong><span>Plano ${esc(org.planName)}</span></div>
      ${orgSwitchItems}<a class="dropdown-item" href="/configuracoes" role="menuitem">Configurações</a><a class="dropdown-item" href="/" role="menuitem">Página inicial</a></div></div></div>
      <div class="topbar-right">
      <div class="avatar-wrap"><button type="button" class="avatar-btn" id="avatar-menu-btn" aria-haspopup="menu" aria-expanded="false">${esc(user.initials)}</button>
      <div class="dropdown-menu" id="avatar-menu" role="menu"><div class="dropdown-header"><strong>${esc(user.name)}</strong><span>${esc(user.email)}</span></div>
      <a class="dropdown-item" href="/seguranca" role="menuitem">Perfil e segurança</a><a class="dropdown-item" href="/consentimento" role="menuitem">Testar tela de SSO</a>
      <button type="button" class="dropdown-item danger" id="btn-logout" role="menuitem">Sair</button></div></div></div></div>
      <nav class="console-nav-bar" aria-label="Navegação do console"><div class="console-nav">${navHtml}</div><button type="button" class="nav-collapse" id="nav-collapse" aria-expanded="true" aria-label="Recolher navegação" data-tip="Recolher"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" /> <path d="M9 3v18" /> <path d="m16 15-3-3 3-3" /></svg><span class="nav-chip-label">Recolher</span></button></nav></header>`;

    const bindDrop = (bId, mId) => {
      const b = document.getElementById(bId); const m = document.getElementById(mId);
      if (!b || !m) return;
      b.addEventListener('click', (e) => { e.stopPropagation(); const open = !m.classList.contains('open'); document.querySelectorAll('.dropdown-menu.open').forEach((x) => x.classList.remove('open')); if (open) m.classList.add('open'); b.setAttribute('aria-expanded', String(open)); });
    };
    bindDrop('org-menu-btn', 'org-menu'); bindDrop('avatar-menu-btn', 'avatar-menu');
    const collapseBtn = document.getElementById('nav-collapse');
    const applyCollapsed = (on) => { document.body.classList.toggle('nav-collapsed', on); if (collapseBtn) { collapseBtn.setAttribute('aria-expanded', String(!on)); collapseBtn.setAttribute('aria-label', on ? 'Expandir navegação' : 'Recolher navegação'); collapseBtn.dataset.tip = on ? 'Expandir' : 'Recolher'; const lbl = collapseBtn.querySelector('.nav-chip-label'); if (lbl) lbl.textContent = on ? 'Expandir' : 'Recolher'; } };
    try { applyCollapsed(localStorage.getItem('moldra-nav-collapsed') === '1'); } catch (e) { /* sem storage */ }
    if (collapseBtn) collapseBtn.addEventListener('click', () => { const on = !document.body.classList.contains('nav-collapsed'); applyCollapsed(on); try { localStorage.setItem('moldra-nav-collapsed', on ? '1' : '0'); } catch (e) { /* sem storage */ } });
    host.querySelectorAll('[data-switch-org]').forEach((btn) => btn.addEventListener('click', async () => {
      await api('/api/orgs/switch', { method: 'POST', body: JSON.stringify({ orgId: btn.dataset.switchOrg }) });
      window.location.reload();
    }));
    const lo = document.getElementById('btn-logout');
    if (lo) lo.addEventListener('click', async () => { await api('/api/auth/logout', { method: 'POST' }); window.location.href = '/login'; });
    bindStaticControls();
    enableMainAfterBinding();
    return res.data;
  }

  // O <main> nasce inerte. O timeout só dispara depois que o script da página, que
  // continua do await de mountConsole, ligou seus controles de forma síncrona.
  function enableMainAfterBinding() {
    const main = document.querySelector('.console-main');
    if (main) setTimeout(() => main.removeAttribute('inert'), 0);
  }

  function bindStaticControls() {
    document.querySelectorAll('[data-dial-slot]').forEach((el) => { if (!el.innerHTML) el.innerHTML = dialSVG(Number(el.dataset.dialSlot) || 28, {}); });
    document.querySelectorAll('[data-hero-dial-slot]').forEach((el) => { if (!el.innerHTML) el.innerHTML = heroDialSVG(Number(el.dataset.heroDialSlot) || 172); });
    document.querySelectorAll('[data-ring-slot]').forEach((el) => { if (!el.innerHTML) el.innerHTML = ringDecorSVG(); });
    document.querySelectorAll('[data-more-menu]').forEach((wrap) => {
      if (wrap.dataset.moreBound) return;
      wrap.dataset.moreBound = '1';
      const btn = wrap.querySelector('[data-more-trigger]');
      const menu = wrap.querySelector('.dropdown-menu');
      if (!btn || !menu) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = !menu.classList.contains('open');
        document.querySelectorAll('.dropdown-menu.open').forEach((x) => {
          x.classList.remove('open');
          const trig = x.parentElement && x.parentElement.querySelector('[aria-expanded="true"]');
          if (trig) trig.setAttribute('aria-expanded', 'false');
        });
        if (open) menu.classList.add('open');
        btn.setAttribute('aria-expanded', String(open));
      });
      menu.addEventListener('click', () => {
        menu.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  document.addEventListener('click', (e) => {
    const infoBtn = e.target.closest('.info-btn');
    if (infoBtn) { e.stopPropagation(); openPopover(infoBtn); return; }
    if (popBox && popBox.classList.contains('open') && !e.target.closest('.popover-box')) closePopover();
    if (!e.target.closest('.org-switcher') && !e.target.closest('.avatar-wrap') && !e.target.closest('[data-more-menu]')) {
      document.querySelectorAll('.dropdown-menu.open').forEach((m) => {
        m.classList.remove('open');
        const trig = m.parentElement && m.parentElement.querySelector('[aria-expanded="true"]');
        if (trig) trig.setAttribute('aria-expanded', 'false');
      });
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closePopover(); closeModal(); closeDrawer();
      document.querySelectorAll('.dropdown-menu.open').forEach((m) => {
        m.classList.remove('open');
        const trig = m.parentElement && m.parentElement.querySelector('[aria-expanded="true"]');
        if (trig) trig.setAttribute('aria-expanded', 'false');
      });
    }
  });
  document.addEventListener('DOMContentLoaded', bindStaticControls);

  window.Moldra = { esc, norm, dialSVG, heroDialSVG, ringDecorSVG, b64uToBuf, bufToB64u, badge, scopeTags, toast, openModal, closeModal, openDrawer, closeDrawer, unlockAndGo, setFieldError, api, copyText, mountConsole };
})();
