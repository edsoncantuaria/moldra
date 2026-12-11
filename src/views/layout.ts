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
  pageAttr?: string;
}

export function renderPageShell(opts: PageShellOptions): string {
  const desc =
    opts.description ??
    'Cofre centraliza autenticação, SSO OIDC, papéis, auditoria e cobrança em Cloudflare Workers e D1.';
  const canonical = opts.canonicalUrl ?? 'https://cofre.edsondev.com.br/';
  const ogImg = opts.ogImage ?? '/og.png';
  const scriptsHtml = ['/js/core.js', ...(opts.scripts ?? [])]
    .map((src) => `<script src="${escapeHtml(src)}" defer></script>`)
    .join('\n  ');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(opts.title)}</title>
  <meta name="description" content="${escapeHtml(desc)}">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="manifest" href="/manifest.webmanifest">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(opts.title)}">
  <meta property="og:description" content="${escapeHtml(desc)}">
  <meta property="og:image" content="${escapeHtml(ogImg)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="stylesheet" href="/css/fonts.css">
  <link rel="stylesheet" href="/css/style.css">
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
      <span>Cofre</span>
    </a>
    <div class="flex items-center gap-2">
      <button type="button" class="btn btn-soft btn-sm" data-theme-toggle aria-pressed="false">
        <span aria-hidden="true">◐</span>
        <span data-theme-label>Escuro</span>
      </button>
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
    title: `${title} — Cofre`,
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
    title: 'Página não encontrada — Cofre',
    bodyClass: 'auth-page',
    content: `${renderAuthTopbar('/', 'Voltar ao início')}
    <main class="auth-center">
      <section class="auth-card" style="text-align:center;">
        <div style="display:flex;justify-content:center;margin-bottom:1rem;" data-dial-slot="84"></div>
        <span class="badge badge-pendente mb-1">○ Erro 404</span>
        <h1>Compartimento não encontrado</h1>
        <p class="lead mt-1">O endereço solicitado não existe neste cofre ou foi movido.</p>
        <div class="flex gap-2 wrap mt-3" style="justify-content:center;">
          <a href="/" class="btn btn-primary">Ir para a página inicial</a>
          <a href="/login" class="btn btn-soft">Entrar no console</a>
        </div>
      </section>
    </main>`,
  });
}
