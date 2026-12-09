import { PLANS_CATALOG } from '../billing/plans';
import { escapeHtml, renderConsolePage } from './layout';

export function renderPlanosPage(): string {
  return renderConsolePage(
    'planos',
    'Planos e cobrança',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1>Planos e cobrança</h1>
          <button type="button" class="info-btn" aria-label="Sobre valores de demonstração" aria-expanded="false"
            data-popover-title="Valores de demonstração, a confirmar"
            data-popover-body="${escapeHtml(PLANS_CATALOG.demoNotice)} Os checkouts Stripe e Mercado Pago operam exclusivamente em modo teste/sandbox.">i</button>
        </div>
        <p class="lead">Acompanhe o consumo mensal, altere de plano, dê baixa em parcelas ou baixe recibos.</p>
      </div>
      <div class="page-actions">
        <a href="/checkout-stripe" class="btn btn-soft">Checkout Stripe (teste)</a>
        <a href="/checkout-mp" class="btn btn-soft">Checkout Pix MP (sandbox)</a>
      </div>
    </div>

    <section class="grid-12 mb-2">
      <div class="col-7 card">
        <div class="card-head">
          <div class="card-head-left">
            <h2>Plano atual: <span id="cur-plan-name">—</span></h2>
            <span id="cur-plan-badge"></span>
          </div>
          <span class="muted" style="font-size:0.84rem;" id="cur-since">Carregando...</span>
        </div>
        <div id="cancel-banner" class="demo-hint mb-2 hidden"></div>
        <div class="form-row">
          <div>
            <div class="flex justify-between" style="font-size:0.85rem;margin-bottom:0.35rem;">
              <span>MAU (usuários ativos/mês)</span>
              <strong class="mono" id="p-mau-txt">—</strong>
            </div>
            <div class="meter"><div class="meter-fill" id="p-mau-bar" style="width:0%;"></div></div>
          </div>
          <div>
            <div class="flex justify-between" style="font-size:0.85rem;margin-bottom:0.35rem;">
              <span>Aplicações conectadas</span>
              <strong class="mono" id="p-apps-txt">—</strong>
            </div>
            <div class="meter"><div class="meter-fill" id="p-apps-bar" style="width:0%;"></div></div>
          </div>
        </div>
        <div class="plan-meta-strip">
          <div class="card-soft" style="padding:0.75rem 0.9rem;">
            <div class="muted" style="font-size:0.76rem;">Retenção de auditoria</div>
            <strong id="p-retention-txt" style="font-size:0.9rem;">—</strong>
            <div class="muted" style="font-size:0.76rem;">Exportação CSV e JSON incluída</div>
          </div>
          <div class="card-soft" style="padding:0.75rem 0.9rem;display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
            <div>
              <div class="muted" style="font-size:0.76rem;">Última fatura</div>
              <strong class="mono" id="p-last-inv-txt" style="font-size:0.86rem;">—</strong>
            </div>
            <a href="#" class="btn btn-outline btn-sm hidden" id="btn-dl-last-inv">Baixar .txt →</a>
          </div>
        </div>
      </div>

      <div class="col-5 card flex" style="flex-direction:column;justify-content:space-between;gap:0.9rem;">
        <div>
          <h2 style="margin-bottom:0.35rem;">Forma de pagamento</h2>
          <p class="muted" id="next-bill-line" style="font-size:0.88rem;">Carregando próxima cobrança...</p>
          <div class="card-soft mt-2 flex items-center justify-between wrap gap-2">
            <div>
              <strong class="mono" id="pay-method">—</strong>
              <div class="muted" style="font-size:0.78rem;" id="billing-mode-hint">Modo teste / sandbox</div>
            </div>
            <a href="/checkout-stripe?mode=card" class="btn btn-outline btn-sm">Trocar cartão →</a>
          </div>
        </div>
        <div class="flex items-center justify-between wrap gap-2" id="sub-action-row"></div>
      </div>
    </section>

    <div class="demo-hint mt-3 mb-2">
      <strong>Valores de demonstração:</strong> ${escapeHtml(PLANS_CATALOG.demoNotice)} Escolha cartão (Stripe teste) ou Pix (Mercado Pago sandbox).
    </div>
    <section class="grid-12" id="plans-grid"></section>

    <section class="card mt-3">
      <div class="card-head">
        <h2>Histórico de faturas e parcelas</h2>
        <span class="badge badge-pendente">○ Valores de demonstração, a confirmar</span>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr><th>Fatura</th><th>Data</th><th>Plano</th><th>Meio</th><th>Valor</th><th>Status</th><th>Ações</th></tr>
          </thead>
          <tbody id="invoices-tbody"></tbody>
        </table>
      </div>
    </section>`,
    ['/js/console-billing.js'],
  );
}

export function renderCheckoutStripePage(): string {
  return renderConsolePage(
    'checkout-stripe',
    'Checkout Stripe (modo teste)',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1 id="co-title">Assinar plano Empresarial</h1>
          <span class="badge badge-pendente">○ Simulador Stripe (modo teste)</span>
        </div>
        <p class="lead">Modo teste — nenhum valor real é cobrado. Suporta à vista, parcelado (2–12×) ou 50% agora + 50% em 30 dias.</p>
      </div>
      <div class="page-actions">
        <a href="/checkout-mp" class="btn btn-outline btn-sm">Prefere pagar com Pix (Mercado Pago)? →</a>
        <a href="/planos" class="btn btn-soft btn-sm">Voltar para Planos</a>
      </div>
    </div>

    <section class="grid-12" id="checkout-grid">
      <div class="col-7 card" id="stripe-form-card">
        <div class="card-head">
          <h2>Dados do cartão</h2>
          <span class="muted" style="font-size:0.82rem;">Stripe (modo teste)</span>
        </div>
        <div class="demo-hint mb-2">
          <div style="margin-bottom:0.45rem;">
            <strong>Cartões de teste oficiais:</strong> aprovação <span class="mono">4242 4242 4242 4242</span> · recusa <span class="mono">4000 0000 0000 0002</span> · validade <span class="mono">12/28</span> · CVC <span class="mono">123</span>.
          </div>
          <div class="flex gap-1 wrap">
            <button type="button" class="btn btn-outline btn-sm" id="fill-ok">Preencher cartão aprovado →</button>
            <button type="button" class="btn btn-outline btn-sm" id="fill-fail">Preencher cartão recusado →</button>
          </div>
        </div>
        <form id="form-stripe" novalidate>
          <div class="form-row" id="st-mode-row">
            <div class="field">
              <label for="st-pay-mode">Condição de pagamento</label>
              <select class="select" id="st-pay-mode">
                <option value="avista">À vista (100% agora)</option>
                <option value="parcelado">Parcelado no cartão (2–12×)</option>
                <option value="parcial">Metade agora (50%) + resto em 30 dias</option>
              </select>
            </div>
            <div class="field hidden" id="st-inst-wrap">
              <label for="st-inst">Parcelas</label>
              <select class="select" id="st-inst">
                <option value="2">2× sem juros</option><option value="3">3× sem juros</option>
                <option value="6">6× sem juros</option><option value="12">12× sem juros</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="st-number">Número do cartão</label>
            <input class="input mono" id="st-number" inputmode="numeric" maxlength="19" placeholder="4242 4242 4242 4242" required>
            <span class="field-error" id="err-st-number"></span>
          </div>
          <div class="form-row">
            <div class="field">
              <label for="st-exp">Validade (MM/AA)</label>
              <input class="input mono" id="st-exp" inputmode="numeric" maxlength="5" placeholder="12/28" required>
              <span class="field-error" id="err-st-exp"></span>
            </div>
            <div class="field">
              <label for="st-cvc">CVC</label>
              <input class="input mono" id="st-cvc" inputmode="numeric" maxlength="4" placeholder="123" required>
              <span class="field-error" id="err-st-cvc"></span>
            </div>
          </div>
          <div class="field">
            <label for="st-name">Nome impresso no cartão</label>
            <input class="input" id="st-name" placeholder="Nome no cartão" required>
            <span class="field-error" id="err-st-name"></span>
          </div>
          <button type="submit" class="btn btn-primary btn-lg btn-block" id="btn-pay-stripe">Pagar R$ 199,00 (modo teste)</button>
        </form>
      </div>

      <div class="col-7 card hidden" id="stripe-success-card" style="text-align:center;padding:2rem;">
        <div class="dial-clicking" style="display:flex;justify-content:center;margin-bottom:1rem;" data-dial-slot="84"></div>
        <span class="badge badge-pago mb-1">✓ Pagamento aprovado</span>
        <h2>Assinatura confirmada</h2>
        <p class="lead mt-1" id="st-ok-desc"></p>
        <div class="flex gap-2 wrap mt-3" style="justify-content:center;">
          <a href="#" class="btn btn-soft" id="btn-dl-receipt">Baixar recibo .txt</a>
          <a href="/planos" class="btn btn-primary">Ver faturas e plano</a>
        </div>
      </div>

      <div class="col-7 card hidden" id="stripe-fail-card" style="text-align:center;padding:2rem;">
        <span class="badge badge-falhou mb-1">! Falhou</span>
        <h2>Pagamento recusado pelo banco (modo teste)</h2>
        <p class="lead mt-1">O cartão de teste <span class="mono">4000 0000 0000 0002</span> simula uma recusa do emissor. Nenhuma cobrança foi realizada.</p>
        <div class="flex gap-2 wrap mt-3" style="justify-content:center;">
          <button type="button" class="btn btn-primary" id="btn-retry-stripe">Tentar de novo</button>
          <a href="/checkout-mp" class="btn btn-soft">Pagar com Pix (Mercado Pago)</a>
        </div>
      </div>

      <aside class="col-5 card">
        <h2 style="margin-bottom:0.5rem;">Resumo do pedido</h2>
        <div class="card-soft">
          <div class="flex justify-between items-center">
            <strong id="sum-plan-name">Plano Empresarial</strong>
            <strong class="num-display" style="font-size:1.45rem;" id="sum-price">R$ 199,00</strong>
          </div>
          <div class="muted mt-1" style="font-size:0.83rem;" id="sum-sub">Valor de demonstração (a confirmar)</div>
        </div>
        <ul class="plan-features mt-2">
          <li><span style="color:var(--latao);">✓</span><span>Recibo .txt salvo no histórico da organização</span></li>
          <li><span style="color:var(--latao);">✓</span><span>Webhook idempotente e trilha de auditoria</span></li>
          <li><span style="color:var(--latao);">✓</span><span>Cancelamento com reativação a qualquer momento</span></li>
        </ul>
      </aside>
    </section>`,
    ['/js/console-billing.js'],
  );
}
