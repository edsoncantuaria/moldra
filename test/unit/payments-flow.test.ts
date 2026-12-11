import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestApp, hmacHex, registerOwner, type TestApp } from './helpers/app';

const STRIPE_SECRET = 'whsec_unit';
const MP_SECRET = 'mp_unit';

interface ProviderCall {
  url: string;
  body: string;
}

let testApp: TestApp;
let cookie: string;
const calls: ProviderCall[] = [];
const mpPayments = new Map<string, object>();

beforeAll(async () => {
  testApp = await createTestApp({
    STRIPE_SECRET_KEY: 'sk_live_unit',
    STRIPE_WEBHOOK_SECRET: STRIPE_SECRET,
    MP_ACCESS_TOKEN: 'APP_USR-unit',
    MP_WEBHOOK_SECRET: MP_SECRET,
  });
  cookie = await registerOwner(testApp);
});
afterAll(() => testApp.dispose());
afterEach(() => vi.unstubAllGlobals());

function stubProviders(): void {
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const body = String(init?.body ?? '');
    calls.push({ url, body });
    const mpId = /\/v1\/payments\/(\d+)$/.exec(url)?.[1];
    if (mpId) return Response.json(mpPayments.get(mpId));
    if (url.endsWith('/checkout/sessions')) {
      const id = new URLSearchParams(body).get('client_reference_id');
      return Response.json({ id: `cs_${id}`, url: 'https://checkout.stripe.test/s' });
    }
    if (url.endsWith('/checkout/preferences')) {
      return Response.json({ id: 'pref_1', init_point: 'https://mp.test/pay' });
    }
    if (url.endsWith('/v1/payments')) {
      return Response.json({
        id: 7001,
        point_of_interaction: { transaction_data: { qr_code: 'PIX-DO-PROVEDOR' } },
      });
    }
    return Response.json({ id: 're_1' });
  });
}

async function post(path: string, body: object): Promise<Response> {
  return testApp.request(path, {
    method: 'POST',
    headers: { cookie },
    body: JSON.stringify(body),
  });
}

async function invoiceStatus(invoiceId: string): Promise<string> {
  const res = await testApp.request(`/api/billing/invoices/${invoiceId}/status`, {
    headers: { cookie },
  });
  return ((await res.json()) as { status: string }).status;
}

async function lastPaymentId(): Promise<string> {
  const row = await testApp.db
    .prepare('SELECT id FROM payments ORDER BY rowid DESC LIMIT 1')
    .first<{ id: string }>();
  return row?.id ?? '';
}

async function stripeWebhook(
  id: string,
  type: string,
  object: object,
  secret = STRIPE_SECRET,
): Promise<Response> {
  const body = JSON.stringify({ id, type, data: { object } });
  const ts = Math.floor(Date.now() / 1000);
  return testApp.request('/api/webhooks/stripe', {
    method: 'POST',
    headers: { 'stripe-signature': `t=${ts},v1=${await hmacHex(secret, `${ts}.${body}`)}` },
    body,
  });
}

async function mpWebhook(mpId: string, secret = MP_SECRET): Promise<Response> {
  const manifest = `id:${mpId};request-id:r1;ts:1;`;
  return testApp.request(`/api/webhooks/mercadopago?data.id=${mpId}`, {
    method: 'POST',
    headers: {
      'x-request-id': 'r1',
      'x-signature': `ts=1,v1=${await hmacHex(secret, manifest)}`,
    },
    body: JSON.stringify({ type: 'payment', data: { id: mpId } }),
  });
}

