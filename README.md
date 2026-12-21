<div align="center">
  <img src="public/favicon.svg" alt="Moldra" width="128" height="128" />
  <h1>Moldra</h1>
  <p><strong>A starter to build a SaaS on: OIDC Single Sign-On, RBAC, audit trails, passkeys, MFA and subscription billing on Cloudflare Workers + D1.</strong></p>
  <p>Identity and billing come ready; you build the product on top, in your own Cloudflare account.</p>
  <p>
    <a href="#quickstart">Quickstart</a> ·
    <a href="#configuration">Configuration</a> ·
    <a href="#deploy">Deploy</a> ·
    <a href="#how-to-test">Tests</a>
  </p>
  <p>
    <strong>English</strong> ·
    <a href="README.pt-BR.md">Português (BR)</a> ·
    <a href="README.es.md">Español</a>
  </p>
</div>

<div align="center">
  <img src="docs/assets/preview.gif" alt="Moldra flow: signup, login with MFA, dashboard, OIDC consent and checkout pages" width="760" />
</div>

## What it is

Moldra is a base to build a SaaS from: the identity and billing layer you would otherwise write first. A self-hosted IAM and OpenID Connect provider written in TypeScript (Hono, Drizzle ORM, D1): authentication with MFA and passkeys, organizations, invitations, RBAC, revocable sessions, audit log, and plan billing through Stripe and Mercado Pago. Card data never touches Moldra: the buyer types it on the provider page. Invoices change state only through signed provider webhooks. The console UI is in Brazilian Portuguese; the landing page is PT/EN/ES.

## Quickstart

Node.js 24 + npm.

```bash
git clone https://github.com/edsoncantuaria/moldra.git
cd moldra
npm ci
npm run db:migrate:local
npm run seed
npm run dev
```

The demo seed is optional and local only. It prints a random password and TOTP secret once; set `SEED_PASSWORD` / `SEED_TOTP_SECRET` to choose them. **It erases the local database before inserting.** Without it, create your own account at `/cadastro`. `http://127.0.0.1:8787`

## Configuration

Locally, copy `.dev.vars.example` to `.dev.vars`. In production, set each one with `npx wrangler secret put NAME`. Nothing falls back to a fake: a missing provider returns an explicit error.

