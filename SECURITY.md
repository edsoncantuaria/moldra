# Security Policy

## Reporting a vulnerability

If you discover a security issue in **Cofre**, please report it responsibly by contacting Edson Cantuária via [edsondev.com.br](https://edsondev.com.br) instead of opening a public issue.

## Security model and controls

- **Password storage:** PBKDF2-SHA256 (`100,000` iterations, 16-byte random salt) via WebCrypto. Plaintext passwords are never stored.
- **Sessions:** Cryptographically random opaque tokens stored only as SHA-256 hashes in D1; cookies use `HttpOnly`, `SameSite=Lax`, and `Secure` over HTTPS.
- **MFA:** RFC 6238 TOTP (HMAC-SHA1 via WebCrypto) plus 10 single-use recovery codes stored as SHA-256 hashes.
- **OIDC tokens:** Signed with ECDSA P-256 (`ES256`) via WebCrypto and verified against `/jwks.json`.
- **RBAC & tenant isolation (IDOR):** Every console API checks both the authenticated session's organization ID and the server-side permission matrix.
- **CSRF & rate limiting:** Mutating requests validate the `Origin` header; sensitive endpoints (`/api/auth/login`, `/api/auth/mfa/verify`, `/api/auth/magic-link`, `/api/auth/recovery/request`, `/token`) enforce D1-backed rate limits.
- **Sandbox billing guard:** The billing module refuses to start if a live Stripe (`sk_live_`/`rk_live_`) or production Mercado Pago (`APP_USR-`) key is provided.
