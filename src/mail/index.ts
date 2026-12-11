import { isValidEmail } from '../auth';
import type { Env } from '../types';
import { assertSafeHeader, type MailMessage } from './message';
import { sendViaSmtp, type SmtpConnect, type SmtpSecurity, type SmtpSettings } from './smtp';

export type { MailMessage } from './message';

export class EmailDeliveryError extends Error {
  constructor(
    message: string,
    readonly kind: 'not_configured' | 'failed',
  ) {
    super(message);
    this.name = 'EmailDeliveryError';
  }
}

type MailEnv = Pick<
  Env,
  | 'SMTP_HOST'
  | 'SMTP_PORT'
  | 'SMTP_USER'
  | 'SMTP_PASS'
  | 'SMTP_FROM'
  | 'SMTP_SECURITY'
  | 'RESEND_API_KEY'
  | 'EMAIL_FROM'
>;

export function resolveSmtpSettings(env: MailEnv): SmtpSettings | null {
  const host = (env.SMTP_HOST ?? '').trim();
  const from = (env.SMTP_FROM ?? env.EMAIL_FROM ?? '').trim();
  if (!host || !from) return null;
  const port = Number(env.SMTP_PORT || 587);
  const configured = (env.SMTP_SECURITY ?? '').trim().toLowerCase();
  const security: SmtpSecurity =
    configured === 'tls' || configured === 'starttls' || configured === 'none'
      ? configured
      : port === 465
        ? 'tls'
        : 'starttls';
  return {
    host,
    port,
    security,
    user: env.SMTP_USER ?? '',
    pass: env.SMTP_PASS ?? '',
    from,
  };
}

function resendSettings(env: MailEnv): { key: string; from: string } | null {
  const key = (env.RESEND_API_KEY ?? '').trim();
  const from = (env.EMAIL_FROM ?? env.SMTP_FROM ?? '').trim();
  return key && from ? { key, from } : null;
}

export function isEmailConfigured(env: MailEnv): boolean {
  return resolveSmtpSettings(env) !== null || resendSettings(env) !== null;
}

async function sendViaResend(
  settings: { key: string; from: string },
  msg: MailMessage,
): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${settings.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: assertSafeHeader(settings.from, 'From'),
      to: [msg.to],
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
    }),
  });
  if (!res.ok) throw new Error(`Resend respondeu HTTP ${res.status}.`);
}

export async function sendEmail(
  env: MailEnv,
  msg: MailMessage,
  connect?: SmtpConnect,
): Promise<void> {
  const smtp = resolveSmtpSettings(env);
  const resend = resendSettings(env);
  if (!smtp && !resend) {
    throw new EmailDeliveryError(
      'Envio de e-mail não configurado: defina SMTP_HOST, SMTP_FROM (e SMTP_USER/SMTP_PASS) ou RESEND_API_KEY.',
      'not_configured',
    );
  }
  if (!isValidEmail(msg.to)) throw new EmailDeliveryError('Destinatário inválido.', 'failed');
  try {
    if (smtp) await sendViaSmtp(smtp, msg, connect);
    else if (resend) await sendViaResend(resend, msg);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new EmailDeliveryError(`Falha ao enviar e-mail: ${detail}`, 'failed');
  }
}
