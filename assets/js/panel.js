import { CONFIG, REPO_URL, ISSUES_URL, docsUrl } from './config.js';
import { brandMark } from './layout.js';
import { icon, iconSprite, escapeHtml, openDialog, confirmDialog, toast, downloadFile, copyText } from './ui.js';
import {
  initStore, getState, getStatus, subscribe, addMoneyDonation, addInKindDonation, addMoneyDelivery,
  addInKindDelivery, verifyRecord, resetDemo, exportBackup, importBackup, todayISO, refreshLive
} from './store.js';
import {
  overallStats, campaignStats, movements, donorWall, inventoryForCampaign, pendingItems, formatUSD,
  formatNumber, formatPercent, formatDate, relativeDay, getCampaign, organizationForCampaign,
  donorDisplayName, summarizeItems, initialsFor, toneFor, isVerified, byDateDesc, itemMeta
} from './data.js';
import { buildIssueDraft } from './github.js';

const appRoot = document.getElementById('admin-app');
const ITEM_UNITS = ['unidades', 'botellas', 'kits', 'kg', 'litros', 'paquetes', 'sobres', 'raciones', 'cajas'];
const ROUTES = [
  { id: 'resumen', label: 'Resumen', icon: 'layout-dashboard', kicker: 'Vista general', title: 'Resumen' },
  { id: 'donaciones', label: 'Donaciones', icon: 'heart', kicker: 'Ingresos', title: 'Donaciones' },
  { id: 'entregas', label: 'Entregas', icon: 'boxes', kicker: 'Salidas', title: 'Entregas' },
  { id: 'inventario', label: 'Inventario', icon: 'package', kicker: 'Existencias', title: 'Inventario' },
  { id: 'campanas', label: 'Campañas', icon: 'clipboard-check', kicker: 'Campañas', title: 'Campañas' },
  { id: 'ajustes', label: 'Ajustes', icon: 'settings', kicker: 'Configuración', title: 'Ajustes' }
];
const ROUTE_META = Object.fromEntries(ROUTES.map((route) => [route.id, route]));

let state = null;
let status = {};
let donationTab = 'money';
let deliveryTab = 'all';
let donationQuery = '';
let donationCampaign = '';
let deliveryQuery = '';
let deliveryCampaign = '';
let donationLimit = 10;
let deliveryLimit = 10;
let sidebarOpen = false;

function esc(value) { return escapeHtml(value); }

function initShell() {
  if (!document.querySelector('.icon-sprite')) document.body.insertAdjacentHTML('afterbegin', iconSprite());
  const modePill = CONFIG.demoMode ? 'Entorno de demostración' : 'Lectura desde GitHub';
  const modeTitle = CONFIG.demoMode ? 'Datos de ejemplo' : 'Libro conectado';
  const modeText = CONFIG.demoMode
    ? 'Los cambios viven solo en este navegador. No se envían a ningún servidor.'
    : 'Los registros verificados se leen del repositorio público de GitHub.';
  appRoot.innerHTML = [
    '<div class="admin-shell">',
    '  <aside class="admin-sidebar" id="admin-sidebar" aria-label="Navegación del panel">',
    '    <div class="admin-sidebar-head">',
    '      <a class="admin-brand" href="index.html" aria-label="Cuenta Clara — inicio">' + brandMark() + '<span class="admin-brand-word">Cuenta <em>Clara</em></span></a>',
    '      <button type="button" class="admin-sidebar-close" data-action="close-menu" aria-label="Cerrar menú">' + icon('x') + '</button>',
    '    </div>',
    '    <p class="admin-nav-label">Espacio de trabajo</p>',
    '    <nav class="admin-nav" aria-label="Secciones del panel">',
    ROUTES.map((route) => '<a class="admin-nav-link" href="#' + route.id + '" data-nav="' + route.id + '">' + icon(route.icon) + '<span>' + route.label + '</span><span class="admin-nav-badge" data-badge="' + route.id + '" hidden></span></a>').join('\n'),
    '    </nav>',
    '    <p class="admin-nav-label admin-nav-label-secondary">Portal público</p>',
    '    <nav class="admin-nav admin-nav-secondary" aria-label="Enlaces al sitio público">',
    '      <a class="admin-nav-link" href="transparencia.html" target="_blank" rel="noopener">' + icon('file-text') + '<span>Libro abierto</span>' + icon('arrow-up-right', 'admin-nav-external') + '</a>',
    '      <a class="admin-nav-link" href="index.html" target="_blank" rel="noopener">' + icon('arrow-up-right') + '<span>Sitio de campañas</span></a>',
    '    </nav>',
    '    <div class="admin-sidebar-bottom">',
    '      <div class="admin-mode-card"><span class="admin-mode-icon">' + icon(CONFIG.demoMode ? 'info' : 'shield-check') + '</span><span class="admin-mode-label">' + modePill + '</span><strong>' + modeTitle + '</strong><p>' + modeText + '</p><a href="transparencia.html">Ver portal público ' + icon('arrow-right') + '</a></div>',
    '      <div class="admin-user"><span class="avatar tone-2" aria-hidden="true">EC</span><div><strong>Equipo de campaña</strong><small>' + (CONFIG.demoMode ? 'Sesión local · demo' : 'Mantenedores de GitHub') + '</small></div></div>',
    '    </div>',
    '  </aside>',
    '  <div class="admin-scrim" id="admin-scrim" aria-hidden="true"></div>',
    '  <div class="admin-main">',
    '    <header class="admin-topbar">',
    '      <button type="button" class="admin-menu-btn" data-action="toggle-menu" aria-controls="admin-sidebar" aria-expanded="false" aria-label="Abrir menú de navegación">' + icon('menu') + '</button>',
    '      <div class="admin-topbar-copy"><span class="admin-top-kicker" id="admin-top-kicker">Vista general</span><h1 id="admin-top-title">Resumen</h1></div>',
    '      <div class="admin-topbar-right"><span class="admin-source-pill" id="admin-source-pill"><span class="live-dot" aria-hidden="true"></span>' + (CONFIG.demoMode ? 'Modo demo · local' : 'GitHub · verificado') + '</span><a class="admin-topbar-link" href="transparencia.html" target="_blank" rel="noopener"><span>Ver libro público</span>' + icon('arrow-up-right') + '</a></div>',
    '    </header>',
    '    <main class="admin-content" id="admin-view" tabindex="-1"></main>',
    '  </div>',
    '</div>',
    '<div class="admin-bottom-nav" aria-label="Navegación rápida">',
    ROUTES.slice(0, 5).map((route) => '<a href="#' + route.id + '" data-bottom-nav="' + route.id + '">' + icon(route.icon) + '<span>' + route.label + '</span></a>').join(''),
    '</div>'
  ].join('\n');
}

function setText(selector, value) {
  document.querySelectorAll(selector).forEach((node) => { node.textContent = value; });
}

function getRouteFromHash() {
  const id = window.location.hash.replace('#', '');
  return ROUTE_META[id] ? id : 'resumen';
}

function updateNavigation() {
  const route = getRouteFromHash();
  document.querySelectorAll('[data-nav]').forEach((link) => {
    const active = link.dataset.nav === route;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });
  document.querySelectorAll('[data-bottom-nav]').forEach((link) => {
    const active = link.dataset.bottomNav === route;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });
  const meta = ROUTE_META[route] || ROUTE_META.resumen;
  setText('#admin-top-kicker', meta.kicker);
  setText('#admin-top-title', meta.title);
}

function updateSidebar() {
  if (!state) return;
  const pending = pendingItems(state);
  const counts = {
    donaciones: pending.filter((item) => item.type === 'money-in' || item.type === 'kind-in').length,
    entregas: pending.filter((item) => item.type === 'money-out' || item.type === 'kind-out').length
  };
  document.querySelectorAll('[data-badge]').forEach((badge) => {
    const count = counts[badge.dataset.badge] || 0;
    badge.textContent = count > 0 ? String(count) : '';
    badge.hidden = count <= 0;
  });
}

function renderRoute(options = {}) {
  if (!state) return;
  const route = getRouteFromHash();
  updateNavigation();
  const view = document.getElementById('admin-view');
  if (!view) return;
  const renderers = {
    resumen: renderDashboard,
    donaciones: renderDonationsView,
    entregas: renderDeliveriesView,
    inventario: renderInventoryView,
    campanas: renderCampaignsView,
    ajustes: renderSettingsView
  };
  view.innerHTML = (renderers[route] || renderDashboard)(state);
  updateSidebar();
  if (options.scroll) window.scrollTo(0, 0);
}

function pageIntro(kicker, titleHtml, lead, actionsHtml = '') {
  return [
    '<div class="admin-page-intro">',
    '  <div><span class="admin-kicker">' + esc(kicker) + '</span><h2>' + titleHtml + '</h2><p>' + lead + '</p></div>',
    actionsHtml ? '  <div class="admin-page-actions">' + actionsHtml + '</div>' : '',
    '</div>'
  ].join('\n');
}

function recordBadge(verified) {
  return '<span class="status-badge ' + (verified ? 'status-verified' : 'status-pending') + '">' + icon(verified ? 'check-circle' : 'clock') + (verified ? 'Verificado' : 'Por verificar') + '</span>';
}

function campaignOptions(selected = '') {
  return state.campaigns.map((campaign) => '<option value="' + esc(campaign.id) + '"' + (campaign.id === selected ? ' selected' : '') + '>' + esc(campaign.titulo) + '</option>').join('');
}

function campaignTitle(id) {
  return getCampaign(state.campaigns, id)?.titulo || 'Campaña';
}

function symbolForTheme(theme) {
  return ({ agua: 'droplet', hoja: 'leaf', hogar: 'home', salud: 'cross' })[theme] || 'heart';
}

function miniMetric(label, value, note = '') {
  return '<div class="admin-mini-metric"><span class="admin-mini-label">' + esc(label) + '</span><strong class="num">' + esc(value) + '</strong>' + (note ? '<small>' + esc(note) + '</small>' : '') + '</div>';
}