describe('Checkout com provedores reais (HTTP dublado só no teste)', () => {
  it('cria sessão Stripe sem marcar nada como pago e só o webhook assinado confirma', async () => {
    stubProviders();
    const res = await post('/api/billing/checkout/stripe', {
      planId: 'pro',
      paymentMode: 'parcial',
    });
    const started = (await res.json()) as { invoiceId: string; redirectUrl: string };
    expect(started.redirectUrl).toBe('https://checkout.stripe.test/s');
    expect(await invoiceStatus(started.invoiceId)).toBe('pendente');

    const paymentId = await lastPaymentId();
    const session = {
      id: `cs_${paymentId}`,
      client_reference_id: paymentId,
      payment_status: 'paid',
      payment_intent: 'pi_unit',
      amount_total: 2450,
    };
    const forged = await stripeWebhook(
      'evt_1',
      'checkout.session.completed',
      session,
      'whsec_outro',
    );
    expect(forged.status).toBe(400);
    expect(await invoiceStatus(started.invoiceId)).toBe('pendente');

    expect((await stripeWebhook('evt_1', 'checkout.session.completed', session)).status).toBe(200);
    expect(await invoiceStatus(started.invoiceId)).toBe('parcial');
    const replay = await stripeWebhook('evt_1', 'checkout.session.completed', session);
    expect(await replay.json()).toMatchObject({ duplicate: true });
    expect(await invoiceStatus(started.invoiceId)).toBe('parcial');

    await stripeWebhook('evt_2', 'charge.refunded', { refunded: true, payment_intent: 'pi_unit' });
    expect(await invoiceStatus(started.invoiceId)).toBe('estornado');
  });

  it('ignora confirmação com valor diferente do cobrado e marca sessão expirada como falha', async () => {
    stubProviders();
    const res = await post('/api/billing/checkout/stripe', { planId: 'pro' });
    const { invoiceId } = (await res.json()) as { invoiceId: string };
    const paymentId = await lastPaymentId();
    const session = {
      id: `cs_${paymentId}`,
      client_reference_id: paymentId,
      payment_status: 'paid',
      amount_total: 1,
    };
    await stripeWebhook('evt_3', 'checkout.session.completed', session);
    expect(await invoiceStatus(invoiceId)).toBe('pendente');
    await stripeWebhook('evt_4', 'checkout.session.expired', session);
    expect(await invoiceStatus(invoiceId)).toBe('falhou');
  });

  it('envia o teto de parcelas ao Mercado Pago e registra o número escolhido', async () => {
    stubProviders();
    calls.length = 0;
    const res = await post('/api/billing/checkout/mp-card', {
      planId: 'empresarial',
      paymentMode: 'parcelado',
      installmentsCount: 12,
    });
    const { invoiceId } = (await res.json()) as { invoiceId: string };
    expect(JSON.parse(calls[0]?.body ?? '{}')).toMatchObject({
      payment_methods: { installments: 12 },
    });

    mpPayments.set('9001', {
      id: 9001,
      status: 'approved',
      external_reference: await lastPaymentId(),
      transaction_amount: 199,
      installments: 3,
    });
    expect((await mpWebhook('9001', 'segredo-errado')).status).toBe(400);
    expect(await invoiceStatus(invoiceId)).toBe('pendente');
    expect((await mpWebhook('9001')).status).toBe(200);
    expect(await invoiceStatus(invoiceId)).toBe('pago');

    const receipt = await testApp.request(`/api/billing/invoices/${invoiceId}/receipt`, {
      headers: { cookie },
    });
    const text = await receipt.text();
    expect(text).toContain('cartão (3×)');
    expect(text).not.toMatch(/sem valor fiscal|demonstra/i);
  });

  it('rejeita parcelamento fora de 2 a 12', async () => {
    for (const installmentsCount of [1, 13, 2.5]) {
      const res = await post('/api/billing/checkout/mp-card', {
        planId: 'pro',
        paymentMode: 'parcelado',
        installmentsCount,
      });
      expect(res.status).toBe(400);
    }
  });

  it('devolve o Pix gerado pelo provedor', async () => {
    stubProviders();
    const res = await post('/api/billing/checkout/mp-pix', { planId: 'pro' });
    const body = (await res.json()) as { pix: { code: string } };
    expect(body.pix.code).toBe('PIX-DO-PROVEDOR');
  });

  it('falha de forma visível sem provedor configurado', async () => {
    const res = await testApp.request(
      '/api/billing/checkout/stripe',
      { method: 'POST', headers: { cookie }, body: JSON.stringify({ planId: 'pro' }) },
      { STRIPE_SECRET_KEY: '' },
    );
    expect(res.status).toBe(503);
  });
});
