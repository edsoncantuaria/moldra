# Changelog

## [Unreleased]

### Changed
- Rebrand from Cofre to Moldra: UI, e-mails, manifest, cookies (`moldra_session`), OIDC key id and token prefixes. Dark verde-cofre field, concentric-ring identity and a new landing. The repository and the D1 database keep the name `cofre`/`cofre-db`; sessions issued before this change are invalidated.

## [2.0.0] - 2026-12-11

### Security
- Password recovery no longer returns the token or link to the browser; e-mail is really sent (SMTP, or Resend) and a missing provider fails with 503.
- Magic link and invitation acceptance no longer skip MFA.
- OIDC signing requires `OIDC_SIGNING_JWK` outside local development.

### Changed
- Real billing: Stripe Checkout, Mercado Pago preferences and Pix, installments up to 12×, 50/50 partial payment, provider refunds. Invoices change only through signed, idempotent webhooks.
- Receipt text describes a real charge. Demo notices and the live-key guard were removed.
- Demo seed uses random credentials (or `SEED_PASSWORD`), with no credential in the README.
- E2E uses configurable ports (`E2E_PORT`, default 18787) and local provider stand-ins.
- `database_id` placeholder removed from `wrangler.jsonc`; deploy steps documented.

### Added
- Google and GitHub OAuth callbacks.
- Migration `0001_payments.sql`.

### Removed
- Sandbox card simulator and card-number fields.

## [1.0.0] - 2026-12-09

### Added
- Cloudflare Workers + D1 + Hono + Drizzle ORM foundation with strict TypeScript and CI.
- Authentication: account + organization signup, PBKDF2-SHA256 login, magic link (15 min), 4-step password recovery, honest Google/GitHub OAuth configuration states, RFC 6238 TOTP MFA with server-side SVG QR and 10 recovery codes, WebAuthn Passkeys endpoints.
- OAuth 2.0 / OpenID Connect provider: `/.well-known/openid-configuration`, `/jwks.json` (ES256), `/authorize`, consent screen, `/token` (`authorization_code` + `refresh_token`), `/userinfo`, OAuth client CRUD with secret-once and audited rotation.
- IAM governance: organizations, invitations, 4-role RBAC + custom roles with server-side enforcement, active sessions with instant revocation, D1 audit log with CSV/JSON export.
- Strictly sandbox billing: configurable demo plans (`config/planos.json`), Stripe and Mercado Pago test/sandbox checkouts (full, 2–12x installments, 50%/50% split, Pix), installment settlement, refunds with reason, `.txt` receipts, and idempotent webhooks with signature verification.
- Integrated multilingual landing page (PT/EN/ES), SEO/OG metadata, dark/light theme, `prefers-reduced-motion`, Vitest unit suite, Playwright E2E suite, deterministic screenshots, and `preview.gif`.
