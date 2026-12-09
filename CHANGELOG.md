# Changelog

## [1.0.0] - 2026-12-09

### Added
- Cloudflare Workers + D1 + Hono + Drizzle ORM foundation with strict TypeScript and CI.
- Authentication: account + organization signup, PBKDF2-SHA256 login, magic link (15 min), 4-step password recovery, honest Google/GitHub OAuth configuration states, RFC 6238 TOTP MFA with server-side SVG QR and 10 recovery codes, WebAuthn Passkeys endpoints.
- OAuth 2.0 / OpenID Connect provider: `/.well-known/openid-configuration`, `/jwks.json` (ES256), `/authorize`, consent screen, `/token` (`authorization_code` + `refresh_token`), `/userinfo`, OAuth client CRUD with secret-once and audited rotation.
- IAM governance: organizations, invitations, 4-role RBAC + custom roles with server-side enforcement, active sessions with instant revocation, D1 audit log with CSV/JSON export.
- Strictly sandbox billing: configurable demo plans (`config/planos.json`), Stripe and Mercado Pago test/sandbox checkouts (full, 2–12x installments, 50%/50% split, Pix), installment settlement, refunds with reason, `.txt` receipts, and idempotent webhooks with signature verification.
- Integrated multilingual landing page (PT/EN/ES), SEO/OG metadata, dark/light theme, `prefers-reduced-motion`, Vitest unit suite, Playwright E2E suite, deterministic screenshots, and `preview.gif`.
