<div align="center">
  <img src="public/favicon.svg" alt="Moldra" width="128" height="128" />
  <h1>Moldra</h1>
  <p><strong>Base para construir un SaaS: SSO OIDC, RBAC, auditoría, passkeys, MFA y cobro de suscripciones en Cloudflare Workers + D1.</strong></p>
  <p>Identidad y cobro ya vienen listos; el producto se construye encima, en tu propia cuenta de Cloudflare.</p>
  <p>
    <a href="#inicio-rápido">Inicio rápido</a> ·
    <a href="#configuración">Configuración</a> ·
    <a href="#deploy">Deploy</a> ·
    <a href="#cómo-probar">Pruebas</a>
  </p>
</div>

[English](README.md) · [Português](README.pt-BR.md) · **[Español](README.es.md)**

<div align="center">
  <img src="docs/assets/preview.gif" alt="Flujo de Moldra: registro, inicio de sesión con MFA, panel, consentimiento OIDC y pantallas de pago" width="760" />
</div>

## Qué es

Moldra es una base para construir un SaaS desde cero: la capa de identidad y cobro que de otro modo se escribiría primero. Un IAM y proveedor OpenID Connect autoalojado en TypeScript (Hono, Drizzle ORM, D1): autenticación con MFA y passkeys, organizaciones, invitaciones, RBAC, sesiones revocables, registro de auditoría y cobro de planes mediante Stripe y Mercado Pago. Los datos de tarjeta nunca pasan por Moldra: el comprador los escribe en la página del proveedor. Las facturas solo cambian de estado mediante webhooks firmados del proveedor. La interfaz del panel está en portugués de Brasil; la landing está en PT/EN/ES.

## Inicio rápido

Node.js 24 + npm.

```bash
git clone https://github.com/edsoncantuaria/moldra.git
cd moldra
npm ci
npm run db:migrate:local
npm run seed
npm run dev
```

El seed de demostración es opcional y solo local. Imprime una vez la contraseña y el secreto TOTP generados; define `SEED_PASSWORD` / `SEED_TOTP_SECRET` para elegirlos. **Borra la base de datos local antes de insertar.** Sin él, crea tu propia cuenta en `/cadastro`. `http://127.0.0.1:8787`

## Configuración

En local, copia `.dev.vars.example` a `.dev.vars`. En producción, define cada variable con `npx wrangler secret put NOMBRE`. Nada recurre a una simulación: un proveedor ausente devuelve un error explícito.

