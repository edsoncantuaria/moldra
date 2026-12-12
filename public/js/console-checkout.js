(async function () {
  const C = window.Moldra;
  if (!C) return;
  const page = document.body.dataset.page;
  if (!['checkout-stripe', 'checkout-mp'].includes(page)) return;
  // Nada de await entre mountConsole e os addEventListener abaixo (ver core.js).
  const plansRes = await C.api('/api/billing/plans');
  const me = await C.mountConsole();
  if (!me) return;

  const planId = new URLSearchParams(window.location.search).get('plan') || 'empresarial';
  const plan = (plansRes.data.plans || []).find((p) => p.id === planId && p.priceCents > 0)
    || (plansRes.data.plans || []).find((p) => p.id === 'empresarial');
  const price = `${plan.priceLabel},00`;
  const byId = (id) => document.getElementById(id);

  function bindInstallments(modeEl, wrapEl) {
    modeEl.addEventListener('change', () => wrapEl.classList.toggle('hidden', modeEl.value !== 'parcelado'));
  }

  async function payByCard(url, mode, installments, button) {
    button.disabled = true;
    const r = await C.api(url, {
      method: 'POST',
      body: JSON.stringify({ planId: plan.id, paymentMode: mode, installmentsCount: installments }),
    });
    if (r.ok) { window.location.assign(r.data.redirectUrl); return; }
    button.disabled = false;
    C.toast(r.data.error, 'error');
  }

  if (page === 'checkout-stripe') {
    byId('co-title').textContent = 'Assinar plano ' + plan.name;
    byId('sum-plan-name').textContent = 'Plano ' + plan.name;
    byId('sum-price').textContent = price;
    byId('btn-pay-stripe').textContent = `Pagar ${price}`;
    const modeEl = byId('st-pay-mode');
    bindInstallments(modeEl, byId('st-inst-wrap'));
    byId('form-stripe').addEventListener('submit', (e) => {
      e.preventDefault();
      payByCard('/api/billing/checkout/stripe', modeEl.value, Number(byId('st-inst').value), byId('btn-pay-stripe'));
    });
    return;
  }

  byId('mp-sum-plan').textContent = 'Plano ' + plan.name;
  byId('mp-sum-price').textContent = price;
  const [tPix, tCard, pPix, pCard] = ['tab-pix', 'tab-card', 'panel-pix', 'panel-card'].map(byId);
  const selTab = (which) => {
    const isPix = which === 'pix';
    tPix.className = isPix ? 'filter-chip active' : 'filter-chip';
    tCard.className = isPix ? 'filter-chip' : 'filter-chip active';
    tPix.setAttribute('aria-selected', String(isPix));
    tCard.setAttribute('aria-selected', String(!isPix));
    pPix.classList.toggle('hidden', !isPix);
    pCard.classList.toggle('hidden', isPix);
  };
  tPix.addEventListener('click', () => selTab('pix'));
  tCard.addEventListener('click', () => selTab('card'));

  const cardMode = byId('mp-card-mode');
  bindInstallments(cardMode, byId('mp-inst-wrap'));
  byId('form-mp-card').addEventListener('submit', (e) => {
    e.preventDefault();
    payByCard('/api/billing/checkout/mp-card', cardMode.value, Number(byId('mp-inst').value), byId('btn-pay-mp'));
  });

  let pollTimer;
  function showPaid(invoiceId, code) {
    byId('mp-ok-title').textContent = 'Pix recebido';
    byId('mp-ok-sub').textContent = `Fatura ${code} confirmada pelo Mercado Pago.`;
    byId('btn-mp-receipt').href = `/api/billing/invoices/${encodeURIComponent(invoiceId)}/receipt`;
    byId('mp-main-card').classList.add('hidden');
    byId('mp-success-card').classList.remove('hidden');
  }

  function watchInvoice(invoiceId, expiresAt) {
    clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
      const r = await C.api(`/api/billing/invoices/${encodeURIComponent(invoiceId)}/status`);
      const status = r.ok ? r.data.status : '';
      if (status === 'pago' || status === 'parcial') { clearInterval(pollTimer); showPaid(invoiceId, r.data.code); }
      else if (status === 'falhou' || Date.now() > Date.parse(expiresAt)) {
        clearInterval(pollTimer);
        byId('pix-box').classList.add('hidden');
        byId('btn-gen-pix').disabled = false;
        C.toast('O código Pix expirou ou foi recusado. Gere outro.', 'error');
      }
    }, 3000);
  }

  byId('btn-copy-pix').addEventListener('click', () => C.copyText(byId('pix-code').textContent, 'Código Pix'));
  byId('btn-gen-pix').addEventListener('click', async () => {
    const button = byId('btn-gen-pix');
    button.disabled = true;
    const r = await C.api('/api/billing/checkout/mp-pix', {
      method: 'POST',
      body: JSON.stringify({ planId: plan.id, paymentMode: byId('mp-pix-mode').value }),
    });
    if (!r.ok) { button.disabled = false; C.toast(r.data.error, 'error'); return; }
    byId('pix-qr').innerHTML = r.data.pix.qrSvg;
    byId('pix-code').textContent = r.data.pix.code;
    byId('pix-box').classList.remove('hidden');
    watchInvoice(r.data.invoiceId, r.data.pix.expiresAt);
  });
})();
