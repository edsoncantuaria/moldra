(async function () {
  const C = window.Cofre;
  if (!C) return;
  const page = document.body.dataset.page;
  if (!['planos', 'checkout-stripe', 'checkout-mp', 'configuracoes'].includes(page)) return;
  const me = await C.mountConsole();
  if (!me) return;

  if (page === 'planos') {
    async function loadBilling() {
      const res = await C.api('/api/billing');
      if (!res.ok) { C.toast(res.data.error, 'error'); return; }
      const { organization: org, usage, plans, invoices, billingMode } = res.data;
      document.getElementById('cur-plan-name').textContent = org.planName;
      const canceling = org.subscriptionStatus === 'cancelando';
      document.getElementById('cur-plan-badge').innerHTML = C.badge(canceling ? 'pendente' : 'ativo');
      document.getElementById('cur-since').textContent = 'Plano ' + org.planName;
      document.getElementById('pay-method').textContent = org.paymentMethod;
      document.getElementById('billing-mode-hint').textContent = `Stripe: ${billingMode.stripeMode} · MP: ${billingMode.mercadoPagoMode}`;
      document.getElementById('next-bill-line').innerHTML = canceling
        ? `Cancela em <strong>${C.esc(org.nextBillingDate)}</strong> — acesso mantido até lá`
        : `Próxima cobrança em <strong>${C.esc(org.nextBillingDate)}</strong>`;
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
          <ul class="plan-features">${p.features.map((f) => `<li><span style="color:var(--latao);">✓</span><span>${C.esc(f)}</span></li>`).join('')}</ul></div><div class="mt-2">${action}</div></div>`;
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
        const pendingInst = (inv.installments || []).find((i) => i.status === 'pendente');
        return `<tr><td class="mono"><strong>${C.esc(inv.code)}</strong></td><td>${C.esc(inv.date)}</td><td>${C.esc(inv.plan)}</td>
          <td class="mono">${C.esc(inv.method)}</td><td><strong>${C.esc(inv.amount)}</strong></td><td>${C.badge(inv.status)}</td>
          <td class="flex gap-1 wrap">
            <a class="btn btn-soft btn-sm" href="/api/billing/invoices/${encodeURIComponent(inv.id)}/receipt">Recibo .txt</a>
            ${pendingInst ? `<button type="button" class="btn btn-outline btn-sm" data-pay-inst="${C.esc(pendingInst.id)}">Baixar parcela ${pendingInst.number}/${pendingInst.total}</button>` : ''}
            ${inv.status !== 'estornado' ? `<button type="button" class="btn btn-ghost btn-sm" style="color:var(--perigo);" data-refund="${C.esc(inv.id)}">Estornar</button>` : ''}
          </td></tr>`;
      }).join('');
      tbody.querySelectorAll('[data-pay-inst]').forEach((b) => b.addEventListener('click', async () => {
        await C.api(`/api/billing/installments/${b.dataset.payInst}/pay`, { method: 'POST' }); await loadBilling(); C.toast('Baixa de parcela registrada');
      }));
      tbody.querySelectorAll('[data-refund]').forEach((b) => b.addEventListener('click', () => C.openModal({
        title: 'Estornar fatura?', subtitle: 'Informe o motivo para registro na auditoria.',
        bodyHtml: '<form id="form-ref" novalidate><div class="field"><label for="ref-r">Motivo do estorno</label><input class="input" id="ref-r" required><span class="field-error"></span></div><div class="modal-foot"><button type="button" class="btn btn-soft" data-modal-close>Cancelar</button><button type="submit" class="btn btn-danger">Confirmar estorno</button></div></form>',
        onMount(bd) { bd.querySelector('#form-ref').addEventListener('submit', async (e) => { e.preventDefault(); const inp = bd.querySelector('#ref-r'); const r = await C.api(`/api/billing/invoices/${b.dataset.refund}/refund`, { method: 'POST', body: JSON.stringify({ reason: inp.value }) }); if (!r.ok) { C.setFieldError(inp, r.data.error); return; } C.closeModal(); await loadBilling(); C.toast('Estorno registrado'); }); },
      })));
    }
    await loadBilling();
  }

  if (page === 'checkout-stripe') {
    const params = new URLSearchParams(window.location.search);
    const planId = params.get('plan') || 'empresarial';
    const cardOnly = params.get('mode') === 'card';
    const plansRes = await C.api('/api/billing/plans');
    const plan = (plansRes.data.plans || []).find((p) => p.id === planId) || { id: 'empresarial', name: 'Empresarial', priceLabel: 'R$ 199' };
    if (cardOnly) {
      document.getElementById('co-title').textContent = 'Trocar cartão de pagamento';
      document.getElementById('st-mode-row').classList.add('hidden');
      document.getElementById('btn-pay-stripe').textContent = 'Salvar novo cartão (teste)';
      document.getElementById('sum-plan-name').textContent = 'Atualização de cartão';
      document.getElementById('sum-price').textContent = 'R$ 0,00';
    } else {
      document.getElementById('co-title').textContent = 'Assinar plano ' + plan.name;
      document.getElementById('sum-plan-name').textContent = 'Plano ' + plan.name;
      document.getElementById('sum-price').textContent = plan.priceLabel + ',00';
      document.getElementById('btn-pay-stripe').textContent = `Pagar ${plan.priceLabel},00 (modo teste)`;
    }
    const modeSel = document.getElementById('st-pay-mode');
    modeSel.addEventListener('change', () => document.getElementById('st-inst-wrap').classList.toggle('hidden', modeSel.value !== 'parcelado'));
    const numEl = document.getElementById('st-number'); const expEl = document.getElementById('st-exp');
    const cvcEl = document.getElementById('st-cvc'); const nameEl = document.getElementById('st-name');
    numEl.addEventListener('input', () => { numEl.value = numEl.value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 '); });
    expEl.addEventListener('input', () => { const d = expEl.value.replace(/\D/g, '').slice(0, 4); expEl.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; });
    document.getElementById('fill-ok').addEventListener('click', () => { numEl.value = '4242 4242 4242 4242'; expEl.value = '12/28'; cvcEl.value = '123'; nameEl.value = me.user.name; });
    document.getElementById('fill-fail').addEventListener('click', () => { numEl.value = '4000 0000 0000 0002'; expEl.value = '12/28'; cvcEl.value = '123'; nameEl.value = me.user.name; });
    document.getElementById('btn-retry-stripe').addEventListener('click', () => { document.getElementById('stripe-fail-card').classList.add('hidden'); document.getElementById('stripe-form-card').classList.remove('hidden'); });
    document.getElementById('form-stripe').addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await C.api('/api/billing/checkout/stripe', {
        method: 'POST',
        body: JSON.stringify({ planId: plan.id, cardNumber: numEl.value, expiry: expEl.value, cvc: cvcEl.value, holder: nameEl.value, paymentMode: modeSel.value, installmentsCount: Number(document.getElementById('st-inst').value), cardOnly }),
      });
      if (r.data.declined) {
        document.getElementById('stripe-form-card').classList.add('hidden');
        document.getElementById('stripe-fail-card').classList.remove('hidden');
        return;
      }
      if (!r.ok) { C.setFieldError(numEl, r.data.error); return; }
      document.getElementById('st-ok-desc').textContent = `${r.data.invoiceCode || 'Cartão salvo'} · ${r.data.amountFormatted} (${r.data.methodLabel} · ${r.data.modeLabel}).`;
      const dl = document.getElementById('btn-dl-receipt');
      if (r.data.invoiceId) dl.href = `/api/billing/invoices/${r.data.invoiceId}/receipt`; else dl.classList.add('hidden');
      document.getElementById('stripe-form-card').classList.add('hidden');
      document.getElementById('stripe-success-card').classList.remove('hidden');
    });
  }

  if (page === 'checkout-mp') {
    const planId = new URLSearchParams(window.location.search).get('plan') || 'empresarial';
    const preview = await C.api(`/api/billing/pix-preview?plan=${encodeURIComponent(planId)}`);
    if (preview.ok) { document.getElementById('pix-qr').innerHTML = preview.data.qrSvg; document.getElementById('pix-code').textContent = preview.data.pixCode; }
    const [tPix, tCard, pPix, pCard] = ['tab-pix', 'tab-card', 'panel-pix', 'panel-card'].map((id) => document.getElementById(id));
    const selTab = (w) => { const isP = w === 'pix'; tPix.className = isP ? 'filter-chip active' : 'filter-chip'; tCard.className = !isP ? 'filter-chip active' : 'filter-chip'; pPix.classList.toggle('hidden', !isP); pCard.classList.toggle('hidden', isP); };
    tPix.addEventListener('click', () => selTab('pix')); tCard.addEventListener('click', () => selTab('card'));
    document.getElementById('btn-copy-pix').addEventListener('click', () => C.copyText(document.getElementById('pix-code').textContent, 'Código Pix'));
    const showOk = (data) => {
      document.getElementById('mp-ok-title').textContent = `Pagamento recebido — ${data.amountFormatted}`;
      document.getElementById('mp-ok-sub').textContent = `Fatura ${data.invoiceCode} · ${data.methodLabel} (${data.modeLabel}).`;
      document.getElementById('btn-mp-receipt').href = `/api/billing/invoices/${data.invoiceId}/receipt`;
      document.getElementById('mp-main-card').classList.add('hidden');
      document.getElementById('mp-success-card').classList.remove('hidden');
    };
    document.getElementById('btn-sim-pix').addEventListener('click', async () => {
      const r = await C.api('/api/billing/checkout/mp-pix', { method: 'POST', body: JSON.stringify({ planId, paymentMode: document.getElementById('mp-pix-mode').value }) });
      if (r.ok) showOk(r.data); else C.toast(r.data.error, 'error');
    });
    document.getElementById('form-mp-card').addEventListener('submit', async (e) => {
      e.preventDefault();
      const numEl = document.getElementById('mp-num');
      const r = await C.api('/api/billing/checkout/mp-card', { method: 'POST', body: JSON.stringify({ planId, cardNumber: numEl.value, expiry: document.getElementById('mp-exp').value, cvc: document.getElementById('mp-cvc').value, holder: document.getElementById('mp-name').value, installmentsCount: Number(document.getElementById('mp-inst').value) }) });
      if (!r.ok) { C.setFieldError(numEl, r.data.error); return; }
      showOk(r.data);
    });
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