function adminBarsMarkup(currentState) {
  const rows = currentState.campaigns.map((campaign) => ({ campaign, stats: campaignStats(currentState, campaign.id) }));
  const maxValue = Math.max(1, ...rows.flatMap((row) => [row.stats.raised, row.stats.delivered]));
  return rows.map(({ campaign, stats }) => [
    '<div class="admin-bar-row">',
    '  <div class="admin-bar-head"><span class="admin-bar-title">' + esc(campaign.titulo) + '</span><span class="admin-bar-numbers"><b>' + formatUSD(stats.raised) + '</b> recaudado · ' + formatUSD(stats.delivered) + ' entregado</span></div>',
    '  <div class="admin-bar-track"><span class="admin-bar-fill is-raised" style="width:' + (stats.raised / maxValue * 100).toFixed(1) + '%"></span></div>',
    '  <div class="admin-bar-track"><span class="admin-bar-fill is-delivered" style="width:' + (stats.delivered / maxValue * 100).toFixed(1) + '%"></span></div>',
    '</div>'
  ].join('\n')).join('\n');
}

function pendingDescriptor(item) {
  const record = item.record;
  if (item.type === 'money-in') return {
    collection: 'moneyDonations', id: record.id, glyph: 'wallet',
    title: donorDisplayName(record) + ' · ' + formatUSD(record.amount),
    meta: campaignTitle(record.campaignId) + ' · ' + formatDate(record.date)
  };
  if (item.type === 'kind-in') return {
    collection: 'inKindDonations', id: record.id, glyph: 'package',
    title: 'Donación en especie de ' + donorDisplayName(record),
    meta: campaignTitle(record.campaignId) + ' · ' + formatDate(record.date)
  };
  if (item.type === 'money-out') return {
    collection: 'moneyDeliveries', id: record.id, glyph: 'banknote',
    title: record.title,
    meta: campaignTitle(record.campaignId) + ' · ' + formatDate(record.date)
  };
  return {
    collection: 'inKindDeliveries', id: record.id, glyph: 'boxes',
    title: record.title,
    meta: campaignTitle(record.campaignId) + ' · ' + formatDate(record.date)
  };
}

function activityDescriptor(movement) {
  const glyph = movement.type === 'money'
    ? (movement.direction === 'in' ? 'wallet' : 'banknote')
    : (movement.direction === 'in' ? 'package' : 'boxes');
  return {
    glyph,
    amount: movement.type === 'money'
      ? (movement.direction === 'in' ? '+' : '−') + formatUSD(movement.amount)
      : formatNumber((movement.items || []).length) + ' insumo' + ((movement.items || []).length === 1 ? '' : 's'),
    direction: movement.direction,
    kind: movement.type
  };
}

function renderDashboard(currentState) {
  const stats = overallStats(currentState);
  const pending = pendingItems(currentState);
  const totalGoal = currentState.campaigns.reduce((sum, campaign) => sum + (Number(campaign.metaUsd) || 0), 0);
  const pendingMarkup = pending.length
    ? '<div class="admin-pending-list">' + pending.slice(0, 5).map((item) => {
        const descriptor = pendingDescriptor(item);
        return [
          '<div class="admin-pending-row">',
          '  <span class="admin-pending-glyph">' + icon(descriptor.glyph) + '</span>',
          '  <div class="admin-pending-copy"><strong>' + esc(descriptor.title) + '</strong><small>' + esc(descriptor.meta) + '</small></div>',
          '  <button type="button" class="admin-row-link" data-action="review-record" data-collection="' + descriptor.collection + '" data-record-id="' + esc(descriptor.id) + '">Revisar</button>',
          '</div>'
        ].join('\n');
      }).join('\n') + (pending.length > 5 ? '<p class="admin-pending-more">Y ' + (pending.length - 5) + ' registros más por revisar.</p>' : '') + '</div>'
    : '<div class="admin-empty-mini"><span class="admin-empty-icon">' + icon('check-circle') + '</span><div><strong>Todo al día</strong><p>No tienes registros pendientes de verificación.</p></div></div>';

  const recent = movements(currentState, { verifiedOnly: true }).slice(0, 6);
  const recentMarkup = recent.length
    ? '<div class="admin-activity-list">' + recent.map((movement) => {
        const descriptor = activityDescriptor(movement);
        return [
          '<div class="admin-activity-row">',
          '  <span class="admin-activity-glyph ' + (descriptor.direction === 'out' ? 'is-out ' : '') + (descriptor.kind === 'kind' ? 'is-kind' : '') + '">' + icon(descriptor.glyph) + '</span>',
          '  <div class="admin-activity-copy"><strong>' + esc(movement.title) + '</strong><small>' + esc(formatDate(movement.date) + ' · ' + campaignTitle(movement.campaignId)) + '</small></div>',
          '  <span class="admin-activity-amount num ' + (descriptor.direction === 'out' ? 'is-out' : '') + '">' + esc(descriptor.amount) + '</span>',
          '</div>'
        ].join('\n');
      }).join('\n') + '</div>'
    : '<div class="admin-empty-mini"><span class="admin-empty-icon">' + icon('file-text') + '</span><div><strong>Sin movimientos</strong><p>Los registros verificados aparecerán aquí.</p></div></div>';

  const rotationMarkup = currentState.campaigns.map((campaign) => {
    const inventory = inventoryForCampaign(currentState, campaign.id);
    const avg = inventory.length ? inventory.reduce((sum, item) => sum + item.coverage, 0) / inventory.length : 0;
    return [
      '<div class="admin-rotation-row">',
      '  <div class="admin-rotation-label"><strong>' + esc(campaign.titulo) + '</strong><small>' + formatNumber(inventory.length) + ' insumos monitoreados</small></div>',
      '  <div class="admin-rotation-track" role="progressbar" aria-label="Entregado sobre recibido en ' + esc(campaign.titulo) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(avg) + '"><span style="width:' + avg.toFixed(1) + '%"></span></div>',
      '  <span class="admin-rotation-value num">' + Math.round(avg) + '%</span>',
      '</div>'
    ].join('\n');
  }).join('\n');

  return [
    pageIntro(
      'Vista general',
      'La ayuda, <em>de un vistazo.</em>',
      'Registra aportes y entregas, revisa evidencias y decide qué pasa al libro público. Lo pendiente no suma en los totales públicos.',
      '<button type="button" class="btn btn-primary" data-action="new-donation" data-kind="money">' + icon('plus') + 'Registrar donación</button><button type="button" class="btn btn-secondary" data-action="new-delivery">' + icon('plus') + 'Registrar entrega</button>'
    ),
    '<div class="admin-kpis">',
    '  <article class="admin-kpi admin-kpi-primary"><div class="admin-kpi-head"><span>Recaudado verificado</span><span class="admin-kpi-glyph">' + icon('wallet') + '</span></div><div class="admin-kpi-value num">' + formatUSD(stats.raised) + '</div><div class="admin-kpi-foot"><span>' + formatPercent(totalGoal > 0 ? stats.raised / totalGoal * 100 : 0, 0) + ' de la meta conjunta</span><span class="admin-kpi-pill">' + formatNumber(stats.contributions) + ' aportes</span></div></article>',
    '  <article class="admin-kpi"><div class="admin-kpi-head"><span>Entregado con evidencia</span><span class="admin-kpi-glyph">' + icon('check-circle') + '</span></div><div class="admin-kpi-value num">' + formatUSD(stats.delivered) + '</div><div class="admin-kpi-foot"><span>' + formatPercent(stats.executionPct, 0) + ' de lo recaudado</span><span class="admin-kpi-subnote">' + formatNumber(stats.deliveryCount) + ' entregas</span></div></article>',
    '  <article class="admin-kpi"><div class="admin-kpi-head"><span>Saldo por ejecutar</span><span class="admin-kpi-glyph">' + icon('clock') + '</span></div><div class="admin-kpi-value num">' + formatUSD(stats.balance) + '</div><div class="admin-kpi-foot"><span>Pendiente de ejecución verificada</span></div></article>',
    '  <article class="admin-kpi"><div class="admin-kpi-head"><span>Personas y colectivos</span><span class="admin-kpi-glyph">' + icon('users') + '</span></div><div class="admin-kpi-value num">' + formatNumber(stats.donorCount) + '</div><div class="admin-kpi-foot"><span>Identidades visibles en la vitrina</span></div></article>',
    '</div>',
    '<div class="admin-two-col admin-two-col-wide">',
    '  <section class="admin-card">',
    '    <div class="admin-card-head"><div><h3>Recaudado vs. entregado</h3><p>Avance verificado por campaña, en dólares.</p></div><div class="admin-legend"><span><i class="admin-legend-dot is-raised"></i>Recaudado</span><span><i class="admin-legend-dot is-delivered"></i>Entregado</span></div></div>',
    '    <div class="admin-bars">' + adminBarsMarkup(currentState) + '</div>',
    '  </section>',
    '  <section class="admin-card">',
    '    <div class="admin-card-head"><div><h3>Por verificar</h3><p>Revisa antes de publicar en el libro abierto.</p></div><span class="admin-count-chip">' + pending.length + '</span></div>',
    pendingMarkup,
    '  </section>',
    '</div>',
    '<div class="admin-two-col">',
    '  <section class="admin-card">',
    '    <div class="admin-card-head"><div><h3>Actividad reciente</h3><p>Movimientos que ya están en el libro público.</p></div><a class="admin-card-link" href="#donaciones">Ver donaciones ' + icon('arrow-right') + '</a></div>',
    recentMarkup,
    '  </section>',
    '  <section class="admin-card">',
    '    <div class="admin-card-head"><div><h3>Rotación de insumos</h3><p>Porcentaje entregado sobre lo recibido, en especie.</p></div><a class="admin-card-link" href="#inventario">Abrir inventario ' + icon('arrow-right') + '</a></div>',
    '    <div class="admin-rotation-list">' + rotationMarkup + '</div>',
    '  </section>',
    '</div>',
    '<p class="admin-footnote">' + icon('shield-check') + ' Los totales públicos se calculan solo con registros verificados. Tienes ' + pending.length + ' pendientes de revisión.</p>'
  ].join('\n');
}

/* ---------- Donaciones ---------- */

function donationSearchText(record) {
  const campaign = campaignTitle(record.campaignId);
  const items = (record.items || []).flatMap((item) => [item.name, item.unit]);
  return [donorDisplayName(record), record.donor, campaign, record.method, record.message, record.amount, ...items].filter(Boolean).join(' ').toLocaleLowerCase('es');
}

