<a id="readme-top"></a>

<div align="center">
  <img src="public/favicon.svg" alt="Cofre vault dial logo" width="128" height="128" />
  <h1>Cofre</h1>
  <p><strong>Identity, OIDC Single Sign-On, RBAC, audit trails, and sandbox billing on Cloudflare Workers + D1.</strong></p>
  <p>Built for product teams that want one account layer powering multiple apps without vendor lock-in.</p>
  <p>
    <a href="#quickstart">Quickstart</a> ·
    <a href="#what-it-is">What it is</a> ·
    <a href="#install">Install</a> ·
    <a href="#how-to-test">Tests</a> ·
    <a href="#license">License</a>
  </p>
  <p>
    <strong>English</strong> ·
    <a href="README.pt-BR.md">Português (BR)</a> ·
    <a href="README.es.md">Español</a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/license-MIT-173B2C" alt="MIT License" />
    <img src="https://img.shields.io/badge/runtime-Cloudflare%20Workers%20%2B%20D1-B08D3C" alt="Cloudflare Workers and D1" />
    <img src="https://img.shields.io/badge/billing-sandbox%20only-555F55" alt="Sandbox billing only" />
  </p>
</div>

> [!IMPORTANT]
> **Demo & Sandbox Notice:** Plan prices in [`config/planos.json`](config/planos.json) (Free R$ 0 / Pro R$ 49 / Enterprise R$ 199) are **demo values pending confirmation**. Stripe and Mercado Pago run **strictly in test/sandbox mode** — the server refuses to start billing if a production key (`sk_live_` or `APP_USR-`) is provided. Local seed data ("Torra Clara Cafés") is fictional and runs only against local D1.

<div align="center">
  <img src="docs/assets/preview.gif" alt="Cofre end-to-end flow: signup, login with MFA, dashboard, OIDC consent, plans, and sandbox checkout" width="760" />
</div>

## What it is

**Cofre** is a self-hosted Identity and Access Management (IAM) and OpenID Connect (OIDC) Single Sign-On server built with TypeScript, Hono, Drizzle ORM, and Cloudflare D1. It centralizes user authentication, organizations, invitations, role-based access control (RBAC), active sessions, immutable audit logs, and test-mode subscription billing.

Every cryptographic primitive (PBKDF2-SHA256 passwords, RFC 6238 TOTP MFA, ES256 OIDC JWT signing, SHA-256 session/token hashing, and HMAC-SHA256 webhook verification) runs natively on WebCrypto with zero external runtime CDNs and self-hosted `.woff2` fonts.

## What it is not

- Not a production-charged billing gateway yet: live Stripe/Mercado Pago keys are intentionally blocked.
- Not a hosted multi-region SaaS out of the box: you run it in your own Cloudflare account and D1 database.
- Social OAuth (Google/GitHub) and email delivery (Resend) require your own environment variables; without them, buttons show honest unconfigured/demo states instead of faking external logins.

## Quickstart

```bash
npm ci
npm run db:migrate:local
npm run seed
npm run dev
```

Expected output:

```text
Seed local concluído (Torra Clara Cafés — dados de demonstração).
Ready on http://127.0.0.1:8787
```

Open `http://127.0.0.1:8787` (landing) or `http://127.0.0.1:8787/login`.

- **Local seed account (demo only):** `mariana@demo.cofre.app` / `cofre-demo`
- **Local seed TOTP secret:** `JBSWY3DPEHPK3PXP` (or one-time recovery code `COFR-DEMO`)

## Features

| Capability | What you can verify |
| --- | --- |
| Authentication | Signup (account + org + password strength), PBKDF2-SHA256 login, magic link (15 min), 4-step password recovery |
| MFA & Passkeys | RFC 6238 TOTP with server-side SVG QR, 10 single-use recovery codes (copy + `.txt`), WebAuthn Passkeys endpoints |
| OIDC / SSO Provider | `/.well-known/openid-configuration`, `/jwks.json` (ES256), `/authorize`, consent screen, `/token`, `/userinfo` |
| IAM & Governance | Multi-org switch, invitations, 4-role RBAC + custom roles, instant session revocation, D1 audit log with CSV/JSON export |
| Sandbox Billing | Configurable plans (`config/planos.json`), Stripe & Mercado Pago sandbox (full, 2–12x, 50%/50% split, Pix), refunds, `.txt` receipts, idempotent webhooks |
| Integrated Landing | PT/EN/ES switcher, dark/light theme, `prefers-reduced-motion`, SEO/OG metadata, `/health` |

## What it validates

