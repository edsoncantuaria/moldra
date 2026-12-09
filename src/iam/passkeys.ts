import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { and, eq } from 'drizzle-orm';
import { createId, sha256Hex } from '../auth';
import type { AppDb } from '../db/client';
import { authTokens, passkeys, users } from '../db/schema';

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

function getRpConfig(appUrl: string): { rpName: string; rpID: string; origin: string } {
  const url = new URL(appUrl);
  return {
    rpName: 'Cofre IAM',
    rpID: url.hostname,
    origin: url.origin,
  };
}

export async function beginPasskeyRegistration(
  db: AppDb,
  appUrl: string,
  user: { id: string; email: string; name: string },
) {
  const { rpName, rpID } = getRpConfig(appUrl);
  const existing = await db
    .select({ credentialId: passkeys.credentialId })
    .from(passkeys)
    .where(eq(passkeys.userId, user.id));

  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userName: user.email,
    userDisplayName: user.name,
    attestationType: 'none',
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'preferred',
    },
    excludeCredentials: existing.map((item) => ({ id: item.credentialId })),
  });

  const now = new Date();
  await db.insert(authTokens).values({
    id: createId('tok'),
    userId: user.id,
    email: user.email,
    kind: 'webauthn_register',
    tokenHash: await sha256Hex(options.challenge),
    payloadJson: JSON.stringify({ challenge: options.challenge }),
    expiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS).toISOString(),
    createdAt: now.toISOString(),
  });

  return options;
}

export async function finishPasskeyRegistration(
  db: AppDb,
  appUrl: string,
  userId: string,
  challenge: string,
  label: string,
  response: RegistrationResponseJSON,
): Promise<{ verified: boolean; passkeyId?: string; error?: string }> {
  const { rpID, origin } = getRpConfig(appUrl);
  const tokenHash = await sha256Hex(challenge);
  const tokRows = await db
    .select()
    .from(authTokens)
    .where(
      and(
        eq(authTokens.tokenHash, tokenHash),
        eq(authTokens.kind, 'webauthn_register'),
        eq(authTokens.userId, userId),
      ),
    )
    .limit(1);
  const tok = tokRows[0];
  if (!tok || tok.usedAt || tok.expiresAt <= new Date().toISOString()) {
    return { verified: false, error: 'Desafio WebAuthn expirado ou inválido.' };
  }

  const verification = await verifyRegistrationResponse({
    response,
    expectedChallenge: challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
  });

  if (!verification.verified || !verification.registrationInfo) {
    return { verified: false, error: 'Não foi possível validar a passkey.' };
  }

  const nowIso = new Date().toISOString();
  await db.update(authTokens).set({ usedAt: nowIso }).where(eq(authTokens.id, tok.id));

  const cred = verification.registrationInfo.credential;
  const passkeyId = createId('pk');
  const publicKeyB64 = btoa(String.fromCharCode(...cred.publicKey));
  await db.insert(passkeys).values({
    id: passkeyId,
    userId,
    credentialId: cred.id,
    publicKey: publicKeyB64,
    counter: cred.counter,
    label: label.trim() || 'Passkey — Este dispositivo',
    transports: JSON.stringify(cred.transports ?? []),
    lastUsedAt: nowIso,
    createdAt: nowIso,
  });

  return { verified: true, passkeyId };
}

export async function beginPasskeyAuthentication(db: AppDb, appUrl: string, email: string) {
  const { rpID } = getRpConfig(appUrl);
  let allowCredentials: Array<{ id: string }> | undefined;
  if (email) {
    const userRow = (
      await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1)
    )[0];
    if (userRow) {
      const creds = await db
        .select({ credentialId: passkeys.credentialId })
        .from(passkeys)
        .where(eq(passkeys.userId, userRow.id));
      if (creds.length > 0) {
        allowCredentials = creds.map((item) => ({ id: item.credentialId }));
      }
    }
  }
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: 'preferred',
    allowCredentials,
  });
  const now = new Date();
  await db.insert(authTokens).values({
    id: createId('tok'),
    email,
    kind: 'webauthn_auth',
    tokenHash: await sha256Hex(options.challenge),
    payloadJson: JSON.stringify({ challenge: options.challenge }),
    expiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS).toISOString(),
    createdAt: now.toISOString(),
  });
  return options;
}

export async function finishPasskeyAuthentication(
  db: AppDb,
  appUrl: string,
  challenge: string,
  response: AuthenticationResponseJSON,
): Promise<{ verified: boolean; userId?: string; error?: string }> {
  const { rpID, origin } = getRpConfig(appUrl);
  const tokenHash = await sha256Hex(challenge);
  const tokRows = await db
    .select()
    .from(authTokens)
    .where(and(eq(authTokens.tokenHash, tokenHash), eq(authTokens.kind, 'webauthn_auth')))
    .limit(1);
  const tok = tokRows[0];
  const nowIso = new Date().toISOString();
  if (!tok || tok.usedAt || tok.expiresAt <= nowIso) {
    return { verified: false, error: 'Desafio WebAuthn expirado ou inválido.' };
  }

  const credRows = await db
    .select()
    .from(passkeys)
    .where(eq(passkeys.credentialId, response.id))
    .limit(1);
  const cred = credRows[0];
  if (!cred) return { verified: false, error: 'Passkey não encontrada.' };

  const publicKeyBytes = Uint8Array.from(atob(cred.publicKey), (ch) => ch.charCodeAt(0));
  const verification = await verifyAuthenticationResponse({
    response,
    expectedChallenge: challenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    credential: {
      id: cred.credentialId,
      publicKey: publicKeyBytes,
      counter: cred.counter,
    },
  });

  if (!verification.verified) {
    return { verified: false, error: 'Assinatura WebAuthn inválida.' };
  }

  await db.update(authTokens).set({ usedAt: nowIso }).where(eq(authTokens.id, tok.id));
  await db
    .update(passkeys)
    .set({ counter: verification.authenticationInfo.newCounter, lastUsedAt: nowIso })
    .where(eq(passkeys.id, cred.id));

  return { verified: true, userId: cred.userId };
}
