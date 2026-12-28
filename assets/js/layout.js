import { CONFIG, REPO_URL, ISSUES_URL, docsUrl } from './config.js';
import { icon, iconSprite, openDialog } from './ui.js';
import { initOffline, getSyncState, subscribeSync } from './offline.js';

export function brandMark(extraClass = '') {
  return '<span class="brand-mark ' + extraClass + '" aria-hidden="true">' +
    '<svg viewBox="0 0 44 44" role="presentation">' +
      '<rect width="44" height="44" rx="14" fill="currentColor"></rect>' +
      '<circle cx="22" cy="17" r="5" fill="#F6C86A"></circle>' +
      '<path d="M10.5 26.5c4.3 4.8 8.2 4.5 11.5.6 3.3-3.9 7.1-4.2 11.5.2" fill="none" stroke="#FFFDF8" stroke-width="2.7" stroke-linecap="round"></path>' +
      '<path d="M13.5 32.5c3.2 2.4 6 2.4 8.5.4 2.5-2 5.3-2 8.5.3" fill="none" stroke="#F6C86A" stroke-width="2.3" stroke-linecap="round"></path>' +
    '</svg>' +
  '</span>';
}

function demoStrip() {
  if (!CONFIG.demoMode) return '';
  return [
    '<div class="demo-strip" role="region" aria-label="Aviso de demostración">',
    '  <div class="container demo-strip-inner">',
    '    <span class="demo-strip-label">' + icon('info') + ' Prototipo de demostración</span>',
    '    <span class="demo-strip-text">Las campañas, personas y cifras son ficticias. No se reciben donaciones reales.</span>',
    '    <button class="demo-strip-more" type="button" data-demo-more>Qué significa esto ' + icon('arrow-right') + '</button>',
    '  </div>',
    '</div>'
  ].join('\n');
}

function headerMarkup(active) {
  const link = (href, label, key) => '<a href="' + href + '"' + (active === key ? ' aria-current="page"' : '') + '>' + label + '</a>';
  return [
    '<header class="site-header">',
    '  <div class="container header-inner">',
    '    <a class="brand" href="index.html" aria-label="Cuenta Clara — Inicio">' + brandMark() + '<span class="brand-word">Cuenta <em>Clara</em></span></a>',
    '    <nav class="site-nav" id="site-nav" aria-label="Navegación principal">',
    '      ' + link('index.html', 'Inicio', 'inicio'),
    '      ' + link('transparencia.html', 'Transparencia', 'transparencia'),
    '      ' + link('index.html#campanas', 'Campañas', 'campanas'),
    '      ' + link('index.html#como-funciona', 'Cómo funciona', 'como-funciona'),
    '      <a class="nav-panel-mobile" href="panel.html">Panel de gestión ' + icon('arrow-up-right') + '</a>',
    '    </nav>',
    '    <div class="header-actions">',
    '      <a class="header-panel" href="panel.html">' + icon('layout-dashboard') + '<span>Panel de gestión</span></a>',
    '      <button class="menu-toggle" type="button" aria-controls="site-nav" aria-expanded="false" aria-label="Abrir menú de navegación">' + icon('menu') + '</button>',
    '    </div>',
    '  </div>',
    '</header>'
  ].join('\n');
}

function footerMarkup() {
  return [
    '<footer class="site-footer">',
    '  <div class="container footer-grid">',
    '    <div class="footer-brand">',
    '      <a class="brand brand-light" href="index.html" aria-label="Cuenta Clara — Inicio">' + brandMark() + '<span class="brand-word">Cuenta <em>Clara</em></span></a>',
    '      <p>Una plataforma abierta para que cada aporte solidario tenga nombre, destino y comprobante.</p>',
    '      <span class="footer-tag">' + icon('heart') + ' Hecha para Ecuador</span>',
    '    </div>',
    '    <div class="footer-col">',
    '      <h2>Explora</h2>',
    '      <a href="index.html">Inicio</a>',
    '      <a href="transparencia.html">Libro abierto</a>',
    '      <a href="index.html#campanas">Campañas publicadas</a>',
    '      <a href="index.html#como-funciona">Cómo funciona</a>',
    '    </div>',
    '    <div class="footer-col">',
    '      <h2>El proyecto</h2>',
    '      <a href="' + docsUrl('docs/arquitectura.md') + '" target="_blank" rel="noopener">Arquitectura</a>',
    '      <a href="' + docsUrl('docs/privacidad.md') + '" target="_blank" rel="noopener">Privacidad y consentimiento</a>',
    '      <a href="' + REPO_URL + '" target="_blank" rel="noopener">Código en GitHub ' + icon('arrow-up-right') + '</a>',
    '      <a href="' + ISSUES_URL + '" target="_blank" rel="noopener">Sugerencias y mejoras</a>',
    '    </div>',
    '    <div class="footer-col footer-note">',
    '      <h2>Transparencia también aquí</h2>',
    '      <p>Cuenta Clara es un prototipo técnico de código abierto. Sus datos de ejemplo son ficticios y no representan una campaña real.</p>',
    '      <a class="footer-link-arrow" href="acceso.html">Iniciar sesión en el panel ' + icon('arrow-right') + '</a>',
    '    </div>',
    '  </div>',
    '  <div class="container footer-bottom">',
    '    <span>© <span data-year>2026</span> Cuenta Clara · Prototipo abierto</span>',
    '    <span>Datos ficticios de demostración · Ninguna donación se procesa en este sitio</span>',
    '  </div>',
    '</footer>'
  ].join('\n');
}

