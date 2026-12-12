# Security Policy

## Reporting a vulnerability

If you discover a security issue in **Moldra**, please report it responsibly by contacting Edson Cantuária via [edsondev.com.br](https://edsondev.com.br) instead of opening a public issue.

## Security model and controls

- **Password storage:** PBKDF2-SHA256 (`100,000` iterations, 16-byte random salt) via WebCrypto. Plaintext passwords are never stored.
- **Sessions:** Cryptographically random opaque tokens stored only as SHA-256 hashes in D1; cookies use `HttpOnly`, `SameSite=Lax`, and `Secure` over HTTPS.
- **MFA:** RFC 6238 TOTP (HMAC-SHA1 via WebCrypto) plus 10 single-use recovery codes stored as SHA-256 hashes.
- **OIDC tokens:** Signed with ECDSA P-256 (`ES256`) via WebCrypto and verified against `/jwks.json`.
- **RBAC & tenant isolation (IDOR):** Every console API checks both the authenticated session's organization ID and the server-side permission matrix.
- **CSRF & rate limiting:** Mutating requests validate the `Origin` header; sensitive endpoints (`/api/auth/login`, `/api/auth/mfa/verify`, `/api/auth/magic-link`, `/api/auth/recovery/request`, `/token`) enforce D1-backed rate limits.
- **MFA on every entry point:** password, magic link, social login and invitation acceptance all require the second factor when the account has it.
- **E-mail tokens:** recovery and magic links are delivered only by e-mail, never returned by the API or logged; without a mail provider the request fails with 503.
- **Webhooks:** Stripe `Stripe-Signature` and Mercado Pago `x-signature` HMAC are verified in constant time; unsigned requests are rejected and the amount is checked against the charge.
- **Card data:** entered only on the provider's hosted page.
- **OIDC key:** `OIDC_SIGNING_JWK` is mandatory outside local development.