| Variable | What it is and where to get it |
| --- | --- |
| `APP_URL` | Public URL, e.g. `https://id.example.com`. Used in e-mail links, provider return URLs and the OIDC issuer. **Required in production.** |
| `OIDC_SIGNING_JWK` | ES256 private key (JSON, one line). Required for SSO; generate with the command below. |
| `OIDC_KEY_ID` | Optional key id (default `moldra-es256-v1`). |
| `SMTP_HOST`, `SMTP_PORT` | Your mail provider's SMTP server. Use 587 (STARTTLS) or 465 (TLS); Workers cannot use port 25. |
| `SMTP_USER`, `SMTP_PASS` | SMTP credentials (for Gmail, an app password). `AUTH PLAIN` is used. |
| `SMTP_FROM` | Sender, e.g. `Moldra <no-reply@example.com>`. |
| `SMTP_SECURITY` | Optional: `starttls`, `tls` or `none`. Defaults by port. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional alternative to SMTP ([resend.com](https://resend.com) → API Keys). SMTP wins if both are set. |
| `STRIPE_SECRET_KEY` | Stripe Dashboard → Developers → API keys. |
| `STRIPE_WEBHOOK_SECRET` | Stripe → Developers → Webhooks → add `APP_URL/api/webhooks/stripe` with events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`; copy the signing secret. |
| `MP_ACCESS_TOKEN` | [Mercado Pago developers](https://www.mercadopago.com.br/developers) → your application → credentials. Required for Pix; the account needs a Pix key. |
| `MP_WEBHOOK_SECRET` | Same application → Webhooks → URL `APP_URL/api/webhooks/mercadopago`, topic Payments; copy the secret signature. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional. Google Cloud → Credentials → OAuth client; redirect URI `APP_URL/auth/social/google/callback`. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Optional. GitHub → Settings → Developer settings → OAuth Apps; callback `APP_URL/auth/social/github/callback`. |

Social login signs in existing accounts whose e-mail the provider has verified; it does not create accounts.

Generate the OIDC key:

```bash
node -e "crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']).then(k=>crypto.subtle.exportKey('jwk',k.privateKey)).then(j=>console.log(JSON.stringify(j)))"
```

## Payments

- **Methods:** card via Stripe Checkout or Mercado Pago Checkout Pro; Pix via Mercado Pago.
- **Installments (2–12×):** the buyer picks the number on the provider page, up to the ceiling chosen in Moldra (Mercado Pago). On Stripe, installments only appear where your Stripe account and the buyer's card support them; Stripe does not guarantee them for BRL, so use Mercado Pago if installments matter.
- **Partial payment:** 50% now and 50% later; the second part is paid from the Plans page.
- **Refunds** call the provider API. Renewals are not charged automatically: each cycle is a new checkout.
- Plan prices live in [`config/planos.json`](config/planos.json). Review prices before selling. Usage limits (MAU, applications, audit retention) are plan configuration; application count is enforced on creation.
- The `.txt` receipt records a charge; it is not a tax invoice (nota fiscal).

## Deploy

```bash
npx wrangler login
npx wrangler d1 create cofre-db
```

Copy the `database_id` printed by `d1 create` into `wrangler.jsonc`, inside `d1_databases`, as `"database_id": "<id>"`. Do not set `APP_ENV` in production (`development` enables a throwaway OIDC key).

```bash
npx wrangler d1 migrations apply cofre-db --remote
npx wrangler secret put APP_URL
npx wrangler secret put OIDC_SIGNING_JWK
npx wrangler secret put SMTP_HOST
npx wrangler deploy
```

Repeat `secret put` for the other variables you use. To upgrade, run the migrations again and then `deploy`.

## How to test

Same gate as CI (lint, format, typecheck, Vitest, Playwright, build dry run):

```bash
npm ci
npx playwright install chromium
npm run check
```

E2E starts local stand-ins for Stripe, Mercado Pago and SMTP (`test/e2e/doubles/`), used only by tests. Ports: `E2E_PORT` (18787), `E2E_DOUBLES_PORT` (18788), `E2E_SMTP_PORT` (18789). Real provider credentials are not exercised by the tests.

## What it validates

| Rule | Test |
| --- | --- |
| Webhook signatures, idempotency, paid/partial/failed/refunded transitions, installments 2–12 | [`test/unit/payments-flow.test.ts`](test/unit/payments-flow.test.ts) |
| Password recovery and magic link: real delivery, no token to the browser, visible failure | [`test/unit/mail-and-access.test.ts`](test/unit/mail-and-access.test.ts) |
| OIDC key required outside development; social login state and verified e-mail | [`test/unit/mail-and-access.test.ts`](test/unit/mail-and-access.test.ts) |
| Passwords, TOTP, recovery codes | [`test/unit/auth-and-mfa.test.ts`](test/unit/auth-and-mfa.test.ts) |
| ES256 tokens, scopes, RBAC | [`test/unit/oidc-and-rbac.test.ts`](test/unit/oidc-and-rbac.test.ts) |
| Full browser flows, tenant isolation, CSRF, passkeys | [`test/e2e/moldra.spec.ts`](test/e2e/moldra.spec.ts) |

## Identity and limits

Access-control desk: cold mineral background, deep burgundy navigation rail grouped by Access/Governance/Account and collapsible to icons, Albert Sans + Fragment Mono, Lucide Fingerprint mark. The landing hero is a labeled interactive proof of the real interface. SAML, SCIM and SLA are not implemented and are not advertised. Role deletion, invite resend/cancel and application editing are covered by the browser tests.

## Screenshots

| | |
| --- | --- |
| ![hero](docs/screenshots/hero.png) | ![painel](docs/screenshots/painel.png) |
| ![consentimento](docs/screenshots/consentimento.png) | ![planos](docs/screenshots/planos.png) |
| ![checkout-stripe](docs/screenshots/checkout-stripe.png) | ![checkout-mp](docs/screenshots/checkout-mp.png) |
| ![auditoria](docs/screenshots/auditoria.png) | ![mobile](docs/screenshots/mobile.png) |

Decisions are in [`docs/decisions.md`](docs/decisions.md). Contributing: [`CONTRIBUTING.md`](CONTRIBUTING.md). Security: [`SECURITY.md`](SECURITY.md). License: [MIT](LICENSE).

Built by [Edson Cantuária](https://edsondev.com.br).
