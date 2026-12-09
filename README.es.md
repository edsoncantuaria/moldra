<a id="readme-top"></a>

<div align="center">
  <img src="public/favicon.svg" alt="Logotipo del dial de Cofre" width="128" height="128" />
  <h1>Cofre</h1>
  <p><strong>Identidad, Single Sign-On OIDC, RBAC, auditoría y cobros sandbox en Cloudflare Workers + D1.</strong></p>
  <p>Pensado para centralizar cuentas y suscripciones de múltiples aplicaciones sin dependencia de terceros.</p>
  <p>
    <a href="#inicio-rapido">Inicio rápido</a> ·
    <a href="#que-es">Qué es</a> ·
    <a href="#como-probar">Pruebas</a> ·
    <a href="#licencia">Licencia</a>
  </p>
  <p>
    <a href="README.md">English</a> ·
    <a href="README.pt-BR.md">Português (BR)</a> ·
    <strong>Español</strong>
  </p>
</div>

> [!IMPORTANT]
> **Aviso de demostración y sandbox:** Los precios en [`config/planos.json`](config/planos.json) son **valores de demostración por confirmar**. Stripe y Mercado Pago operan **estrictamente en modo prueba/sandbox** y el servidor bloquea claves de producción (`sk_live_` o `APP_USR-`).

<div align="center">
  <img src="docs/assets/preview.gif" alt="Flujo completo de Cofre en modo demostración" width="760" />
</div>

<a id="que-es"></a>
## Qué es y qué no es

**Cofre** es un servidor propio de IAM y OpenID Connect (OIDC) sobre Cloudflare Workers, D1, Hono y Drizzle ORM. Incluye registro, inicio de sesión PBKDF2-SHA256, enlace mágico, recuperación en 4 pasos, MFA TOTP (RFC 6238) con QR SVG en el servidor, 10 códigos de recuperación, endpoints WebAuthn Passkeys, RBAC de 4 roles + personalizados, sesiones activas, auditoría exportable en CSV/JSON y cobros sandbox (Stripe y Mercado Pago).

No procesa cobros reales ni simula inicios de sesión sociales cuando faltan credenciales OAuth.

<a id="inicio-rapido"></a>
## Inicio rápido

```bash
npm ci
npm run db:migrate:local
npm run seed
npm run dev
```

Abre `http://127.0.0.1:8787`. Cuenta de semilla local: `mariana@demo.cofre.app` / `cofre-demo` (secreto TOTP `JBSWY3DPEHPK3PXP` o código `COFR-DEMO`).

<a id="como-probar"></a>
## Cómo probar

```bash
npm run check
```

## Capturas

| Landing | Panel | Consentimiento OIDC | Planos |
| --- | --- | --- | --- |
| ![Landing](docs/screenshots/hero.png) | ![Panel](docs/screenshots/painel.png) | ![Consentimiento](docs/screenshots/consentimento.png) | ![Planos](docs/screenshots/planos.png) |

<a id="licencia"></a>
## Licencia

[MIT](LICENSE) — Desarrollado por [Edson Cantuária](https://edsondev.com.br).
