<div align="center">
  <img src="public/favicon.svg" alt="Moldra" width="128" height="128" />
  <h1>Moldra</h1>
  <p><strong>Base para construir um SaaS: SSO OIDC, RBAC, auditoria, passkeys, MFA e cobrança de assinaturas em Cloudflare Workers + D1.</strong></p>
  <p>Identidade e cobrança já vêm prontas; você constrói o produto por cima, na sua própria conta Cloudflare.</p>
  <p>
    <a href="#início-rápido">Início rápido</a> ·
    <a href="#configuração">Configuração</a> ·
    <a href="#deploy">Deploy</a> ·
    <a href="#como-testar">Testes</a>
  </p>
  <p>
    <a href="README.md">English</a> ·
    <strong>Português (BR)</strong> ·
    <a href="README.es.md">Español</a>
  </p>
</div>

<div align="center">
  <img src="docs/assets/preview.gif" alt="Fluxo do Moldra: cadastro, login com MFA, painel, consentimento OIDC e telas de pagamento" width="760" />
</div>

## O que é

Moldra é uma base para construir um SaaS: a camada de identidade e cobrança que você escreveria primeiro. Um IAM e provedor OpenID Connect auto-hospedado em TypeScript (Hono, Drizzle ORM, D1): autenticação com MFA e passkeys, organizações, convites, RBAC, sessões revogáveis, auditoria e cobrança de planos por Stripe e Mercado Pago. Dados de cartão nunca passam pelo Moldra: o comprador digita na página do provedor. A fatura só muda de estado por webhook assinado. O console é em português; a landing é PT/EN/ES.

## Início rápido

Node.js 24 + npm.

```bash
git clone https://github.com/edsoncantuaria/moldra.git
cd moldra
npm ci
npm run db:migrate:local
npm run seed
npm run dev
```

O seed de demonstração é opcional e só local. Ele mostra uma vez a senha e o segredo TOTP sorteados; defina `SEED_PASSWORD` / `SEED_TOTP_SECRET` para escolher. **Ele apaga o banco local antes de inserir.** Sem o seed, crie sua conta em `/cadastro`. `http://127.0.0.1:8787`

## Configuração

Localmente, copie `.dev.vars.example` para `.dev.vars`. Em produção, defina cada uma com `npx wrangler secret put NOME`. Nada cai em simulação: provedor ausente devolve erro explícito.

