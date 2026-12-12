# Revisão Independente — Cofre

> Documento histórico, escrito antes do rebrand para Moldra; os nomes antigos foram mantidos.

> Registro histórico da revisão da versão 1.0.0. Cobrança, e-mail e seed mudaram na 2.0.0; veja `docs/decisions.md` e o `CHANGELOG.md`.

> Validação independente pelo orquestrador, 09/12/2026. Comandos rodados no PC Casa
> (`~/projetos-nvme/cofre`, branch `work`), sem confiar no "tudo verde" do agente.

## Comandos executados

- `npm run check`: **exit 0** — ESLint 0 erros, Prettier 100% conforme,
  `tsc --noEmit` 0 erros, **Vitest 24/24** (3 suítes), **Playwright 8/8**
  (0 erros de console, 0 falhas 5xx, 0 overflow em 1440/390), build
  `wrangler deploy --dry-run` OK (1306,75 KiB / gzip 243,37 KiB, 23 assets).
- `python3 ~/Storage/Projetos/_padrao/medir_codigo.py src test scripts config`:
  `src` 45 arq. prod, 2 entre 301–500 (`views/landing.ts` 328,
  `routes/auth-routes.ts` 317 — justificados em `docs/decisions.md`), 0 >500,
  0 escapes de tipo, 0 depuração, 0 TODO. `scripts` 1 >300 (`seed.ts` 407,
  justificado). (Rodado na raiz, o medidor conta o bundle gerado `.wrangler/` —
  ignorado: não é código-fonte.)
- Smoke test ao vivo (`wrangler dev` + curl): `/health` 200 `{"status":"ok"}`,
  `/` 200, `/login` 200, `/.well-known/openid-configuration` e `/jwks.json` 200
  (provados também pelo e2e 1/8).
- `npm run screenshots` + `npm run preview:gif`: 10 PNGs em `docs/screenshots/`
  + `preview.gif` 425 KB, 23 quadros. Capturas abertas e olhadas uma a uma
  (hero, login, painel, consentimento, planos, checkout-stripe, checkout-mp,
  auditoria, mobile, og).
- Mockup: 32 previews regeneradas em `_mockups/starter-saas/mockup/_preview/`
  (16 telas × 1440/390), 0 erros de console, 0 overflow.

## Revisão Neon (modelo Neon, nível médio)

- Veredito: **APROVADO COM RESSALVAS** → ressalvas corrigidas na rodada seguinte.
- 3 altos corrigidos e provados por teste: isolamento multi-org no
  bloqueio/remoção de usuário (IDOR), validação do `secret` no `/confirm` do MFA,
  validação server-side do `challenge` WebAuthn (anti-replay).
- 4 médios corrigidos: `redirect_uri` obrigatório no `/token` OIDC, sobreposição
  da topbar em 390px, rate limit em `/register` + 404s em `users-routes`,
  card Empresarial com 2 CTAs → 1 CTA + link Pix.
- 2 baixos corrigidos na rodada de correções Neon: passkeys client-side completo
  (registro + login com autenticador virtual WebAuthn, provado em e2e) e upload de
  logo persistido no D1 (data URL ≤100 KB, tipo validado, provado em e2e).

## Correções Gemini Neon (mockup v1: 8,75 padrão / 8,68 Neon-médio)

Aplicadas no mockup E na implementação, conferidas visualmente nas capturas:

1. CTA única por bloco (painel, planos, landing, drawers, checkouts); `btn-vault` 0 ocorrências.
2. Raio 9px em botões de ação; pill só para status/filtros/escopos.
3. Ícones oficiais Google/GitHub no login; `Resolver →`, `Preencher →`,
   `Trocar cartão →` com affordance; monograma do app (`Q`/`20`/`B`/`Z`/`P`) ⇄ Cofre
   no consentimento.
4. Marca d'água do disco só no herói e na pontuação de segurança (hover 0,18).
5. Card `Plano atual: Pro` com retenção de auditoria + última fatura;
   título do consentimento sem palavra órfã (`text-wrap: balance`); disco da hero
   com 60 ticks, numeração 00–50, parafusos e marcas de detent.
6. Texto sobre latão em `#0F261C` (contraste 4,88:1 sobre `#B08D3C`, AA).
7. Disco de 6 cliques só na hero/onboarding/demo; login → MFA → painel provado
   sem animação bloqueante (e2e `neon-fixes`, `#cofre-unlock-overlay` count 0).

## Limitações honestas (documentadas, não escondidas)

- Passkeys provados com autenticador virtual do Playwright, não com dispositivo real.
- SMTP/Resend e OAuth Google/GitHub sem credenciais: estados honestos
  ("modo demonstração" / "não configurado"), sem fingir envio ou login.
- Stripe/Mercado Pago sem chaves de teste: simulador sandbox local com cartões
  oficiais de teste; o guard recusa chave de produção.
- Preços (Grátis R$ 0 / Pro R$ 49 / Empresarial R$ 199) são valores de demonstração
  em `config/planos.json`, a confirmar pelo Edson.

## Rubrica (0–10)

| Critério | Peso | Nota | Evidência |
| --- | --- | --- | --- |
| Produto utilizável de ponta a ponta | 2 | 2 | Fluxo completo em e2e 8/8, incl. MFA, OIDC, billing sandbox, cancelar/reativar |
| UI/UX conferida em captura (desktop/mobile) | 2 | 2 | 10 capturas + 32 previews do mockup abertas e olhadas; 0 overflow 1440/390 |
| Validações e testes (negativos e de borda) | 2 | 2 | Vitest 24/24; e2e cobre IDOR, CSRF, MFA, replay de webhook, 400s |
| README + capturas + GIF no padrão | 2 | 2 | README EN + pt-BR + es, preview.gif real 425 KB, og.png, screenshots |
| Código limpo e gates (`check`, CI) | 1 | 1 | `check` verde reproduzido; medir 0 >500 / 0 any / 0 TODO; CI escrito |
| Landing única com animação e teste | 1 | 1 | PT/EN/ES, disco mecânico com detents, reduced-motion testado em e2e |
| **Total** | **10** | **10** | |

> Nada de merge em `main` e nada de deploy — sem OK do Edson.
