# Architecture & Design Decisions

## Reference Structure Alignment

| Reference | What was mirrored | Where | Divergence |
| --- | --- | --- | --- |
| `cloudflare/workers-sdk` | Wrangler JSONC config (`wrangler.jsonc`), local D1 migrations, `wrangler deploy --dry-run` build gate, strict TypeScript + Vitest + ESLint/Prettier workspace scripts | `wrangler.jsonc`, `package.json`, `drizzle/`, `.github/workflows/ci.yml` | Single-package Worker instead of monorepo; uses Hono + Drizzle ORM directly on D1 with server-rendered templates and Workers Static Assets (`public/`). |

## Key Technical Decisions

1. **WebCrypto-only cryptography:** PBKDF2-SHA256 (passwords), HMAC-SHA1 (RFC 6238 TOTP), HMAC-SHA256 (Stripe/Mercado Pago webhooks), SHA-256 (session/code/recovery hashes), and ECDSA P-256 / ES256 (OIDC JWTs) all run natively on Cloudflare Workers WebCrypto with zero native binary dependencies.
2. **Server-rendered HTML + modular vanilla JS:** Reproduces the approved "O Cofre" mockup pixel-for-pixel using self-hosted `.woff2` fonts (`public/css/fonts/`) and zero runtime CDN or heavy client framework.
3. **Strict sandbox billing guard:** `src/billing/guard.ts` throws `LiveBillingKeyError` if `sk_live_`, `rk_live_`, or `APP_USR-` credentials are detected, guaranteeing no accidental production charge.
4. **Configurable demo pricing:** Plan prices live in `config/planos.json` with an explicit demo notice until confirmed by the product owner.

## Clean Code Refactoring (`medir_codigo.py`)

| File | Lines before | Lines after | Extracted module |
| --- | --- | --- | --- |
| `src/routes/auth-routes.ts` | 474 | 252 | `src/routes/auth-recovery-routes.ts` (magic link + recovery) |
| `src/routes/billing-routes.ts` | 407 | 237 | `src/routes/webhook-routes.ts` (receipts, installments, refunds, webhooks) |
| `src/routes/org-routes.ts` | 353 | 190 | `src/routes/dashboard-routes.ts` (`/api/me`, `/api/dashboard`) |
| `src/routes/security-routes.ts` | 353 | 172 | `src/routes/sessions-audit-routes.ts` (sessions + audit CSV/JSON) |
| `src/billing/checkout.ts` | 339 | 251 | `src/billing/receipt.ts` (`.txt` receipt formatter) |
| `src/views/billing-views.ts` | 337 | 206 | `src/views/checkout-mp-view.ts` (Mercado Pago checkout view) |
| `src/routes/oidc-routes.ts` | 330 | 147 | `src/routes/oidc-token-routes.ts` (`/token`, `/userinfo`) |
| `src/routes/users-routes.ts` | 327 | 222 | `src/routes/invites-routes.ts` (invite creation + acceptance) |
| `src/views/auth-views.ts` | 306 | 194 | `src/views/recovery-invite-views.ts` (recovery + invite pages) |

### Post-Prettier Exceptions (>300, <=500)

- `scripts/seed.ts` (407 lines): local-only demo dataset catalog ("Torra Clara Cafés").
- `src/views/landing.ts` (329 lines): server-rendered landing page HTML template.
- `src/routes/auth-routes.ts` (317 lines): 17 lines over 300 due to Prettier line wrapping on Drizzle queries.
