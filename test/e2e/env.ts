// Configuração exclusiva dos testes ponta a ponta: provedores e SMTP apontam para dublês locais.
export const APP_PORT = Number(process.env.E2E_PORT || 18787);
export const DOUBLES_PORT = Number(process.env.E2E_DOUBLES_PORT || 18788);
export const SMTP_PORT = Number(process.env.E2E_SMTP_PORT || 18789);

export const APP_URL = `http://127.0.0.1:${APP_PORT}`;
export const DOUBLES_URL = `http://127.0.0.1:${DOUBLES_PORT}`;
export const STRIPE_WEBHOOK_SECRET = 'whsec_e2e_only';
export const MP_WEBHOOK_SECRET = 'mp_e2e_only';
export const SEED_TOTP_SECRET = 'JBSWY3DPEHPK3PXP';

export const appVars: Record<string, string> = {
  APP_ENV: 'development',
  SMTP_HOST: '127.0.0.1',
  SMTP_PORT: String(SMTP_PORT),
  SMTP_SECURITY: 'none',
  SMTP_USER: '',
  SMTP_PASS: '',
  SMTP_FROM: 'Moldra <nao-responda@moldra.test>',
  RESEND_API_KEY: '',
  STRIPE_SECRET_KEY: 'sk_e2e_only',
  STRIPE_API_BASE: `${DOUBLES_URL}/stripe`,
  STRIPE_WEBHOOK_SECRET,
  MP_ACCESS_TOKEN: 'mp_e2e_only',
  MP_API_BASE: `${DOUBLES_URL}/mp`,
  MP_WEBHOOK_SECRET,
};
