(function () {
  const THEME_KEY = 'moldra_theme_v1';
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

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function norm(str) {
    return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function getTheme() {
    try {
      const s = localStorage.getItem(THEME_KEY);
      if (s === 'dark' || s === 'light') return s;
    } catch { /* ignore */ }
    return 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* ignore */ }
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      const dark = theme === 'dark';
      btn.setAttribute('aria-pressed', String(dark));
      const lbl = btn.querySelector('[data-theme-label]');
      if (lbl) lbl.textContent = dark ? 'Claro' : 'Escuro';
    });
  }

  function dialSVG(size, opts) {
    const o = opts || {};
    const s = size || 32;
    const stroke = o.stroke || '#D9BC6A';
    const fill = o.fill || '#0F2A1F';
    const pointer = o.pointer || '#D9BC6A';
    let ticks = '';
    for (let i = 0; i < 12; i++) {
      const major = i % 3 === 0;
      ticks += `<line x1="50" y1="${major ? 8 : 11}" x2="50" y2="17" stroke="${stroke}" stroke-width="${major ? 2.4 : 1.5}" stroke-linecap="round" transform="rotate(${i * 30} 50 50)"/>`;
    }
    return `<svg class="vault-dial" width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="${fill}" stroke="${stroke}" stroke-width="3.2"/>
      <circle cx="50" cy="50" r="34" fill="none" stroke="${stroke}" stroke-opacity="0.35" stroke-width="1.5"/>
      <g class="dial-rotor">${ticks}<polygon points="50,20 55,44 45,44" fill="${pointer}"/>
      <circle cx="50" cy="50" r="9" fill="${fill}" stroke="${stroke}" stroke-width="2.8"/>
      <circle cx="50" cy="50" r="3" fill="${pointer}"/></g></svg>`;
  }

  function heroDialSVG(size, opts) {
    const o = opts || {};
    const s = size || 172;
    const stroke = o.stroke || '#D9BC6A';
    const brass = '#B08D3C';
    const fill = o.fill || '#0F2A1F';
    const ringFill = '#173B2C';
    let fineTicks = '';
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      fineTicks += `<line x1="100" y1="${major ? 24 : 26.5}" x2="100" y2="${major ? 33 : 30.5}" stroke="${stroke}" stroke-opacity="${major ? 0.95 : 0.45}" stroke-width="${major ? 1.8 : 0.85}" stroke-linecap="round" transform="rotate(${i * 6} 100 100)"/>`;
    }
    const labels = ['00', '10', '20', '30', '40', '50'];
    let nums = '';
    for (let i = 0; i < 6; i++) {
      const rad = ((i * 60 - 90) * Math.PI) / 180;
      const x = (100 + 54 * Math.cos(rad)).toFixed(1);
      const y = (100 + 54 * Math.sin(rad) + 3.2).toFixed(1);
      nums += `<text x="${x}" y="${y}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" font-weight="600" fill="${stroke}" fill-opacity="0.92">${labels[i]}</text>`;
    }
    let detents = '';
    for (let i = 0; i < 12; i++) {
      detents += `<circle cx="100" cy="14" r="1.4" fill="${brass}" fill-opacity="${i % 2 === 0 ? 0.85 : 0.4}" transform="rotate(${i * 30} 100 100)"/>`;
    }
    const screws = [[26, 26, 35], [174, 26, 125], [174, 174, 42], [26, 174, 140]].map(([cx, cy, a]) =>
      `<g transform="rotate(${a} ${cx} ${cy})"><circle cx="${cx}" cy="${cy}" r="5.5" fill="${ringFill}" stroke="${brass}" stroke-width="1.4"/><line x1="${cx - 3.6}" y1="${cy}" x2="${cx + 3.6}" y2="${cy}" stroke="${stroke}" stroke-width="1.2" stroke-linecap="round"/></g>`,
    ).join('');
    return `<svg class="vault-dial vault-dial-hero" width="${s}" height="${s}" viewBox="0 0 200 200" aria-hidden="true">
      <rect x="6" y="6" width="188" height="188" rx="34" fill="${fill}" stroke="${brass}" stroke-opacity="0.45" stroke-width="1.5"/>${screws}
      <circle cx="100" cy="100" r="88" fill="${ringFill}" stroke="${stroke}" stroke-width="2.6"/>
      <circle cx="100" cy="100" r="81" fill="none" stroke="${brass}" stroke-opacity="0.4" stroke-width="1" stroke-dasharray="2 3"/>${detents}
      <polygon points="100,6 105,15 95,15" fill="${stroke}"/>
      <g class="dial-rotor">
        <circle cx="100" cy="100" r="76" fill="${fill}" stroke="${brass}" stroke-width="1.8"/>
        <circle cx="100" cy="100" r="66" fill="none" stroke="${stroke}" stroke-opacity="0.22" stroke-width="1"/>
        <circle cx="100" cy="100" r="42" fill="${ringFill}" stroke="${brass}" stroke-opacity="0.55" stroke-width="1.4"/>
        <circle cx="100" cy="100" r="36" fill="none" stroke="${stroke}" stroke-opacity="0.25" stroke-width="1" stroke-dasharray="3 3"/>
        ${fineTicks}${nums}
        <polygon points="100,36 106,68 94,68" fill="${stroke}"/>
        <circle cx="100" cy="100" r="18" fill="${fill}" stroke="${stroke}" stroke-width="2.6"/>
        <circle cx="100" cy="100" r="11" fill="${ringFill}" stroke="${brass}" stroke-width="1.2"/>
        <line x1="94" y1="100" x2="106" y2="100" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>
      </g></svg>`;
  }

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

  function ringDecorSVG() {
    let ticks = '';
    for (let i = 0; i < 12; i++) {
      ticks += `<line x1="50" y1="6" x2="50" y2="16" stroke="currentColor" stroke-width="${i % 3 === 0 ? 3 : 1.6}" transform="rotate(${i * 30} 50 50)"/>`;
    }
    return `<svg class="card-dial-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" stroke-width="2"/>${ticks}</svg>`;
  }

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
  function toast(message, type) {
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.className = 'toast-stack';
      toastContainer.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastContainer);
    }
    const el = document.createElement('div');
    el.className = 'toast' + (type === 'error' ? ' error' : '');
    el.setAttribute('role', 'status');
    el.innerHTML = `<span>${esc(message)}</span><button type="button" class="popover-close" aria-label="Fechar aviso" style="background:rgba(255,255,255,0.16);color:#fff;">×</button>`;
    const remove = () => el.parentNode && el.parentNode.removeChild(el);
    el.querySelector('button').addEventListener('click', remove);
    toastContainer.appendChild(el);
    setTimeout(remove, 4000);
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
    ov.innerHTML = `<div class="dial-clicking">${dialSVG(96, { stroke: '#D9BC6A', fill: '#173B2C', pointer: '#D9BC6A' })}</div>
      <div class="unlock-drawer"><div style="font-family:var(--font-display);font-size:1.3rem;font-weight:600;">${esc(title || 'Acesso liberado')}</div>
      <div style="font-size:0.88rem;color:#CBD5C8;margin-top:0.2rem;">${esc(subtitle || 'Abrindo console...')}</div></div>`;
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
    const navHtml = CONSOLE_NAV.map((item) => `<a class="nav-chip" href="${item.href}" ${item.id === pageId ? 'aria-current="page"' : ''}>${esc(item.label)}</a>`).join('');
    const orgIcon = (o) => o.logoDataUrl
      ? `<img class="org-logo-mini" src="${esc(o.logoDataUrl)}" alt="">`
      : '<span class="org-dot" aria-hidden="true"></span>';
    const orgSwitchItems = (orgs || []).map((o) => `<button type="button" class="dropdown-item" data-switch-org="${esc(o.id)}" role="menuitem"><span class="flex items-center gap-1">${orgIcon(o)}<span>${esc(o.name)}</span></span><span>${o.id === org.id ? '✓' : ''}</span></button>`).join('');
    host.innerHTML = `<header class="topbar"><div class="topbar-inner"><div class="topbar-left">
      <a class="brand-mark" href="/painel"><span class="dial-mini">${dialSVG(28)}</span><span>Moldra</span></a>
      <div class="org-switcher"><button type="button" class="org-btn" id="org-menu-btn" aria-haspopup="menu" aria-expanded="false">
      ${orgIcon(org)}<span class="org-label">${esc(org.name)}</span><span aria-hidden="true" style="font-size:0.7rem;">▾</span></button>
      <div class="dropdown-menu left" id="org-menu" role="menu"><div class="dropdown-header"><strong>${esc(org.name)}</strong><span>Plano ${esc(org.planName)}</span></div>
      ${orgSwitchItems}<a class="dropdown-item" href="/configuracoes" role="menuitem">Configurações</a><a class="dropdown-item" href="/" role="menuitem">Página inicial</a></div></div></div>
      <div class="topbar-right"><button type="button" class="icon-pill" data-theme-toggle aria-pressed="false" aria-label="Alternar tema"><span aria-hidden="true">◐</span><span data-theme-label>Escuro</span></button>
      <div class="avatar-wrap"><button type="button" class="avatar-btn" id="avatar-menu-btn" aria-haspopup="menu" aria-expanded="false">${esc(user.initials)}</button>
      <div class="dropdown-menu" id="avatar-menu" role="menu"><div class="dropdown-header"><strong>${esc(user.name)}</strong><span>${esc(user.email)}</span></div>
      <a class="dropdown-item" href="/seguranca" role="menuitem">Meu perfil e segurança</a><a class="dropdown-item" href="/consentimento" role="menuitem">Testar tela de SSO</a>
      <button type="button" class="dropdown-item danger" id="btn-logout" role="menuitem">Sair</button></div></div></div></div>
      <nav class="console-nav-bar" aria-label="Navegação do console"><div class="console-nav">${navHtml}</div></nav></header>`;

    const bindDrop = (bId, mId) => {
      const b = document.getElementById(bId); const m = document.getElementById(mId);
      if (!b || !m) return;
      b.addEventListener('click', (e) => { e.stopPropagation(); const open = !m.classList.contains('open'); document.querySelectorAll('.dropdown-menu.open').forEach((x) => x.classList.remove('open')); if (open) m.classList.add('open'); b.setAttribute('aria-expanded', String(open)); });
    };
    bindDrop('org-menu-btn', 'org-menu'); bindDrop('avatar-menu-btn', 'avatar-menu');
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
    document.querySelectorAll('[data-dial-slot]').forEach((el) => { if (!el.innerHTML) el.innerHTML = dialSVG(Number(el.dataset.dialSlot) || 28, { stroke: '#D9BC6A', fill: '#173B2C', pointer: '#D9BC6A' }); });
    document.querySelectorAll('[data-hero-dial-slot]').forEach((el) => { if (!el.innerHTML) el.innerHTML = heroDialSVG(Number(el.dataset.heroDialSlot) || 172); });
    document.querySelectorAll('[data-ring-slot]').forEach((el) => { if (!el.innerHTML) el.innerHTML = ringDecorSVG(); });
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      if (btn.dataset.bound) return; btn.dataset.bound = '1';
      btn.addEventListener('click', () => { const next = getTheme() === 'dark' ? 'light' : 'dark'; applyTheme(next); toast(next === 'dark' ? 'Tema escuro ativado' : 'Tema claro ativado'); });
    });
    applyTheme(getTheme());
  }

  document.addEventListener('click', (e) => {
    const infoBtn = e.target.closest('.info-btn');
    if (infoBtn) { e.stopPropagation(); openPopover(infoBtn); return; }
    if (popBox && popBox.classList.contains('open') && !e.target.closest('.popover-box')) closePopover();
    if (!e.target.closest('.org-switcher') && !e.target.closest('.avatar-wrap')) {
      document.querySelectorAll('.dropdown-menu.open').forEach((m) => m.classList.remove('open'));
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closePopover(); closeModal(); closeDrawer(); document.querySelectorAll('.dropdown-menu.open').forEach((m) => m.classList.remove('open')); }
  });
  applyTheme(getTheme());
  document.addEventListener('DOMContentLoaded', bindStaticControls);

  window.Moldra = { esc, norm, dialSVG, heroDialSVG, ringDecorSVG, b64uToBuf, bufToB64u, badge, scopeTags, toast, openModal, closeModal, openDrawer, closeDrawer, unlockAndGo, setFieldError, api, copyText, mountConsole, getTheme };
})();
