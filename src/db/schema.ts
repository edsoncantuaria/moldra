import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const organizations = sqliteTable('organizations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  domain: text('domain').notNull(),
  planId: text('plan_id').notNull().default('gratis'),
  subscriptionStatus: text('subscription_status').notNull().default('ativo'),
  cancelReason: text('cancel_reason').notNull().default(''),
  nextBillingDate: text('next_billing_date').notNull().default(''),
  paymentMethod: text('payment_method').notNull().default('Nenhum'),
  loginMethodsJson: text('login_methods_json').notNull(),
  sessionDurationDays: integer('session_duration_days').notNull().default(7),
  sessionIdleMinutes: integer('session_idle_minutes').notNull().default(30),
  logoDataUrl: text('logo_data_url'),
  deletionScheduledAt: text('deletion_scheduled_at'),
  isDemo: integer('is_demo').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  mfaEnabled: integer('mfa_enabled').notNull().default(0),
  mfaSecret: text('mfa_secret'),
  status: text('status').notNull().default('ativo'),
  lastAccessAt: text('last_access_at').notNull(),
  createdAt: text('created_at').notNull(),
});

export const roles = sqliteTable(
  'roles',
  {
    id: text('id').primaryKey(),
    orgId: text('org_id').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull(),
    locked: integer('locked').notNull().default(0),
    permissionsJson: text('permissions_json').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [uniqueIndex('roles_org_name_idx').on(t.orgId, t.name)],
);

export const memberships = sqliteTable(
  'memberships',
  {
    id: text('id').primaryKey(),
    orgId: text('org_id').notNull(),
    userId: text('user_id').notNull(),
    roleId: text('role_id').notNull(),
    status: text('status').notNull().default('ativo'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [uniqueIndex('memberships_org_user_idx').on(t.orgId, t.userId)],
);

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  orgId: text('org_id').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  mfaVerified: integer('mfa_verified').notNull().default(0),
  device: text('device').notNull(),
  os: text('os').notNull(),
  browser: text('browser').notNull(),
  city: text('city').notNull().default('Local'),
  ip: text('ip').notNull(),
  lastActivityAt: text('last_activity_at').notNull(),
  expiresAt: text('expires_at').notNull(),
  revokedAt: text('revoked_at'),
  createdAt: text('created_at').notNull(),
});

export const recoveryCodes = sqliteTable('recovery_codes', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  codeHash: text('code_hash').notNull(),
  usedAt: text('used_at'),
  createdAt: text('created_at').notNull(),
});

export const passkeys = sqliteTable('passkeys', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  credentialId: text('credential_id').notNull().unique(),
  publicKey: text('public_key').notNull(),
  counter: integer('counter').notNull().default(0),
  label: text('label').notNull(),
  transports: text('transports').notNull().default('[]'),
  lastUsedAt: text('last_used_at').notNull(),
  createdAt: text('created_at').notNull(),
});

export const authTokens = sqliteTable('auth_tokens', {
  id: text('id').primaryKey(),
  userId: text('user_id'),
  email: text('email').notNull(),
  kind: text('kind').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  payloadJson: text('payload_json').notNull().default('{}'),
  expiresAt: text('expires_at').notNull(),
  usedAt: text('used_at'),
  createdAt: text('created_at').notNull(),
});

export const oauthClients = sqliteTable('oauth_clients', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  clientId: text('client_id').notNull().unique(),
  clientSecretHash: text('client_secret_hash').notNull(),
  redirectUrisJson: text('redirect_uris_json').notNull(),
  scopesJson: text('scopes_json').notNull(),
  loginsMonth: integer('logins_month').notNull().default(0),
  lastLoginAt: text('last_login_at').notNull(),
  secretRotatedAt: text('secret_rotated_at').notNull(),
  status: text('status').notNull().default('ativo'),
  createdAt: text('created_at').notNull(),
});