export function showDemoInfo() {
  openDialog({
    title: 'Estás explorando un prototipo',
    size: 'sm',
    content: [
      '<div class="info-callout">' + icon('info') + '<p><strong>Cuenta Clara</strong> es una base funcional para que organizaciones y colectivos publiquen sus cuentas de ayuda solidaria.</p></div>',
      '<p>Esta versión publicada usa <strong>datos de ejemplo</strong>. Las campañas, organizaciones, donantes, montos y comprobantes fueron creados para probar la experiencia; no corresponden a recaudaciones reales.</p>',
      '<p>La v0.3 incorpora acceso con cuentas y roles, contacto por WhatsApp, actas PDF y trabajo sin conexión. En esta demo la autenticación, los datos y la cola de sincronización viven solo en este navegador; no uses contraseñas reales.</p>',
      '<p>Para operar con organizaciones reales hace falta conectar un backend de identidad y datos. La documentación explica el estado actual, el flujo de moderación y la ruta de producción.</p>',
      '<div class="dialog-link-row"><a class="btn btn-secondary btn-sm" href="transparencia.html">Ver libro de ejemplo ' + icon('arrow-right') + '</a><a class="btn btn-quiet btn-sm" href="' + docsUrl('docs/arquitectura.md') + '" target="_blank" rel="noopener">Leer arquitectura ' + icon('external-link') + '</a></div>'
    ].join('\n'),
    footer: '<button type="button" class="btn btn-primary" data-dialog-close>Entendido</button>'
  });
}

export function mountPublicChrome({ active = '' } = {}) {
  document.documentElement.classList.add('js');
  const sprite = document.createElement('div');
  sprite.innerHTML = iconSprite();
  document.body.prepend(sprite.firstElementChild);
  const demoRoot = document.getElementById('demo-banner-root');
  if (demoRoot) demoRoot.innerHTML = demoStrip();
  const offlineRoot = document.createElement('div');
  offlineRoot.id = 'connectivity-root';
  offlineRoot.hidden = true;
  offlineRoot.innerHTML = '<div class="connectivity-strip" role="status" aria-live="polite">' + icon('wifi-off') + '<span>Sin conexión. Estás viendo la última copia guardada en este dispositivo; los datos pueden no estar actualizados. Los registros que hagas desde el panel se sincronizarán al volver la señal.</span></div>';
  if (demoRoot) demoRoot.insertAdjacentElement('afterend', offlineRoot); else document.body.prepend(offlineRoot);
  const updateConnectivity = (sync) => { offlineRoot.hidden = Boolean(sync && sync.online); };
  updateConnectivity(getSyncState());
  subscribeSync(updateConnectivity);
  initOffline();
  const headerRoot = document.getElementById('site-header');
  if (headerRoot) headerRoot.outerHTML = headerMarkup(active);
  const footerRoot = document.getElementById('site-footer');
  if (footerRoot) footerRoot.outerHTML = footerMarkup();
  const year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  const toggle = document.querySelector('.menu-toggle');
  const nav = document.getElementById('site-nav');
  if (toggle && nav) {
    const closeMenu = () => {
      toggle.setAttribute('aria-expanded', 'false');
      nav.classList.remove('is-open');
      document.body.classList.remove('nav-open');
    };
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('is-open', !open);
      document.body.classList.toggle('nav-open', !open);
    });
    nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
    document.addEventListener('click', (event) => {
      if (!nav.classList.contains('is-open')) return;
      if (!nav.contains(event.target) && !toggle.contains(event.target)) closeMenu();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        closeMenu();
        toggle.focus();
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 960) closeMenu();
    });
  }
  document.querySelectorAll('[data-demo-more]').forEach((button) => button.addEventListener('click', showDemoInfo));
  const header = document.querySelector('.site-header');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }
}

export function setPageMeta(title, description) {
  document.title = title ? title + ' · Cuenta Clara' : 'Cuenta Clara · La ayuda se ve';
  const meta = document.querySelector('meta[name="description"]');
  if (meta && description) meta.setAttribute('content', description);
}
