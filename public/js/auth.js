(function () {
  const C = window.Cofre;
  if (!C) return;
  const page = document.body.dataset.page;

  if (page === 'login') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('denied') === '1') C.toast('Acesso negado pelo usuário', 'error');
    if (params.get('error') === 'token') C.toast('Link mágico inválido ou expirado', 'error');
    const nextUrl = params.get('next') || '/painel';

    const stepCreds = document.getElementById('step-credentials');
    const stepMagic = document.getElementById('step-magic-sent');
    const stepMfa = document.getElementById('step-mfa');
    const emailEl = document.getElementById('login-email');
    const passEl = document.getElementById('login-password');
    const passGroup = document.getElementById('password-group');
    const submitBtn = document.getElementById('btn-submit-login');
    const toggleBtn = document.getElementById('btn-toggle-magic');
    let magicMode = false;

    toggleBtn.addEventListener('click', () => {
      magicMode = !magicMode;
      passGroup.classList.toggle('hidden', magicMode);
      submitBtn.textContent = magicMode ? 'Enviar link mágico' : 'Continuar';
      toggleBtn.textContent = magicMode ? 'Voltar para e-mail e senha' : 'Entrar com link mágico';
      C.setFieldError(passEl, '');
    });

    document.getElementById('form-login').addEventListener('submit', async (e) => {
      e.preventDefault();
      C.setFieldError(emailEl, ''); C.setFieldError(passEl, '');
      const email = emailEl.value.trim();
      if (!email) { C.setFieldError(emailEl, 'Informe seu e-mail.'); return; }

      if (magicMode) {
        const res = await C.api('/api/auth/magic-link', { method: 'POST', body: JSON.stringify({ email }) });
        if (!res.ok) { C.setFieldError(emailEl, res.data.error); return; }
        document.getElementById('magic-sent-desc').textContent = `Link de uso único gerado para ${email} (válido por 15 minutos).`;
        if (res.data.demoLink) {
          document.getElementById('magic-demo-box').classList.remove('hidden');
          const linkBtn = document.getElementById('btn-open-magic');
          linkBtn.href = res.data.demoLink;
          linkBtn.classList.remove('hidden');
        }
        stepCreds.classList.add('hidden'); stepMagic.classList.remove('hidden');
        return;
      }

      const res = await C.api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password: passEl.value }) });
      if (!res.ok) {
        C.setFieldError(res.data.field === 'email' ? emailEl : passEl, res.data.error);
        return;
      }
      if (res.data.requiresMfa) {
        document.getElementById('mfa-email-label').textContent = res.data.email;
        stepCreds.classList.add('hidden'); stepMfa.classList.remove('hidden');
        document.getElementById('mfa-code').focus();
      } else {
        window.location.href = nextUrl;
      }
    });

    document.getElementById('btn-back-login').addEventListener('click', () => { stepMagic.classList.add('hidden'); stepCreds.classList.remove('hidden'); });
    document.getElementById('btn-mfa-back').addEventListener('click', () => { stepMfa.classList.add('hidden'); stepCreds.classList.remove('hidden'); });

    document.getElementById('form-mfa').addEventListener('submit', async (e) => {
      e.preventDefault();
      const codeEl = document.getElementById('mfa-code');
      const res = await C.api('/api/auth/mfa/verify', { method: 'POST', body: JSON.stringify({ code: codeEl.value }) });
      if (!res.ok) { C.setFieldError(codeEl, res.data.error); return; }
      C.setFieldError(codeEl, '');
      window.location.href = nextUrl;
    });

    const passkeyBtn = document.getElementById('btn-passkey-login');
    if (passkeyBtn) {
      passkeyBtn.addEventListener('click', async () => {
        if (!window.PublicKeyCredential || !navigator.credentials) {
          C.toast('WebAuthn não suportado neste navegador.', 'error');
          return;
        }
        try {
          const optRes = await C.api('/api/auth/passkey/options', {
            method: 'POST',
            body: JSON.stringify({ email: emailEl.value.trim() }),
          });
          if (!optRes.ok) { C.toast(optRes.data.error, 'error'); return; }
          const opts = optRes.data.options;
          const publicKey = {
            ...opts,
            challenge: C.b64uToBuf(opts.challenge),
            allowCredentials: (opts.allowCredentials || []).map((item) => ({
              ...item,
              id: C.b64uToBuf(item.id),
            })),
          };
          const cred = await navigator.credentials.get({ publicKey });
          if (!cred) { C.toast('Autenticação com passkey cancelada.', 'error'); return; }
          const payload = {
            id: cred.id,
            rawId: C.bufToB64u(cred.rawId),
            type: cred.type,
            response: {
              clientDataJSON: C.bufToB64u(cred.response.clientDataJSON),
              authenticatorData: C.bufToB64u(cred.response.authenticatorData),
              signature: C.bufToB64u(cred.response.signature),
              userHandle: cred.response.userHandle ? C.bufToB64u(cred.response.userHandle) : undefined,
            },
            clientExtensionResults: cred.getClientExtensionResults ? cred.getClientExtensionResults() : {},
          };
          const verRes = await C.api('/api/auth/passkey/verify', {
            method: 'POST',
            body: JSON.stringify({ challenge: opts.challenge, response: payload }),
          });
          if (!verRes.ok) { C.toast(verRes.data.error, 'error'); return; }
          window.location.href = nextUrl;
        } catch (err) {
          C.toast(err && err.name === 'NotAllowedError' ? 'Passkey cancelada ou sem credencial registrada.' : 'Não foi possível autenticar com passkey.', 'error');
        }
      });
    }
  }

  if (page === 'cadastro') {
    const passEl = document.getElementById('su-pass');
    const [s1, s2, s3] = ['str-1', 'str-2', 'str-3'].map((id) => document.getElementById(id));
    const sLbl = document.getElementById('str-label');
    passEl.addEventListener('input', () => {
      const v = passEl.value;
      [s1, s2, s3].forEach((s) => (s.className = 'strength-seg'));
      if (!v) { sLbl.textContent = 'Força da senha: digite para avaliar'; return; }
      let pts = 0;
      if (v.length >= 8) pts++;
      if (/[A-Z]/.test(v) && /[a-z]/.test(v)) pts++;
      if (/\d/.test(v) || /[^A-Za-z0-9]/.test(v)) pts++;
      if (v.length >= 12) pts++;
      if (pts <= 1) { s1.classList.add('weak'); sLbl.textContent = 'Força da senha: fraca'; }
      else if (pts === 2) { s1.classList.add('good'); s2.classList.add('good'); sLbl.textContent = 'Força da senha: boa'; }
      else { s1.classList.add('strong'); s2.classList.add('strong'); s3.classList.add('strong'); sLbl.textContent = 'Força da senha: forte'; }
    });

    const stepAcc = document.getElementById('step-account');
    const stepOrg = document.getElementById('step-org');
    document.getElementById('form-signup').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('su-name'); const email = document.getElementById('su-email');
      const pass2 = document.getElementById('su-pass2'); const terms = document.getElementById('su-terms');
      const tErr = document.getElementById('err-su-terms');
      let ok = true;
      if (name.value.trim().length < 2) { C.setFieldError(name, 'Informe seu nome completo.'); ok = false; } else C.setFieldError(name, '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) { C.setFieldError(email, 'Digite um e-mail válido.'); ok = false; } else C.setFieldError(email, '');
      if (passEl.value.length < 8) { C.setFieldError(passEl, 'Use no mínimo 8 caracteres.'); ok = false; } else C.setFieldError(passEl, '');
      if (pass2.value !== passEl.value) { C.setFieldError(pass2, 'As senhas não conferem.'); ok = false; } else C.setFieldError(pass2, '');
      if (!terms.checked) { tErr.textContent = 'Aceite os termos para continuar.'; tErr.setAttribute('role', 'alert'); ok = false; } else { tErr.textContent = ''; }
      if (!ok) return;
      stepAcc.classList.add('hidden'); stepOrg.classList.remove('hidden');
      document.getElementById('org-name').focus();
    });

    const orgName = document.getElementById('org-name');
    const orgSlug = document.getElementById('org-slug');
    let slugTouched = false;
    orgSlug.addEventListener('input', () => { slugTouched = true; });
    orgName.addEventListener('input', () => { if (!slugTouched) orgSlug.value = C.norm(orgName.value).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); });
    document.getElementById('btn-back-account').addEventListener('click', () => { stepOrg.classList.add('hidden'); stepAcc.classList.remove('hidden'); });

    document.getElementById('form-org').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await C.api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('su-name').value.trim(),
          email: document.getElementById('su-email').value.trim(),
          password: passEl.value,
          orgName: orgName.value.trim(),
          orgSlug: orgSlug.value.trim(),
        }),
      });
      if (!res.ok) {
        if (res.data.field === 'email') { stepOrg.classList.add('hidden'); stepAcc.classList.remove('hidden'); C.setFieldError(document.getElementById('su-email'), res.data.error); }
        else C.setFieldError(res.data.field === 'orgSlug' ? orgSlug : orgName, res.data.error);
        return;
      }
      C.unlockAndGo(res.data.redirectTo || '/painel', 'Organização pronta', 'Abrindo seu cofre...');
    });
  }

  if (page === 'recuperacao') {
    const [s1, s2, s3, s4] = [1, 2, 3, 4].map((n) => document.getElementById('rec-step-' + n));
    const passForm = document.getElementById('form-rec-pass');
    let activeToken = passForm.dataset.token || '';

    document.getElementById('form-rec-email').addEventListener('submit', async (e) => {
      e.preventDefault();
      const emailEl = document.getElementById('rec-email');
      const res = await C.api('/api/auth/recovery/request', { method: 'POST', body: JSON.stringify({ email: emailEl.value.trim() }) });
      if (!res.ok) { C.setFieldError(emailEl, res.data.error); return; }
      C.setFieldError(emailEl, '');
      document.getElementById('rec-sent-text').textContent = `Solicitação registrada para ${emailEl.value.trim()} (válida por 30 minutos).`;
      if (res.data.demoToken) {
        activeToken = res.data.demoToken;
        document.getElementById('rec-demo-hint').classList.remove('hidden');
        document.getElementById('btn-open-rec-link').classList.remove('hidden');
      }
      s1.classList.add('hidden'); s2.classList.remove('hidden');
    });

    document.getElementById('btn-rec-back').addEventListener('click', () => { s2.classList.add('hidden'); s1.classList.remove('hidden'); });
    document.getElementById('btn-open-rec-link').addEventListener('click', () => { s2.classList.add('hidden'); s3.classList.remove('hidden'); document.getElementById('rec-pass').focus(); });

    passForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const p1 = document.getElementById('rec-pass'); const p2 = document.getElementById('rec-pass2');
      if (p1.value.length < 8) { C.setFieldError(p1, 'Use pelo menos 8 caracteres.'); return; }
      if (p2.value !== p1.value) { C.setFieldError(p2, 'As senhas não conferem.'); return; }
      const res = await C.api('/api/auth/recovery/confirm', { method: 'POST', body: JSON.stringify({ token: activeToken, password: p1.value }) });
      if (!res.ok) { C.setFieldError(p1, res.data.error); return; }
      s3.classList.add('hidden'); s4.classList.remove('hidden');
    });
  }

  if (page === 'consentimento') {
    const card = document.getElementById('consent-card');
    const allowBtn = document.getElementById('btn-allow');
    const denyBtn = document.getElementById('btn-deny');
    if (allowBtn) {
      allowBtn.addEventListener('click', async () => {
        const res = await C.api('/api/oidc/consent', {
          method: 'POST',
          body: JSON.stringify({
            clientId: card.dataset.clientId, redirectUri: card.dataset.redirectUri,
            scope: card.dataset.scope, state: card.dataset.state, nonce: card.dataset.nonce, decision: 'allow',
          }),
        });
        if (!res.ok) { C.toast(res.data.error, 'error'); return; }
        card.classList.add('hidden');
        document.getElementById('consent-done').classList.remove('hidden');
        document.getElementById('done-title').textContent = 'Você entrou no ' + res.data.appName;
        document.getElementById('done-code').textContent = res.data.code;
        document.getElementById('done-uri').textContent = res.data.redirectUri;
        let sec = 3;
        const cdEl = document.getElementById('done-countdown');
        cdEl.textContent = `Código emitido — pronto para retornar ao ${res.data.appName} (${sec}s)`;
        const timer = setInterval(() => {
          sec -= 1;
          if (sec > 0) cdEl.textContent = `Código emitido — pronto para retornar ao ${res.data.appName} (${sec}s)`;
          else { clearInterval(timer); cdEl.textContent = 'Código OIDC pronto para troca em POST /token.'; }
        }, 1000);
      });
    }
    if (denyBtn) {
      denyBtn.addEventListener('click', async () => {
        await C.api('/api/oidc/consent', { method: 'POST', body: JSON.stringify({ clientId: card.dataset.clientId, decision: 'deny' }) });
        window.location.href = '/login?denied=1';
      });
    }
  }

  if (page === 'convite') {
    const form = document.getElementById('form-accept-invite');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const passEl = document.getElementById('inv-acc-pass');
        const res = await C.api('/api/invites/accept', {
          method: 'POST',
          body: JSON.stringify({ token: form.dataset.token, name: document.getElementById('inv-acc-name').value.trim(), password: passEl.value }),
        });
        if (!res.ok) { C.setFieldError(passEl, res.data.error); return; }
        C.unlockAndGo(res.data.redirectTo || '/painel', 'Convite aceito', 'Abrindo organização...');
      });
    }
  }
})();
