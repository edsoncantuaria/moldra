import type { Env } from '../types';

export type SocialProvider = 'google' | 'github';

interface ProviderSpec {
  authorizeUrl: string;
  tokenUrl: string;
  scope: string;
  clientId: string;
  clientSecret: string;
}

export function socialProvider(env: Env, name: string): ProviderSpec | null {
  if (name === 'google' && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    return {
      authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      scope: 'openid email profile',
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    };
  }
  if (name === 'github' && env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    return {
      authorizeUrl: 'https://github.com/login/oauth/authorize',
      tokenUrl: 'https://github.com/login/oauth/access_token',
      scope: 'read:user user:email',
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
    };
  }
  return null;
}

async function getJson<T>(url: string, accessToken: string): Promise<T | null> {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      'User-Agent': 'Moldra',
    },
  });
  return res.ok ? ((await res.json()) as T) : null;
}

async function googleEmail(token: string): Promise<string | null> {
  const info = await getJson<{ email?: string; email_verified?: boolean }>(
    'https://openidconnect.googleapis.com/v1/userinfo',
    token,
  );
  return info?.email_verified && info.email ? info.email : null;
}

async function githubEmail(token: string): Promise<string | null> {
  const emails = await getJson<Array<{ email: string; primary: boolean; verified: boolean }>>(
    'https://api.github.com/user/emails',
    token,
  );
  return emails?.find((e) => e.primary && e.verified)?.email ?? null;
}

/** Troca o código OAuth e devolve o e-mail verificado pelo provedor. */
export async function fetchVerifiedEmail(
  env: Env,
  provider: SocialProvider,
  code: string,
  redirectUri: string,
): Promise<string | null> {
  const spec = socialProvider(env, provider);
  if (!spec) return null;
  const res = await fetch(spec.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: spec.clientId,
      client_secret: spec.clientSecret,
      redirect_uri: redirectUri,
    }),
  });
  if (!res.ok) return null;
  const { access_token: token } = (await res.json()) as { access_token?: string };
  if (!token) return null;
  const email = provider === 'google' ? await googleEmail(token) : await githubEmail(token);
  return email?.trim().toLowerCase() ?? null;
}
