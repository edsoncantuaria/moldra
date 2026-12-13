import { renderConsolePage } from './layout';

export function renderPlanosPage(): string {
  return renderConsolePage(
    'planos',
    'Planos e cobrança',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1>Planos e cobrança</h1>
        </div>
        <p class="lead">Acompanhe o consumo mensal, altere de plano, pague parcelas pendentes ou baixe recibos.</p>
      </div>
      <div class="page-actions">
        <a href="/checkout-stripe" class="btn btn-primary" id="btn-plan-primary-cta">Assinar com cartão</a>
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
          <div class="card-head" style="margin-bottom:0.35rem;">
            <div class="card-head-left">
              <h2>Forma de pagamento</h2>
              <button type="button" class="info-btn" id="btn-providers-info" aria-label="Status dos provedores de pagamento" aria-expanded="false"
                data-popover-title="Provedores de pagamento"
                data-popover-body="Pagamentos processados em ambiente seguro do Stripe ou Mercado Pago com confirmação via webhook assinado.">i</button>
            </div>
          </div>
          <p class="muted" id="next-bill-line" style="font-size:0.88rem;">Carregando próxima cobrança...</p>
          <div class="card-soft mt-2 flex items-center justify-between wrap gap-2">
            <strong class="mono" id="pay-method">—</strong>
            <a href="/checkout-mp" class="btn btn-outline btn-sm" id="btn-pay-pix-card">Pagar com Pix</a>
          </div>
        </div>
        <div class="flex items-center justify-between wrap gap-2" id="sub-action-row"></div>
      </div>
    </section>

    <section class="grid-12" id="plans-grid"></section>

    <section class="card mt-3">
      <div class="card-head">
        <h2>Histórico de faturas e parcelas</h2>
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
    'Checkout Stripe',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1 id="co-title">Assinar plano Empresarial</h1>
          <span class="badge badge-ativo">● Stripe</span>
        </div>
        <p class="lead">Pagamento em ambiente seguro do Stripe. Suporta à vista, parcelado (2–12×) ou 50% agora + 50% em 30 dias.</p>
      </div>
      <div class="page-actions">
        <a href="/checkout-mp" class="btn btn-outline btn-sm">Prefere pagar com Pix (Mercado Pago)? →</a>
        <a href="/planos" class="btn btn-soft btn-sm">Voltar para Planos</a>
      </div>
    </div>

    <section class="grid-12" id="checkout-grid">
      <div class="col-7 card" id="stripe-form-card">
        <div class="card-head">
          <h2>Pagamento com cartão</h2>
          <span class="muted" style="font-size:0.82rem;">Stripe</span>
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
                <option value="2">2×</option><option value="3">3×</option>
                <option value="4">4×</option><option value="5">5×</option><option value="6">6×</option>
                <option value="7">7×</option><option value="8">8×</option><option value="9">9×</option>
                <option value="10">10×</option><option value="11">11×</option><option value="12">12×</option>
              </select>
            </div>
          </div>
          <p class="muted mb-2" style="font-size:0.86rem;">Você será levado ao ambiente seguro do Stripe para informar os dados do cartão. Nenhum dado de cartão passa pelo Moldra.</p>
          <button type="submit" class="btn btn-primary btn-lg btn-block" id="btn-pay-stripe">Pagar R$ 199,00</button>
        </form>
      </div>

      <aside class="col-5 card">
        <h2 style="margin-bottom:0.5rem;">Resumo do pedido</h2>
        <div class="card-soft">
          <div class="flex justify-between items-center">
            <strong id="sum-plan-name">Plano Empresarial</strong>
            <strong class="num-display" style="font-size:1.45rem;" id="sum-price">R$ 199,00</strong>
          </div>
          <div class="muted mt-1" style="font-size:0.83rem;" id="sum-sub">Cobrança em reais, confirmada pelo provedor</div>
        </div>
        <ul class="plan-features mt-2">
          <li><span style="color:var(--ouro);">✓</span><span>Recibo .txt salvo no histórico da organização</span></li>
          <li><span style="color:var(--ouro);">✓</span><span>Webhook idempotente e trilha de auditoria</span></li>
          <li><span style="color:var(--ouro);">✓</span><span>Cancelamento com reativação a qualquer momento</span></li>
        </ul>
      </aside>
    </section>`,
    ['/js/console-checkout.js'],
  );
}
