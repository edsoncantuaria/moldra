(function () {
  const C = window.Moldra;
  if (!C || document.body.dataset.page !== 'landing') return;

  const I18N = {
    pt: {
      navHow: 'Como funciona', navSso: 'Protocolo', navFeatures: 'Recursos', navPlans: 'Planos', navFaq: 'Perguntas', navEnter: 'Entrar',
      heroTag: 'Base para SaaS · IAM · SSO · Cobrança',
      heroTitle: 'Identidade e cobrança prontas. Você constrói o produto.',
      heroSub: 'Moldra é a base para construir um SaaS: OAuth 2.0 / OIDC, RBAC, auditoria, passkeys, MFA e cobrança por Stripe e Mercado Pago, em Cloudflare Workers + D1.',
      heroCtaPrimary: 'Criar conta grátis', heroCtaSecondary: 'Abrir o console',
      heroSsoLink: 'Ver o fluxo de consentimento →',
      howTitle: 'Cadastre · Entre · Conecte',
      howSub: 'Três anéis, do núcleo para fora: o usuário cria a conta uma vez e entra em qualquer aplicação autorizada.',
      stepSignup: 'Cadastre', stepSignin: 'Entre', stepConnect: 'Conecte',
      ssoTitle: 'Um provedor OIDC, todos os seus apps',
      ssoSub: 'Qualquer app OAuth 2.0 / OpenID Connect se conecta pelos endpoints padrão. As chaves são ES256 e o client_secret aparece uma única vez.',
      ssoApps: 'Aplicações conectadas a esta instância',
      featTitle: 'O que vem dentro', featSub: 'Escopo real implementado em Cloudflare Workers + D1, sem módulo fantasma.',
      plansTitle: 'Planos',
      plansNote: 'Preços mensais em reais, pagos no cartão ou Pix.',
      faqTitle: 'Perguntas diretas',
      ctaFinalTitle: 'Comece pela base, construa o resto',
      ctaFinalSub: 'Suba o Worker, abra o console, teste o consentimento OIDC e cobre assinaturas em cartão ou Pix.',
      faq: [
        { q: 'Meus dados ficam onde?', a: 'No banco Cloudflare D1 da sua própria infraestrutura, com schema Drizzle versionado e exportação livre.' },
        { q: 'E se eu quiser sair do Moldra?', a: 'Você exporta organização, usuários, papéis, faturas e auditoria em JSON ou CSV a qualquer momento.' },
        { q: 'Funciona com os apps que eu já tenho?', a: 'Sim. Qualquer app OAuth 2.0 / OpenID Connect integra via /.well-known/openid-configuration, /authorize, /token e /userinfo.' },
        { q: 'Como funciona o pagamento?', a: 'Cartão pelo Stripe ou Mercado Pago, à vista, parcelado ou 50% + 50%, e Pix pelo Mercado Pago. Os dados do cartão ficam no provedor.' },
      ],
    },
    en: {
      navHow: 'How it works', navSso: 'Protocol', navFeatures: 'Features', navPlans: 'Plans', navFaq: 'FAQ', navEnter: 'Sign in',
      heroTag: 'SaaS starter · IAM · SSO · Billing',
      heroTitle: 'Identity and billing, done. You build the product.',
      heroSub: 'Moldra is the starter for building a SaaS: OAuth 2.0 / OIDC, RBAC, audit logs, passkeys, MFA and billing through Stripe and Mercado Pago, on Cloudflare Workers + D1.',
      heroCtaPrimary: 'Create free account', heroCtaSecondary: 'Open the console',
      heroSsoLink: 'See the consent flow →',
      howTitle: 'Sign up · Sign in · Connect',
      howSub: 'Three rings, core outward: register once and sign in across every connected app with explicit consent.',
      stepSignup: 'Sign up', stepSignin: 'Sign in', stepConnect: 'Connect',
      ssoTitle: 'One OIDC provider, all your apps',
      ssoSub: 'Any OAuth 2.0 / OpenID Connect app connects through the standard endpoints. Keys are ES256 and the client_secret is shown only once.',
      ssoApps: 'Apps connected to this instance',
      featTitle: 'What ships inside', featSub: 'Real scope implemented on Cloudflare Workers + D1, no ghost modules.',
      plansTitle: 'Pricing',
      plansNote: 'Monthly prices in Brazilian reais, paid by card or Pix.',
      faqTitle: 'Straight answers',
      ctaFinalTitle: 'Start from the base, build the rest',
      ctaFinalSub: 'Deploy the Worker, open the console, try the OIDC consent flow and charge subscriptions by card or Pix.',
      faq: [
        { q: 'Where is my data stored?', a: 'Inside your own Cloudflare D1 database with versioned Drizzle migrations.' },
        { q: 'Can I export my data?', a: 'Yes. Export users, roles, invoices, and audit trails in JSON or CSV anytime.' },
        { q: 'Does it work with my existing apps?', a: 'Yes. Standard OAuth 2.0 / OIDC endpoints (/authorize, /token, /userinfo, /jwks.json) signed with ES256.' },
        { q: 'How do payments work?', a: 'Card through Stripe or Mercado Pago, in full, in installments or 50% + 50%, and Pix through Mercado Pago. Card data stays with the provider.' },
      ],
    },
    es: {
      navHow: 'Cómo funciona', navSso: 'Protocolo', navFeatures: 'Recursos', navPlans: 'Planes', navFaq: 'Preguntas', navEnter: 'Entrar',
      heroTag: 'Base para SaaS · IAM · SSO · Cobros',
      heroTitle: 'Identidad y cobros listos. Tú construyes el producto.',
      heroSub: 'Moldra es la base para construir un SaaS: OAuth 2.0 / OIDC, RBAC, auditoría, passkeys, MFA y cobros con Stripe y Mercado Pago, en Cloudflare Workers + D1.',
      heroCtaPrimary: 'Crear cuenta gratis', heroCtaSecondary: 'Abrir la consola',
      heroSsoLink: 'Ver el flujo de consentimiento →',
      howTitle: 'Registra · Entra · Conecta',
      howSub: 'Tres anillos, del núcleo hacia afuera: crea tu cuenta una vez y accede a cada aplicación autorizada con consentimiento.',
      stepSignup: 'Registra', stepSignin: 'Entra', stepConnect: 'Conecta',
      ssoTitle: 'Un proveedor OIDC, todas tus apps',
      ssoSub: 'Cualquier app OAuth 2.0 / OpenID Connect se conecta por los endpoints estándar. Las claves son ES256 y el client_secret se muestra una sola vez.',
      ssoApps: 'Aplicaciones conectadas a esta instancia',
      featTitle: 'Lo que trae dentro', featSub: 'Alcance real implementado en Cloudflare Workers + D1, sin módulos fantasma.',
      plansTitle: 'Planes',
      plansNote: 'Precios mensuales en reales brasileños, con tarjeta o Pix.',
      faqTitle: 'Preguntas directas',
      ctaFinalTitle: 'Empieza por la base, construye el resto',
      ctaFinalSub: 'Despliega el Worker, abre la consola, prueba el consentimiento OIDC y cobra suscripciones con tarjeta o Pix.',
      faq: [
        { q: '¿Dónde quedan mis datos?', a: 'En tu propia base Cloudflare D1 con migraciones Drizzle versionadas.' },
        { q: '¿Puedo exportar mis datos?', a: 'Sí, exporta usuarios, roles, facturas y auditoría en JSON o CSV cuando quieras.' },
        { q: '¿Funciona con mis apps actuales?', a: 'Sí, cualquier app OAuth 2.0 / OIDC se conecta mediante /authorize, /token, /userinfo y /jwks.json.' },
        { q: '¿Cómo funciona el pago?', a: 'Tarjeta con Stripe o Mercado Pago, al contado, en cuotas o 50% + 50%, y Pix con Mercado Pago. Los datos de la tarjeta quedan en el proveedor.' },
      ],
    },
  };

  const heroApps = document.getElementById('hero-apps-ring');
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (heroApps) {
    const pills = Array.from(heroApps.querySelectorAll('.orbit-app'));
    if (!reduced && pills.length > 1) {
      let idx = 0;
      setInterval(() => {
        pills.forEach((p, i) => p.classList.toggle('lit', i === idx));
        idx = (idx + 1) % pills.length;
      }, 1200);
    } else {
      pills.forEach((p) => p.classList.add('lit'));
    }
  }

  function renderLang(lang) {
    const dict = I18N[lang] || I18N.pt;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (dict[k]) el.textContent = dict[k];
    });
    const NOMES = { pt: 'Português', en: 'English', es: 'Español' };
    const BANDEIRAS = { pt: 'br', en: 'us', es: 'es' };
    const CODIGOS = { pt: 'BR', en: 'EN', es: 'ES' };
    const ROTULOS = { pt: 'Idioma', en: 'Language', es: 'Idioma' };
    document.querySelectorAll('.lang-btn').forEach((b) => {
      const ativo = b.dataset.lang === lang;
      b.classList.toggle('active', ativo);
      b.setAttribute('aria-selected', String(ativo));
      b.querySelector('[data-lang-check]')?.remove();
      if (ativo) b.insertAdjacentHTML('beforeend', '<span class="lang-check" data-lang-check aria-hidden="true">✓</span>');
    });
    const toggle = document.querySelector('[data-lang-toggle]');
    if (toggle) {
      toggle.setAttribute('aria-label', `${ROTULOS[lang]}: ${NOMES[lang]}`);
      toggle.querySelector('[data-lang-flag]').src = `/img/flags/${BANDEIRAS[lang]}.svg`;
      toggle.querySelector('[data-lang-code]').textContent = CODIGOS[lang];
    }
    document.querySelector('[data-lang-menu]')?.setAttribute('aria-label', ROTULOS[lang]);
    const faqEl = document.getElementById('faq-list');
    if (faqEl) {
      faqEl.innerHTML = dict.faq.map((item, i) => `<div class="faq-item ${i === 0 ? 'open' : ''}">
        <button type="button" class="faq-btn" aria-expanded="${i === 0 ? 'true' : 'false'}">
        <span>${C.esc(item.q)}</span><span aria-hidden="true">${i === 0 ? '−' : '+'}</span></button>
        <div class="faq-answer">${C.esc(item.a)}</div></div>`).join('');
      faqEl.querySelectorAll('.faq-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const parent = btn.closest('.faq-item');
          const open = parent.classList.toggle('open');
          btn.setAttribute('aria-expanded', String(open));
          btn.lastElementChild.textContent = open ? '−' : '+';
        });
      });
    }
  }

  const langToggle = document.querySelector('[data-lang-toggle]');
  const langMenu = document.querySelector('[data-lang-menu]');
  const fecharLang = () => {
    if (langMenu) langMenu.hidden = true;
    langToggle?.setAttribute('aria-expanded', 'false');
  };
  langToggle?.addEventListener('click', () => {
    const abrir = langMenu.hidden;
    langMenu.hidden = !abrir;
    langToggle.setAttribute('aria-expanded', String(abrir));
  });
  document.addEventListener('click', (ev) => {
    if (!ev.target.closest('.lang-switch')) fecharLang();
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') fecharLang();
  });
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      fecharLang();
      renderLang(btn.dataset.lang);
      const NOMES = { pt: 'Português', en: 'English', es: 'Español' };
      C.toast('Idioma alterado para ' + NOMES[btn.dataset.lang]);
    });
  });

  // Entrada ao rolar (opacity/transform); sem IntersectionObserver ou com reduced-motion, tudo já aparece.
  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  if (!reduced && 'IntersectionObserver' in window && revealEls.length) {
    document.documentElement.classList.add('reveal-ready');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        io.unobserve(en.target);
      });
    }, { threshold: 0.15 });
    revealEls.forEach((el) => io.observe(el));
  }

  renderLang('pt');
})();
