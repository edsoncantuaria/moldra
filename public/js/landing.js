(function () {
  'use strict';
  const C = window.Moldra;
  if (!C || document.body.dataset.page !== 'landing') return;

  const I18N = {
    pt: {
      navAccess: 'Acesso',
      navLayers: 'Governança',
      navPlans: 'Planos',
      navEnter: 'Entrar',
      heroEyebrow: 'IAM · SSO · MFA',
      proofTitle: 'Console de acesso',
      proofExample: 'Exemplo interativo',
      heroTitle: 'Uma chave.<br>Todas as <em>portas.</em>',
      heroSub: 'Login único para cada aplicação, com papel e registro em cada entrada.',
      popSso:
        'SSO: a pessoa entra uma vez e o Moldra confirma identidade, verificação e permissão antes de abrir cada aplicação. Sessões podem ser revogadas a qualquer momento.',
      ctaPrimary: 'Configurar acesso',
      ctaSecondary: 'Ver papéis e auditoria',
      statusBadge: 'Verificado',
      statusText: 'identidade, MFA e permissão antes de abrir.',
      step01Label: 'Identidade',
      step01Title: 'Entrar uma vez',
      step01Field: 'E-mail de trabalho',
      step01Btn: 'Continuar com passkey',
      step01Note: 'Exemplo interativo · sessão única',
      step02Label: 'Verificação',
      step02Title: 'Confirmar quem entra',
      step02Btn: 'Confirmar código',
      step02Note: 'Passkey reconhecida neste aparelho',
      step03Label: 'Aplicação',
      step03Title: 'Só o que o papel permite',
      step03Note: 'Papel: <strong>Operação</strong> · sessão revogável · auditado',
      tagAllowed: 'Autorizado',
      tagDenied: 'Sem acesso',
      orbit01: 'Identidade',
      orbit02: 'Verificação',
      orbit03: 'Aplicação',
      cap01: 'Papéis e permissões',
      cap02: 'Sessões revogáveis',
      cap03: 'Auditoria de cada entrada',
      layersEyebrow: 'Governança',
      layersTitle: 'Papel, sessão e registro<br>em <em>uma mesa</em> só.',
      layer1Title: 'Papéis',
      layer1Desc: 'Permissão por função, não por pessoa solta.',
      layer1Tag: 'Ativo',
      layer2Title: 'Sessões',
      layer2Desc: 'Aparelho, local e revogação em um gesto.',
      layer2Tag: 'Sob controle',
      layer3Title: 'Auditoria',
      layer3Desc: 'Quem entrou, onde e com qual papel.',
      layer3Tag: 'Registrado',
      popAud:
        'Entradas, recusas, troca de papel e revogação de sessão ficam registradas com ator, aplicação e horário, prontas para exportação em CSV ou JSON.',
      plansEyebrow: 'Planos',
      plansTitle: 'Um plano por<br><em>etapa</em> da operação.',
      plansNote: 'Mensal em reais, no cartão ou Pix.',
      planPopular: '● Mais usado',
      planStart: 'Começar →',
      planChoose: 'Assinar →',
      closingTitle: 'Acesso sob controle,<br>sem <em>beco</em> sem saída.',
      closingSub: 'Identidade, verificação e permissão em uma sequência só.',
      footerLeft: 'Moldra — identidade e acesso',
      footerRight: 'SSO · MFA · Passkeys · Auditoria',
      footerOidc: 'Fluxo OIDC',
    },
    en: {
      navAccess: 'Access',
      navLayers: 'Governance',
      navPlans: 'Plans',
      navEnter: 'Sign in',
      heroEyebrow: 'IAM · SSO · MFA',
      proofTitle: 'Access console',
      proofExample: 'Interactive example',
      heroTitle: 'One key.<br>Every <em>door.</em>',
      heroSub: 'Single sign-on for every application, with role and audit record on each entry.',
      popSso:
        'SSO: sign in once and Moldra checks identity, verification and permission before opening each application. Sessions can be revoked at any time.',
      ctaPrimary: 'Configure access',
      ctaSecondary: 'See roles and audit',
      statusBadge: 'Verified',
      statusText: 'identity, MFA and permission before opening.',
      step01Label: 'Identity',
      step01Title: 'Sign in once',
      step01Field: 'Work email',
      step01Btn: 'Continue with passkey',
      step01Note: 'Interactive example · single session',
      step02Label: 'Verification',
      step02Title: 'Confirm who enters',
      step02Btn: 'Confirm code',
      step02Note: 'Passkey recognized on this device',
      step03Label: 'Application',
      step03Title: 'Only what the role allows',
      step03Note: 'Role: <strong>Operations</strong> · revocable session · audited',
      tagAllowed: 'Authorized',
      tagDenied: 'No access',
      orbit01: 'Identity',
      orbit02: 'Verification',
      orbit03: 'Application',
      cap01: 'Roles and permissions',
      cap02: 'Revocable sessions',
      cap03: 'Audit trail on every entry',
      layersEyebrow: 'Governance',
      layersTitle: 'Role, session and record<br>on <em>one desk.</em>',
      layer1Title: 'Roles',
      layer1Desc: 'Permission by function, not ad-hoc per person.',
      layer1Tag: 'Active',
      layer2Title: 'Sessions',
      layer2Desc: 'Device, location and revocation in one gesture.',
      layer2Tag: 'Controlled',
      layer3Title: 'Audit',
      layer3Desc: 'Who entered, where and under which role.',
      layer3Tag: 'Recorded',
      popAud:
        'Entries, denials, role changes and session revocations are recorded with actor, application and timestamp, ready for CSV or JSON export.',
      plansEyebrow: 'Plans',
      plansTitle: 'One plan for each<br><em>stage</em> of operation.',
      plansNote: 'Monthly in BRL, by card or Pix.',
      planPopular: '● Most used',
      planStart: 'Start →',
      planChoose: 'Subscribe →',
      closingTitle: 'Access under control,<br>with <em>no dead ends.</em>',
      closingSub: 'Identity, verification and permission in a single sequence.',
      footerLeft: 'Moldra — identity and access',
      footerRight: 'SSO · MFA · Passkeys · Audit',
      footerOidc: 'OIDC flow',
    },
    es: {
      navAccess: 'Acceso',
      navLayers: 'Gobernanza',
      navPlans: 'Planes',
      navEnter: 'Entrar',
      heroEyebrow: 'IAM · SSO · MFA',
      proofTitle: 'Consola de acceso',
      proofExample: 'Ejemplo interactivo',
      heroTitle: 'Una llave.<br>Todas las <em>puertas.</em>',
      heroSub: 'Inicio único para cada aplicación, con rol y registro en cada entrada.',
      popSso:
        'SSO: la persona entra una vez y Moldra confirma identidad, verificación y permiso antes de abrir cada aplicación. Las sesiones se revocan en cualquier momento.',
      ctaPrimary: 'Configurar acceso',
      ctaSecondary: 'Ver roles y auditoría',
      statusBadge: 'Verificado',
      statusText: 'identidad, MFA y permiso antes de abrir.',
      step01Label: 'Identidad',
      step01Title: 'Entrar una vez',
      step01Field: 'Correo de trabajo',
      step01Btn: 'Continuar con passkey',
      step01Note: 'Ejemplo interactivo · sesión única',
      step02Label: 'Verificación',
      step02Title: 'Confirmar quién entra',
      step02Btn: 'Confirmar código',
      step02Note: 'Passkey reconocida en este dispositivo',
      step03Label: 'Aplicación',
      step03Title: 'Solo lo que el rol permite',
      step03Note: 'Rol: <strong>Operación</strong> · sesión revocable · auditado',
      tagAllowed: 'Autorizado',
      tagDenied: 'Sin acceso',
      orbit01: 'Identidad',
      orbit02: 'Verificación',
      orbit03: 'Aplicación',
      cap01: 'Roles y permisos',
      cap02: 'Sesiones revocables',
      cap03: 'Auditoría de cada entrada',
      layersEyebrow: 'Gobernanza',
      layersTitle: 'Rol, sesión y registro<br>en <em>una mesa</em> sola.',
      layer1Title: 'Roles',
      layer1Desc: 'Permiso por función, no por persona suelta.',
      layer1Tag: 'Activo',
      layer2Title: 'Sesiones',
      layer2Desc: 'Dispositivo, lugar y revocación en un gesto.',
      layer2Tag: 'Bajo control',
      layer3Title: 'Auditoría',
      layer3Desc: 'Quién entró, dónde y con qué rol.',
      layer3Tag: 'Registrado',
      popAud:
        'Entradas, rechazos, cambios de rol y revocaciones de sesión quedan registrados con actor, aplicación y hora, listos para exportar en CSV o JSON.',
      plansEyebrow: 'Planes',
      plansTitle: 'Un plan por<br><em>etapa</em> de operación.',
      plansNote: 'Mensual en reales, con tarjeta o Pix.',
      planPopular: '● Más usado',
      planStart: 'Empezar →',
      planChoose: 'Suscribir →',
      closingTitle: 'Acceso bajo control,<br>sin <em>callejones</em> sin salida.',
      closingSub: 'Identidad, verificación y permiso en una sola secuencia.',
      footerLeft: 'Moldra — identidad y acceso',
      footerRight: 'SSO · MFA · Passkeys · Auditoría',
      footerOidc: 'Flujo OIDC',
    },
  };

  // Prova interativa da interface: identidade, verificação, aplicação
  const disco = document.getElementById('disco');
  const passos = Array.from(document.querySelectorAll('.passo'));
  const paineis = Array.from(document.querySelectorAll('.painel'));
  let atual = 0;

  function irPara(n) {
    if (!disco) return;
    atual = Math.max(0, Math.min(2, n));
    disco.dataset.passo = String(atual);
    passos.forEach((b, i) => {
      b.classList.toggle('ativo', i === atual);
      b.setAttribute('aria-pressed', i === atual ? 'true' : 'false');
    });
    paineis.forEach((p, i) => {
      const ativo = i === atual;
      p.hidden = !ativo;
      p.classList.toggle('ativo', ativo);
      if (ativo) {
        p.style.animation = 'none';
        void p.offsetWidth;
        p.style.animation = '';
      }
    });
  }

  passos.forEach((b) => {
    b.addEventListener('click', () => irPara(Number(b.dataset.ir)));
  });
  document.querySelectorAll('[data-avancar]').forEach((b) => {
    b.addEventListener('click', () => irPara(atual + 1));
  });
  irPara(0);

  // Popovers ⓘ: abre/fecha, Esc fecha e devolve o foco ao botão.
  document.querySelectorAll('.pop-btn').forEach((btn) => {
    const popId = btn.getAttribute('aria-controls');
    const pop = popId ? document.getElementById(popId) : null;
    if (!pop) return;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const abrir = pop.hidden;
      document.querySelectorAll('.pop').forEach((p) => {
        p.hidden = true;
      });
      document.querySelectorAll('.pop-btn').forEach((b) => {
        b.setAttribute('aria-expanded', 'false');
      });
      pop.hidden = !abrir;
      btn.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !pop.hidden) {
        pop.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
        btn.focus();
      }
    });
    document.addEventListener('click', (e) => {
      if (!pop.hidden && !pop.contains(e.target) && e.target !== btn) {
        pop.hidden = true;
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  });

  // Seletor de idioma PT / EN / ES
  function renderLang(lang) {
    const dict = I18N[lang] || I18N.pt;
    document.documentElement.lang = lang === 'en' ? 'en' : lang === 'es' ? 'es' : 'pt-BR';
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (!dict[k]) return;
      if (el.classList.contains('tag')) {
        const span = el.querySelector('span');
        if (span) span.textContent = dict[k];
      } else {
        el.textContent = dict[k];
      }
    });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const k = el.getAttribute('data-i18n-html');
      if (dict[k]) el.innerHTML = dict[k];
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
      if (ativo) {
        b.insertAdjacentHTML(
          'beforeend',
          '<span class="lang-check" data-lang-check aria-hidden="true">✓</span>',
        );
      }
    });
    const toggle = document.querySelector('[data-lang-toggle]');
    if (toggle) {
      toggle.setAttribute('aria-label', `${ROTULOS[lang]}: ${NOMES[lang]}`);
      const flag = toggle.querySelector('[data-lang-flag]');
      if (flag) flag.src = `/img/flags/${BANDEIRAS[lang]}.svg`;
      const code = toggle.querySelector('[data-lang-code]');
      if (code) code.textContent = CODIGOS[lang];
    }
    document.querySelector('[data-lang-menu]')?.setAttribute('aria-label', ROTULOS[lang]);
  }

  const langToggle = document.querySelector('[data-lang-toggle]');
  const langMenu = document.querySelector('[data-lang-menu]');
  const fecharLang = (devolverFoco) => {
    if (langMenu && !langMenu.hidden) {
      langMenu.hidden = true;
      langToggle?.setAttribute('aria-expanded', 'false');
      if (devolverFoco) langToggle?.focus();
    }
  };
  langToggle?.addEventListener('click', (e) => {
    e.stopPropagation();
    const abrir = langMenu.hidden;
    langMenu.hidden = !abrir;
    langToggle.setAttribute('aria-expanded', String(abrir));
  });
  document.addEventListener('click', (ev) => {
    if (!ev.target.closest('.lang-switch')) fecharLang(false);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') fecharLang(true);
  });
  document.querySelectorAll('.lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      fecharLang(false);
      renderLang(btn.dataset.lang);
      const NOMES = { pt: 'Português', en: 'English', es: 'Español' };
      C.toast('Idioma alterado para ' + NOMES[btn.dataset.lang]);
    });
  });

  // Reveal no scroll, só transform/opacity
  const reduzido =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const alvos = document.querySelectorAll('.revela');
  if (reduzido || !('IntersectionObserver' in window)) {
    alvos.forEach((el) => el.classList.add('visivel'));
  } else {
    const io = new IntersectionObserver(
      (entradas) => {
        entradas.forEach((en) => {
          if (en.isIntersecting) en.target.classList.add('visivel');
        });
      },
      { threshold: 0.04, rootMargin: '0px 0px -16px 0px' },
    );
    alvos.forEach((el) => io.observe(el));
  }

  renderLang('pt');
})();
