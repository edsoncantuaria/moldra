<div align="center">
  <img src="public/favicon.svg" alt="Moldra" width="128" height="128" />
  <h1>Moldra</h1>
  <p><strong>Base para construir un SaaS: SSO OIDC, RBAC, auditoría, passkeys, MFA y cobro de suscripciones en Cloudflare Workers + D1.</strong></p>
  <p>Identidad y cobro ya vienen listos; tú construyes el producto encima, en tu propia cuenta de Cloudflare.</p>
  <p>
    <a href="#inicio-rápido">Inicio rápido</a> ·
    <a href="README.md#configuration">Configuración</a> ·
    <a href="README.md#deploy">Despliegue</a> ·
    <a href="#cómo-probar">Pruebas</a>
  </p>
  <p>
    <a href="README.md">English</a> ·
    <a href="README.pt-BR.md">Português (BR)</a> ·
    <strong>Español</strong>
  </p>
</div>

<div align="center">
  <img src="docs/assets/preview.gif" alt="Flujo de Moldra: registro, inicio de sesión con MFA, panel, consentimiento OIDC y pantallas de pago" width="760" />
</div>

## Qué es

Moldra es una base para construir un SaaS: la capa de identidad y cobro que escribirías primero. Un IAM y proveedor OpenID Connect autoalojado en TypeScript (Hono, Drizzle ORM, D1): autenticación con MFA y passkeys, organizaciones, invitaciones, RBAC, sesiones revocables, auditoría y cobro de planes con Stripe y Mercado Pago. Los datos de la tarjeta nunca pasan por Moldra y las facturas solo cambian mediante webhooks firmados.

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

Los datos de demostración son opcionales y solo locales. Muestran una vez la contraseña y el secreto TOTP generados. **Borran la base local antes de insertar.** Sin ellos, crea tu cuenta en `/cadastro`. `http://127.0.0.1:8787`

## Configuración y despliegue

La lista completa de variables, cómo obtener cada credencial y los comandos de despliegue están en el [README en inglés](README.md#configuration) y en [portugués](README.pt-BR.md#configuração).

## Cómo probar

Las mismas comprobaciones que CI:

```bash
npm ci
npx playwright install chromium
npm run check
```

Los sustitutos de Stripe, Mercado Pago y SMTP existen solo en las pruebas.

## Identidad y límites

Mesa de control de acceso: fondo mineral frío, riel de navegación burdeos agrupado en Acceso/Gobernanza/Cuenta y colapsable a iconos, Albert Sans + Fragment Mono, marca Fingerprint de Lucide. SAML, SCIM y SLA no están implementados y no se anuncian.

## Capturas

| | |
| --- | --- |
| ![hero](docs/screenshots/hero.png) | ![painel](docs/screenshots/painel.png) |
| ![consentimento](docs/screenshots/consentimento.png) | ![planos](docs/screenshots/planos.png) |
| ![checkout-stripe](docs/screenshots/checkout-stripe.png) | ![checkout-mp](docs/screenshots/checkout-mp.png) |
| ![auditoria](docs/screenshots/auditoria.png) | ![mobile](docs/screenshots/mobile.png) |

Decisiones en [`docs/decisions.md`](docs/decisions.md). Seguridad: [`SECURITY.md`](SECURITY.md). Licencia: [MIT](LICENSE).

Creado por [Edson Cantuária](https://edsondev.com.br).
