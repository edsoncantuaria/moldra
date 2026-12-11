import type { D1Database, Fetcher } from '@cloudflare/workers-types';

export interface Env {
  DB: D1Database;
  ASSETS?: Fetcher;
  APP_URL?: string;
  APP_ENV?: string;
  OIDC_SIGNING_JWK?: string;
  OIDC_KEY_ID?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  SMTP_FROM?: string;
  SMTP_SECURITY?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  MP_ACCESS_TOKEN?: string;
  MP_WEBHOOK_SECRET?: string;
  STRIPE_API_BASE?: string;
  MP_API_BASE?: string;
}

export interface SessionContext {
  sessionId: string;
  userId: string;
  orgId: string;
  userEmail: string;
  userName: string;
  roleId: string;
  roleName: string;
  mfaVerified: boolean;
}

export interface AppVariables {
  session: SessionContext | null;
  requestIp: string;
}

export interface AppEnv {
  Bindings: Env;
  Variables: AppVariables;
}

export type PermissionAction = 'Ver' | 'Criar' | 'Editar' | 'Excluir';

export type PermissionResource =
  | 'Usuários'
  | 'Aplicações'
  | 'Papéis'
  | 'Sessões'
  | 'Auditoria'
  | 'Planos e faturas'
  | 'Configurações';

export type PermissionMatrix = Record<PermissionResource, Record<PermissionAction, boolean>>;
