import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateCardInput } from '../../src/billing/checkout';
import { assertSandboxBillingConfig, LiveBillingKeyError } from '../../src/billing/guard';
import { computeInstallmentPlan, formatBrlCents } from '../../src/billing/plans';
import {
  claimWebhookEvent,
  verifyMercadoPagoSignature,
  verifyStripeSignature,
} from '../../src/iam/webhooks';
import type { AppDb } from '../../src/db/client';

async function signHmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

describe('Cobrança estritamente em modo teste/sandbox', () => {
  it('bloqueia chaves de produção Stripe (sk_live_) e Mercado Pago (APP_USR-)', () => {
    expect(() => assertSandboxBillingConfig({ STRIPE_SECRET_KEY: 'sk_live_123456' })).toThrow(
      LiveBillingKeyError,
    );
    expect(() => assertSandboxBillingConfig({ MP_ACCESS_TOKEN: 'APP_USR-123456' })).toThrow(
      LiveBillingKeyError,
    );
  });

  it('aceita ausência de chaves (simulador) e chaves de teste válidas (sk_test_ / TEST-)', () => {
    expect(assertSandboxBillingConfig({})).toEqual({
      stripeMode: 'simulator',
      mercadoPagoMode: 'simulator',
    });
    expect(
      assertSandboxBillingConfig({
        STRIPE_SECRET_KEY: 'sk_test_51abc',
        MP_ACCESS_TOKEN: 'TEST-123456',
      }),
    ).toEqual({
      stripeMode: 'live-test-api',
      mercadoPagoMode: 'live-sandbox-api',
    });
  });

  it('calcula parcelamento 2–12x sem perder centavos e 50%+50% em 30 dias', () => {
    const parcelado = computeInstallmentPlan(
      19900,
      'parcelado',
      3,
      new Date('2026-12-09T12:00:00Z'),
    );
    expect(parcelado).toHaveLength(3);
    expect(parcelado.reduce((acc, s) => acc + s.amountCents, 0)).toBe(19900);
    expect(parcelado[0]?.paidNow).toBe(true);
    expect(parcelado[1]?.paidNow).toBe(false);

    const parcial = computeInstallmentPlan(19901, 'parcial', 1, new Date('2026-12-09T12:00:00Z'));
    expect(parcial).toHaveLength(2);
    expect(parcial[0]?.amountCents).toBe(9951);
    expect(parcial[1]?.amountCents).toBe(9950);
    expect(parcial[0]?.paidNow).toBe(true);
    expect(parcial[1]?.paidNow).toBe(false);
    expect(formatBrlCents(19900)).toBe('R$ 199,00');
  });

  it('valida dados de cartão (rejeita curto, vencido ou CVC inválido)', () => {
    expect(validateCardInput('4242 4242 4242 4242', '12/28', '123', 'Mariana Lopes')).toBeNull();
    expect(validateCardInput('4242', '12/28', '123', 'Mariana')).not.toBeNull();
    expect(validateCardInput('4242 4242 4242 4242', '01/20', '123', 'Mariana')).not.toBeNull();
    expect(validateCardInput('4242 4242 4242 4242', '12/28', '1', 'Mariana')).not.toBeNull();
  });
});

describe('Verificação de webhooks com fixtures oficiais (Stripe + Mercado Pago)', () => {
  it('valida assinatura Stripe (t=...,v1=...) com fixture oficial e rejeita adulteração', async () => {
    const rawBody = readFileSync(join(process.cwd(), 'test/fixtures/stripe-webhook.json'), 'utf-8');
    const secret = 'whsec_test_cofre_fixture_secret';
    const ts = 1765285200;
    const v1 = await signHmac(secret, `${ts}.${rawBody}`);
    const header = `t=${ts},v1=${v1}`;

    expect(await verifyStripeSignature(rawBody, header, secret, 300, ts + 10)).toBe(true);
    expect(await verifyStripeSignature(rawBody + ' ', header, secret, 300, ts + 10)).toBe(false);
    expect(await verifyStripeSignature(rawBody, header, secret, 300, ts + 999)).toBe(false);
  });

  it('valida assinatura Mercado Pago (x-signature) com fixture oficial e rejeita assinatura falsa', async () => {
    const rawBody = readFileSync(
      join(process.cwd(), 'test/fixtures/mercadopago-webhook.json'),
      'utf-8',
    );
    const payload = JSON.parse(rawBody) as { data: { id: string } };
    const secret = 'mp_test_webhook_secret';
    const reqId = 'req-cofre-001';
    const ts = '1765285200';
    const manifest = `id:${payload.data.id};request-id:${reqId};ts:${ts};`;
    const v1 = await signHmac(secret, manifest);

    expect(
      await verifyMercadoPagoSignature({
        xSignature: `ts=${ts},v1=${v1}`,
        xRequestId: reqId,
        dataId: payload.data.id,
        webhookSecret: secret,
      }),
    ).toBe(true);

    expect(
      await verifyMercadoPagoSignature({
        xSignature: `ts=${ts},v1=deadbeef`,
        xRequestId: reqId,
        dataId: payload.data.id,
        webhookSecret: secret,
      }),
    ).toBe(false);
  });

  it('garante idempotência de webhook (replay/duplicata não é reprocessado)', async () => {
    const stored = new Set<string>();
    const fakeDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => (stored.has('stripe:evt_replay_1') ? [{ id: 'whk_1' }] : []),
          }),
        }),
      }),
      insert: () => ({
        values: async (val: { provider: string; eventId: string }) => {
          stored.add(`${val.provider}:${val.eventId}`);
        },
      }),
    } as unknown as AppDb;

    const first = await claimWebhookEvent(
      fakeDb,
      'stripe',
      'evt_replay_1',
      'invoice.paid',
      '{"id":"evt_replay_1"}',
    );
    const replay = await claimWebhookEvent(
      fakeDb,
      'stripe',
      'evt_replay_1',
      'invoice.paid',
      '{"id":"evt_replay_1"}',
    );
    expect(first).toEqual({ duplicate: false });
    expect(replay).toEqual({ duplicate: true });
  });
});