export const oauthCodes = sqliteTable('oauth_codes', {
  id: text('id').primaryKey(),
  codeHash: text('code_hash').notNull().unique(),
  clientId: text('client_id').notNull(),
  userId: text('user_id').notNull(),
  orgId: text('org_id').notNull(),
  redirectUri: text('redirect_uri').notNull(),
  scope: text('scope').notNull(),
  nonce: text('nonce'),
  expiresAt: text('expires_at').notNull(),
  usedAt: text('used_at'),
  createdAt: text('created_at').notNull(),
});

export const oauthRefreshTokens = sqliteTable('oauth_refresh_tokens', {
  id: text('id').primaryKey(),
  tokenHash: text('token_hash').notNull().unique(),
  clientId: text('client_id').notNull(),
  userId: text('user_id').notNull(),
  orgId: text('org_id').notNull(),
  scope: text('scope').notNull(),
  expiresAt: text('expires_at').notNull(),
  revokedAt: text('revoked_at'),
  createdAt: text('created_at').notNull(),
});

export const invitations = sqliteTable('invitations', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  roleId: text('role_id').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  status: text('status').notNull().default('pendente'),
  expiresAt: text('expires_at').notNull(),
  acceptedAt: text('accepted_at'),
  createdAt: text('created_at').notNull(),
});

export const auditLogs = sqliteTable('audit_logs', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  actorName: text('actor_name').notNull(),
  actorEmail: text('actor_email').notNull().default(''),
  type: text('type').notNull(),
  action: text('action').notNull(),
  target: text('target').notNull(),
  ip: text('ip').notNull(),
  severity: text('severity').notNull().default('normal'),
  createdAt: text('created_at').notNull(),
});

export const invoices = sqliteTable('invoices', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  code: text('code').notNull(),
  planId: text('plan_id').notNull(),
  planName: text('plan_name').notNull(),
  provider: text('provider').notNull(),
  paymentMode: text('payment_mode').notNull(),
  methodLabel: text('method_label').notNull(),
  amountCents: integer('amount_cents').notNull(),
  installmentsCount: integer('installments_count').notNull().default(1),
  status: text('status').notNull(),
  dueDate: text('due_date').notNull(),
  paidAt: text('paid_at'),
  refundReason: text('refund_reason'),
  refundedAt: text('refunded_at'),
  createdAt: text('created_at').notNull(),
});

export const invoiceInstallments = sqliteTable('invoice_installments', {
  id: text('id').primaryKey(),
  invoiceId: text('invoice_id').notNull(),
  orgId: text('org_id').notNull(),
  number: integer('number').notNull(),
  total: integer('total').notNull(),
  amountCents: integer('amount_cents').notNull(),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull(),
  paidAt: text('paid_at'),
});

export const payments = sqliteTable(
  'payments',
  {
    id: text('id').primaryKey(),
    orgId: text('org_id').notNull(),
    invoiceId: text('invoice_id').notNull(),
    installmentId: text('installment_id'),
    provider: text('provider').notNull(),
    method: text('method').notNull(),
    providerRef: text('provider_ref'),
    chargeRef: text('charge_ref'),
    amountCents: integer('amount_cents').notNull(),
    status: text('status').notNull(),
    createdAt: text('created_at').notNull(),
    paidAt: text('paid_at'),
  },
  (t) => [
    index('payments_invoice_idx').on(t.invoiceId),
    index('payments_charge_idx').on(t.provider, t.chargeRef),
  ],
);

export const webhookEvents = sqliteTable(
  'webhook_events',
  {
    id: text('id').primaryKey(),
    provider: text('provider').notNull(),
    eventId: text('event_id').notNull(),
    eventType: text('event_type').notNull(),
    payloadHash: text('payload_hash').notNull(),
    processedAt: text('processed_at').notNull(),
  },
  (t) => [uniqueIndex('webhook_provider_event_idx').on(t.provider, t.eventId)],
);

export const rateLimits = sqliteTable('rate_limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  resetAt: integer('reset_at').notNull(),
});
