import type { Env } from '../types';

export interface OidcKeyPair {
  kid: string;
  privateKey: CryptoKey;
  publicJwk: JsonWebKey & { kid: string; use: string; alg: string };
}

let cachedEphemeral: OidcKeyPair | null = null;

export class OidcNotConfiguredError extends Error {
  constructor() {
    super('OIDC_SIGNING_JWK não configurado neste ambiente.');
    this.name = 'OidcNotConfiguredError';
  }
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlEncodeJson(obj: unknown): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(JSON.stringify(obj)));
}

function base64UrlDecodeBytes(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function getOidcSigningKey(
  env?: Pick<Env, 'OIDC_SIGNING_JWK' | 'OIDC_KEY_ID' | 'APP_ENV'>,
): Promise<OidcKeyPair> {
  const kid = env?.OIDC_KEY_ID || 'moldra-es256-v1';
  if (env?.OIDC_SIGNING_JWK) {
    const parsed = JSON.parse(env.OIDC_SIGNING_JWK) as JsonWebKey;
    const privateKey = await crypto.subtle.importKey(
      'jwk',
      parsed,
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['sign'],
    );
    const { d: _d, key_ops: _ops, ...pub } = parsed;
    void _d;
    void _ops;
    return {
      kid,
      privateKey,
      publicJwk: { ...pub, kty: 'EC', crv: 'P-256', kid, use: 'sig', alg: 'ES256' },
    };
  }

  // Chave efêmera só no desenvolvimento local: em produção cada isolate geraria uma diferente.
  if (env && env.APP_ENV !== 'development') throw new OidcNotConfiguredError();
  if (cachedEphemeral) return cachedEphemeral;
  const generated = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const exportedPub = (await crypto.subtle.exportKey('jwk', generated.publicKey)) as JsonWebKey;
  cachedEphemeral = {
    kid,
    privateKey: generated.privateKey,
    publicJwk: { ...exportedPub, kid, use: 'sig', alg: 'ES256' },
  };
  return cachedEphemeral;
}

export async function signJwtEs256(
  payload: Record<string, unknown>,
  keyPair: OidcKeyPair,
): Promise<string> {
  const header = { alg: 'ES256', typ: 'JWT', kid: keyPair.kid };
  const signingInput = `${base64UrlEncodeJson(header)}.${base64UrlEncodeJson(payload)}`;
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    keyPair.privateKey,
    new TextEncoder().encode(signingInput),
  );
  return `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;
}

export async function verifyJwtEs256(
  token: string,
  publicJwk: JsonWebKey,
): Promise<Record<string, unknown> | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerPart, payloadPart, sigPart] = parts;
  if (!headerPart || !payloadPart || !sigPart) return null;

  const verifyKey = await crypto.subtle.importKey(
    'jwk',
    publicJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  );

  const valid = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    verifyKey,
    base64UrlDecodeBytes(sigPart),
    new TextEncoder().encode(`${headerPart}.${payloadPart}`),
  );
  if (!valid) return null;

  const claims = JSON.parse(new TextDecoder().decode(base64UrlDecodeBytes(payloadPart))) as Record<
    string,
    unknown
  >;
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof claims.exp === 'number' && claims.exp <= nowSec) return null;
  return claims;
}

export function buildOpenIdConfiguration(issuer: string): Record<string, unknown> {
  const base = issuer.replace(/\/$/, '');
  return {
    issuer: base,
    authorization_endpoint: `${base}/authorize`,
    token_endpoint: `${base}/token`,
    userinfo_endpoint: `${base}/userinfo`,
    jwks_uri: `${base}/jwks.json`,
    response_types_supported: ['code'],
    subject_types_supported: ['public'],
    id_token_signing_alg_values_supported: ['ES256'],
    scopes_supported: ['openid', 'profile', 'email', 'offline_access'],
    token_endpoint_auth_methods_supported: ['client_secret_post', 'client_secret_basic'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    claims_supported: ['sub', 'iss', 'aud', 'exp', 'iat', 'name', 'email', 'org_id', 'role'],
  };
}

export function parseRequestedScopes(rawScope: string, allowedScopes: string[]): string[] {
  const requested = rawScope
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const filtered = requested.filter((s) => allowedScopes.includes(s));
  return filtered.length > 0 ? Array.from(new Set(filtered)) : allowedScopes;
}
