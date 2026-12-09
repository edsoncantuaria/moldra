<a id="readme-top"></a>

<div align="center">
  <img src="public/favicon.svg" alt="Logotipo do disco do Cofre" width="128" height="128" />
  <h1>Cofre</h1>
  <p><strong>Identidade, Single Sign-On OIDC, RBAC, auditoria e cobrança sandbox em Cloudflare Workers + D1.</strong></p>
  <p>Feito para centralizar o login e a assinatura de múltiplos aplicativos em uma única conta, sem aprisionamento.</p>
  <p>
    <a href="#inicio-rapido">Início rápido</a> ·
    <a href="#o-que-e">O que é</a> ·
    <a href="#instalacao">Instalação</a> ·
    <a href="#como-testar">Testes</a> ·
    <a href="#licenca">Licença</a>
  </p>
  <p>
    <a href="README.md">English</a> ·
    <strong>Português (BR)</strong> ·
    <a href="README.es.md">Español</a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/licen%C3%A7a-MIT-173B2C" alt="Licença MIT" />
    <img src="https://img.shields.io/badge/runtime-Cloudflare%20Workers%20%2B%20D1-B08D3C" alt="Cloudflare Workers e D1" />
    <img src="https://img.shields.io/badge/cobran%C3%A7a-somente%20sandbox-555F55" alt="Cobrança somente sandbox" />
  </p>
</div>

> [!IMPORTANT]
> **Aviso de demonstração e sandbox:** Os preços dos planos em [`config/planos.json`](config/planos.json) (Grátis R$ 0 / Pro R$ 49 / Empresarial R$ 199) são **valores de demonstração, a confirmar**. Stripe e Mercado Pago operam **estritamente em modo teste/sandbox** — o servidor recusa iniciar cobrança se detectar chave de produção (`sk_live_` ou `APP_USR-`). O seed local ("Torra Clara Cafés") contém apenas dados fictícios.

<div align="center">
  <img src="docs/assets/preview.gif" alt="Fluxo real do Cofre: cadastro, login com MFA, painel, consentimento OIDC, planos e checkout teste" width="760" />
</div>

## O que é

**Cofre** é um servidor próprio de IAM (Identity and Access Management) e SSO OpenID Connect (OIDC) construído em TypeScript, Hono, Drizzle ORM e Cloudflare D1. Centraliza cadastro, login, organizações, convites, matriz RBAC, sessões ativas, trilha de auditoria e cobrança em modo teste.

Toda a criptografia (PBKDF2-SHA256 para senhas, TOTP RFC 6238, assinatura ES256 de JWTs OIDC, SHA-256 para sessões/tokens e HMAC-SHA256 para webhooks) roda nativamente em WebCrypto, com fontes `.woff2` auto-hospedadas e zero CDN em runtime.

## O que não é

- Não realiza cobrança real: chaves de produção do Stripe e Mercado Pago são bloqueadas no servidor.
- Não envia e-mail nem autentica em Google/GitHub sem as variáveis configuradas — sem credenciais, exibe estado honesto "não configurado" / "modo demonstração".

<a id="inicio-rapido"></a>
## Início rápido

```bash
npm ci
npm run db:migrate:local
npm run seed
npm run dev
```

Saída esperada:

```text
Seed local concluído (Torra Clara Cafés — dados de demonstração).
Ready on http://127.0.0.1:8787
```

Acesse `http://127.0.0.1:8787` (landing) ou `http://127.0.0.1:8787/login`.

- **Conta do seed local (apenas demo):** `mariana@demo.cofre.app` / `cofre-demo`
- **Segredo TOTP do seed:** `JBSWY3DPEHPK3PXP` (ou código de recuperação único `COFR-DEMO`)

## O que ele valida

