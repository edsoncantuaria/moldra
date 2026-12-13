export function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface PageShellOptions {
  title: string;
  description?: string;
  bodyClass?: string;
  canonicalUrl?: string;
  ogImage?: string;
  content: string;
  scripts?: string[];
  extraStyles?: string[];
  pageAttr?: string;
}

export function renderPageShell(opts: PageShellOptions): string {
  const desc =
    opts.description ??
    'Login único, MFA, passkeys, papéis e auditoria para todas as aplicações em Cloudflare Workers e D1.';
  const canonical = opts.canonicalUrl ?? 'https://moldra.edsondev.com.br/';
  const ogImg = opts.ogImage ?? '/og.png';
  const extraStylesHtml = (opts.extraStyles ?? [])
    .map((href) => `<link rel="stylesheet" href="${escapeHtml(href)}">`)
    .join('\n  ');
  const scriptsHtml = ['/js/ui-select.js', '/js/core.js', ...(opts.scripts ?? [])]
    .map((src) => `<script src="${escapeHtml(src)}" defer></script>`)
    .join('\n  ');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(opts.title)}</title>
  <meta name="description" content="${escapeHtml(desc)}">
  <meta name="theme-color" content="#0C2018">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="manifest" href="/manifest.webmanifest">
  <meta property="og:site_name" content="Moldra">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:title" content="${escapeHtml(opts.title)}">
  <meta property="og:description" content="${escapeHtml(desc)}">
  <meta property="og:image" content="${escapeHtml(ogImg)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(opts.title)}">
  <meta name="twitter:description" content="${escapeHtml(desc)}">
  <meta name="twitter:image" content="${escapeHtml(ogImg)}">
  <link rel="stylesheet" href="/css/fonts.css">
  <link rel="stylesheet" href="/css/style.css">${extraStylesHtml ? `\n  ${extraStylesHtml}` : ''}
</head>
<body${opts.bodyClass ? ` class="${escapeHtml(opts.bodyClass)}"` : ''}${opts.pageAttr ? ` data-page="${escapeHtml(opts.pageAttr)}"` : ''}>
  ${opts.content}
  ${scriptsHtml}
</body>
</html>`;
}

export function renderAuthTopbar(rightLinkHref: string, rightLinkLabel: string): string {
  return `<header class="auth-topbar">
    <a class="brand-mark" href="/">
      <span class="dial-mini" data-dial-slot="28"></span>
      <span>Moldra</span>
    </a>
    <div class="flex items-center gap-2">
      <a class="btn btn-ghost btn-sm" href="${escapeHtml(rightLinkHref)}">${escapeHtml(rightLinkLabel)}</a>
    </div>
  </header>`;
}

export function renderConsolePage(
  pageId: string,
  title: string,
  mainHtml: string,
  scripts: string[],
): string {
  return renderPageShell({
    title: `${title} — Moldra`,
    pageAttr: pageId,
    content: `<div id="console-header" data-active-nav="${escapeHtml(pageId)}"></div>
  <main class="console-main" inert>
    <div class="container">
      ${mainHtml}
    </div>
  </main>`,
    scripts,
  });
}

export function renderNotFoundPage(): string {
  return renderPageShell({
    title: 'Página não encontrada — Moldra',
    bodyClass: 'notfound-page',
    pageAttr: 'notfound',
    extraStyles: ['/css/landing.css'],
    content: `<header class="topo">
      <a class="marca" href="/" aria-label="Moldra — início">
        <svg class="marca-anel" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17"/><circle cx="20" cy="20" r="10.5"/><circle class="ponto" cx="20" cy="20" r="3.2"/><path d="M20 3v6"/></svg>
        <span>Moldra</span>
      </a>
      <a class="entrar" href="/login">Entrar</a>
    </header>
    <main class="notfound-stage">
      <svg class="fecho-anel notfound-anel" viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r="94"/>
        <circle cx="100" cy="100" r="66" stroke-dasharray="6 10"/>
        <circle cx="100" cy="100" r="38"/>
        <path d="M100 6v22"/>
      </svg>
      <p class="olho">Erro 404 · Porta fechada</p>
      <h1>Rota <em>não encontrada.</em></h1>
      <p class="notfound-sub">O endereço solicitado não existe nesta instância ou foi movido.</p>
      <div class="acoes notfound-acoes">
        <a href="/" class="cta">Voltar ao início <span aria-hidden="true">→</span></a>
        <a href="/login" class="secundario">Entrar no console</a>
      </div>
    </main>`,
  });
}
