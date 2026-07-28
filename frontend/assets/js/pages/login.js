// Login screen: branded glassmorphism hero + local and Google authentication,
// dark mode, remember-me, password visibility toggle and forgot-password.
import { api, setToken, setStoredUser } from '../api.js';
import { h, toast, openModal, icons } from '../ui.js';

const REMEMBER_KEY = 'erp_remember_user';
const THEME_KEY = 'erp_theme';

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
}

export async function renderLogin(root, onSuccess) {
  root.className = '';
  root.setAttribute('data-view', 'login');

  let googleClientId = '';
  let googleEnabled = false;
  try {
    const cfg = await api.get('/auth/config');
    googleClientId = (cfg.data && cfg.data.googleClientId) || '';
    googleEnabled = Boolean(cfg.data && cfg.data.googleEnabled);
  } catch (_) { /* offline: local login still works once server is up */ }

  const remembered = localStorage.getItem(REMEMBER_KEY) || '';

  // ---- Left hero ----
  const hero = h('div', { class: 'login-hero' }, [
    h('div', { class: 'brand-lg' }, [
      h('span', { class: 'logo-badge', style: 'width:52px;height:52px;overflow:hidden;padding:0' }, [
        h('img', { src: '/public/assets/logo-login.jpg', alt: 'CUTM', style: 'width:100%;height:100%;object-fit:cover;border-radius:11px' }),
      ]),
      'Centurion University',
    ]),
    h('h1', {}, 'Transport Management System'),
    h('p', {}, 'Plan routes, manage the fleet, track compliance and monitor transport operations across the Visakhapatnam & Vizianagaram campuses — all in one ERP.'),
    h('div', { class: 'feature-list' }, [
      ['bus', 'Live fleet, driver & route management'],
      ['shield-check', 'Insurance, pollution, fitness & permit alerts'],
      ['bar-chart-3', 'Dashboards, analytics & exportable reports'],
      ['wallet', 'Transport fees, attendance & expense tracking'],
    ].map(([ic, txt]) => h('div', {}, [h('i', { 'data-lucide': ic }), txt]))),
  ]);

  // ---- Right panel ----
  const errorBox = h('div', { class: 'login-error' });
  const username = h('input', { type: 'text', id: 'login-user', placeholder: 'admin', value: remembered, autocomplete: 'username' });
  const password = h('input', { type: 'password', id: 'login-pass', placeholder: '••••••••', autocomplete: 'current-password', style: 'padding-right:42px' });
  const toggleBtn = h('button', { type: 'button', class: 'link-btn', title: 'Show/hide password', style: 'position:absolute;right:12px;top:50%;transform:translateY(-50%);display:grid;place-items:center' }, [h('i', { 'data-lucide': 'eye' })]);
  toggleBtn.addEventListener('click', () => {
    password.type = password.type === 'password' ? 'text' : 'password';
    toggleBtn.innerHTML = '';
    toggleBtn.appendChild(h('i', { 'data-lucide': password.type === 'password' ? 'eye' : 'eye-off' }));
    icons();
  });

  const remember = h('input', { type: 'checkbox', id: 'remember', style: 'width:auto', checked: remembered ? 'checked' : null });
  const submitBtn = h('button', { class: 'btn btn-primary btn-block', type: 'submit' }, [h('i', { 'data-lucide': 'log-in' }), 'Sign In']);

  function showError(msg) { errorBox.textContent = msg; errorBox.classList.add('show'); }
  function clearError() { errorBox.classList.remove('show'); }

  async function doLogin(e) {
    if (e) e.preventDefault();
    clearError();
    const u = username.value.trim();
    const p = password.value;
    if (!u || !p) { showError('Please enter your username and password.'); return; }
    submitBtn.disabled = true;
    try {
      const res = await api.post('/auth/login', { username: u, password: p });
      setToken(res.data.token);
      setStoredUser(res.data.user);
      if (remember.checked) localStorage.setItem(REMEMBER_KEY, u);
      else localStorage.removeItem(REMEMBER_KEY);
      toast('success', `Welcome, ${res.data.user.name.split(' ')[0]}`);
      onSuccess(res.data.user);
    } catch (err) {
      submitBtn.disabled = false;
      showError((err.data && err.data.error) || 'Sign in failed. Please try again.');
    }
  }

  const form = h('form', { onSubmit: doLogin }, [
    h('div', { class: 'field' }, [h('label', { for: 'login-user' }, 'Username or Email'), username]),
    h('div', { class: 'field' }, [
      h('label', { for: 'login-pass' }, 'Password'),
      h('div', { style: 'position:relative' }, [password, toggleBtn]),
    ]),
    h('div', { class: 'flex items-center', style: 'justify-content:space-between;margin-bottom:16px' }, [
      h('label', { for: 'remember', class: 'flex items-center gap-8', style: 'margin:0;font-weight:500;cursor:pointer' }, [remember, 'Remember me']),
      h('button', { type: 'button', class: 'link-btn', onClick: forgotPassword }, 'Forgot password?'),
    ]),
    submitBtn,
  ]);

  // Google sign-in area
  const googleHost = h('div', { style: 'display:flex;justify-content:center' });
  const googleWrap = h('div', {}, [
    h('div', { class: 'divider' }, 'or continue with'),
    googleHost,
  ]);
  if (!googleClientId || !googleEnabled) googleWrap.style.display = 'none';

  const themeBtn = h('button', { type: 'button', class: 'icon-btn', title: 'Toggle theme', style: 'position:absolute;top:20px;right:20px' }, [h('i', { 'data-lucide': 'moon' })]);
  themeBtn.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    setTheme(next);
    themeBtn.innerHTML = '';
    themeBtn.appendChild(h('i', { 'data-lucide': next === 'dark' ? 'sun' : 'moon' }));
    icons();
  });

  const card = h('div', { class: 'login-card' }, [
    h('h2', {}, 'Sign in to your account'),
    h('div', { class: 'sub' }, 'Enter your credentials to access the Transport ERP.'),
    errorBox,
    form,
    googleWrap,
    h('div', { class: 'demo-hint' }, [
      h('strong', {}, 'Demo logins '),
      h('div', { style: 'margin-top:6px;line-height:1.9' }, [
        h('div', {}, [h('code', {}, 'admin'), ' / ', h('code', {}, 'Admin@123'), ' — Super Admin']),
        h('div', {}, [h('code', {}, 'transport'), ' / ', h('code', {}, 'Transport@123'), ' — Transport Manager']),
        h('div', {}, [h('code', {}, 'faculty'), ' · ', h('code', {}, 'driver'), ' · ', h('code', {}, 'student'), ' (Role@123)']),
      ]),
    ]),
  ]);

  const panel = h('div', { class: 'login-panel', style: 'position:relative' }, [themeBtn, card]);

  root.innerHTML = '';
  root.appendChild(h('div', { class: 'login-wrap' }, [hero, panel]));
  icons();
  username.focus();

  // ---- Google Identity Services ----
  if (googleClientId && googleEnabled) initGoogle(googleClientId, googleHost, onSuccess, showError);

  function forgotPassword() {
    const input = h('input', { type: 'text', placeholder: 'Your username or email', value: username.value });
    const sendBtn = h('button', { class: 'btn btn-primary' }, 'Send');
    const cancel = h('button', { class: 'btn btn-ghost' }, 'Cancel');
    const { close } = openModal({
      title: 'Reset password',
      size: 'modal-sm',
      body: h('div', {}, [h('p', { class: 'muted', style: 'margin-top:0' }, 'Enter your account to receive reset guidance.'), h('div', { class: 'field' }, [input])]),
      footer: [cancel, sendBtn],
    });
    cancel.addEventListener('click', close);
    sendBtn.addEventListener('click', async () => {
      try {
        const res = await api.post('/auth/forgot-password', { username: input.value.trim() });
        close();
        toast('info', 'Password reset', (res.data && res.data.message) || 'Contact your administrator.');
      } catch (e) {
        toast('error', 'Request failed', e.message);
      }
    });
  }
}

function initGoogle(clientId, host, onSuccess, showError) {
  let tries = 0;
  const timer = setInterval(() => {
    tries += 1;
    if (window.google && window.google.accounts && window.google.accounts.id) {
      clearInterval(timer);
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (resp) => {
          try {
            const res = await api.post('/auth/google', { credential: resp.credential });
            setToken(res.data.token);
            setStoredUser(res.data.user);
            toast('success', `Welcome, ${res.data.user.name.split(' ')[0]}`);
            onSuccess(res.data.user);
          } catch (e) {
            showError((e.data && e.data.error) || 'Google sign-in failed.');
          }
        },
      });
      window.google.accounts.id.renderButton(host, { theme: 'outline', size: 'large', width: 320, text: 'signin_with' });
    } else if (tries > 25) {
      clearInterval(timer);
    }
  }, 200);
}