| Regra | Autoridade no servidor | Teste automatizado |
| --- | --- | --- |
| Hash PBKDF2-SHA256 e mínimo de iterações | `src/auth.ts` | [`test/unit/auth-and-mfa.test.ts`](test/unit/auth-and-mfa.test.ts) |
| E-mail, slug, domínio e força da senha | `src/auth.ts`, `src/routes/auth-routes.ts` | [`test/unit/auth-and-mfa.test.ts`](test/unit/auth-and-mfa.test.ts) |
| TOTP RFC 6238 + 10 códigos de recuperação | `src/iam/mfa.ts`, `src/routes/auth-routes.ts` | [`test/unit/auth-and-mfa.test.ts`](test/unit/auth-and-mfa.test.ts) |
| Assinatura ES256, expiração e filtro de escopos OIDC | `src/iam/oidc.ts`, `src/routes/oidc-token-routes.ts` | [`test/unit/oidc-and-rbac.test.ts`](test/unit/oidc-and-rbac.test.ts) |
| Matriz RBAC e proteção do Administrador | `src/iam/rbac.ts`, `src/routes/roles-routes.ts` | [`test/unit/oidc-and-rbac.test.ts`](test/unit/oidc-and-rbac.test.ts) |
| Bloqueio de chaves de produção (`sk_live_` / `APP_USR-`) | `src/billing/guard.ts` | [`test/unit/billing-and-webhooks.test.ts`](test/unit/billing-and-webhooks.test.ts) |
| Parcelamento 2–12× em centavos e metade 50%+50% | `src/billing/plans.ts` | [`test/unit/billing-and-webhooks.test.ts`](test/unit/billing-and-webhooks.test.ts) |
| Assinatura de webhooks Stripe e Mercado Pago (fixtures oficiais) | `src/iam/webhooks.ts` | [`test/unit/billing-and-webhooks.test.ts`](test/unit/billing-and-webhooks.test.ts) |
| Fluxo ponta a ponta, 0 erros de console, 0 overflow, reduced-motion | Todas as rotas | [`test/e2e/cofre.spec.ts`](test/e2e/cofre.spec.ts) |

## Capturas de tela

| Landing (1440×900) | Painel do console |
| --- | --- |
| ![Landing do Cofre](docs/screenshots/hero.png) | ![Painel do Cofre](docs/screenshots/painel.png) |

| Consentimento OIDC | Planos e faturas |
| --- | --- |
| ![Consentimento SSO](docs/screenshots/consentimento.png) | ![Planos e faturas](docs/screenshots/planos.png) |

| Checkout Stripe (teste) | Checkout Pix Mercado Pago |
| --- | --- |
| ![Checkout Stripe teste](docs/screenshots/checkout-stripe.png) | ![Checkout Pix Mercado Pago](docs/screenshots/checkout-mp.png) |

| Auditoria | Mobile (390×844) |
| --- | --- |
| ![Log de auditoria](docs/screenshots/auditoria.png) | ![Painel mobile](docs/screenshots/mobile.png) |

<a id="instalacao"></a>
## Requisitos e Instalação

- Node.js `24.22.3`, npm `11+`, Playwright Chromium.

```bash
git clone https://github.com/edsoncantuaria/cofre.git
cd cofre
npm ci
cp .env.example .dev.vars
npm run db:migrate:local
npm run seed
npm run dev
```

<a id="como-testar"></a>
## Como testar

Mesmo comando executado no GitHub Actions:

```bash
npm run check
```

## Decisões e Roadmap

Consulte [`docs/decisions.md`](docs/decisions.md) para a tabela de referência (`cloudflare/workers-sdk`) e métricas de código limpo.

- [x] Fundação Workers + D1 + Hono + Drizzle + CI
- [x] Autenticação completa (PBKDF2, link mágico, recuperação em 4 passos, MFA TOTP + 10 códigos)
- [x] Provedor OIDC (`/authorize`, `/token`, `/userinfo`, `/jwks.json` ES256)
- [x] Organizações, convites, RBAC 4 papéis + customizados, sessões, auditoria CSV/JSON
- [x] Cobrança sandbox Stripe + Mercado Pago (à vista, 2–12×, 50%+50%, Pix, estorno, webhooks)
- [ ] Teste E2E automatizado de autenticador WebAuthn virtual para Passkeys
- [ ] Conectores SAML 2.0 e SCIM

<a id="licenca"></a>
## Contribuição, Licença e Privacidade

Consulte [`CONTRIBUTING.md`](CONTRIBUTING.md), [`SECURITY.md`](SECURITY.md) e [`LICENSE`](LICENSE) (MIT). Todos os dados permanecem no seu próprio banco D1.

Desenvolvido por [Edson Cantuária](https://edsondev.com.br).