| Variável | O que é e onde obter |
| --- | --- |
| `APP_URL` | URL pública, ex.: `https://id.exemplo.com`. Usada nos links de e-mail, no retorno dos provedores e no issuer OIDC. **Obrigatória em produção.** |
| `OIDC_SIGNING_JWK` | Chave privada ES256 (JSON em uma linha). Obrigatória para o SSO; gere com o comando abaixo. |
| `OIDC_KEY_ID` | Identificador opcional da chave (padrão `moldra-es256-v1`). |
| `SMTP_HOST`, `SMTP_PORT` | Servidor SMTP do seu provedor de e-mail. Use 587 (STARTTLS) ou 465 (TLS); Workers não usam a porta 25. |
| `SMTP_USER`, `SMTP_PASS` | Credenciais SMTP (no Gmail, senha de app). A autenticação é `AUTH PLAIN`. |
| `SMTP_FROM` | Remetente, ex.: `Moldra <nao-responda@exemplo.com>`. |
| `SMTP_SECURITY` | Opcional: `starttls`, `tls` ou `none`. O padrão segue a porta. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Alternativa opcional ao SMTP ([resend.com](https://resend.com) → API Keys). Com os dois, vale o SMTP. |
| `STRIPE_SECRET_KEY` | Painel Stripe → Developers → API keys. |
| `STRIPE_WEBHOOK_SECRET` | Stripe → Developers → Webhooks → adicione `APP_URL/api/webhooks/stripe` com os eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`; copie o signing secret. |
| `MP_ACCESS_TOKEN` | [Mercado Pago Developers](https://www.mercadopago.com.br/developers) → sua aplicação → credenciais. Obrigatório para Pix; a conta precisa de chave Pix. |
| `MP_WEBHOOK_SECRET` | Mesma aplicação → Webhooks → URL `APP_URL/api/webhooks/mercadopago`, tópico Pagamentos; copie a assinatura secreta. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Opcional. Google Cloud → Credenciais → cliente OAuth; redirect URI `APP_URL/auth/social/google/callback`. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Opcional. GitHub → Settings → Developer settings → OAuth Apps; callback `APP_URL/auth/social/github/callback`. |

O login social entra em contas já existentes cujo e-mail o provedor verificou; não cria contas.

Gere a chave OIDC:

```bash
node -e "crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']).then(k=>crypto.subtle.exportKey('jwk',k.privateKey)).then(j=>console.log(JSON.stringify(j)))"
```

## Pagamentos

- **Meios:** cartão por Stripe Checkout ou Mercado Pago Checkout Pro; Pix pelo Mercado Pago.
- **Parcelamento (2–12×):** o comprador escolhe o número na página do provedor, até o teto escolhido no Moldra (Mercado Pago). No Stripe, as parcelas só aparecem quando a sua conta e o cartão suportam; o Stripe não garante parcelamento em BRL, então use o Mercado Pago se isso for importante.
- **Pagamento parcial:** 50% agora e 50% depois; a segunda parte é paga na tela de Planos.
- **Estornos** chamam a API do provedor. A renovação não é cobrada automaticamente: cada ciclo é um novo checkout.
- Os preços ficam em [`config/planos.json`](config/planos.json). Revise os preços antes de vender. Os limites de uso (MAU, aplicações, retenção de auditoria) são configuração do plano; a quantidade de aplicações é aplicada na criação.
- O recibo `.txt` registra uma cobrança; não é nota fiscal.

## Deploy

```bash
npx wrangler login
npx wrangler d1 create cofre-db
```

Copie o `database_id` impresso pelo `d1 create` para o `wrangler.jsonc`, dentro de `d1_databases`, como `"database_id": "<id>"`. Não defina `APP_ENV` em produção (`development` libera uma chave OIDC descartável).

```bash
npx wrangler d1 migrations apply cofre-db --remote
npx wrangler secret put APP_URL
npx wrangler secret put OIDC_SIGNING_JWK
npx wrangler secret put SMTP_HOST
npx wrangler deploy
```

Repita o `secret put` para as demais variáveis usadas. Para atualizar, rode as migrations de novo e depois `deploy`.

## Como testar

O mesmo portão do CI (lint, formato, typecheck, Vitest, Playwright, build em dry run):

```bash
npm ci
npx playwright install chromium
npm run check
```

O e2e sobe dublês locais de Stripe, Mercado Pago e SMTP (`test/e2e/doubles/`), usados só nos testes. Portas: `E2E_PORT` (18787), `E2E_DOUBLES_PORT` (18788), `E2E_SMTP_PORT` (18789). Os testes não exercitam credenciais reais de provedor.

## O que é validado

| Regra | Teste |
| --- | --- |
| Assinatura de webhooks, idempotência, estados pago/parcial/falhou/estornado, parcelas 2–12 | [`test/unit/payments-flow.test.ts`](test/unit/payments-flow.test.ts) |
| Recuperação de senha e link mágico: envio real, sem token no navegador, falha visível | [`test/unit/mail-and-access.test.ts`](test/unit/mail-and-access.test.ts) |
| Chave OIDC obrigatória fora do desenvolvimento; state e e-mail verificado no login social | [`test/unit/mail-and-access.test.ts`](test/unit/mail-and-access.test.ts) |
| Senhas, TOTP, códigos de recuperação | [`test/unit/auth-and-mfa.test.ts`](test/unit/auth-and-mfa.test.ts) |
| Tokens ES256, escopos, RBAC | [`test/unit/oidc-and-rbac.test.ts`](test/unit/oidc-and-rbac.test.ts) |
| Fluxos no navegador, isolamento entre organizações, CSRF, passkeys | [`test/e2e/moldra.spec.ts`](test/e2e/moldra.spec.ts) |

## Identidade e limites

Mesa de controle de acesso: fundo mineral frio, trilho de navegação bordô profundo agrupado em Acesso/Governança/Conta e colapsável para ícones, Albert Sans + Fragment Mono, marca Fingerprint do Lucide. O hero da landing é prova interativa rotulada da interface real. SAML, SCIM e SLA não estão implementados e não são anunciados. Exclusão de papel, reenvio/cancelamento de convite e edição de aplicação são cobertos pelos testes de navegador.

## Capturas

| | |
| --- | --- |
| ![hero](docs/screenshots/hero.png) | ![painel](docs/screenshots/painel.png) |
| ![consentimento](docs/screenshots/consentimento.png) | ![planos](docs/screenshots/planos.png) |
| ![checkout-stripe](docs/screenshots/checkout-stripe.png) | ![checkout-mp](docs/screenshots/checkout-mp.png) |
| ![auditoria](docs/screenshots/auditoria.png) | ![mobile](docs/screenshots/mobile.png) |

Decisões em [`docs/decisions.md`](docs/decisions.md). Contribuição: [`CONTRIBUTING.md`](CONTRIBUTING.md). Segurança: [`SECURITY.md`](SECURITY.md). Licença: [MIT](LICENSE).

Feito por [Edson Cantuária](https://edsondev.com.br).
