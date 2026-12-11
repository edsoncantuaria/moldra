import { Hono, type Context } from 'hono';
import {
  CheckoutInputError,
  startCardCheckout,
  startInstallmentPayment,
  startPixCheckout,
  type CardPaymentMode,
  type CheckoutContext,
  type CheckoutStart,
  type PixPaymentMode,
} from '../billing/checkout';
import { ProviderNotConfiguredError, type ProviderId } from '../billing/config';
import { ProviderError } from '../billing/providers/http';
import { getDb } from '../db/client';
import type { AppEnv, SessionContext } from '../types';
import { getAppUrl, jsonError, requirePermission } from './helpers';

export const checkoutRoutes = new Hono<AppEnv>();

const CARD_MODES: CardPaymentMode[] = ['avista', 'parcelado', 'parcial'];
const PIX_MODES: PixPaymentMode[] = ['pix', 'parcial'];

function checkoutContext(c: Context<AppEnv>, session: SessionContext): CheckoutContext {
  return {
    orgId: session.orgId,
    actorName: session.userName,
    actorEmail: session.userEmail,
    ip: c.get('requestIp'),
    appUrl: getAppUrl(c),
  };
}

async function respond(c: Context<AppEnv>, run: () => Promise<CheckoutStart>): Promise<Response> {
  try {
    return c.json({ ok: true, ...(await run()) });
  } catch (err) {
    if (err instanceof CheckoutInputError) return jsonError(c, err.message, 400);
    if (err instanceof ProviderNotConfiguredError) return jsonError(c, err.message, 503);
    if (err instanceof ProviderError) {
      console.error(err.message);
      return jsonError(
        c,
        'O provedor de pagamento recusou ou não respondeu. Tente novamente.',
        502,
      );
    }
    throw err;
  }
}

async function cardCheckout(c: Context<AppEnv>, provider: ProviderId): Promise<Response> {
  const guard = await requirePermission(c, 'Planos e faturas', 'Editar');
  if ('response' in guard) return guard.response;
  const body = await c.req.json<{
    planId?: string;
    paymentMode?: CardPaymentMode;
    installmentsCount?: number;
  }>();
  const paymentMode = body.paymentMode ?? 'avista';
  if (!CARD_MODES.includes(paymentMode))
    return jsonError(c, 'Condição de pagamento inválida.', 400);
  return respond(c, () =>
    startCardCheckout(getDb(c.env.DB), c.env, checkoutContext(c, guard.session), {
      provider,
      planId: body.planId ?? '',
      paymentMode,
      installmentsCount: Number(body.installmentsCount ?? 1),
    }),
  );
}

checkoutRoutes.post('/api/billing/checkout/stripe', (c) => cardCheckout(c, 'stripe'));
checkoutRoutes.post('/api/billing/checkout/mp-card', (c) => cardCheckout(c, 'mercadopago'));

checkoutRoutes.post('/api/billing/checkout/mp-pix', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Editar');
  if ('response' in guard) return guard.response;
  const body = await c.req.json<{ planId?: string; paymentMode?: PixPaymentMode }>();
  const paymentMode = body.paymentMode ?? 'pix';
  if (!PIX_MODES.includes(paymentMode)) return jsonError(c, 'Condição de pagamento inválida.', 400);
  return respond(c, () =>
    startPixCheckout(getDb(c.env.DB), c.env, checkoutContext(c, guard.session), {
      planId: body.planId ?? '',
      paymentMode,
    }),
  );
});

checkoutRoutes.post('/api/billing/installments/:id/pay', async (c) => {
  const guard = await requirePermission(c, 'Planos e faturas', 'Editar');
  if ('response' in guard) return guard.response;
  return respond(c, () =>
    startInstallmentPayment(
      getDb(c.env.DB),
      c.env,
      checkoutContext(c, guard.session),
      c.req.param('id'),
    ),
  );
});