| Variable | Qué es y dónde obtenerla |
| --- | --- |
| `APP_URL` | URL pública, p. ej. `https://id.example.com`. Se usa en los enlaces de correo, en las URL de retorno de los proveedores y en el issuer OIDC. **Obligatoria en producción.** |
| `OIDC_SIGNING_JWK` | Clave privada ES256 (JSON en una línea). Obligatoria para SSO; se genera con el comando de abajo. |
| `OIDC_KEY_ID` | Identificador opcional de la clave (por defecto `moldra-es256-v1`). |
| `SMTP_HOST`, `SMTP_PORT` | Servidor SMTP del proveedor de correo. Usa 587 (STARTTLS) o 465 (TLS); Workers no pueden usar el puerto 25. |
| `SMTP_USER`, `SMTP_PASS` | Credenciales SMTP (en Gmail, una contraseña de aplicación). Se usa `AUTH PLAIN`. |
| `SMTP_FROM` | Remitente, p. ej. `Moldra <no-reply@example.com>`. |
| `SMTP_SECURITY` | Opcional: `starttls`, `tls` o `none`. El valor por defecto depende del puerto. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Alternativa opcional a SMTP ([resend.com](https://resend.com) → API Keys). Si ambas están definidas, prevalece SMTP. |
| `STRIPE_SECRET_KEY` | Panel de Stripe → Developers → API keys. |
| `STRIPE_WEBHOOK_SECRET` | Stripe → Developers → Webhooks → añade `APP_URL/api/webhooks/stripe` con los eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`; copia el signing secret. |
| `MP_ACCESS_TOKEN` | [Mercado Pago developers](https://www.mercadopago.com.br/developers) → tu aplicación → credenciales. Obligatorio para Pix; la cuenta necesita una clave Pix. |
| `MP_WEBHOOK_SECRET` | Misma aplicación → Webhooks → URL `APP_URL/api/webhooks/mercadopago`, tópico Payments; copia la firma secreta. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Opcional. Google Cloud → Credentials → cliente OAuth; redirect URI `APP_URL/auth/social/google/callback`. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Opcional. GitHub → Settings → Developer settings → OAuth Apps; callback `APP_URL/auth/social/github/callback`. |

El inicio de sesión social entra en cuentas existentes cuyo correo el proveedor haya verificado; no crea cuentas.

Genera la clave OIDC:

```bash
node -e "crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']).then(k=>crypto.subtle.exportKey('jwk',k.privateKey)).then(j=>console.log(JSON.stringify(j)))"
```

## Pagos

- **Métodos:** tarjeta mediante Stripe Checkout o Mercado Pago Checkout Pro; Pix mediante Mercado Pago.
- **Cuotas (2–12×):** el comprador elige el número en la página del proveedor, hasta el tope elegido en Moldra (Mercado Pago). En Stripe, las cuotas solo aparecen donde la cuenta de Stripe y la tarjeta del comprador las admiten; Stripe no garantiza cuotas en BRL, así que usa Mercado Pago si las cuotas importan.
- **Pago parcial:** 50% ahora y 50% después; la segunda parte se paga desde la página de Planes.
- **Reembolsos** llaman a la API del proveedor. Las renovaciones no se cobran automáticamente: cada ciclo es un nuevo checkout.
- Los precios de los planes están en [`config/planos.json`](config/planos.json). Revisa los precios antes de vender. Los límites de uso (MAU, aplicaciones, retención de auditoría) son configuración del plan; la cantidad de aplicaciones se aplica al crearlas.
- El recibo `.txt` registra un cobro; no es una factura fiscal (nota fiscal).

## Deploy

```bash
npx wrangler login
npx wrangler d1 create cofre-db
```

Copia el `database_id` impreso por `d1 create` en `wrangler.jsonc`, dentro de `d1_databases`, como `"database_id": "<id>"`. No definas `APP_ENV` en producción (`development` habilita una clave OIDC desechable).

```bash
npx wrangler d1 migrations apply cofre-db --remote
npx wrangler secret put APP_URL
npx wrangler secret put OIDC_SIGNING_JWK
npx wrangler secret put SMTP_HOST
npx wrangler deploy
```

Repite `secret put` para las demás variables que uses. Para actualizar, ejecuta de nuevo las migrations y luego `deploy`.

## Cómo probar

Las mismas comprobaciones que CI (lint, formato, typecheck, Vitest, Playwright, build en seco):

```bash
npm ci
npx playwright install chromium
npm run check
```

El e2e levanta sustitutos locales de Stripe, Mercado Pago y SMTP (`test/e2e/doubles/`), usados solo en las pruebas. Puertos: `E2E_PORT` (18787), `E2E_DOUBLES_PORT` (18788), `E2E_SMTP_PORT` (18789). Las pruebas no ejercitan credenciales reales de proveedor.

## Qué valida

| Regla | Prueba |
| --- | --- |
| Firmas de webhooks, idempotencia, transiciones pagado/parcial/falló/reembolsado, cuotas 2–12 | [`test/unit/payments-flow.test.ts`](test/unit/payments-flow.test.ts) |
| Recuperación de contraseña y enlace mágico: envío real, sin token en el navegador, falla visible | [`test/unit/mail-and-access.test.ts`](test/unit/mail-and-access.test.ts) |
| Clave OIDC obligatoria fuera de desarrollo; state y correo verificado en el inicio de sesión social | [`test/unit/mail-and-access.test.ts`](test/unit/mail-and-access.test.ts) |
| Contraseñas, TOTP, códigos de recuperación | [`test/unit/auth-and-mfa.test.ts`](test/unit/auth-and-mfa.test.ts) |
| Tokens ES256, scopes, RBAC | [`test/unit/oidc-and-rbac.test.ts`](test/unit/oidc-and-rbac.test.ts) |
| Flujos de navegador completos, aislamiento entre inquilinos, CSRF, passkeys | [`test/e2e/moldra.spec.ts`](test/e2e/moldra.spec.ts) |

## Identidad y límites

Mesa de control de acceso: fondo mineral frío, raíl de navegación bordó profundo agrupado en Acceso/Gobernanza/Cuenta y colapsable a iconos, Albert Sans + Fragment Mono, marca Fingerprint de Lucide. El hero de la landing es una prueba interactiva rotulada de la interfaz real. SAML, SCIM y SLA no están implementados y no se anuncian. La eliminación de roles, el reenvío/cancelación de invitaciones y la edición de aplicaciones están cubiertos por las pruebas de navegador.

## Capturas

| | |
| --- | --- |
| ![hero](docs/screenshots/hero.png) | ![painel](docs/screenshots/painel.png) |
| ![consentimento](docs/screenshots/consentimento.png) | ![planos](docs/screenshots/planos.png) |
| ![checkout-stripe](docs/screenshots/checkout-stripe.png) | ![checkout-mp](docs/screenshots/checkout-mp.png) |
| ![auditoria](docs/screenshots/auditoria.png) | ![mobile](docs/screenshots/mobile.png) |

Las decisiones están en [`docs/decisions.md`](docs/decisions.md). Contribución: [`CONTRIBUTING.md`](CONTRIBUTING.md). Seguridad: [`SECURITY.md`](SECURITY.md). Licencia: [MIT](LICENSE).

Creado por [Edson Cantuária](https://edsondev.com.br).
