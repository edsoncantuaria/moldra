import { renderConsolePage } from './layout';

export function renderCheckoutMpPage(): string {
  return renderConsolePage(
    'checkout-mp',
    'Checkout Mercado Pago',
    `<div class="page-head">
      <div>
        <div class="page-head-title">
          <h1>Pagar com Mercado Pago</h1>
          <span class="badge badge-ativo">● Mercado Pago</span>
        </div>
        <p class="lead">Escolha Pix instantâneo, 50% agora + 50% em 30 dias ou cartão parcelado.</p>
      </div>
      <div class="page-actions">
        <a href="/checkout-stripe" class="btn btn-soft btn-sm">Pagar com Stripe</a>
        <a href="/planos" class="btn btn-soft btn-sm">Voltar para Planos</a>
      </div>
    </div>

    <section class="grid-12">
      <div class="col-7 card" id="mp-main-card">
        <div class="flex gap-1 wrap mb-2" role="tablist" aria-label="Forma de pagamento Mercado Pago">
          <button type="button" class="filter-chip active" id="tab-pix" role="tab" aria-selected="true">Pix instantâneo</button>
          <button type="button" class="filter-chip" id="tab-card" role="tab" aria-selected="false">Cartão (Mercado Pago)</button>
        </div>

        <div id="panel-pix">
          <div class="flex items-center justify-between wrap gap-2 mb-2">
            <h2>Escaneie o QR ou copie o código Pix</h2>
            <span class="badge badge-atual mono" id="pix-timer">Válido por 15 min</span>
          </div>
          <div class="field">
            <label for="mp-pix-mode">Condição do Pix</label>
            <select class="select" id="mp-pix-mode">
              <option value="pix">À vista (100% agora)</option>
              <option value="parcial">Metade agora (50%) + 2ª fatura em 30 dias</option>
            </select>
          </div>
          <div class="hidden" id="pix-box" style="display:flex;flex-direction:column;align-items:center;gap:1rem;padding:1rem;border-radius:12px;background:var(--surface-soft);border:1px solid var(--linha);">
            <div id="pix-qr" style="padding:0.75rem;background:#FFFFFF;border-radius:12px;border:1px solid var(--linha);"></div>
            <div style="width:100%;">
              <div class="muted" style="font-size:0.8rem;margin-bottom:0.35rem;">Código Pix copia e cola</div>
              <div class="secret-box">
                <span class="mono" id="pix-code" style="font-size:0.75rem;word-break:break-all;"></span>
                <button type="button" class="btn btn-soft btn-sm" id="btn-copy-pix">Copiar código</button>
              </div>
            </div>
            <p class="muted" style="font-size:0.84rem;" aria-live="polite">Aguardando a confirmação do pagamento. Esta página atualiza sozinha.</p>
          </div>
          <div class="mt-3 flex gap-2 wrap">
            <button type="button" class="btn btn-primary btn-lg" id="btn-gen-pix" style="flex:1;">Gerar código Pix</button>
          </div>
        </div>

        <div id="panel-card" class="hidden">
          <div class="flex items-center justify-between wrap gap-2 mb-2">
            <h2>Cartão pelo Mercado Pago</h2>
          </div>
          <form id="form-mp-card" novalidate>
            <div class="form-row">
              <div class="field">
                <label for="mp-card-mode">Condição de pagamento</label>
                <select class="select" id="mp-card-mode">
                  <option value="avista">À vista (100% agora)</option>
                  <option value="parcelado">Parcelado (2 a 12×)</option>
                  <option value="parcial">50% agora + 50% em 30 dias</option>
                </select>
              </div>
              <div class="field hidden" id="mp-inst-wrap">
                <label for="mp-inst">Máximo de parcelas</label>
                <select class="select" id="mp-inst">
                  ${[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => `<option value="${n}">${n}×</option>`).join('')}
                </select>
              </div>
            </div>
            <p class="muted mb-2" style="font-size:0.86rem;">Você será levado ao ambiente seguro do Mercado Pago para informar os dados do cartão. Nenhum dado de cartão passa pelo Moldra.</p>
            <button type="submit" class="btn btn-primary btn-lg btn-block" id="btn-pay-mp">Pagar com Mercado Pago</button>
          </form>
        </div>
      </div>

      <div class="col-7 card hidden" id="mp-success-card" style="text-align:center;padding:2rem;">
        <div class="dial-clicking" style="display:flex;justify-content:center;margin-bottom:1rem;" data-dial-slot="84"></div>
        <span class="badge badge-pago mb-1">✓ Pagamento recebido</span>
        <h2 id="mp-ok-title">Pix recebido</h2>
        <p class="lead mt-1" id="mp-ok-sub"></p>
        <div class="flex gap-2 wrap mt-3" style="justify-content:center;">
          <a href="#" class="btn btn-soft" id="btn-mp-receipt">Baixar recibo .txt</a>
          <a href="/planos" class="btn btn-primary">Ver faturas e plano</a>
        </div>
      </div>

      <aside class="col-5 card">
        <h2 style="margin-bottom:0.5rem;">Resumo do pedido</h2>
        <div class="card-soft">
          <div class="flex justify-between items-center">
            <strong id="mp-sum-plan">Plano Empresarial</strong>
            <strong class="num-display" style="font-size:1.45rem;" id="mp-sum-price">R$ 199,00</strong>
          </div>
          <div class="muted mt-1" style="font-size:0.83rem;">Cobrança em reais, confirmada pelo provedor</div>
        </div>
        <ul class="plan-features mt-2">
          <li><span style="color:var(--latao);">✓</span><span>Confirmação via webhook idempotente</span></li>
          <li><span style="color:var(--latao);">✓</span><span>Pix, 50%+50% ou cartão em até 12×</span></li>
          <li><span style="color:var(--latao);">✓</span><span>Recibo salvo no histórico de faturas</span></li>
        </ul>
      </aside>
    </section>`,
    ['/js/console-checkout.js'],
  );
}
