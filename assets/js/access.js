import { mountPublicChrome, setPageMeta } from './layout.js';
import { icon, escapeHtml, toast } from './ui.js';
import { initAuth, getCurrentUser, login, DEMO_ACCOUNTS, ROLE_META } from './auth.js';

mountPublicChrome({ active: '' });
setPageMeta('Acceso al panel', 'Inicia sesión en el panel de gestión de Cuenta Clara para administrar campañas, donaciones, entregas y moderación.');

const nextParam = new URLSearchParams(window.location.search).get('next');
function safeNext() {
  if (nextParam) {
    try {
      const target = new URL(nextParam, window.location.href);
      if (target.origin === window.location.origin) return target.pathname + target.search + target.hash;
    } catch { /* destino inválido */ }
  }
  return 'panel.html#resumen';
}
const next = safeNext();

function notice(message, tone = 'info') {
  const root = document.getElementById('access-notice');
  if (!root) return;
  root.innerHTML = message ? '<div class="access-notice access-notice-' + tone + '">' + icon(tone === 'error' ? 'alert' : 'info') + '<span>' + escapeHtml(message) + '</span></div>' : '';
}

function showError(message) {
  const box = document.getElementById('login-error');
  if (!box) return;
  box.textContent = message || '';
  box.hidden = !message;
}

function setBusy(busy) {
  const form = document.getElementById('login-form');
  if (!form) return;
  form.querySelectorAll('input, button').forEach((control) => { control.disabled = busy; });
  const submit = document.getElementById('login-submit');
  const label = document.getElementById('login-submit-label');
  if (submit) submit.setAttribute('aria-busy', busy ? 'true' : 'false');
  if (label) label.textContent = busy ? 'Verificando…' : 'Entrar al panel';
}

function renderDemoAccounts() {
  const root = document.getElementById('demo-account-list');
  if (!root) return;
  const roleIcon = { admin: 'shield-check', moderator: 'clipboard-check', editor: 'pencil' };
  root.innerHTML = DEMO_ACCOUNTS.map((account) => [
    '<button type="button" class="demo-account" data-demo-email="' + escapeHtml(account.email) + '">',
    '  <span class="demo-account-icon">' + icon(roleIcon[account.role] || 'users') + '</span>',
    '  <span class="demo-account-copy"><strong>' + escapeHtml(account.label) + '</strong><small>' + escapeHtml(ROLE_META[account.role]?.short || account.role) + ' · ' + escapeHtml(account.hint) + '</small></span>',
    '  <span class="demo-account-arrow">' + icon('arrow-right') + '</span>',
    '</button>'
  ].join('\n')).join('\n');
}

async function attemptLogin(email, password) {
  showError('');
  setBusy(true);
  try {
    await login(email, password);
    window.location.replace(next);
  } catch (error) {
    showError(error.message || 'No se pudo iniciar sesión.');
    setBusy(false);
    const emailInput = document.getElementById('login-email');
    if (emailInput) emailInput.focus();
  }
}

function wireLogin() {
  const form = document.getElementById('login-form');
  const emailInput = document.getElementById('login-email');
  const passwordInput = document.getElementById('login-password');
  const toggle = document.getElementById('toggle-password');
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || !password) { showError('Escribe tu correo y tu contraseña.'); return; }
    attemptLogin(email, password);
  });
  toggle?.addEventListener('click', () => {
    const showing = passwordInput.type === 'text';
    passwordInput.type = showing ? 'password' : 'text';
    toggle.textContent = showing ? 'Mostrar' : 'Ocultar';
    toggle.setAttribute('aria-label', showing ? 'Mostrar contraseña' : 'Ocultar contraseña');
    passwordInput.focus();
  });
  document.getElementById('demo-account-list')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-demo-email]');
    if (!button) return;
    const account = DEMO_ACCOUNTS.find((entry) => entry.email === button.dataset.demoEmail);
    if (!account) return;
    emailInput.value = account.email;
    passwordInput.value = account.password;
    attemptLogin(account.email, account.password);
  });
}

async function boot() {
  renderDemoAccounts();
  wireLogin();
  const query = new URLSearchParams(window.location.search);
  if (query.get('reset') === '1') notice('Los datos de demostración se restablecieron. Vuelve a iniciar sesión con una cuenta de ejemplo.', 'success');
  else if (query.get('logout') === '1') notice('Cerraste sesión correctamente.', 'success');
  await initAuth();
  if (getCurrentUser()) {
    window.location.replace(next);
    return;
  }
  document.getElementById('login-submit').disabled = false;
  if (emailInputAvailable()) document.getElementById('login-email').focus();
}

function emailInputAvailable() { return Boolean(document.getElementById('login-email')); }

boot().catch((error) => {
  console.error(error);
  notice(error.message || 'No se pudo preparar el acceso. Recarga la página.', 'error');
  const submit = document.getElementById('login-submit');
  if (submit) submit.disabled = true;
});
