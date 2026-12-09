import type { Env } from '../types';

export class LiveBillingKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LiveBillingKeyError';
  }
}

export interface BillingModeInfo {
  stripeMode: 'live-test-api' | 'simulator';
  mercadoPagoMode: 'live-sandbox-api' | 'simulator';
}

export function assertSandboxBillingConfig(
  env: Pick<Env, 'STRIPE_SECRET_KEY' | 'MP_ACCESS_TOKEN'>,
): BillingModeInfo {
  const stripeKey = (env.STRIPE_SECRET_KEY ?? '').trim();
  const mpToken = (env.MP_ACCESS_TOKEN ?? '').trim();

  if (stripeKey) {
    if (stripeKey.startsWith('sk_live_') || stripeKey.startsWith('rk_live_')) {
      throw new LiveBillingKeyError(
        'Chave Stripe de produção (sk_live_/rk_live_) bloqueada: o Cofre opera estritamente em modo teste/sandbox.',
      );
    }
    if (!stripeKey.startsWith('sk_test_') && !stripeKey.startsWith('rk_test_')) {
      throw new LiveBillingKeyError(
        'Chave Stripe inválida: utilize apenas chave de teste iniciando com sk_test_.',
      );
    }
  }

  if (mpToken) {
    if (mpToken.startsWith('APP_USR-')) {
      throw new LiveBillingKeyError(
        'Token Mercado Pago de produção (APP_USR-) bloqueado: utilize apenas credencial TEST- de sandbox.',
      );
    }
    if (!mpToken.startsWith('TEST-')) {
      throw new LiveBillingKeyError(
        'Token Mercado Pago inválido: utilize apenas credencial sandbox iniciando com TEST-.',
      );
    }
  }

  return {
    stripeMode: stripeKey ? 'live-test-api' : 'simulator',
    mercadoPagoMode: mpToken ? 'live-sandbox-api' : 'simulator',
  };
}
