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
  <meta name="theme-color" content="#4A1F2B">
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
        <span class="brand-glyph" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" /> <path d="M14 13.12c0 2.38 0 6.38-1 8.88" /> <path d="M17.29 21.02c.12-.6.43-2.3.5-3.02" /> <path d="M2 12a10 10 0 0 1 18-6" /> <path d="M2 16h.01" /> <path d="M21.8 16c.2-2 .131-5.354 0-6" /> <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" /> <path d="M8.65 22c.21-.66.45-1.32.57-2" /> <path d="M9 6.8a6 6 0 0 1 9 5.2v2" /></svg></span>
        <span>Moldra</span>
      </a>
      <a class="entrar" href="/login">Entrar</a>
    </header>
    <main class="notfound-stage">
      <p class="olho">Erro 404</p>
      <h1>Rota <em>não encontrada.</em></h1>
      <p class="notfound-sub">O endereço solicitado não existe nesta instância ou foi movido.</p>
      <div class="acoes notfound-acoes">
        <a href="/" class="cta">Voltar ao início <span aria-hidden="true">→</span></a>
        <a href="/login" class="secundario">Entrar no console</a>
      </div>
    </main>`,
  });
}
