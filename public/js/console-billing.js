(async function () {
  const C = window.Moldra;
  if (!C) return;
  const page = document.body.dataset.page;
  if (!['planos', 'configuracoes'].includes(page)) return;
  const me = await C.mountConsole();
  if (!me) return;

  if (page === 'planos') {
    async function loadBilling() {
      const res = await C.api('/api/billing');
      if (!res.ok) { C.toast(res.data.error, 'error'); return; }
      const { organization: org, usage, plans, invoices, providers } = res.data;
      document.getElementById('cur-plan-name').textContent = org.planName;
      const canceling = org.subscriptionStatus === 'cancelando';
      document.getElementById('cur-plan-badge').innerHTML = C.badge(canceling ? 'pendente' : 'ativo');
      document.getElementById('cur-since').textContent = 'Plano ' + org.planName;
      document.getElementById('pay-method').textContent = org.paymentMethod;
      const state = (on) => (on ? 'ativo' : 'não configurado');
      const provBtn = document.getElementById('btn-providers-info');
      if (provBtn) {
        provBtn.dataset.popoverBody = `Stripe: ${state(providers.stripe)} · Mercado Pago: ${state(providers.mercadopago)}. Pagamentos são confirmados via webhook assinado.`;
      }
      const primaryCta = document.getElementById('btn-plan-primary-cta');
      const pixCardBtn = document.getElementById('btn-pay-pix-card');
      const targetPlan = org.planId === 'gratis' ? 'pro' : 'empresarial';
      if (primaryCta) {
        primaryCta.href = `/checkout-stripe?plan=${targetPlan}`;
        primaryCta.textContent = org.planId === 'gratis'
          ? 'Assinar plano Pro'
          : org.planId === 'pro'
            ? 'Migrar para Empresarial'
            : 'Pagar com cartão';
      }
      if (pixCardBtn) pixCardBtn.href = `/checkout-mp?plan=${targetPlan}`;
      document.getElementById('next-bill-line').innerHTML = canceling
        ? `Cancela em <strong>${C.esc(org.nextBillingDate)}</strong> — acesso mantido até lá`
        : org.nextBillingDate ? `Próxima cobrança em <strong>${C.esc(org.nextBillingDate)}</strong>` : 'Nenhuma cobrança agendada';
      const banner = document.getElementById('cancel-banner');
      if (canceling) {
        banner.classList.remove('hidden');
        banner.innerHTML = `<strong>Cancela em ${C.esc(org.nextBillingDate)} — acesso mantido até lá</strong> · Motivo: ${C.esc(org.cancelReason)}`;
      } else banner.classList.add('hidden');

      const subRow = document.getElementById('sub-action-row');
      if (canceling) {
        subRow.innerHTML = '<button type="button" class="btn btn-primary btn-sm" id="btn-react">Reativar assinatura</button>';
        subRow.querySelector('#btn-react').addEventListener('click', async () => {
          await C.api('/api/billing/reactivate', { method: 'POST' }); await loadBilling(); C.toast('Assinatura reativada');
        });
      } else {
        subRow.innerHTML = '<span class="muted" style="font-size:0.8rem;">Sem fidelidade ou multa</span><button type="button" class="btn btn-ghost btn-sm" style="color:var(--perigo);" id="btn-cancel-sub">Cancelar assinatura</button>';
        subRow.querySelector('#btn-cancel-sub').addEventListener('click', () => C.openModal({
          title: 'Cancelar assinatura?', subtitle: `Acesso mantido até ${org.nextBillingDate}.`,
          bodyHtml: `<form id="form-csub" novalidate><div class="field"><label for="c-reason">Motivo</label><select class="select" id="c-reason" required><option value="">Escolha um motivo</option><option value="Projeto pausado temporariamente">Projeto pausado temporariamente</option><option value="Plano Grátis atende hoje">Plano Grátis atende hoje</option><option value="Outro motivo">Outro motivo</option></select><span class="field-error"></span></div><div class="modal-foot"><button type="button" class="btn btn-soft" data-modal-close>Manter</button><button type="submit" class="btn btn-danger">Confirmar cancelamento</button></div></form>`,
          onMount(bd) {
            bd.querySelector('#form-csub').addEventListener('submit', async (e) => {
              e.preventDefault();
              const sel = bd.querySelector('#c-reason');
              const r = await C.api('/api/billing/cancel', { method: 'POST', body: JSON.stringify({ reason: sel.value }) });
              if (!r.ok) { C.setFieldError(sel, r.data.error); return; }
              C.closeModal(); await loadBilling(); C.toast('Cancelamento agendado');
            });
          },
        }));
      }

      document.getElementById('p-mau-txt').textContent = usage.mauLimit ? `${usage.mauCurrent} / ${usage.mauLimit}` : `${usage.mauCurrent} · ilimitado`;
      document.getElementById('p-mau-bar').style.width = usage.mauLimit ? `${Math.min(100, (usage.mauCurrent / usage.mauLimit) * 100).toFixed(1)}%` : '100%';
      document.getElementById('p-apps-txt').textContent = usage.appsLimit ? `${usage.appsCurrent} / ${usage.appsLimit}` : `${usage.appsCurrent} · ilimitadas`;
      document.getElementById('p-apps-bar').style.width = usage.appsLimit ? `${Math.min(100, (usage.appsCurrent / usage.appsLimit) * 100).toFixed(1)}%` : '100%';

      const retMap = { gratis: '7 dias no plano Grátis', pro: '30 dias no plano Pro', empresarial: '365 dias no plano Empresarial' };
      const retEl = document.getElementById('p-retention-txt');
      if (retEl) retEl.textContent = retMap[org.planId] || '30 dias';
      const lastInv = invoices[0];
      const lastInvEl = document.getElementById('p-last-inv-txt');
      const lastInvBtn = document.getElementById('btn-dl-last-inv');
      if (lastInv && lastInvEl && lastInvBtn) {
        lastInvEl.textContent = `${lastInv.code} · ${lastInv.amount}`;
        lastInvBtn.href = `/api/billing/invoices/${encodeURIComponent(lastInv.id)}/receipt`;
        lastInvBtn.classList.remove('hidden');
      } else if (lastInvEl) {
        lastInvEl.textContent = 'Sem faturas pagas';
      }

      document.getElementById('plans-grid').innerHTML = plans.map((p) => {
        const isCur = p.id === org.planId;
        const action = isCur ? '<button type="button" class="btn btn-soft btn-block" disabled>Plano atual</button>'
          : p.id === 'gratis' ? '<button type="button" class="btn btn-outline btn-block" id="btn-down-free">Mudar para Grátis</button>'
            : `<div style="display:flex;flex-direction:column;gap:0.45rem;align-items:stretch;"><a href="/checkout-stripe?plan=${p.id}" class="btn btn-primary btn-block">Assinar ${C.esc(p.name)}</a><a href="/checkout-mp?plan=${p.id}" class="btn-action-link">ou pagar com Pix (Mercado Pago) →</a></div>`;
        return `<div class="col-4 card plan-card ${isCur ? 'current' : ''}"><div><div class="flex items-center justify-between gap-2"><h3>${C.esc(p.name)}</h3>${isCur ? '<span class="badge badge-atual">● Atual</span>' : ''}</div>
          <div class="mt-1"><span class="plan-price">${C.esc(p.priceLabel)}</span><span class="muted">${C.esc(p.period)}</span></div>
          <p class="muted mt-1" style="font-size:0.86rem;">${C.esc(p.summary)}</p>
          <ul class="plan-features">${p.features.map((f) => `<li><span style="color:var(--ouro);">✓</span><span>${C.esc(f)}</span></li>`).join('')}</ul></div><div class="mt-2">${action}</div></div>`;
      }).join('');

      const downBtn = document.getElementById('btn-down-free');
      if (downBtn) downBtn.addEventListener('click', () => C.openModal({
        title: 'Mudar para o plano Grátis?', subtitle: 'Atenção: limites reduzidos para 100 MAU e 2 aplicações.',
        bodyHtml: '<p>Você pode retornar a um plano pago a qualquer momento.</p>',
        footHtml: '<button type="button" class="btn btn-soft" data-modal-close>Manter</button><button type="button" class="btn btn-danger" id="cf-down">Confirmar mudança</button>',
        onMount(bd) { bd.querySelector('#cf-down').addEventListener('click', async () => { await C.api('/api/billing/downgrade', { method: 'POST' }); C.closeModal(); await loadBilling(); C.toast('Plano alterado para Grátis'); }); },
      }));

      const tbody = document.getElementById('invoices-tbody');
      tbody.innerHTML = invoices.map((inv) => {
        const open = inv.paymentMode === 'parcial' && inv.status !== 'estornado';
        const pendingInst = open ? (inv.installments || []).find((i) => i.status === 'pendente') : null;
        const refundable = inv.status === 'pago' || inv.status === 'parcial';
        return `<tr><td class="mono"><strong>${C.esc(inv.code)}</strong></td><td>${C.esc(inv.date)}</td><td>${C.esc(inv.plan)}</td>
          <td class="mono">${C.esc(inv.method)}</td><td><strong>${C.esc(inv.amount)}</strong></td><td>${C.badge(inv.status)}</td>
          <td class="flex gap-1 wrap">
            <a class="btn btn-soft btn-sm" href="/api/billing/invoices/${encodeURIComponent(inv.id)}/receipt">Recibo .txt</a>
            ${pendingInst ? `<button type="button" class="btn btn-outline btn-sm" data-pay-inst="${C.esc(pendingInst.id)}">Pagar parcela ${pendingInst.number}/${pendingInst.total}</button>` : ''}
            ${refundable ? `<button type="button" class="btn btn-ghost btn-sm" style="color:var(--perigo);" data-refund="${C.esc(inv.id)}">Estornar</button>` : ''}
          </td></tr>`;
      }).join('');
      tbody.querySelectorAll('[data-pay-inst]').forEach((b) => b.addEventListener('click', async () => {
        const r = await C.api(`/api/billing/installments/${b.dataset.payInst}/pay`, { method: 'POST' });
        if (!r.ok) { C.toast(r.data.error, 'error'); return; }
        if (r.data.redirectUrl) { window.location.assign(r.data.redirectUrl); return; }
        C.openModal({
          title: 'Pagar parcela com Pix', subtitle: `Fatura ${r.data.invoiceCode}`,
          bodyHtml: `<div style="display:flex;justify-content:center;">${r.data.pix.qrSvg}</div><div class="secret-box mt-2"><span class="mono" style="font-size:0.75rem;word-break:break-all;">${C.esc(r.data.pix.code)}</span><button type="button" class="btn btn-soft btn-sm" id="cp-inst-pix">Copiar código</button></div>`,
          footHtml: '<button type="button" class="btn btn-primary" data-modal-close>Fechar</button>',
          onMount(bd) { bd.querySelector('#cp-inst-pix').addEventListener('click', () => C.copyText(r.data.pix.code, 'Código Pix')); },
        });
      }));
      tbody.querySelectorAll('[data-refund]').forEach((b) => b.addEventListener('click', () => C.openModal({
        title: 'Estornar fatura?', subtitle: 'Informe o motivo para registro na auditoria.',
        bodyHtml: '<form id="form-ref" novalidate><div class="field"><label for="ref-r">Motivo do estorno</label><input class="input" id="ref-r" required><span class="field-error"></span></div><div class="modal-foot"><button type="button" class="btn btn-soft" data-modal-close>Cancelar</button><button type="submit" class="btn btn-danger">Confirmar estorno</button></div></form>',
        onMount(bd) { bd.querySelector('#form-ref').addEventListener('submit', async (e) => { e.preventDefault(); const inp = bd.querySelector('#ref-r'); const r = await C.api(`/api/billing/invoices/${b.dataset.refund}/refund`, { method: 'POST', body: JSON.stringify({ reason: inp.value }) }); if (!r.ok) { C.setFieldError(inp, r.data.error); return; } C.closeModal(); await loadBilling(); C.toast('Estorno registrado'); }); },
      })));
    }
    await loadBilling();
    await announceReturn();
  }

  async function announceReturn() {
    const query = new URLSearchParams(window.location.search);
    if (query.get('checkout') === 'cancelado') { C.toast('Pagamento não concluído', 'error'); return; }
    if (query.get('checkout') !== 'ok' || !query.get('invoice')) return;
    const r = await C.api(`/api/billing/invoices/${encodeURIComponent(query.get('invoice'))}/status`);
    if (!r.ok) return;
    C.toast(r.data.status === 'pendente' ? 'Aguardando a confirmação do provedor de pagamento' : `Fatura ${r.data.code}: ${r.data.status}`);
  }

  if (page === 'configuracoes') {
    const org = me.organization;
    document.getElementById('cfg-name').value = org.name;
    document.getElementById('cfg-slug').value = org.slug;
    document.getElementById('cfg-domain').value = org.domain;
    document.getElementById('pol-duration').value = String(org.sessionPolicy.durationDays);
    document.getElementById('pol-idle').value = String(org.sessionPolicy.idleMinutes);
    const logoBox = document.getElementById('logo-preview');
    const rmLogoBtn = document.getElementById('btn-remove-logo');
    const renderLogoPreview = (url) => {
      if (url) {
        logoBox.innerHTML = `<img src="${C.esc(url)}" alt="Logotipo da organização" style="width:100%;height:100%;object-fit:cover;">`;
        if (rmLogoBtn) rmLogoBtn.classList.remove('hidden');
      } else {
        logoBox.textContent = (org.name || 'CF').slice(0, 2).toUpperCase();
        if (rmLogoBtn) rmLogoBtn.classList.add('hidden');
      }
    };
    renderLogoPreview(org.logoDataUrl);
    document.getElementById('cfg-logo').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(f.type)) {
        C.toast('Use uma imagem PNG, JPEG, WebP ou GIF.', 'error'); return;
      }
      if (f.size > 100 * 1024) { C.toast('O logotipo deve ter no máximo 100 KB.', 'error'); return; }
      const rd = new FileReader();
      rd.onload = async () => {
        const dataUrl = String(rd.result || '');
        const r = await C.api('/api/org/settings', { method: 'PATCH', body: JSON.stringify({ logoDataUrl: dataUrl }) });
        if (!r.ok) { C.toast(r.data.error, 'error'); return; }
        org.logoDataUrl = dataUrl;
        renderLogoPreview(dataUrl);
        await C.mountConsole();
        C.toast('Logotipo salvo na organização');
      };
      rd.readAsDataURL(f);
    });
    if (rmLogoBtn) {
      rmLogoBtn.addEventListener('click', async () => {
        const r = await C.api('/api/org/settings', { method: 'PATCH', body: JSON.stringify({ logoDataUrl: null }) });
        if (!r.ok) { C.toast(r.data.error, 'error'); return; }
        org.logoDataUrl = null;
        renderLogoPreview(null);
        await C.mountConsole();
        C.toast('Logotipo removido');
      });
    }
    document.getElementById('form-org-cfg').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await C.api('/api/org/settings', { method: 'PATCH', body: JSON.stringify({ name: document.getElementById('cfg-name').value, slug: document.getElementById('cfg-slug').value, domain: document.getElementById('cfg-domain').value }) });
      C.toast(r.ok ? 'Organização salva' : r.data.error, r.ok ? '' : 'error');
    });
    const methods = [['password', 'E-mail e senha'], ['magicLink', 'Link mágico'], ['google', 'Google'], ['github', 'GitHub']];
    const host = document.getElementById('login-methods-list');
    host.innerHTML = methods.map(([k, t]) => `<div class="todo-item"><strong>${t}</strong><label class="switch"><input type="checkbox" data-m="${k}" ${org.loginMethods[k] ? 'checked' : ''}><span class="switch-track"></span></label></div>`).join('');
    document.getElementById('pass-warning').classList.toggle('hidden', Boolean(org.loginMethods.password));
    host.querySelectorAll('[data-m]').forEach((cb) => cb.addEventListener('change', async () => {
      org.loginMethods[cb.dataset.m] = cb.checked;
      const r = await C.api('/api/org/settings', { method: 'PATCH', body: JSON.stringify({ loginMethods: org.loginMethods }) });
      if (!r.ok) { cb.checked = !cb.checked; org.loginMethods[cb.dataset.m] = cb.checked; C.toast(r.data.error, 'error'); return; }
      document.getElementById('pass-warning').classList.toggle('hidden', Boolean(org.loginMethods.password));
      C.toast('Método de login atualizado');
    }));
    const savePol = async () => { await C.api('/api/org/settings', { method: 'PATCH', body: JSON.stringify({ sessionPolicy: { durationDays: Number(document.getElementById('pol-duration').value), idleMinutes: Number(document.getElementById('pol-idle').value) } }) }); C.toast('Política de sessão salva'); };
    document.getElementById('pol-duration').addEventListener('change', savePol);
    document.getElementById('pol-idle').addEventListener('change', savePol);
    document.getElementById('btn-export-json').addEventListener('click', () => { window.location.href = '/api/org/export'; });
    document.getElementById('btn-delete-org').addEventListener('click', () => C.openModal({
      title: 'Apagar ' + org.name + '?', subtitle: 'Digite o nome exato da organização.',
      bodyHtml: `<form id="form-del" novalidate><div class="field"><label for="del-inp">Digite <strong class="mono">${C.esc(org.name)}</strong></label><input class="input" id="del-inp" required><span class="field-error"></span></div><div class="modal-foot"><button type="button" class="btn btn-soft" data-modal-close>Cancelar</button><button type="submit" class="btn btn-danger">Agendar exclusão</button></div></form>`,
      onMount(bd) { bd.querySelector('#form-del').addEventListener('submit', async (e) => { e.preventDefault(); const inp = bd.querySelector('#del-inp'); const r = await C.api('/api/org/schedule-delete', { method: 'POST', body: JSON.stringify({ confirmName: inp.value }) }); if (!r.ok) { C.setFieldError(inp, r.data.error); return; } C.closeModal(); window.location.reload(); }); },
    }));
    if (org.deletionScheduledAt) {
      const b = document.getElementById('delete-scheduled-banner'); b.classList.remove('hidden');
      b.innerHTML = `<div class="flex items-center justify-between wrap gap-2"><span><strong>Exclusão agendada</strong></span><button type="button" class="btn btn-soft btn-sm" id="btn-undo-del">Cancelar</button></div>`;
      b.querySelector('#btn-undo-del').addEventListener('click', async () => { await C.api('/api/org/cancel-delete', { method: 'POST' }); window.location.reload(); });
    }
  }
})();