function donationFilteredRows(currentState) {
  const collection = donationTab === 'kind' ? 'inKindDonations' : 'moneyDonations';
  const query = donationQuery.trim().toLocaleLowerCase('es');
  return currentState[collection].filter((record) => {
    if (donationCampaign && record.campaignId !== donationCampaign) return false;
    if (query && !donationSearchText(record).includes(query)) return false;
    return true;
  }).slice().sort((a, b) => byDateDesc(a, b) || (a.id < b.id ? -1 : 1));
}

function donationsTableMarkup(currentState) {
  const allRows = donationFilteredRows(currentState);
  const rows = allRows.slice(0, donationLimit);
  let body;
  if (!rows.length) {
    body = '<tr><td colspan="6"><div class="admin-table-empty"><span>' + icon('search') + '</span><strong>No encontramos donaciones con esos filtros.</strong><p>Prueba con otro texto o campaña, o restablece los filtros.</p><button type="button" class="admin-row-link" data-action="clear-donation-filters">Restablecer filtros</button></div></td></tr>';
  } else {
    body = rows.map((record) => {
      const collection = donationTab === 'kind' ? 'inKindDonations' : 'moneyDonations';
      const anonymous = Boolean(record.anonymous);
      const avatar = anonymous
        ? '<span class="avatar tone-6" aria-hidden="true">' + icon('heart') + '</span>'
        : '<span class="avatar tone-' + toneFor(record.donor) + '" aria-hidden="true">' + esc(initialsFor(record.donor)) + '</span>';
      const detail = donationTab === 'money'
        ? '<strong class="admin-cell-amount num">' + formatUSD(record.amount) + '</strong><small>' + esc(record.method || 'Aporte monetario') + '</small>'
        : '<span class="admin-cell-items" title="' + esc(summarizeItems(record.items, 10)) + '">' + esc(summarizeItems(record.items, 2)) + '</span>';
      return [
        '<tr>',
        '  <td><div class="admin-person">' + avatar + '<div><strong>' + esc(donorDisplayName(record)) + '</strong><small>' + (anonymous ? 'Identidad reservada' : esc(record.method || 'Donación en especie')) + '</small></div></div></td>',
        '  <td><span class="admin-campaign-cell">' + esc(campaignTitle(record.campaignId)) + '</span></td>',
        '  <td class="admin-cell-date">' + esc(formatDate(record.date)) + '</td>',
        '  <td>' + detail + '</td>',
        '  <td>' + recordBadge(record.verified) + '</td>',
        '  <td class="admin-cell-action"><button type="button" class="admin-row-link" data-action="review-record" data-collection="' + collection + '" data-record-id="' + esc(record.id) + '">' + (record.verified ? 'Ver' : 'Revisar') + '</button></td>',
        '</tr>'
      ].join('\n');
    }).join('\n');
  }
  return [
    '<div class="admin-table-meta"><span id="donations-count">Mostrando ' + rows.length + ' de ' + allRows.length + ' ' + (donationQuery || donationCampaign ? 'donaciones filtradas' : 'donaciones registradas') + '</span><span>La columna Estado indica si ya suma en el libro público.</span></div>',
    '<div class="admin-table-scroll"><table class="admin-table"><thead><tr><th>Donante</th><th>Campaña</th><th>Fecha</th><th>Detalle</th><th>Estado</th><th><span class="sr-only">Acciones</span></th></tr></thead><tbody>' + body + '</tbody></table></div>',
    (allRows.length > rows.length ? '<div class="admin-table-more"><button type="button" class="btn btn-secondary btn-sm" data-action="donations-more">Mostrar más donaciones (' + (allRows.length - rows.length) + ' restantes)</button></div>' : '')
  ].join('\n');
}

function refreshDonationsTable() {
  const target = document.getElementById('donations-table');
  if (target && state) target.innerHTML = donationsTableMarkup(state);
}

function renderDonationsView(currentState) {
  const moneyCount = currentState.moneyDonations.length;
  const kindCount = currentState.inKindDonations.length;
  const pendingDonations = currentState.moneyDonations.filter((record) => !isVerified(record)).length + currentState.inKindDonations.filter((record) => !isVerified(record)).length;
  const overall = overallStats(currentState);
  const verifiedKind = currentState.inKindDonations.filter(isVerified).length;
  return [
    pageIntro(
      'Ingresos',
      'Cada aporte empieza <em>con un registro.</em>',
      'Registra donaciones de dinero o en especie. Entran como pendientes: solo cuando verificas su respaldo pasan a la vitrina y a los totales públicos.',
      '<button type="button" class="btn btn-primary" data-action="new-donation">' + icon('plus') + 'Registrar donación</button>'
    ),
    '<div class="admin-mini-metrics">',
    miniMetric('Recaudado verificado', formatUSD(overall.raised), formatPercent(overall.executionPct, 0) + ' ya entregado'),
    miniMetric('Donaciones en especie', formatNumber(verifiedKind), 'Verificadas y en inventario'),
    miniMetric('Aportes por verificar', formatNumber(pendingDonations), 'No suman al libro público'),
    '</div>',
    '<section class="admin-card admin-table-card">',
    '  <div class="admin-table-tools">',
    '    <div class="admin-tabs" role="tablist" aria-label="Tipo de donación">',
    '      <button type="button" role="tab" aria-selected="' + (donationTab === 'money') + '" class="' + (donationTab === 'money' ? 'is-active' : '') + '" data-action="donation-tab" data-tab="money">' + icon('banknote') + 'Monetarias <span>' + moneyCount + '</span></button>',
    '      <button type="button" role="tab" aria-selected="' + (donationTab === 'kind') + '" class="' + (donationTab === 'kind' ? 'is-active' : '') + '" data-action="donation-tab" data-tab="kind">' + icon('package') + 'En especie <span>' + kindCount + '</span></button>',
    '    </div>',
    '    <div class="admin-toolbar">',
    '      <label class="search-wrap"><span class="sr-only">Buscar donaciones</span>' + icon('search') + '<input class="control" id="donation-search" type="search" placeholder="Buscar donante, insumo, campaña…" value="' + esc(donationQuery) + '" autocomplete="off"></label>',
    '      <label class="select-wrap"><span class="sr-only">Filtrar donaciones por campaña</span><select class="control" id="donation-campaign-filter"><option value="">Todas las campañas</option>' + campaignOptions(donationCampaign) + '</select>' + icon('chevron-down') + '</label>',
    '    </div>',
    '  </div>',
    '  <div id="donations-table">' + donationsTableMarkup(currentState) + '</div>',
    '</section>',
    '<p class="admin-footnote">' + icon('info') + ' En modo demostración, las donaciones nuevas se guardan en este navegador y se sincronizan con el portal público en vivo entre las pestañas abiertas.</p>'
  ].join('\n');
}

/* ---------- Entregas ---------- */

function allDeliveryRows(currentState) {
  return [
    ...currentState.moneyDeliveries.map((record) => ({ record, collection: 'moneyDeliveries', type: 'money' })),
    ...currentState.inKindDeliveries.map((record) => ({ record, collection: 'inKindDeliveries', type: 'kind' }))
  ].sort((a, b) => byDateDesc(a.record, b.record) || (a.record.id < b.record.id ? -1 : 1));
}

function deliverySearchText(record, type) {
  const items = (record.items || []).flatMap((item) => [item.name, item.unit]);
  return [record.title, record.description, record.destination, record.amount, record.evidence?.ref, record.evidence?.tipo, record.evidence?.resumen, campaignTitle(record.campaignId), ...items].filter(Boolean).join(' ').toLocaleLowerCase('es');
}

function deliveryFilteredRows(currentState) {
  const query = deliveryQuery.trim().toLocaleLowerCase('es');
  return allDeliveryRows(currentState).filter(({ record, type }) => {
    if (deliveryTab !== 'all' && type !== deliveryTab) return false;
    if (deliveryCampaign && record.campaignId !== deliveryCampaign) return false;
    if (query && !deliverySearchText(record, type).includes(query)) return false;
    return true;
  });
}

function deliveriesTableMarkup(currentState) {
  const allRows = deliveryFilteredRows(currentState);
  const rows = allRows.slice(0, deliveryLimit);
  let body;
  if (!rows.length) {
    body = '<tr><td colspan="7"><div class="admin-table-empty"><span>' + icon('search') + '</span><strong>No encontramos entregas con esos filtros.</strong><p>Prueba con otro texto o campaña, o restablece los filtros.</p><button type="button" class="admin-row-link" data-action="clear-delivery-filters">Restablecer filtros</button></div></td></tr>';
  } else {
    body = rows.map(({ record, collection, type }) => {
      const detail = type === 'money'
        ? '<strong class="admin-cell-amount num">' + formatUSD(record.amount) + '</strong>'
        : '<span class="admin-cell-items" title="' + esc(summarizeItems(record.items, 10)) + '">' + esc(summarizeItems(record.items, 2)) + '</span>';
      return [
        '<tr>',
        '  <td class="admin-cell-date">' + esc(formatDate(record.date)) + '</td>',
        '  <td><div class="admin-delivery-cell"><strong>' + esc(record.title) + '</strong><small>' + esc(type === 'money' ? record.description : (record.destination || 'Entrega de insumos')) + '</small></div></td>',
        '  <td><span class="admin-campaign-cell">' + esc(campaignTitle(record.campaignId)) + '</span></td>',
        '  <td>' + detail + '</td>',
        '  <td><div class="admin-evidence-cell"><strong>' + esc(record.evidence?.ref || 'Evidencia') + '</strong><small>' + esc(record.evidence?.tipo || 'Respaldo declarado') + '</small></div></td>',
        '  <td>' + recordBadge(record.verified) + '</td>',
        '  <td class="admin-cell-action"><button type="button" class="admin-row-link" data-action="review-record" data-collection="' + collection + '" data-record-id="' + esc(record.id) + '">' + (record.verified ? 'Ver' : 'Revisar') + '</button></td>',
        '</tr>'
      ].join('\n');
    }).join('\n');
  }
  return [
    '<div class="admin-table-meta"><span>Mostrando ' + rows.length + ' de ' + allRows.length + ' entregas · ' + (deliveryQuery || deliveryCampaign || deliveryTab !== 'all' ? 'filtradas' : 'registradas') + '</span><span>Solo las verificadas alimentan el total “entregado”.</span></div>',
    '<div class="admin-table-scroll"><table class="admin-table admin-table-deliveries"><thead><tr><th>Fecha</th><th>Entrega</th><th>Campaña</th><th>Monto / Insumos</th><th>Evidencia</th><th>Estado</th><th><span class="sr-only">Acciones</span></th></tr></thead><tbody>' + body + '</tbody></table></div>',
    (allRows.length > rows.length ? '<div class="admin-table-more"><button type="button" class="btn btn-secondary btn-sm" data-action="deliveries-more">Mostrar más entregas (' + (allRows.length - rows.length) + ' restantes)</button></div>' : '')
  ].join('\n');
}

