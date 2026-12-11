// Dublês de Stripe, Mercado Pago e SMTP. Só são iniciados pelo Playwright.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { DOUBLES_PORT, DOUBLES_URL, SMTP_PORT } from '../env';
import { startSmtpDouble, type ReceivedMail } from './smtp';
import { sendMercadoPagoEvent, sendStripeEvent } from './webhooks';

interface Charge {
  id: string;
  reference: string;
  amountCents: number;
  successUrl: string;
  cancelUrl: string;
  status: string;
}

const inbox: ReceivedMail[] = [];
const charges = new Map<string, Charge>();
let sequence = Date.now();

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf-8');
}

function json(res: ServerResponse, body: unknown): void {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function newCharge(data: Omit<Charge, 'id' | 'status'>): Charge {
  sequence += 1;
  const charge = { ...data, id: String(sequence), status: 'pending' };
  charges.set(charge.id, charge);
  return charge;
}

function payPage(res: ServerResponse, charge: Charge, provider: string): void {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><link rel="icon" href="data:,"><title>Dublê ${provider}</title>
    <h1>Dublê ${provider}: ${charge.amountCents}</h1>
    <form method="post" action="/${provider}/pay/${charge.id}">
      <button name="result" value="approve">Aprovar</button>
      <button name="result" value="cancel">Cancelar</button>
    </form>`);
}

async function settle(charge: Charge, provider: string, approved: boolean): Promise<void> {
  charge.status = approved ? 'approved' : 'rejected';
  if (provider === 'mp') return sendMercadoPagoEvent(charge.id);
  const type = approved ? 'checkout.session.completed' : 'checkout.session.expired';
  await sendStripeEvent(type, {
    id: `cs_${charge.id}`,
    client_reference_id: charge.reference,
    payment_status: approved ? 'paid' : 'unpaid',
    payment_intent: `pi_${charge.id}`,
    amount_total: charge.amountCents,
  });
}

async function createStripeSession(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const form = new URLSearchParams(await readBody(req));
  const charge = newCharge({
    reference: form.get('client_reference_id') ?? '',
    amountCents: Number(form.get('line_items[0][price_data][unit_amount]')),
    successUrl: form.get('success_url') ?? '',
    cancelUrl: form.get('cancel_url') ?? '',
  });
  json(res, { id: `cs_${charge.id}`, url: `${DOUBLES_URL}/stripe/pay/${charge.id}` });
}

async function createMpCharge(req: IncomingMessage, res: ServerResponse, pix: boolean) {
  const body = JSON.parse(await readBody(req)) as {
    external_reference: string;
    transaction_amount?: number;
    items?: Array<{ unit_price: number }>;
    back_urls?: { success: string; failure: string };
  };
  const amount = body.transaction_amount ?? body.items?.[0]?.unit_price ?? 0;
  const charge = newCharge({
    reference: body.external_reference,
    amountCents: Math.round(amount * 100),
    successUrl: body.back_urls?.success ?? '',
    cancelUrl: body.back_urls?.failure ?? '',
  });
  if (!pix)
    return json(res, { id: `pref_${charge.id}`, init_point: `${DOUBLES_URL}/mp/pay/${charge.id}` });
  const code = `PIX-DUBLE-${charge.id}`;
  json(res, { id: charge.id, point_of_interaction: { transaction_data: { qr_code: code } } });
}

async function route(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const path = new URL(req.url ?? '/', DOUBLES_URL).pathname;
  const post = req.method === 'POST';
  if (path === '/health') return json(res, { ok: true });
  if (path === '/mails') return json(res, inbox);
  if (path === '/stripe/v1/checkout/sessions') return createStripeSession(req, res);
  if (path === '/mp/checkout/preferences') return createMpCharge(req, res, false);
  if (path === '/mp/v1/payments' && post) return createMpCharge(req, res, true);
  if (path === '/stripe/v1/refunds' || path.endsWith('/refunds')) return json(res, { id: 're_1' });

  const [, provider = '', action = '', id = ''] = path.split('/');
  const payment = /^\/mp\/v1\/payments\/(\d+)$/.exec(path);
  const charge = charges.get(payment?.[1] ?? id);
  if (!charge) {
    res.writeHead(404).end();
    return;
  }
  if (payment) {
    return json(res, {
      id: charge.id,
      status: charge.status,
      external_reference: charge.reference,
      transaction_amount: charge.amountCents / 100,
    });
  }
  if (action === 'approve') {
    await settle(charge, provider, true);
    return json(res, { ok: true });
  }
  if (!post) return payPage(res, charge, provider);
  const approved = new URLSearchParams(await readBody(req)).get('result') === 'approve';
  await settle(charge, provider, approved);
  res.writeHead(303, { Location: approved ? charge.successUrl : charge.cancelUrl }).end();
}

startSmtpDouble(SMTP_PORT, inbox);
createServer((req, res) => {
  route(req, res).catch((err: unknown) => {
    process.stderr.write(`${String(err)}\n`);
    res.writeHead(500).end();
  });
}).listen(DOUBLES_PORT, '127.0.0.1');
