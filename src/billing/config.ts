import type { Env } from '../types';

export type ProviderId = 'stripe' | 'mercadopago';

export interface StripeConfig {
  secretKey: string;
  apiBase: string;
}

export interface MercadoPagoConfig {
  accessToken: string;
  apiBase: string;
}

export class ProviderNotConfiguredError extends Error {
  constructor(readonly provider: ProviderId) {
    super(
      provider === 'stripe'
        ? 'Stripe não está configurado neste ambiente (STRIPE_SECRET_KEY).'
        : 'Mercado Pago não está configurado neste ambiente (MP_ACCESS_TOKEN).',
    );
    this.name = 'ProviderNotConfiguredError';
  }
}

function trimBase(value: string | undefined, fallback: string): string {
  return (value?.trim() || fallback).replace(/\/$/, '');
}

export function stripeConfig(env: Env): StripeConfig | null {
  const secretKey = (env.STRIPE_SECRET_KEY ?? '').trim();
  if (!secretKey) return null;
  return { secretKey, apiBase: trimBase(env.STRIPE_API_BASE, 'https://api.stripe.com') };
}

export function mercadoPagoConfig(env: Env): MercadoPagoConfig | null {
  const accessToken = (env.MP_ACCESS_TOKEN ?? '').trim();
  if (!accessToken) return null;
  return { accessToken, apiBase: trimBase(env.MP_API_BASE, 'https://api.mercadopago.com') };
}

export function requireStripe(env: Env): StripeConfig {
  const cfg = stripeConfig(env);
  if (!cfg) throw new ProviderNotConfiguredError('stripe');
  return cfg;
}

export function requireMercadoPago(env: Env): MercadoPagoConfig {
  const cfg = mercadoPagoConfig(env);
  if (!cfg) throw new ProviderNotConfiguredError('mercadopago');
  return cfg;
}

export function providerAvailability(env: Env): Record<ProviderId, boolean> {
  return { stripe: stripeConfig(env) !== null, mercadopago: mercadoPagoConfig(env) !== null };
}