function refreshDeliveriesTable() {
  const target = document.getElementById('deliveries-table');
  if (target && state) target.innerHTML = deliveriesTableMarkup(state);
}

function renderDeliveriesView(currentState) {
  const allRows = allDeliveryRows(currentState);
  const verifiedMoney = currentState.moneyDeliveries.filter(isVerified);
  const pendingDeliveries = allRows.filter((row) => !isVerified(row.record)).length;
  const verifiedCount = allRows.length - pendingDeliveries;
  return [
    pageIntro(
      'Salidas',
      'Que cada entrega <em>deje rastro.</em>',
      'Registra compras, salidas de dinero y entregas en especie. Cada movimiento necesita destino y una referencia de evidencia antes de publicarse.',
      '<button type="button" class="btn btn-primary" data-action="new-delivery">' + icon('plus') + 'Registrar entrega</button>'
    ),
    '<div class="admin-mini-metrics">',
    miniMetric('Entregas verificadas', formatNumber(verifiedCount), 'De dinero y de insumos'),
    miniMetric('Ejecutado en dinero', formatUSD(verifiedMoney.reduce((sum, record) => sum + (Number(record.amount) || 0), 0)), 'Con evidencia revisada'),
    miniMetric('Entregas por verificar', formatNumber(pendingDeliveries), 'Aún no suman al libro'),
    '</div>',
    '<section class="admin-card admin-table-card">',
    '  <div class="admin-table-tools">',
    '    <div class="admin-tabs" role="tablist" aria-label="Tipo de entrega">',
    '      <button type="button" role="tab" aria-selected="' + (deliveryTab === 'all') + '" class="' + (deliveryTab === 'all' ? 'is-active' : '') + '" data-action="delivery-tab" data-tab="all">Todas <span>' + allRows.length + '</span></button>',
    '      <button type="button" role="tab" aria-selected="' + (deliveryTab === 'money') + '" class="' + (deliveryTab === 'money' ? 'is-active' : '') + '" data-action="delivery-tab" data-tab="money">' + icon('banknote') + 'Dinero <span>' + currentState.moneyDeliveries.length + '</span></button>',
    '      <button type="button" role="tab" aria-selected="' + (deliveryTab === 'kind') + '" class="' + (deliveryTab === 'kind' ? 'is-active' : '') + '" data-action="delivery-tab" data-tab="kind">' + icon('package') + 'En especie <span>' + currentState.inKindDeliveries.length + '</span></button>',
    '    </div>',
    '    <div class="admin-toolbar">',
    '      <label class="search-wrap"><span class="sr-only">Buscar entregas</span>' + icon('search') + '<input class="control" id="delivery-search" type="search" placeholder="Buscar concepto, lugar, evidencia…" value="' + esc(deliveryQuery) + '" autocomplete="off"></label>',
    '      <label class="select-wrap"><span class="sr-only">Filtrar entregas por campaña</span><select class="control" id="delivery-campaign-filter"><option value="">Todas las campañas</option>' + campaignOptions(deliveryCampaign) + '</select>' + icon('chevron-down') + '</label>',
    '    </div>',
    '  </div>',
    '  <div id="deliveries-table">' + deliveriesTableMarkup(currentState) + '</div>',
    '</section>',
    '<p class="admin-footnote">' + icon('info') + ' La evidencia puede ser una factura, un acta de entrega o un comprobante. En esta demo se registra como texto de referencia; el flujo real se revisa antes de etiquetar el issue como verificado.</p>'
  ].join('\n');
}


/* ---------- Inventario ---------- */

function renderInventoryView(currentState) {
  const inventories = currentState.campaigns.map((campaign) => ({ campaign, items: inventoryForCampaign(currentState, campaign.id) }));
  const totalItems = inventories.reduce((sum, entry) => sum + entry.items.length, 0);
  const lowItems = inventories.flatMap((entry) => entry.items).filter((item) => item.received > 0 && item.available / item.received < 0.25).length;
  const cards = inventories.map(({ campaign, items }) => {
    const org = organizationForCampaign(currentState, campaign);
    const rows = items.length ? items.map((item) => [
      '<div class="admin-inventory-row">',
      '  <span class="inv-tone inv-tone-' + esc(item.tone) + '" aria-hidden="true">' + icon(item.icon) + '</span>',
      '  <div class="inv-info">',
      '    <div class="inv-title-row"><strong>' + esc(item.name) + '</strong><span class="inv-available"><b>' + formatNumber(item.available) + '</b> ' + esc(item.unit) + ' disponibles</span></div>',
      '    <div class="inv-track" role="progressbar" aria-label="Entregado sobre recibido de ' + esc(item.name) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(item.coverage) + '"><span style="width:' + item.coverage.toFixed(1) + '%"></span></div>',
      '    <div class="inv-sub"><span>Entregado: ' + formatNumber(item.delivered) + ' ' + esc(item.unit) + '</span><span>Recibido: ' + formatNumber(item.received) + ' ' + esc(item.unit) + '</span></div>',
      '  </div>',
      '</div>'
    ].join('\n')).join('\n') : '<div class="admin-empty-mini"><span class="admin-empty-icon">' + icon('package') + '</span><div><strong>Sin insumos contados</strong><p>Cuando registres y verifiques una donación en especie, aparecerá aquí.</p></div></div>';
    return [
      '<section class="admin-card admin-inv-card">',
      '  <div class="admin-card-head"><div><span class="admin-kicker">' + esc(campaign.provincia) + '</span><h3>' + esc(campaign.titulo) + '</h3><p>' + esc(org?.nombre || 'Organización aliada') + '</p></div><a class="admin-card-link" href="campana.html?id=' + encodeURIComponent(campaign.id) + '" target="_blank" rel="noopener">Ver campaña ' + icon('arrow-up-right') + '</a></div>',
      '  <div class="admin-inventory-list">' + rows + '</div>',
      '</section>'
    ].join('\n');
  }).join('\n');

  return [
    pageIntro(
      'Existencias',
      'Lo que entra se cuenta. <em>Lo que sale, también.</em>',
      'El inventario se calcula automáticamente con las donaciones y entregas en especie verificadas. Una salida no puede superar lo que hay disponible.',
      '<button type="button" class="btn btn-secondary" data-action="new-donation" data-kind="kind">' + icon('plus') + 'Registrar entrada</button><button type="button" class="btn btn-primary" data-action="new-delivery" data-kind="kind">' + icon('plus') + 'Registrar salida</button>'
    ),
    '<div class="admin-mini-metrics">',
    miniMetric('Insumos monitoreados', formatNumber(totalItems), 'En las cuatro campañas'),
    miniMetric('Campañas con inventario', formatNumber(inventories.filter((entry) => entry.items.length > 0).length), 'Con al menos un insumo'),
    miniMetric('Bajo disponibilidad', formatNumber(lowItems), 'Menos del 25 % de lo recibido'),
    '</div>',
    '<div class="admin-inventory-grid">' + cards + '</div>',
    '<p class="admin-footnote">' + icon('info') + ' El stock disponible es lo recibido verificado menos lo entregado verificado. Los registros pendientes no alteran estas cifras hasta ser confirmados.</p>'
  ].join('\n');
}

/* ---------- Campañas ---------- */

function renderCampaignsView(currentState) {
  const cards = currentState.campaigns.map((campaign) => {
    const stats = campaignStats(currentState, campaign.id);
    const org = organizationForCampaign(currentState, campaign);
    const pct = Math.min(100, stats.goalPct || 0);
    return [
      '<article class="admin-campaign-card">',
      '  <div class="admin-campaign-cover tema-' + esc(campaign.tema) + '">',
      '    <span class="chip"><span class="pill-dot" aria-hidden="true"></span> ' + esc(campaign.provincia) + '</span>',
      '    <span class="admin-campaign-cover-symbol" aria-hidden="true">' + icon(symbolForTheme(campaign.tema)) + '</span>',
      '    <span class="admin-campaign-cover-label">' + esc(campaign.categoria) + '</span>',
      '  </div>',
      '  <div class="admin-campaign-body">',
      '    <div class="admin-campaign-org"><span class="campaign-org-dot">' + esc(org?.initials || '') + '</span>' + esc(org?.nombre || 'Organización aliada') + '</div>',
      '    <h3>' + esc(campaign.titulo) + '</h3>',
      '    <p class="admin-campaign-summary">' + esc(campaign.resumen) + '</p>',
      '    <div class="admin-campaign-progress-head"><span><b class="num">' + formatUSD(stats.raised) + '</b> de ' + formatUSD(stats.metaUsd) + '</span><span>' + Math.round(pct) + '% de la meta</span></div>',
      '    <div class="admin-progress" role="progressbar" aria-label="Avance de ' + esc(campaign.titulo) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct) + '"><span style="width:' + pct.toFixed(1) + '%"></span></div>',
      '    <div class="admin-campaign-stats"><div><small>Entregado</small><strong class="num">' + formatUSD(stats.delivered) + '</strong></div><div><small>Aportes</small><strong class="num">' + formatNumber(stats.contributions) + '</strong></div><div><small>Saldo</small><strong class="num">' + formatUSD(stats.balance) + '</strong></div></div>',
      '    <div class="admin-campaign-actions"><a class="btn btn-primary btn-sm" href="campana.html?id=' + encodeURIComponent(campaign.id) + '" target="_blank" rel="noopener">Ver página pública ' + icon('arrow-up-right') + '</a><button type="button" class="btn btn-quiet btn-sm" data-action="copy-campaign-link" data-campaign-id="' + esc(campaign.id) + '">' + icon('copy') + 'Copiar enlace</button></div>',
      '  </div>',
      '</article>'
    ].join('\n');
  }).join('\n');
  return [
    pageIntro(
      'Campañas',
      'Cuatro territorios. <em>Una misma promesa.</em>',
      'Revisa el avance de cada campaña y comparte su página pública. La meta, el recaudado y lo entregado se calculan con los registros verificados.',
      '<a class="btn btn-secondary" href="index.html#campanas" target="_blank" rel="noopener">' + icon('arrow-up-right') + 'Ver portal público</a>'
    ),
    '<div class="admin-campaign-grid">' + cards + '</div>',
    '<div class="admin-note">' + icon('info') + '<div><strong>Configuración de esta versión.</strong> Las campañas, metas y organizaciones son datos base de la demostración. Para operar con campañas reales, reemplaza la configuración en <code>assets/js/seed.js</code> y sigue la guía de <a href="' + docsUrl('docs/operacion.md') + '" target="_blank" rel="noopener">operación</a>.</div></div>'
  ].join('\n');
}

