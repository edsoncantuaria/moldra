(function () {
  const C = window.Moldra;
  if (!C || document.body.dataset.page !== 'landing') return;

  const I18N = {
    pt: {
      navHow: 'Como funciona', navSso: 'SSO', navFeatures: 'Recursos', navPlans: 'Planos', navFaq: 'Perguntas', navEnter: 'Entrar',
      heroTitle: 'Um login para todos os seus apps',
      heroSub: 'Moldra centraliza autenticação, SSO OIDC, papéis, auditoria e cobrança em Cloudflare Workers e D1 — feito para servir todos os seus produtos com uma única conta.',
      heroCtaPrimary: 'Criar conta grátis', heroCtaSecondary: 'Entrar no console',
      heroDemoLead: 'Provedor OAuth 2.0 / OpenID Connect para os seus produtos.', heroSsoLink: 'Testar o consentimento SSO →',
      heroDialCaption: 'Uma sessão verificada autoriza cada aplicação em sequência',
      howTitle: 'Cadastre · Entre · Conecte',
      howSub: 'Três verbos, zero rodeio: o usuário cria a conta uma vez e entra em qualquer aplicação autorizada.',
      plansTitle: 'Planos',
      plansNote: 'Preços mensais em reais, pagos no cartão ou Pix.',
      faqTitle: 'Perguntas diretas',
      ctaFinalTitle: 'Abra o seu moldra',
      ctaFinalSub: 'Explore o console da organização, teste o consentimento SSO e cobre assinaturas em cartão ou Pix.',
      faq: [
        { q: 'Meus dados ficam onde?', a: 'No banco Cloudflare D1 da sua própria infraestrutura, com schema Drizzle versionado e exportação livre.' },
        { q: 'E se eu quiser sair do Moldra?', a: 'Você exporta organização, usuários, papéis, faturas e auditoria em JSON ou CSV a qualquer momento.' },
        { q: 'Funciona com os apps que eu já tenho?', a: 'Sim. Qualquer app OAuth 2.0 / OpenID Connect integra via /.well-known/openid-configuration, /authorize, /token e /userinfo.' },
        { q: 'Como funciona o pagamento?', a: 'Cartão pelo Stripe ou Mercado Pago, à vista, parcelado ou 50% + 50%, e Pix pelo Mercado Pago. Os dados do cartão ficam no provedor.' },
      ],
    },
    en: {
      navHow: 'How it works', navSso: 'SSO', navFeatures: 'Features', navPlans: 'Plans', navFaq: 'FAQ', navEnter: 'Sign in',
      heroTitle: 'One login for all your apps',
      heroSub: 'Moldra centralizes authentication, OIDC SSO, roles, audit logs, and billing on Cloudflare Workers and D1.',
      heroCtaPrimary: 'Create free account', heroCtaSecondary: 'Open console',
      heroDemoLead: 'OAuth 2.0 / OpenID Connect provider for your own products.', heroSsoLink: 'Test SSO consent →',
      heroDialCaption: 'One verified session authorizes each application in sequence',
      howTitle: 'Sign up · Sign in · Connect',
      howSub: 'Three steps, zero friction: register once and sign in across every connected app with explicit consent.',
      plansTitle: 'Pricing',
      plansNote: 'Monthly prices in Brazilian reais, paid by card or Pix.',
      faqTitle: 'Straight answers',
      ctaFinalTitle: 'Open your vault',
      ctaFinalSub: 'Explore the console, test the OIDC consent flow, and charge subscriptions by card or Pix.',
      faq: [
        { q: 'Where is my data stored?', a: 'Inside your own Cloudflare D1 database with versioned Drizzle migrations.' },
        { q: 'Can I export my data?', a: 'Yes. Export users, roles, invoices, and audit trails in JSON or CSV anytime.' },
        { q: 'Does it work with my existing apps?', a: 'Yes. Standard OAuth 2.0 / OIDC endpoints (/authorize, /token, /userinfo, /jwks.json) signed with ES256.' },
        { q: 'How do payments work?', a: 'Card through Stripe or Mercado Pago, in full, in installments or 50% + 50%, and Pix through Mercado Pago. Card data stays with the provider.' },
      ],
    },
    es: {
      navHow: 'Cómo funciona', navSso: 'SSO', navFeatures: 'Recursos', navPlans: 'Planes', navFaq: 'Preguntas', navEnter: 'Entrar',
      heroTitle: 'Un inicio de sesión para todas tus apps',
      heroSub: 'Moldra centraliza autenticación, SSO OIDC, roles, auditoría y cobros en Cloudflare Workers y D1.',
      heroCtaPrimary: 'Crear cuenta gratis', heroCtaSecondary: 'Abrir consola',
      heroDemoLead: 'Proveedor OAuth 2.0 / OpenID Connect para tus productos.', heroSsoLink: 'Probar el consentimiento SSO →',
      heroDialCaption: 'Una sesión verificada autoriza cada aplicación en secuencia',
      howTitle: 'Registra · Entra · Conecta',
      howSub: 'Tres pasos claros: crea tu cuenta una vez y accede a cada aplicación autorizada con consentimiento.',
      plansTitle: 'Planes',
      plansNote: 'Precios mensuales en reales brasileños, con tarjeta o Pix.',
      faqTitle: 'Preguntas directas',
      ctaFinalTitle: 'Abre tu moldra',
      ctaFinalSub: 'Explora la consola, prueba el consentimiento OIDC y cobra suscripciones con tarjeta o Pix.',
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
    document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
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

  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      renderLang(btn.dataset.lang);
      C.toast('Idioma alterado para ' + btn.dataset.lang.toUpperCase());
    });
  });

  renderLang('pt');
})();
