# Architecture & Design Decisions

## Reference Structure Alignment

| Reference | What was mirrored | Where | Divergence |
| --- | --- | --- | --- |
| `cloudflare/workers-sdk` | Wrangler JSONC config (`wrangler.jsonc`), local D1 migrations, `wrangler deploy --dry-run` build gate, strict TypeScript + Vitest + ESLint/Prettier workspace scripts | `wrangler.jsonc`, `package.json`, `drizzle/`, `.github/workflows/ci.yml` | Single-package Worker instead of monorepo; uses Hono + Drizzle ORM directly on D1 with server-rendered templates and Workers Static Assets (`public/`). |

## Key Technical Decisions

1. **WebCrypto-only cryptography:** PBKDF2-SHA256 (passwords), HMAC-SHA1 (RFC 6238 TOTP), HMAC-SHA256 (Stripe/Mercado Pago webhooks), SHA-256 (session/code/recovery hashes), and ECDSA P-256 / ES256 (OIDC JWTs) all run natively on Cloudflare Workers WebCrypto with zero native binary dependencies.
2. **Server-rendered HTML + modular vanilla JS:** Reproduces the approved Moldra mockup pixel-for-pixel using self-hosted `.woff2` fonts (`public/css/fonts/`) and zero runtime CDN or heavy client framework.
3. **Plan prices in configuration:** `config/planos.json`.

## Production decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| Hosted checkout (Stripe Checkout, Mercado Pago Checkout Pro) | Card data never reaches the Worker; visual stays the same | The buyer, not Moldra, picks the installment count; Moldra sets the ceiling |
| One invoice installment for card installments | The issuer splits the amount; recording N paid slices would be invented data | `invoice_installments` with 2 rows exists only for the 50/50 split |
| Invoice state changes only by signed webhook | The browser return URL proves nothing | Needs a public URL; local runs need a tunnel |
| Payment status written last | A webhook retry rebuilds the projections after a partial failure | Concurrent duplicates can add a second audit line |
| SMTP client on `cloudflare:sockets`, Resend optional | No new dependency | Only `AUTH PLAIN`; port 25 unavailable |
| Social login only for existing accounts with verified e-mail | Avoids silent account and organization creation | Sign up first |
| Test doubles live only in `test/` and are reached through `STRIPE_API_BASE` / `MP_API_BASE` | Production defaults point to the real APIs | Two extra optional variables |

Known gaps: no automatic renewal charging; plan limits (MAU, apps) are displayed but not enforced; SAML/SCIM listed in the Empresarial plan are not implemented.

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

- `scripts/seed.ts` (about 420 lines): local-only demo dataset catalog ("Torra Clara Cafés").
- `src/views/landing.ts` (329 lines): server-rendered landing page HTML template.
- `src/routes/auth-routes.ts` (317 lines): 17 lines over 300 due to Prettier line wrapping on Drizzle queries.

## Rebrand Cofre → Moldra

| Decision | Reason |
| --- | --- |
| Dark field `#0C2018` only; the light/dark toggle was removed | One identity, no clear-cream surface; fewer states to test |
| Concentric rings as the visual system (logo, hero, section rules, auth background) | Metaphor of the vault disc without illustration or mascot |
| Gold `#D9BC6A` reserved for primary action, selection and focus; status uses pale gold / copper / ruby, always with icon + label | Semantic trio with AA contrast on the dark field |
| Kept `cofre-db` (D1) and the GitHub repository name | Renaming a database needs a destructive migration; the repo rename is a separate step |