| Rule | Server enforcement | Automated test |
| --- | --- | --- |
| PBKDF2-SHA256 password hash & minimum iterations | `src/auth.ts` | [`test/unit/auth-and-mfa.test.ts`](test/unit/auth-and-mfa.test.ts) |
| Email, organization slug, domain, and password strength | `src/auth.ts`, `src/routes/auth-routes.ts` | [`test/unit/auth-and-mfa.test.ts`](test/unit/auth-and-mfa.test.ts) |
| RFC 6238 TOTP verification & 10 recovery codes | `src/iam/mfa.ts`, `src/routes/auth-routes.ts` | [`test/unit/auth-and-mfa.test.ts`](test/unit/auth-and-mfa.test.ts) |
| ES256 JWT signature, expiration, and OIDC scope filtering | `src/iam/oidc.ts`, `src/routes/oidc-token-routes.ts` | [`test/unit/oidc-and-rbac.test.ts`](test/unit/oidc-and-rbac.test.ts) |
| RBAC matrix & locked Administrator protection | `src/iam/rbac.ts`, `src/routes/roles-routes.ts` | [`test/unit/oidc-and-rbac.test.ts`](test/unit/oidc-and-rbac.test.ts) |
| Sandbox-only billing guard (`sk_live_` / `APP_USR-` rejected) | `src/billing/guard.ts` | [`test/unit/billing-and-webhooks.test.ts`](test/unit/billing-and-webhooks.test.ts) |
| Installment cent rounding (2–12x) & 50%/50% partial split | `src/billing/plans.ts` | [`test/unit/billing-and-webhooks.test.ts`](test/unit/billing-and-webhooks.test.ts) |
| Stripe & Mercado Pago webhook signatures (official fixtures) | `src/iam/webhooks.ts` | [`test/unit/billing-and-webhooks.test.ts`](test/unit/billing-and-webhooks.test.ts) |
| End-to-end UI, CSRF, OIDC token/userinfo, 0 console errors, 0 overflow, reduced-motion | All routes | [`test/e2e/cofre.spec.ts`](test/e2e/cofre.spec.ts) |

## Screenshots

| Landing (1440×900) | Console Dashboard |
| --- | --- |
| ![Cofre landing hero](docs/screenshots/hero.png) | ![Cofre console dashboard](docs/screenshots/painel.png) |

| OIDC Consent | Plans & Invoices |
| --- | --- |
| ![Cofre OIDC consent screen](docs/screenshots/consentimento.png) | ![Cofre plans and invoices](docs/screenshots/planos.png) |

| Stripe Sandbox Checkout | Mercado Pago Pix Sandbox |
| --- | --- |
| ![Cofre Stripe test checkout](docs/screenshots/checkout-stripe.png) | ![Cofre Mercado Pago Pix sandbox](docs/screenshots/checkout-mp.png) |

| Audit Log | Mobile (390×844) |
| --- | --- |
| ![Cofre audit log](docs/screenshots/auditoria.png) | ![Cofre mobile dashboard](docs/screenshots/mobile.png) |

## Requirements

- Node.js `24.22.3` (tested)
- npm `11+`
- Playwright Chromium (`npx playwright install --with-deps chromium`)

## Install & Run from source

```bash
git clone https://github.com/edsoncantuaria/cofre.git
cd cofre
npm ci
cp .env.example .dev.vars
npm run db:migrate:local
npm run seed
npm run dev
```

## How to test

Runs the exact same gate as GitHub Actions CI:

```bash
npm run check
```

(`lint` + `format:check` + `typecheck` + `test` + `test:e2e` + `build` with `wrangler deploy --dry-run`).

## Decisions

See [`docs/decisions.md`](docs/decisions.md) for the reference alignment table (`cloudflare/workers-sdk`), cryptography choices, and clean-code line-count measurements.

| Folder | Responsibility |
| --- | --- |
| `src/iam/` | Pure IAM modules: OIDC, RBAC, sessions, audit, MFA, invites, passkeys, webhooks, rate limit |
| `src/billing/` | Sandbox guard, plan catalog loader, installment math, checkout, `.txt` receipts |
| `src/routes/` | Thin Hono route orchestrators |
| `src/views/` | Server-rendered HTML templates |
| `public/` | Self-hosted fonts, CSS tokens, modular client JS, favicon, manifest |
| `test/` | Vitest unit tests, official webhook fixtures, Playwright E2E suite |

## i18n

- Landing page (`/`) supports **PT-BR**, **EN**, and **ES** live switching.
- Console UI is in **PT-BR**.
- Documentation is available in `README.md` (EN), `README.pt-BR.md` (PT-BR), and `README.es.md` (ES).

## FAQ

- **Where are demo credentials?** Only in this README and `scripts/seed.ts`, never rendered on `/login`.
- **Does it send real emails?** Only when `RESEND_API_KEY` is configured; otherwise magic link and password recovery clearly display a local demo link.
- **Can I use live Stripe or Mercado Pago keys?** No, `src/billing/guard.ts` intentionally rejects live keys.

## Roadmap

- [x] Cloudflare Workers + D1 + Hono + Drizzle foundation & CI
- [x] Email/password (PBKDF2), magic link, 4-step recovery, TOTP MFA + 10 recovery codes
- [x] OIDC provider (`/authorize`, `/token`, `/userinfo`, `/jwks.json` ES256)
- [x] Multi-org, invitations, 4-role + custom RBAC, active sessions, D1 audit CSV/JSON
- [x] Sandbox Stripe + Mercado Pago (full, 2–12x, 50%+50%, Pix, refunds, webhooks)
- [ ] Full browser passkey authenticator E2E (server WebAuthn endpoints implemented; requires virtual authenticator in CI)
- [ ] SAML 2.0 / SCIM enterprise connectors

## Contributing, License & Privacy

- Contributions: see [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- Security: see [`SECURITY.md`](SECURITY.md).
- License: [MIT](LICENSE).
- Privacy: Cofre runs in your own Cloudflare account and D1 database; no telemetry or user data is sent to third parties unless you configure Resend, Google/GitHub OAuth, or sandbox payment APIs.

Built by [Edson Cantuária](https://edsondev.com.br).