/* ---------- Ajustes ---------- */

function formatMoment(iso) {
  if (!iso) return 'Sin registros todavía';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Sin registros todavía';
  return date.toLocaleString('es-EC', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function renderSettingsView(currentState) {
  const stats = overallStats(currentState);
  const verifiedMovements = movements(currentState, { verifiedOnly: true }).length;
  let sourceContent;
  if (CONFIG.demoMode) {
    sourceContent = [
      '<div class="admin-info-box">' + icon('info') + '<p><strong>Estás en una demostración.</strong> Los datos base son ficticios. Cada donación o entrega que registres queda guardada en el almacenamiento local de este navegador y se sincroniza con las pestañas abiertas del portal público. No se envía nada a un servidor.</p></div>',
      '<ul class="admin-check-list"><li>' + icon('check') + 'Los cambios no se comparten entre dispositivos.</li><li>' + icon('check') + 'Un registro nuevo nace pendiente y solo suma al público tras verificarlo.</li><li>' + icon('check') + 'Puedes exportar o importar un respaldo JSON en cualquier momento.</li></ul>',
      '<div class="admin-settings-actions"><button type="button" class="btn btn-primary" data-action="export-backup">' + icon('download') + 'Exportar respaldo JSON</button><button type="button" class="btn btn-secondary" data-action="import-backup">' + icon('upload') + 'Importar respaldo</button><button type="button" class="btn btn-quiet admin-danger-link" data-action="reset-demo">' + icon('trash') + 'Restablecer demo</button></div>'
    ].join('\n');
  } else {
    const warning = status.error ? '<div class="admin-alert-box">' + icon('alert') + '<p>' + esc(status.error) + '</p></div>' : status.warning ? '<div class="admin-alert-box">' + icon('alert') + '<p>' + esc(status.warning) + '</p></div>' : '';
    sourceContent = [
      warning,
      '<div class="admin-info-box">' + icon('shield-check') + '<p><strong>Libro conectado a GitHub.</strong> Se leen solo issues abiertos o cerrados con la etiqueta <code>' + esc(CONFIG.labels.verified) + '</code> del repositorio <a href="' + REPO_URL + '" target="_blank" rel="noopener">' + esc(CONFIG.repo.owner + '/' + CONFIG.repo.name) + '</a>. Los borradores se crean desde los formularios de donaciones y entregas.</p></div>',
      '<ul class="admin-check-list"><li>' + icon('check') + 'Última lectura: ' + esc(formatMoment(status.lastSync)) + '.</li><li>' + icon('check') + 'Se consulta GitHub cada ' + Math.round(CONFIG.refreshMs / 1000) + ' segundos mientras la pestaña está visible.</li><li>' + icon('check') + 'Un issue solo se publica si la persona mantenedora le asigna la etiqueta <code>' + esc(CONFIG.labels.verified) + '</code>.</li></ul>',
      '<div class="admin-settings-actions"><button type="button" class="btn btn-primary" data-action="refresh-live">' + icon('refresh') + 'Actualizar ahora</button><a class="btn btn-secondary" href="' + ISSUES_URL + '?q=' + encodeURIComponent('is:issue is:open label:' + CONFIG.labels.valid + ' -label:' + CONFIG.labels.verified) + '" target="_blank" rel="noopener">' + icon('external-link') + 'Ver cola de revisión en GitHub</a></div>'
    ].join('\n');
  }

  return [
    pageIntro(
      'Configuración',
      'Los datos también <em>se cuidan.</em>',
      'Respalda, revisa y entiende cómo se conecta este panel con el libro público. La transparencia empieza por saber dónde vive la información.',
      ''
    ),
    '<div class="admin-settings-grid">',
    '  <section class="admin-card">',
    '    <div class="admin-card-head"><div><span class="admin-kicker">Origen de los datos</span><h3>' + (CONFIG.demoMode ? 'Demostración local' : 'Libro conectado') + '</h3><p>' + (CONFIG.demoMode ? 'Todo ocurre en este navegador.' : 'Los datos públicos vienen de GitHub Issues verificados.') + '</p></div><span class="status-badge ' + (CONFIG.demoMode ? 'status-pending' : 'status-verified') + '">' + icon(CONFIG.demoMode ? 'info' : 'shield-check') + (CONFIG.demoMode ? 'Demo local' : 'GitHub') + '</span></div>',
    sourceContent,
    '  </section>',
    '  <section class="admin-card">',
    '    <div class="admin-card-head"><div><span class="admin-kicker">Antes de publicar</span><h3>Cómo se verifica un registro</h3><p>Tres pasos para que publicar signifique algo.</p></div></div>',
    '    <ol class="admin-steps">',
    '      <li><span>01</span><div><strong>Se registra</strong><p>La organización anota donante, campaña, fecha, monto o insumos y la referencia de la evidencia.</p></div></li>',
    '      <li><span>02</span><div><strong>Se revisa</strong><p>Una persona compara el registro con su comprobante, factura o acta. Si falta algo, no se verifica.</p></div></li>',
    '      <li><span>03</span><div><strong>Se publica</strong><p>Al verificarlo, suma en el libro público, en las cifras de la campaña y en la vitrina solidaria si se autorizó el nombre.</p></div></li>',
    '    </ol>',
    '    <p class="admin-small-link"><a class="link-arrow" href="' + docsUrl('docs/operacion.md') + '" target="_blank" rel="noopener">Leer el procedimiento completo ' + icon('arrow-up-right') + '</a></p>',
    '  </section>',
    '</div>',
    '<section class="admin-card admin-health-card">',
    '  <div class="admin-card-head"><div><span class="admin-kicker">Estado de los datos</span><h3>Salud del libro</h3><p>Un vistazo rápido antes de seguir.</p></div>' + (CONFIG.demoMode ? '<span class="admin-count-chip">' + stats.pendingCount + ' pendientes</span>' : '') + '</div>',
    '  <div class="admin-health-grid">',
    '    <div><span>Campañas configuradas</span><strong class="num">' + formatNumber(currentState.campaigns.length) + '</strong><small>Metas activas en el portal</small></div>',
    '    <div><span>Movimientos verificados</span><strong class="num">' + formatNumber(verifiedMovements) + '</strong><small>Ingresos y entregas públicas</small></div>',
    '    <div><span>Registros por verificar</span><strong class="num">' + (CONFIG.demoMode ? formatNumber(stats.pendingCount) : '—') + '</strong><small>' + (CONFIG.demoMode ? 'Aún fuera del libro público' : 'Se revisan desde GitHub') + '</small></div>',
    '    <div><span>' + (CONFIG.demoMode ? 'Último cambio local' : 'Última sincronización') + '</span><strong class="admin-health-date">' + esc(CONFIG.demoMode ? formatMoment(status.lastLocalChange) : formatMoment(status.lastSync)) + '</strong><small>' + (CONFIG.demoMode ? 'Guardado en este navegador' : 'Zona horaria local') + '</small></div>',
    '  </div>',
    '</section>',
    '<section class="admin-card admin-resources-card">',
    '  <div class="admin-card-head"><div><span class="admin-kicker">Para seguir construyendo</span><h3>Documentación y código</h3></div></div>',
    '  <div class="admin-resource-links">',
    '    <a href="' + docsUrl('docs/arquitectura.md') + '" target="_blank" rel="noopener">' + icon('file-text') + '<span><strong>Arquitectura</strong><small>Cómo se conectan portal, panel, GitHub y Pages.</small></span>' + icon('arrow-up-right') + '</a>',
    '    <a href="' + docsUrl('docs/modelo-datos.md') + '" target="_blank" rel="noopener">' + icon('file-text') + '<span><strong>Modelo de datos</strong><small>Entidades, campos y reglas de cálculo.</small></span>' + icon('arrow-up-right') + '</a>',
    '    <a href="' + docsUrl('docs/privacidad.md') + '" target="_blank" rel="noopener">' + icon('shield-check') + '<span><strong>Privacidad</strong><small>Consentimiento, anonimato y datos sensibles.</small></span>' + icon('arrow-up-right') + '</a>',
    '    <a href="' + REPO_URL + '" target="_blank" rel="noopener">' + icon('arrow-up-right') + '<span><strong>Repositorio en GitHub</strong><small>Código abierto, issues y hoja de ruta.</small></span>' + icon('arrow-up-right') + '</a>',
    '  </div>',
    '</section>'
  ].join('\n');
}

/* ---------- Detalle y verificación de registros ---------- */

function findRecord(collection, id) {
  return state?.[collection]?.find((record) => record.id === id) || null;
}

function recordIsDonation(collection) {
  return collection === 'moneyDonations' || collection === 'inKindDonations';
}

function openRecordDetail(collection, id) {
  if (!state) return;
  const record = findRecord(collection, id);
  if (!record) {
    toast('No se encontró el registro. Actualiza la página.', 'error');
    return;
  }
  const donation = recordIsDonation(collection);
  const verified = isVerified(record);
  const campaign = getCampaign(state.campaigns, record.campaignId);
  const title = collection === 'moneyDonations'
    ? 'Donación monetaria'
    : collection === 'inKindDonations'
      ? 'Donación en especie'
      : record.title;
  const evidence = record.evidence || {
    ref: record.reference || 'Registro de demostración',
    tipo: verified ? 'Aporte verificado' : 'Evidencia por confirmar',
    resumen: verified ? 'Aporte conciliado por el equipo de la campaña.' : 'Revisa el respaldo antes de verificar este registro.'
  };

  const parts = [];
  parts.push('<div class="evidence-hero ' + (verified ? 'is-verified' : 'is-pending') + '">');
  parts.push('  ' + recordBadge(verified));
  parts.push('  <p>' + (verified ? 'Este registro ya está publicado y suma en los totales públicos.' : 'Este registro está guardado, pero aún no se publica ni suma en los totales públicos.') + '</p>');
  parts.push('</div>');
  parts.push('<dl class="evidence-grid">');
  if (donation) {
    parts.push('  <div><dt>Donante público</dt><dd>' + esc(donorDisplayName(record)) + (record.anonymous ? ' <span class="admin-anon-note">(identidad reservada)</span>' : '') + '</dd></div>');
  }
  parts.push('  <div><dt>Campaña</dt><dd>' + esc(campaign?.titulo || record.campaignId) + '</dd></div>');
  parts.push('  <div><dt>Fecha</dt><dd>' + esc(formatDate(record.date)) + '</dd></div>');
  if (collection === 'moneyDonations' || collection === 'moneyDeliveries') {
    parts.push('  <div><dt>Monto</dt><dd class="num">' + formatUSD(record.amount || 0) + '</dd></div>');
  }
  if (record.method) parts.push('  <div><dt>Método</dt><dd>' + esc(record.method) + '</dd></div>');
  if (record.items?.length) parts.push('  <div class="evidence-wide"><dt>Insumos</dt><dd>' + record.items.map((item) => esc(formatNumber(item.qty) + ' ' + item.unit + ' · ' + item.name)).join('<br>') + '</dd></div>');
  if (record.destination) parts.push('  <div class="evidence-wide"><dt>Destino</dt><dd>' + esc(record.destination) + '</dd></div>');
  if (record.origin) parts.push('  <div><dt>Procedencia</dt><dd>' + esc(record.origin) + '</dd></div>');
  if (record.message) parts.push('  <div class="evidence-wide"><dt>Mensaje público</dt><dd>“' + esc(record.message) + '”</dd></div>');
  parts.push('  <div><dt>Referencia</dt><dd>' + esc(evidence.ref || 'Registro') + '</dd></div>');
  parts.push('  <div><dt>Tipo de respaldo</dt><dd>' + esc(evidence.tipo || 'Evidencia') + '</dd></div>');
  parts.push('  <div class="evidence-wide"><dt>Resumen de la evidencia</dt><dd>' + esc(evidence.resumen || 'Sin detalle adicional.') + '</dd></div>');
  if (record.nota) parts.push('  <div class="evidence-wide"><dt>Nota interna</dt><dd>' + esc(record.nota) + '</dd></div>');
  if (donation) parts.push('  <div class="evidence-wide"><dt>Consentimiento de nombre público</dt><dd>' + (record.anonymous ? 'La persona pidió que su identidad no aparezca. Se mostrará como “Una mano solidaria”.' : 'El nombre o alias se mostrará en la vitrina solidaria.') + '</dd></div>');
  parts.push('</dl>');
  if (record.issueUrl) parts.push('<a class="btn btn-secondary btn-full" href="' + esc(record.issueUrl) + '" target="_blank" rel="noopener">' + icon('external-link') + 'Abrir registro original en GitHub</a>');
  if (!verified) parts.push('<div class="info-callout admin-verify-callout">' + icon('shield-check') + '<p><strong>¿Ya revisaste la evidencia?</strong> Al verificar, este registro se vuelve público de inmediato, alimenta el libro abierto y la vitrina solidaria.</p></div>');

  const footer = verified
    ? '<button type="button" class="btn btn-primary" data-dialog-close>Cerrar</button>'
    : '<button type="button" class="btn btn-quiet" data-dialog-close>Ahora no</button><button type="button" class="btn btn-primary" data-confirm-verify>' + icon('check') + 'Verificar y publicar</button>';

  openDialog({
    title,
    description: 'Revisa el detalle antes de decidir si este registro pasa al libro público.',
    size: 'md',
    content: parts.join('\n'),
    footer,
    onReady(dialogEl) {
      dialogEl.querySelector('[data-confirm-verify]')?.addEventListener('click', () => {
        try {
          verifyRecord(collection, id);
          dialogEl.close();
          toast('Registro verificado. Ya forma parte del libro público.', 'success');
        } catch (error) {
          toast(error.message || 'No se pudo verificar el registro.', 'error');
        }
      });
    }
  });
}

/* ---------- Formularios ---------- */

function fieldMarkup(label, control, hint = '') {
  return '<label class="form-field"><span class="form-label">' + esc(label) + '</span>' + control + (hint ? '<small class="form-hint">' + esc(hint) + '</small>' : '') + '</label>';
}

function selectWrapMarkup(name, optionsHtml, attrs = '') {
  return '<div class="select-wrap form-select"><select class="control" name="' + esc(name) + '" ' + attrs + '>' + optionsHtml + '</select>' + icon('chevron-down') + '</div>';
}

function itemSuggestionsMarkup() {
  const names = new Set(['Agua (1 L)', 'Arroz', 'Aceite', 'Alimentos no perecibles', 'Kits de higiene', 'Frazadas', 'Kits de abrigo', 'Kits de aseo', 'Leche en polvo', 'Pañales', 'Botiquines', 'Suero oral']);
  for (const collection of ['inKindDonations', 'inKindDeliveries']) {
    for (const record of state?.[collection] || []) {
      for (const item of record.items || []) if (item.name) names.add(item.name);
    }
  }
  return '<datalist id="item-suggestions">' + Array.from(names).sort((a, b) => a.localeCompare(b, 'es')).map((name) => '<option value="' + esc(name) + '"></option>').join('') + '</datalist>';
}

function itemRowMarkup(item = {}) {
  const selectedUnit = item.unit || 'unidades';
  return [
    '<div class="admin-item-row" data-item-row>',
    '  <input class="control" data-item-name list="item-suggestions" placeholder="Insumo (ej. agua, arroz)" value="' + esc(item.name || '') + '" autocomplete="off" aria-label="Nombre del insumo">',
    '  <input class="control admin-item-qty" data-item-qty type="number" min="0.01" step="0.01" inputmode="decimal" value="' + (item.qty ?? 1) + '" aria-label="Cantidad">',
    '  <select class="control admin-item-unit" data-item-unit aria-label="Unidad">' + ITEM_UNITS.map((unit) => '<option value="' + unit + '"' + (unit === selectedUnit ? ' selected' : '') + '>' + unit + '</option>').join('') + '</select>',
    '  <button type="button" class="admin-remove-row" data-remove-item aria-label="Quitar este insumo">' + icon('trash') + '</button>',
    '</div>'
  ].join('\n');
}

function itemsBuilderMarkup(heading, hint) {
  return [
    '<div class="admin-items-head"><h3>' + esc(heading) + '</h3><button type="button" class="btn btn-secondary btn-sm" data-action="add-item-row">' + icon('plus') + 'Agregar insumo</button></div>',
    '<div class="admin-item-rows" data-item-rows>' + itemRowMarkup() + '</div>',
    '<p class="form-hint">' + esc(hint) + '</p>'
  ].join('\n');
}

function wireItemRows(dialogEl) {
  const rows = dialogEl.querySelector('[data-item-rows]');
  if (!rows) return;
  dialogEl.addEventListener('click', (event) => {
    const add = event.target.closest('[data-action="add-item-row"]');
    if (add) {
      rows.insertAdjacentHTML('beforeend', itemRowMarkup());
      rows.lastElementChild?.querySelector('[data-item-name]')?.focus();
      return;
    }
    const remove = event.target.closest('[data-remove-item]');
    if (!remove) return;
    const row = remove.closest('[data-item-row]');
    if (!row) return;
    if (rows.querySelectorAll('[data-item-row]').length > 1) {
      row.remove();
    } else {
      row.querySelectorAll('input').forEach((input) => { input.value = input.matches('[data-item-qty]') ? '1' : ''; });
      const unit = row.querySelector('select');
      if (unit) unit.selectedIndex = 0;
    }
  });
}

function wireTypeToggle(dialogEl, initialType) {
  const buttons = Array.from(dialogEl.querySelectorAll('[data-form-type]'));
  const groups = Array.from(dialogEl.querySelectorAll('[data-form-group]'));
  function apply(type) {
    buttons.forEach((button) => {
      const active = button.dataset.formType === type;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    groups.forEach((group) => {
      const match = group.dataset.formGroup === type;
      group.hidden = !match;
      group.querySelectorAll('input, select, textarea').forEach((control) => { control.disabled = !match; });
    });
  }
  buttons.forEach((button) => button.addEventListener('click', () => apply(button.dataset.formType)));
  apply(initialType);
  return function currentType() {
    return buttons.find((button) => button.classList.contains('is-active'))?.dataset.formType || initialType;
  };
}

function setFormError(form, message) {
  const box = form.querySelector('.form-error');
  if (!box) return;
  box.textContent = message || '';
  box.hidden = !message;
  if (message) box.scrollIntoView({ block: 'nearest' });
}

function readItemsFromForm(form) {
  return Array.from(form.querySelectorAll('[data-item-row]')).map((row) => ({
    name: row.querySelector('[data-item-name]')?.value.trim() || '',
    qty: Number(row.querySelector('[data-item-qty]')?.value),
    unit: row.querySelector('[data-item-unit]')?.value || ''
  })).filter((item) => item.name !== '' || Number.isFinite(item.qty));
}

function openIssueDraft(draft) {
  const anchor = document.createElement('a');
  anchor.href = draft.url;
  anchor.target = '_blank';
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function openDonationForm(preferredType = 'money') {
  if (!state) return;
  const initialType = preferredType === 'kind' ? 'kind' : 'money';
  const today = todayISO();
  const methodOptions = ['Transferencia', 'Tarjeta', 'Efectivo', 'Otro'].map((method) => '<option value="' + method + '">' + method + '</option>').join('');
  const content = [
    '<form id="donation-form" class="admin-form" novalidate>',
    itemSuggestionsMarkup(),
    '<div class="form-type-row"><div class="segmented form-type-toggle" id="donation-form-type" role="group" aria-label="Tipo de donación">',
    '  <button type="button" data-form-type="money" class="' + (initialType === 'money' ? 'is-active' : '') + '" aria-pressed="' + (initialType === 'money') + '">' + icon('banknote') + 'Dinero</button>',
    '  <button type="button" data-form-type="kind" class="' + (initialType === 'kind' ? 'is-active' : '') + '" aria-pressed="' + (initialType === 'kind') + '">' + icon('package') + 'En especie</button>',
    '</div><span class="form-type-hint">¿Qué tipo de aporte vas a registrar?</span></div>',
    '<div class="form-grid two">',
    fieldMarkup('Campaña', selectWrapMarkup('campaign', campaignOptions(state.campaigns[0]?.id || ''), 'required')),
    fieldMarkup('Fecha', '<input class="control" type="date" name="date" required value="' + today + '" max="' + today + '">'),
    '</div>',
    '<div class="form-grid two">',
    '  <label class="form-field" data-donor-field><span class="form-label">Nombre o alias público</span><input class="control" id="donation-donor" name="donor" maxlength="80" placeholder="Ej. Vecinos de Manta" autocomplete="off"><small class="form-hint">Solo se mostrará si no eliges anonimato.</small></label>',
    '  <div class="form-field"><span class="form-label">Privacidad pública</span><label class="form-check"><input type="checkbox" id="donation-anonymous" name="anonymous"><span><strong>Publicar como anónima</strong><small>No mostraremos el nombre en la vitrina.</small></span></label></div>',
    '</div>',
    '<div class="form-grid two" data-form-group="money">',
    fieldMarkup('Monto recibido (USD)', '<div class="input-money"><span>$</span><input class="control" type="number" name="amount" min="0.01" step="0.01" inputmode="decimal" placeholder="0,00" required></div>'),
    fieldMarkup('Método de recepción', selectWrapMarkup('method', methodOptions)),
    '</div>',
    '<label class="form-field" data-form-group="kind"><span class="form-label">Procedencia <em>Opcional</em></span><input class="control" name="origin" maxlength="80" placeholder="Ciudad o sector de origen"><small class="form-hint">Aparecerá como contexto de la donación en especie.</small></label>',
    '<div data-form-group="kind" class="form-items-group">' + itemsBuilderMarkup('Insumos recibidos', 'Indica el nombre, la cantidad y la unidad de cada insumo. Ejemplo: Agua (1 L), 120, botellas.') + '</div>',
    '<label class="form-field"><span class="form-label">Mensaje público <em>Opcional</em></span><textarea class="control" name="message" maxlength="240" rows="2" placeholder="Una frase breve que acompañe tu aporte (máx. 240 caracteres)."></textarea><small class="form-hint">Solo se publica si no marcas la donación como anónima.</small></label>',
    '<div class="form-error" role="alert" hidden></div>',
    '<p class="form-note">' + icon('shield-check') + '<span>' + (CONFIG.demoMode ? 'Se guarda como pendiente de verificación. En esta demo, la evidencia se declara en la conversación de revisión.' : 'Se abrirá un issue en GitHub para revisión. No incluyas datos sensibles: el issue será público.') + '</span></p>',
    '</form>'
  ].join('\n');

  const footer = [
    '<button type="button" class="btn btn-quiet" data-dialog-close>Cancelar</button>',
    '<button type="submit" form="donation-form" class="btn btn-primary">' + icon(CONFIG.demoMode ? 'plus' : 'external-link') + (CONFIG.demoMode ? 'Guardar donación' : 'Abrir borrador en GitHub') + '</button>'
  ].join('');

  openDialog({
    title: 'Registrar donación',
    description: CONFIG.demoMode ? 'El registro entra como pendiente. Luego podrás revisarlo y verificarlo.' : 'Completa los datos. Se abrirá GitHub con el borrador del issue para que lo revises y publiques.',
    size: 'lg',
    content,
    footer,
    onReady(dialogEl) {
      const form = dialogEl.querySelector('#donation-form');
      const currentType = wireTypeToggle(dialogEl, initialType);
      const anonymous = form.querySelector('#donation-anonymous');
      const donorInput = form.querySelector('#donation-donor');
      const donorField = form.querySelector('[data-donor-field]');
      function syncAnonymous() {
        donorInput.disabled = anonymous.checked;
        donorField.classList.toggle('is-muted', anonymous.checked);
      }
      anonymous.addEventListener('change', syncAnonymous);
      syncAnonymous();
      wireItemRows(dialogEl);

      form.addEventListener('submit', (event) => {
        event.preventDefault();
        setFormError(form, '');
        if (!form.checkValidity()) { form.reportValidity(); return; }
        const type = currentType();
        const campaignId = form.querySelector('[name="campaign"]').value;
        const date = form.querySelector('[name="date"]').value;
        const isAnonymous = anonymous.checked;
        const donor = donorInput.value.trim();
        const message = form.querySelector('[name="message"]').value.trim();
        try {
          if (type === 'money') {
            const amount = Number(form.querySelector('[name="amount"]').value);
            const method = form.querySelector('[name="method"]').value;
            if (CONFIG.demoMode) {
              donationTab = 'money';
              addMoneyDonation({ campaignId, date, anonymous: isAnonymous, donor, amount, method, message });
              dialogEl.close();
              toast('Donación registrada como pendiente de verificación.', 'success');
            } else {
              const record = { esquema: 'cuenta-clara/v1', tipo: 'donacion_monetaria', campana: campaignId, fecha: date, anonimo: isAnonymous, monto: amount, metodo: method.toLowerCase(), mensaje: message, evidencia: 'Aporte declarado por la organización y conciliado con su comprobante.' };
              if (!isAnonymous) record.donante = donor;
              const draft = buildIssueDraft(record);
              if (!draft.ok) { setFormError(form, draft.errors.join(' ')); return; }
              openIssueDraft(draft);
              dialogEl.close();
              toast('Se abrió GitHub en una pestaña nueva. Revisa y publica el issue para enviarlo a verificación.', 'info');
            }
          } else {
            const origin = form.querySelector('[name="origin"]').value.trim();
            const items = readItemsFromForm(form);
            if (CONFIG.demoMode) {
              donationTab = 'kind';
              addInKindDonation({ campaignId, date, anonymous: isAnonymous, donor, origin, message, items });
              dialogEl.close();
              toast('Donación en especie registrada como pendiente de verificación.', 'success');
            } else {
              const record = { esquema: 'cuenta-clara/v1', tipo: 'donacion_especie', campana: campaignId, fecha: date, anonimo: isAnonymous, origen: origin, mensaje: message, items: items.map((item) => ({ nombre: item.name, cantidad: item.qty, unidad: item.unit })) };
              if (!isAnonymous) record.donante = donor;
              const draft = buildIssueDraft(record);
              if (!draft.ok) { setFormError(form, draft.errors.join(' ')); return; }
              openIssueDraft(draft);
              dialogEl.close();
              toast('Se abrió GitHub en una pestaña nueva. Revisa y publica el issue para enviarlo a verificación.', 'info');
            }
          }
        } catch (error) {
          setFormError(form, error.message || 'No se pudo guardar el registro.');
        }
      });
    }
  });
}

function openDeliveryForm(preferredType = 'money') {
  if (!state) return;
  const initialType = preferredType === 'kind' ? 'kind' : 'money';
  const today = todayISO();
  const content = [
    '<form id="delivery-form" class="admin-form" novalidate>',
    itemSuggestionsMarkup(),
    '<div class="form-type-row"><div class="segmented form-type-toggle" id="delivery-form-type" role="group" aria-label="Tipo de entrega">',
    '  <button type="button" data-form-type="money" class="' + (initialType === 'money' ? 'is-active' : '') + '" aria-pressed="' + (initialType === 'money') + '">' + icon('banknote') + 'Dinero</button>',
    '  <button type="button" data-form-type="kind" class="' + (initialType === 'kind' ? 'is-active' : '') + '" aria-pressed="' + (initialType === 'kind') + '">' + icon('package') + 'En especie</button>',
    '</div><span class="form-type-hint">Registra una salida de dinero o de insumos.</span></div>',
    '<div class="form-grid two">',
    fieldMarkup('Campaña', selectWrapMarkup('campaign', campaignOptions(state.campaigns[0]?.id || ''), 'required')),
    fieldMarkup('Fecha', '<input class="control" type="date" name="date" required value="' + today + '" max="' + today + '">'),
    '</div>',
    '<label class="form-field"><span class="form-label">Concepto de la entrega</span><input class="control" name="title" required minlength="3" maxlength="120" placeholder="Ej. Jornada de entrega en La Pila"><small class="form-hint">Una frase corta que explique qué se entregó.</small></label>',
    '<label class="form-field"><span class="form-label">Destino o comunidad</span><input class="control" name="destination" required minlength="2" maxlength="140" placeholder="Ej. Montecristi · La Pila"><small class="form-hint">Provincia, cantón, comunidad o ruta.</small></label>',
    '<div class="form-grid two" data-form-group="money">',
    fieldMarkup('Monto entregado (USD)', '<div class="input-money"><span>$</span><input class="control" type="number" name="amount" min="0.01" step="0.01" inputmode="decimal" placeholder="0,00" required></div>'),
    '</div>',
    '<label class="form-field" data-form-group="money"><span class="form-label">Descripción de la entrega</span><textarea class="control" name="description" required minlength="5" maxlength="800" rows="3" placeholder="Qué se compró, a quién se entregó y cualquier detalle útil para la rendición de cuentas."></textarea></label>',
    '<div data-form-group="kind" class="form-items-group">' + itemsBuilderMarkup('Insumos entregados', 'Solo puedes entregar lo que tienes disponible. Si la cantidad supera el stock verificado, el sistema lo impedirá.') + '</div>',
    '<label class="form-field"><span class="form-label">Evidencia que respalda la entrega</span><textarea class="control" name="evidenceText" required minlength="5" maxlength="500" rows="3" placeholder="Ej. Factura 001-245 y acta de entrega firmada por el comité comunitario."></textarea><small class="form-hint">Describe el comprobante, acta o respaldo. No incluyas datos personales sensibles.</small></label>',
    '<div class="form-grid two">',
    fieldMarkup('Referencia de evidencia <em>Opcional</em>', '<input class="control" name="reference" maxlength="60" placeholder="Ej. FAC-001-245">'),
    '</div>',
    '<div class="form-error" role="alert" hidden></div>',
    '<p class="form-note">' + icon('shield-check') + '<span>' + (CONFIG.demoMode ? 'La entrega entra como pendiente. Revísala y verifícala para que pase al libro público y sume en el total entregado.' : 'Se abrirá un issue en GitHub con el borrador. No se publicará hasta que una persona mantenedora lo verifique.') + '</span></p>',
    '</form>'
  ].join('\n');

  const footer = [
    '<button type="button" class="btn btn-quiet" data-dialog-close>Cancelar</button>',
    '<button type="submit" form="delivery-form" class="btn btn-primary">' + icon(CONFIG.demoMode ? 'plus' : 'external-link') + (CONFIG.demoMode ? 'Guardar entrega' : 'Abrir borrador en GitHub') + '</button>'
  ].join('');

  openDialog({
    title: 'Registrar entrega',
    description: CONFIG.demoMode ? 'La entrega entra como pendiente. Revísala y verifícala para publicarla y sumarla al total entregado.' : 'Completa los datos. Se abrirá GitHub con el borrador del issue para que lo revises y publiques.',
    size: 'lg',
    content,
    footer,
    onReady(dialogEl) {
      const form = dialogEl.querySelector('#delivery-form');
      const currentType = wireTypeToggle(dialogEl, initialType);
      wireItemRows(dialogEl);

      form.addEventListener('submit', (event) => {
        event.preventDefault();
        setFormError(form, '');
        if (!form.checkValidity()) { form.reportValidity(); return; }
        const type = currentType();
        const campaignId = form.querySelector('[name="campaign"]').value;
        const date = form.querySelector('[name="date"]').value;
        const title = form.querySelector('[name="title"]').value.trim();
        const destination = form.querySelector('[name="destination"]').value.trim();
        const description = form.querySelector('[name="description"]')?.value.trim() || '';
        const evidenceText = form.querySelector('[name="evidenceText"]').value.trim();
        const reference = form.querySelector('[name="reference"]').value.trim();
        try {
          if (type === 'money') {
            const amount = Number(form.querySelector('[name="amount"]').value);
            if (CONFIG.demoMode) {
              deliveryTab = 'all';
              addMoneyDelivery({ campaignId, date, title, destination, description, amount, evidenceText, reference });
              dialogEl.close();
              toast('Entrega registrada como pendiente de verificación.', 'success');
            } else {
              const record = { esquema: 'cuenta-clara/v1', tipo: 'entrega_dinero', campana: campaignId, fecha: date, titulo: title, descripcion: description, monto: amount, destino: destination, evidencia: evidenceText };
              if (reference) record.referencia = reference;
              const draft = buildIssueDraft(record);
              if (!draft.ok) { setFormError(form, draft.errors.join(' ')); return; }
              openIssueDraft(draft);
              dialogEl.close();
              toast('Se abrió GitHub en una pestaña nueva. Revisa y publica el issue para enviarlo a verificación.', 'info');
            }
          } else {
            const items = readItemsFromForm(form);
            if (CONFIG.demoMode) {
              deliveryTab = 'all';
              addInKindDelivery({ campaignId, date, title, destination, evidenceText, reference, items });
              dialogEl.close();
              toast('Entrega en especie registrada como pendiente de verificación.', 'success');
            } else {
              const record = { esquema: 'cuenta-clara/v1', tipo: 'entrega_especie', campana: campaignId, fecha: date, titulo: title, destino: destination, evidencia: evidenceText, items: items.map((item) => ({ nombre: item.name, cantidad: item.qty, unidad: item.unit })) };
              if (reference) record.referencia = reference;
              const draft = buildIssueDraft(record);
              if (!draft.ok) { setFormError(form, draft.errors.join(' ')); return; }
              openIssueDraft(draft);
              dialogEl.close();
              toast('Se abrió GitHub en una pestaña nueva. Revisa y publica el issue para enviarlo a verificación.', 'info');
            }
          }
        } catch (error) {
          setFormError(form, error.message || 'No se pudo guardar la entrega.');
        }
      });
    }
  });
}

/* ---------- Eventos globales ---------- */

function setSidebar(open) {
  sidebarOpen = Boolean(open);
  const sidebar = document.getElementById('admin-sidebar');
  const scrim = document.getElementById('admin-scrim');
  const menu = document.querySelector('.admin-menu-btn');
  sidebar?.classList.toggle('is-open', sidebarOpen);
  scrim?.classList.toggle('is-visible', sidebarOpen);
  document.body.classList.toggle('admin-nav-open', sidebarOpen);
  menu?.setAttribute('aria-expanded', String(sidebarOpen));
  if (sidebarOpen) sidebar?.querySelector('a, button')?.focus();
}

function closeSidebar() { if (sidebarOpen) setSidebar(false); }

async function handleRootClick(event) {
  if (event.target.closest('.admin-nav a, .admin-bottom-nav a')) {
    closeSidebar();
    return;
  }
  if (event.target.id === 'admin-scrim') {
    closeSidebar();
    return;
  }
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;
  if (action === 'toggle-menu') { setSidebar(!sidebarOpen); return; }
  if (action === 'close-menu') { closeSidebar(); return; }
  if (action === 'new-donation') {
    const requested = target.dataset.kind;
    const defaultType = target.closest('#admin-view')?.querySelector('[data-action="new-donation"]') === target && getRouteFromHash() === 'donaciones' ? donationTab : 'money';
    openDonationForm(requested || defaultType);
    return;
  }
  if (action === 'new-delivery') {
    const requested = target.dataset.kind;
    openDeliveryForm(requested || (deliveryTab === 'kind' ? 'kind' : 'money'));
    return;
  }
  if (action === 'donation-tab') { donationTab = target.dataset.tab === 'kind' ? 'kind' : 'money'; donationLimit = 10; renderRoute(); return; }
  if (action === 'delivery-tab') { deliveryTab = ['all', 'money', 'kind'].includes(target.dataset.tab) ? target.dataset.tab : 'all'; deliveryLimit = 10; renderRoute(); return; }
  if (action === 'clear-donation-filters') { donationQuery = ''; donationCampaign = ''; donationLimit = 10; renderRoute(); return; }
  if (action === 'clear-delivery-filters') { deliveryQuery = ''; deliveryCampaign = ''; deliveryLimit = 10; renderRoute(); return; }
  if (action === 'donations-more') { donationLimit += 10; refreshDonationsTable(); return; }
  if (action === 'deliveries-more') { deliveryLimit += 10; refreshDeliveriesTable(); return; }
  if (action === 'review-record') { openRecordDetail(target.dataset.collection, target.dataset.recordId); return; }
  if (action === 'copy-campaign-link') {
    const url = new URL('campana.html?id=' + encodeURIComponent(target.dataset.campaignId || ''), window.location.href).href;
    const ok = await copyText(url);
    toast(ok ? 'Enlace de la campaña copiado.' : 'No se pudo copiar el enlace.', ok ? 'success' : 'error');
    return;
  }
  if (action === 'export-backup') {
    downloadFile('cuenta-clara-respaldo-' + todayISO() + '.json', exportBackup(), 'application/json;charset=utf-8');
    toast('Respaldo JSON descargado.', 'success');
    return;
  }
  if (action === 'import-backup') { document.getElementById('admin-import-input')?.click(); return; }
  if (action === 'reset-demo') {
    const confirmed = await confirmDialog({
      title: '¿Restablecer los datos de ejemplo?',
      message: 'Se descartarán todos los cambios guardados en este navegador y volverán las donaciones y entregas originales de la demostración. Esta acción no se puede deshacer.',
      confirmLabel: 'Sí, restablecer',
      cancelLabel: 'Cancelar',
      tone: 'danger'
    });
    if (confirmed) {
      resetDemo();
      toast('Los datos de ejemplo fueron restablecidos.', 'success');
    }
    return;
  }
  if (action === 'refresh-live') {
    await refreshLive({ force: true });
    if (status.error) toast(status.error, 'error');
    else toast('Libro actualizado desde GitHub.', 'success');
    return;
  }
}

function wireGlobalEvents() {
  appRoot.addEventListener('click', handleRootClick);
  appRoot.addEventListener('input', (event) => {
    if (event.target.id === 'donation-search') { donationQuery = event.target.value; donationLimit = 10; refreshDonationsTable(); }
    else if (event.target.id === 'delivery-search') { deliveryQuery = event.target.value; deliveryLimit = 10; refreshDeliveriesTable(); }
  });
  appRoot.addEventListener('change', (event) => {
    if (event.target.id === 'donation-campaign-filter') { donationCampaign = event.target.value; donationLimit = 10; refreshDonationsTable(); }
    else if (event.target.id === 'delivery-campaign-filter') { deliveryCampaign = event.target.value; deliveryLimit = 10; refreshDeliveriesTable(); }
  });
  window.addEventListener('hashchange', () => {
    closeSidebar();
    renderRoute({ scroll: true });
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && sidebarOpen) closeSidebar();
  });
  window.addEventListener('resize', () => { if (sidebarOpen && window.innerWidth > 1024) closeSidebar(); });

  const importInput = document.getElementById('admin-import-input');
  importInput?.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importBackup(text);
      toast('Respaldo importado. El panel ya muestra los datos restaurados.', 'success');
    } catch (error) {
      toast(error.message || 'No se pudo importar el archivo.', 'error');
    } finally {
      importInput.value = '';
    }
  });
}

async function boot() {
  initShell();
  wireGlobalEvents();
  if (!ROUTE_META[window.location.hash.replace('#', '')]) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search + '#resumen');
  }
  try {
    const initial = await initStore();
    state = initial;
    status = getStatus();
    subscribe((nextState, nextStatus) => {
      state = nextState;
      status = nextStatus;
      renderRoute();
    });
    renderRoute();
  } catch (error) {
    console.error(error);
    appRoot.innerHTML = '<div class="admin-boot admin-boot-error"><strong>No pudimos abrir el panel.</strong><span>' + esc(error.message || 'Recarga la página para intentarlo de nuevo.') + '</span></div>';
  }
}

boot();
