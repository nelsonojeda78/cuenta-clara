import { CONFIG, REPO_URL, ISSUES_URL, docsUrl } from './config.js';
import { brandMark } from './layout.js';
import { icon, iconSprite, escapeHtml, openDialog, confirmDialog, toast, downloadFile, copyText } from './ui.js';
import {
  initStore, getState, getStatus, subscribe, addMoneyDonation, addInKindDonation, addMoneyDelivery,
  addInKindDelivery, verifyRecord, resetDemo, exportBackup, importBackup, todayISO, refreshLive,
  saveCampaign, deleteCampaign, saveOrganization, moderateRecord, updateRecord, RECORD_COLLECTIONS
} from './store.js';
import {
  overallStats, campaignStats, movements, donorWall, inventoryForCampaign, pendingItems, formatUSD,
  formatNumber, formatPercent, formatDate, relativeDay, getCampaign, organizationForCampaign,
  donorDisplayName, summarizeItems, initialsFor, toneFor, isVerified, byDateDesc, itemMeta,
  reviewStatusOf, rejectedItems, CAMPAIGN_STATE_LABELS
} from './data.js';
import { buildIssueDraft } from './github.js';
import { formatWhatsappNumber } from './whatsapp.js';
import { downloadDonationActa } from './acta.js';
import { initOffline, getSyncState, subscribeSync, flushOutbox, clearOutbox, enqueueMutation, sanitizeOfflineDonationPayload } from './offline.js';
import {
  initAuth, getCurrentUser, subscribeAuth, logout, ROLE_META, listUsers, getUserById, getActorLabel,
  createUser, updateUser, resetAuthDemo, canCreateCampaign, canEditCampaign, canDeleteCampaign, canModerateCampaign,
  canModerateRecord, canVerifyRecord, canEditRecord, canCreateRecord, canManageTeam,
  canManageOrganizations, isAdmin, isGlobalModerator, scopeStateForUser
} from './auth.js';

const appRoot = document.getElementById('admin-app');
const ITEM_UNITS = ['unidades', 'botellas', 'kits', 'kg', 'litros', 'paquetes', 'sobres', 'raciones', 'cajas'];
const ROUTES = [
  { id: 'resumen', label: 'Resumen', icon: 'layout-dashboard', kicker: 'Vista general', title: 'Resumen' },
  { id: 'donaciones', label: 'Donaciones', icon: 'heart', kicker: 'Ingresos', title: 'Donaciones' },
  { id: 'entregas', label: 'Entregas', icon: 'boxes', kicker: 'Salidas', title: 'Entregas' },
  { id: 'inventario', label: 'Inventario', icon: 'package', kicker: 'Existencias', title: 'Inventario' },
  { id: 'campanas', label: 'Campañas', icon: 'clipboard-check', kicker: 'Campañas', title: 'Campañas' },
  { id: 'equipo', label: 'Equipo y organizaciones', icon: 'users', kicker: 'Accesos', title: 'Equipo y organizaciones' },
  { id: 'ajustes', label: 'Ajustes', icon: 'settings', kicker: 'Configuración', title: 'Ajustes' }
];
const ROUTE_META = Object.fromEntries(ROUTES.map((route) => [route.id, route]));

let state = null;
let status = {};
let currentUser = null;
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
  if (!currentUser) return;
  const modePill = CONFIG.demoMode ? 'v0.3.1 · autenticación local' : 'Lectura desde GitHub';
  const modeTitle = CONFIG.demoMode ? 'Datos y sesión locales' : 'Libro conectado';
  const modeText = CONFIG.demoMode
    ? 'Cuentas, contraseñas y cambios viven solo en este navegador. La cola offline se sincroniza localmente; en producción se conecta al backend.'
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
    navRoutes().map((route) => '<a class="admin-nav-link" href="#' + route.id + '" data-nav="' + route.id + '">' + icon(route.icon) + '<span>' + route.label + '</span><span class="admin-nav-badge" data-badge="' + route.id + '" hidden></span></a>').join('\n'),
    '    </nav>',
    '    <p class="admin-nav-label admin-nav-label-secondary">Portal público</p>',
    '    <nav class="admin-nav admin-nav-secondary" aria-label="Enlaces al sitio público">',
    '      <a class="admin-nav-link" href="transparencia.html" target="_blank" rel="noopener">' + icon('file-text') + '<span>Libro abierto</span>' + icon('arrow-up-right', 'admin-nav-external') + '</a>',
    '      <a class="admin-nav-link" href="index.html" target="_blank" rel="noopener">' + icon('arrow-up-right') + '<span>Sitio de campañas</span></a>',
    '    </nav>',
    '    <div class="admin-sidebar-bottom">',
    '      <div class="admin-mode-card"><span class="admin-mode-icon">' + icon(CONFIG.demoMode ? 'info' : 'shield-check') + '</span><span class="admin-mode-label">' + modePill + '</span><strong>' + modeTitle + '</strong><p>' + modeText + '</p><a href="transparencia.html">Ver portal público ' + icon('arrow-right') + '</a></div>',
    '      <div class="admin-user" id="admin-user"></div>',
    '    </div>',
    '  </aside>',
    '  <div class="admin-scrim" id="admin-scrim" aria-hidden="true"></div>',
    '  <div class="admin-main">',
    '    <header class="admin-topbar">',
    '      <button type="button" class="admin-menu-btn" data-action="toggle-menu" aria-controls="admin-sidebar" aria-expanded="false" aria-label="Abrir menú de navegación">' + icon('menu') + '</button>',
    '      <div class="admin-topbar-copy"><span class="admin-top-kicker" id="admin-top-kicker">Vista general</span><h1 id="admin-top-title">Resumen</h1></div>',
    '      <div class="admin-topbar-right"><span class="admin-source-pill" id="admin-source-pill"><span class="live-dot" aria-hidden="true"></span>' + (CONFIG.demoMode ? 'v0.3.1 · sesión local' : 'GitHub · verificado') + '</span><a class="admin-topbar-link" href="transparencia.html" target="_blank" rel="noopener" aria-label="Ver libro público"><span>Ver libro público</span>' + icon('arrow-up-right') + '</a></div>',
    '    </header>',
    '    <div class="sync-banner" id="sync-banner" role="status" aria-live="polite" hidden></div>',
    '    <main class="admin-content" id="admin-view" tabindex="-1"></main>',
    '  </div>',
    '</div>',
    '<nav class="admin-bottom-nav" aria-label="Navegación rápida">',
    ROUTES.slice(0, 5).map((route) => '<a href="#' + route.id + '" data-bottom-nav="' + route.id + '">' + icon(route.icon) + '<span>' + route.label + '</span></a>').join(''),
    '</nav>'
  ].join('\n');
}

function setText(selector, value) {
  document.querySelectorAll(selector).forEach((node) => { node.textContent = value; });
}

function navRoutes() {
  return ROUTES.filter((route) => route.id !== 'equipo' || isAdmin(currentUser));
}

function updateShellUser() {
  const root = document.getElementById('admin-user');
  if (!root || !currentUser) return;
  const org = getState()?.organizations?.find((entry) => entry.id === currentUser.organizationId);
  const scope = currentUser.role === 'admin'
    ? 'Todas las organizaciones'
    : (currentUser.role === 'moderator' && !currentUser.organizationId ? 'Moderación global' : (org?.nombre || 'Sin organización'));
  root.innerHTML = [
    '<span class="avatar tone-2" aria-hidden="true">' + esc(initialsFor(currentUser.name)) + '</span>',
    '<div class="admin-user-copy"><strong>' + esc(currentUser.name) + '</strong><small>' + esc((ROLE_META[currentUser.role]?.label || 'Usuario') + ' · ' + scope) + '</small></div>',
    '<button type="button" class="admin-logout" data-action="logout" aria-label="Cerrar sesión" title="Cerrar sesión">' + icon('log-out') + '</button>'
  ].join('');
  const greeting = document.getElementById('admin-top-kicker');
  if (greeting && currentUser.role !== 'admin') {
    // El kicker lo actualiza la navegación; se conserva el contexto de la ruta.
  }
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
    equipo: renderTeamView,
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

function reviewBadge(record) {
  const status = reviewStatusOf(record);
  const map = {
    verificado: { cls: 'status-verified', icon: 'check-circle', label: 'Verificado' },
    rechazado: { cls: 'status-rejected', icon: 'alert', label: 'Con observaciones' },
    pendiente: { cls: 'status-pending', icon: 'clock', label: 'Por verificar' }
  };
  const meta = map[status] || map.pendiente;
  return '<span class="status-badge ' + meta.cls + '">' + icon(meta.icon) + meta.label + '</span>';
}

function canCreateAnyRecord() {
  return Boolean(currentUser && state && state.campaigns.some((campaign) => canCreateRecord(currentUser, campaign)));
}

function canModerateAnyRecord() {
  return Boolean(currentUser && state && state.campaigns.some((campaign) => canModerateCampaign(currentUser, campaign)));
}

function recordActionLabel(record) {
  const campaign = getCampaign(state?.campaigns || [], record.campaignId);
  if (canModerateRecord(currentUser, record, campaign) && !record.verified) return 'Revisar';
  return 'Ver';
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
  const rejected = rejectedItems(currentState);
  const canRecord = canCreateAnyRecord();
  const totalGoal = currentState.campaigns.reduce((sum, campaign) => sum + (Number(campaign.metaUsd) || 0), 0);
  const pendingMarkup = pending.length
    ? '<div class="admin-pending-list">' + pending.slice(0, 5).map((item) => {
        const descriptor = pendingDescriptor(item);
        return [
          '<div class="admin-pending-row">',
          '  <span class="admin-pending-glyph">' + icon(descriptor.glyph) + '</span>',
          '  <div class="admin-pending-copy"><strong>' + esc(descriptor.title) + '</strong><small>' + esc(descriptor.meta) + '</small></div>',
          '  <button type="button" class="admin-row-link" data-action="review-record" data-collection="' + descriptor.collection + '" data-record-id="' + esc(descriptor.id) + '">' + (canModerateAnyRecord() ? 'Revisar' : 'Ver') + '</button>',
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
      canRecord ? 'Registra aportes y entregas, revisa evidencias y decide qué pasa al libro público. Lo pendiente no suma en los totales públicos.' : 'Consulta los movimientos de tu organización y revisa la evidencia antes de publicar. Lo pendiente no suma en los totales públicos.',
      canRecord ? '<button type="button" class="btn btn-primary" data-action="new-donation" data-kind="money">' + icon('plus') + 'Registrar donación</button><button type="button" class="btn btn-secondary" data-action="new-delivery">' + icon('plus') + 'Registrar entrega</button>' : ''
    ),
    rejected.length ? '<div class="admin-alert-box">' + icon('alert') + '<p><strong>Tienes ' + rejected.length + ' registro' + (rejected.length === 1 ? '' : 's') + ' con observaciones de moderación.</strong> Abre cada registro para leer el motivo, corrígelo y reenvíalo.</p></div>' : '',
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
    '<p class="admin-footnote">' + icon('shield-check') + ' Los totales públicos se calculan solo con registros verificados. Hay ' + pending.length + ' pendientes de revisión y ' + rejected.length + ' con observaciones.</p>'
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
        '  <td data-label="Donante"><div class="admin-person">' + avatar + '<div><strong>' + esc(donorDisplayName(record)) + '</strong><small>' + (anonymous ? 'Identidad reservada' : esc(record.method || 'Donación en especie')) + '</small></div></div></td>',
        '  <td data-label="Campaña"><span class="admin-campaign-cell">' + esc(campaignTitle(record.campaignId)) + '</span></td>',
        '  <td class="admin-cell-date" data-label="Fecha">' + esc(formatDate(record.date)) + '</td>',
        '  <td data-label="Detalle">' + detail + '</td>',
        '  <td data-label="Estado">' + reviewBadge(record) + '</td>',
        '  <td class="admin-cell-action"><button type="button" class="admin-row-link" data-action="review-record" data-collection="' + collection + '" data-record-id="' + esc(record.id) + '">' + recordActionLabel(record) + '</button></td>',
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
  const pendingDonations = currentState.moneyDonations.filter((record) => reviewStatusOf(record) === 'pendiente').length + currentState.inKindDonations.filter((record) => reviewStatusOf(record) === 'pendiente').length;
  const rejectedDonations = currentState.moneyDonations.filter((record) => reviewStatusOf(record) === 'rechazado').length + currentState.inKindDonations.filter((record) => reviewStatusOf(record) === 'rechazado').length;
  const canRecord = canCreateAnyRecord();
  const overall = overallStats(currentState);
  const verifiedKind = currentState.inKindDonations.filter(isVerified).length;
  return [
    pageIntro(
      'Ingresos',
      'Cada aporte empieza <em>con un registro.</em>',
      'Registra donaciones de dinero o en especie. Entran como pendientes: solo cuando verificas su respaldo pasan a la vitrina y a los totales públicos.',
      canRecord ? '<button type="button" class="btn btn-primary" data-action="new-donation">' + icon('plus') + 'Registrar donación</button>' : ''
    ),
    '<div class="admin-mini-metrics">',
    miniMetric('Recaudado verificado', formatUSD(overall.raised), formatPercent(overall.executionPct, 0) + ' ya entregado'),
    miniMetric('Donaciones en especie', formatNumber(verifiedKind), 'Verificadas y en inventario'),
    miniMetric('Aportes por verificar', formatNumber(pendingDonations), rejectedDonations ? rejectedDonations + ' con observaciones' : 'No suman al libro público'),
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
        '  <td class="admin-cell-date" data-label="Fecha">' + esc(formatDate(record.date)) + '</td>',
        '  <td data-label="Entrega"><div class="admin-delivery-cell"><strong>' + esc(record.title) + '</strong><small>' + esc(type === 'money' ? record.description : (record.destination || 'Entrega de insumos')) + '</small></div></td>',
        '  <td data-label="Campaña"><span class="admin-campaign-cell">' + esc(campaignTitle(record.campaignId)) + '</span></td>',
        '  <td data-label="Monto / insumos">' + detail + '</td>',
        '  <td data-label="Evidencia"><div class="admin-evidence-cell"><strong>' + esc(record.evidence?.ref || 'Evidencia') + '</strong><small>' + esc(record.evidence?.tipo || 'Respaldo declarado') + '</small></div></td>',
        '  <td data-label="Estado">' + reviewBadge(record) + '</td>',
        '  <td class="admin-cell-action"><button type="button" class="admin-row-link" data-action="review-record" data-collection="' + collection + '" data-record-id="' + esc(record.id) + '">' + recordActionLabel(record) + '</button></td>',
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
  const pendingDeliveries = allRows.filter((row) => reviewStatusOf(row.record) === 'pendiente').length;
  const rejectedDeliveries = allRows.filter((row) => reviewStatusOf(row.record) === 'rechazado').length;
  const verifiedCount = allRows.filter((row) => isVerified(row.record)).length;
  const canRecord = canCreateAnyRecord();
  return [
    pageIntro(
      'Salidas',
      'Que cada entrega <em>deje rastro.</em>',
      'Registra compras, salidas de dinero y entregas en especie. Cada movimiento necesita destino y una referencia de evidencia antes de publicarse.',
      canRecord ? '<button type="button" class="btn btn-primary" data-action="new-delivery">' + icon('plus') + 'Registrar entrega</button>' : ''
    ),
    '<div class="admin-mini-metrics">',
    miniMetric('Entregas verificadas', formatNumber(verifiedCount), 'De dinero y de insumos'),
    miniMetric('Ejecutado en dinero', formatUSD(verifiedMoney.reduce((sum, record) => sum + (Number(record.amount) || 0), 0)), 'Con evidencia revisada'),
    miniMetric('Entregas por verificar', formatNumber(pendingDeliveries), rejectedDeliveries ? rejectedDeliveries + ' con observaciones' : 'Aún no suman al libro'),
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
      '  <div class="admin-card-head"><div><span class="admin-kicker">' + esc(campaign.provincia) + ' · ' + esc(CAMPAIGN_STATE_LABELS[campaign.estado] || 'Activa') + '</span><h3>' + esc(campaign.titulo) + '</h3><p>' + esc(org?.nombre || 'Organización aliada') + '</p></div>' + (campaign.estado === 'borrador' ? '<span class="status-badge status-pending">' + icon('pencil') + 'Borrador privado</span>' : '<a class="admin-card-link" href="campana.html?id=' + encodeURIComponent(campaign.id) + '" target="_blank" rel="noopener">Ver campaña ' + icon('arrow-up-right') + '</a>') + '</div>',
      '  <div class="admin-inventory-list">' + rows + '</div>',
      '</section>'
    ].join('\n');
  }).join('\n');

  return [
    pageIntro(
      'Existencias',
      'Lo que entra se cuenta. <em>Lo que sale, también.</em>',
      'El inventario se calcula automáticamente con las donaciones y entregas en especie verificadas. Una salida no puede superar lo que hay disponible.',
      canCreateAnyRecord() ? '<button type="button" class="btn btn-secondary" data-action="new-donation" data-kind="kind">' + icon('plus') + 'Registrar entrada</button><button type="button" class="btn btn-primary" data-action="new-delivery" data-kind="kind">' + icon('plus') + 'Registrar salida</button>' : ''
    ),
    '<div class="admin-mini-metrics">',
    miniMetric('Insumos monitoreados', formatNumber(totalItems), 'En ' + inventories.length + ' campañas'),
    miniMetric('Campañas con inventario', formatNumber(inventories.filter((entry) => entry.items.length > 0).length), 'Con al menos un insumo'),
    miniMetric('Bajo disponibilidad', formatNumber(lowItems), 'Menos del 25 % de lo recibido'),
    '</div>',
    '<div class="admin-inventory-grid">' + cards + '</div>',
    '<p class="admin-footnote">' + icon('info') + ' El stock disponible es lo recibido verificado menos lo entregado verificado. Los registros pendientes no alteran estas cifras hasta ser confirmados.</p>'
  ].join('\n');
}

/* ---------- Campañas ---------- */

function campaignStateBadge(estado) {
  const map = { borrador: 'status-neutral', activa: 'status-verified', pausada: 'status-pending', finalizada: 'status-neutral' };
  const glyph = { borrador: 'pencil', activa: 'circle-check-big', pausada: 'clock', finalizada: 'check' };
  return '<span class="status-badge ' + (map[estado] || 'status-neutral') + '">' + icon(glyph[estado] || 'flag') + (CAMPAIGN_STATE_LABELS[estado] || estado) + '</span>';
}

function renderCampaignsView(currentState) {
  const canCreate = canCreateCampaign(currentUser);
  const counts = { borrador: 0, activa: 0, pausada: 0, finalizada: 0 };
  currentState.campaigns.forEach((campaign) => { counts[campaign.estado] = (counts[campaign.estado] || 0) + 1; });
  const cards = currentState.campaigns.length ? currentState.campaigns.map((campaign) => {
    const stats = campaignStats(currentState, campaign.id);
    const org = organizationForCampaign(currentState, campaign);
    const pct = Math.min(100, stats.goalPct || 0);
    const isDraft = campaign.estado === 'borrador';
    const canEdit = canEditCampaign(currentUser, campaign);
    return [
      '<article class="admin-campaign-card" data-campaign-id="' + esc(campaign.id) + '">',
      '  <div class="admin-campaign-cover tema-' + esc(campaign.tema) + '">',
      '    <span class="chip"><span class="pill-dot" aria-hidden="true"></span> ' + esc(campaign.provincia) + '</span>',
      '    <span class="admin-campaign-cover-symbol" aria-hidden="true">' + icon(symbolForTheme(campaign.tema)) + '</span>',
      '    <span class="admin-campaign-cover-label">' + esc(campaign.categoria) + '</span>',
      '  </div>',
      '  <div class="admin-campaign-body">',
      '    <div class="admin-campaign-org"><span class="campaign-org-dot">' + esc(org?.initials || '') + '</span>' + esc(org?.nombre || 'Organización aliada') + '</div>',
      '    <h3>' + esc(campaign.titulo) + '</h3>',
      '    <p class="admin-campaign-summary">' + esc(campaign.resumen) + '</p>',
      '    <div class="admin-campaign-state-row">' + campaignStateBadge(campaign.estado) + '<span class="admin-campaign-id">/' + esc(campaign.id) + '</span>' + (isDraft ? '<span class="admin-campaign-draft-note">No visible en el portal</span>' : '') + (campaign.whatsapp ? '<span class="admin-channel-chip is-on" title="' + esc(campaign.whatsapp.contacto) + '">' + icon('whatsapp') + 'WhatsApp</span>' : '<span class="admin-channel-chip">' + icon('whatsapp') + 'Sin WhatsApp</span>') + '</div>',
      '    <div class="admin-campaign-progress-head"><span><b class="num">' + formatUSD(stats.raised) + '</b> de ' + formatUSD(stats.metaUsd) + '</span><span>' + Math.round(pct) + '% de la meta</span></div>',
      '    <div class="admin-progress" role="progressbar" aria-label="Avance de ' + esc(campaign.titulo) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct) + '"><span style="width:' + pct.toFixed(1) + '%"></span></div>',
      '    <div class="admin-campaign-stats"><div><small>Entregado</small><strong class="num">' + formatUSD(stats.delivered) + '</strong></div><div><small>Aportes</small><strong class="num">' + formatNumber(stats.contributions) + '</strong></div><div><small>Saldo</small><strong class="num">' + formatUSD(stats.balance) + '</strong></div></div>',
      '    <div class="admin-campaign-actions">' + (canEdit ? '<button type="button" class="btn btn-primary btn-sm" data-action="edit-campaign" data-campaign-id="' + esc(campaign.id) + '">' + icon('pencil') + 'Editar campaña</button>' : '') + (!isDraft ? '<a class="btn btn-secondary btn-sm" href="campana.html?id=' + encodeURIComponent(campaign.id) + '" target="_blank" rel="noopener">Ver página pública ' + icon('arrow-up-right') + '</a><button type="button" class="btn btn-quiet btn-sm" data-action="copy-campaign-link" data-campaign-id="' + esc(campaign.id) + '">' + icon('copy') + 'Copiar enlace</button>' : '') + '</div>',
      '  </div>',
      '</article>'
    ].join('\n');
  }).join('\n') : '<div class="empty-state admin-empty-wide"><span class="empty-state-icon">' + icon('clipboard-check') + '</span><h3>Aún no hay campañas en tu ámbito</h3><p>Crea la primera campaña como borrador, termina de armarla y publícala cuando esté lista.</p>' + (canCreate ? '<button type="button" class="btn btn-primary" data-action="new-campaign">' + icon('plus') + 'Crear campaña</button>' : '') + '</div>';

  return [
    pageIntro(
      'Campañas',
      'Tus campañas, <em>bajo control.</em>',
      'Crea, edita y publica las campañas de tu organización desde el panel. Lo que guardas como borrador no aparece en el portal ni suma en las cifras públicas.',
      (canCreate ? '<button type="button" class="btn btn-primary" data-action="new-campaign">' + icon('plus') + 'Nueva campaña</button>' : '') + '<a class="btn btn-secondary" href="index.html#campanas" target="_blank" rel="noopener">' + icon('arrow-up-right') + 'Ver portal público</a>'
    ),
    '<div class="admin-mini-metrics">',
    miniMetric('Campañas en tu ámbito', formatNumber(currentState.campaigns.length), currentState.organizations.length === 1 ? currentState.organizations[0].nombre : 'Todas las organizaciones'),
    miniMetric('Publicadas y activas', formatNumber(counts.activa || 0), (counts.pausada || 0) + ' pausadas · ' + (counts.finalizada || 0) + ' finalizadas'),
    miniMetric('Borradores privados', formatNumber(counts.borrador || 0), 'No visibles en el portal público'),
    '</div>',
    '<div class="admin-campaign-grid">' + cards + '</div>',
    '<div class="admin-note">' + icon('info') + '<div><strong>Cómo funciona la publicación.</strong> Un borrador solo lo ve tu equipo. Al cambiar su estado a <em>Activa</em>, la campaña aparece en el portal y admite nuevos registros. <em>Pausada</em> y <em>Finalizada</em> siguen visibles para rendir cuentas, pero no aceptan movimientos nuevos. Todo cambio queda identificado con quién lo hizo.</div></div>'
  ].join('\n');
}

/* ---------- Ajustes ---------- */

function formatMoment(iso) {
  if (!iso) return 'Sin registros todavía';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Sin registros todavía';
  return date.toLocaleString('es-EC', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function syncServiceWorkerLabel(value) {
  return ({ ready: 'Activa', installing: 'Instalando…', updating: 'Actualizando…', unsupported: 'No disponible', insecure: 'Requiere HTTPS', error: 'No se pudo registrar', inactive: 'Inactiva' })[value] || 'Inactiva';
}

function updateSyncUI() {
  const sync = getSyncState();
  const banner = document.getElementById('sync-banner');
  if (banner) {
    let tone = '';
    let content = '';
    if (!sync.online) {
      tone = 'offline';
      content = icon('wifi-off') + '<span><strong>Sin conexión.</strong> ' + (sync.pending ? sync.pending + ' cambio' + (sync.pending === 1 ? '' : 's') + ' en cola; se sincronizar' + (sync.pending === 1 ? 'á' : 'án') + ' automáticamente al volver la señal.' : 'Puedes seguir registrando donaciones y entregas; se guardarán en este dispositivo.') + '</span>';
    } else if (sync.syncing) {
      tone = 'syncing';
      content = icon('cloud') + '<span><strong>Sincronizando…</strong> ' + sync.pending + ' cambio' + (sync.pending === 1 ? '' : 's') + ' en cola.</span>';
    } else if (sync.pending > 0) {
      tone = 'pending';
      content = icon('cloud-off') + '<span><strong>' + sync.pending + ' cambio' + (sync.pending === 1 ? '' : 's') + ' pendiente' + (sync.pending === 1 ? '' : 's') + '.</strong> ' + (sync.lastError ? 'No se pudo sincronizar: ' + esc(sync.lastError) + ' Se reintentará automáticamente.' : 'Se reintentará automáticamente al recuperar la conexión.') + '</span>';
    } else if (sync.lastError) {
      tone = 'error';
      content = icon('alert') + '<span><strong>No se pudo completar la sincronización.</strong> ' + esc(sync.lastError) + '</span>';
    } else if (sync.flash === 'synced') {
      tone = 'synced';
      content = icon('check-circle') + '<span><strong>Cambios sincronizados.</strong> ' + (CONFIG.demoMode ? 'La cola local quedó vacía.' : 'El libro ya está actualizado.') + '</span>';
    }
    banner.hidden = !content;
    banner.dataset.state = tone;
    banner.innerHTML = content;
  }
  const card = document.getElementById('settings-sync-card');
  if (card) card.innerHTML = settingsSyncCardMarkup();
}

function settingsSyncCardMarkup() {
  const sync = getSyncState();
  const lastSync = sync.lastSyncAt ? formatMoment(sync.lastSyncAt) : 'Aún no hay envíos en esta sesión';
  return [
    '<div class="admin-card-head"><div><span class="admin-kicker">Continuidad</span><h3>Trabajo sin conexión</h3><p>Registra en campo y sincroniza al recuperar la señal.</p></div><span class="status-badge ' + (sync.online ? 'status-verified' : 'status-pending') + '">' + icon(sync.online ? 'wifi' : 'wifi-off') + (sync.online ? 'En línea' : 'Sin conexión') + '</span></div>',
    '<div class="admin-health-grid">',
    '  <div><span>Cola de salida</span><strong class="num">' + formatNumber(sync.pending) + '</strong><small>' + (sync.pending ? 'Operaciones esperando envío' : 'Sin cambios pendientes') + '</small></div>',
    '  <div><span>Última sincronización</span><strong class="admin-health-date">' + esc(lastSync) + '</strong><small>' + (CONFIG.demoMode ? 'Confirmada por el adaptador local' : 'Confirmada por el servidor') + '</small></div>',
    '  <div><span>Aplicación offline</span><strong class="admin-health-date">' + esc(syncServiceWorkerLabel(sync.serviceWorker)) + '</strong><small>Service Worker y caché del app shell</small></div>',
    '  <div><span>Destino de la cola</span><strong class="admin-health-date">' + esc(sync.demoAdapter ? 'Almacenamiento local' : 'Backend conectado') + '</strong><small>' + (sync.pending ? 'Los cambios ya están guardados en este dispositivo' : 'Todo al día') + '</small></div>',
    '</div>',
    (CONFIG.demoMode
      ? '<div class="admin-info-box">' + icon('info') + '<p><strong>En esta demo la sincronización es local.</strong> La cola se vacía contra el mismo almacenamiento del navegador: no viaja a otros dispositivos. En producción, el adaptador de <code>assets/js/offline.js</code> debe enviar cada operación a Supabase usando su <code>id</code> como clave de idempotencia.</p></div>'
      : '<div class="admin-info-box">' + icon('shield-check') + '<p><strong>Cola conectada al backend.</strong> Cada operación se envía con su identificador para que el servidor pueda aplicar una sola vez los cambios repetidos.</p></div>'),
    '<ul class="admin-check-list"><li>' + icon('check') + 'Si se cae la señal, puedes registrar donaciones y entregas; quedan guardadas en este dispositivo y en la cola.</li><li>' + icon('check') + 'Al volver la conexión, la cola se envía automáticamente en orden; si una operación falla, se reintenta con espera creciente mientras haya red.</li><li>' + icon('check') + 'El acta PDF se genera en el dispositivo, sin depender de la red.</li></ul>',
    '<div class="admin-settings-actions"><button type="button" class="btn btn-primary" data-action="sync-now">' + icon('refresh') + 'Sincronizar ahora</button><span class="admin-small-link">' + (sync.pending ? 'Quedan ' + sync.pending + ' cambio' + (sync.pending === 1 ? '' : 's') + ' en la cola.' : 'No hay cambios pendientes.') + '</span></div>'
  ].join('\n');
}

function renderSettingsView(currentState) {
  const stats = overallStats(currentState);
  const verifiedMovements = movements(currentState, { verifiedOnly: true }).length;
  const admin = isAdmin(currentUser);
  let sourceContent;
  if (CONFIG.demoMode) {
    sourceContent = [
      '<div class="admin-info-box">' + icon('info') + '<p><strong>Estás en una demostración.</strong> Los datos base son ficticios. Cada donación o entrega que registres queda guardada en el almacenamiento local de este navegador y se sincroniza con las pestañas abiertas del portal público. La cola offline se confirma localmente; no se envía nada a un servidor.</p></div>',
      '<ul class="admin-check-list"><li>' + icon('check') + 'Los cambios no se comparten entre dispositivos.</li><li>' + icon('check') + 'Un registro nuevo nace pendiente y solo suma al público tras verificarlo.</li><li>' + icon('check') + 'Puedes exportar o importar un respaldo JSON en cualquier momento.</li></ul>',
      admin ? ('<div class="admin-settings-actions"><button type="button" class="btn btn-primary" data-action="export-backup">' + icon('download') + 'Exportar respaldo JSON</button><button type="button" class="btn btn-secondary" data-action="import-backup">' + icon('upload') + 'Importar respaldo</button><button type="button" class="btn btn-quiet admin-danger-link" data-action="reset-demo">' + icon('trash') + 'Restablecer demo</button></div>') : '<p class="admin-small-link">El respaldo y el restablecimiento están reservados a la administración.</p>',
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
      'Respalda, revisa y entiende cómo se conecta este panel con el libro público, cómo trabaja sin conexión y dónde vive la información.',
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
    '<section class="admin-card" id="settings-sync-card">' + settingsSyncCardMarkup() + '</section>',
    '<section class="admin-card admin-resources-card">',
    '  <div class="admin-card-head"><div><span class="admin-kicker">Para seguir construyendo</span><h3>Documentación y código</h3></div></div>',
    '  <div class="admin-resource-links">',
    '    <a href="' + docsUrl('docs/arquitectura.md') + '" target="_blank" rel="noopener">' + icon('file-text') + '<span><strong>Arquitectura</strong><small>Cómo se conectan portal, panel, GitHub y Pages.</small></span>' + icon('arrow-up-right') + '</a>',
    '    <a href="' + docsUrl('docs/modelo-datos.md') + '" target="_blank" rel="noopener">' + icon('file-text') + '<span><strong>Modelo de datos</strong><small>Entidades, campos y reglas de cálculo.</small></span>' + icon('arrow-up-right') + '</a>',
    '    <a href="' + docsUrl('docs/privacidad.md') + '" target="_blank" rel="noopener">' + icon('shield-check') + '<span><strong>Privacidad</strong><small>Consentimiento, anonimato y datos sensibles.</small></span>' + icon('arrow-up-right') + '</a>',
    '    <a href="' + docsUrl('docs/produccion-cloudflare.md') + '" target="_blank" rel="noopener">' + icon('shield-check') + '<span><strong>Producción y costos</strong><small>Guía para Cloudflare, Supabase y LOPDP.</small></span>' + icon('arrow-up-right') + '</a>',
    '    <a href="' + REPO_URL + '" target="_blank" rel="noopener">' + icon('arrow-up-right') + '<span><strong>Repositorio en GitHub</strong><small>Código abierto, issues y hoja de ruta.</small></span>' + icon('arrow-up-right') + '</a>',
    '  </div>',
    '</section>'
  ].join('\n');
}

/* ---------- Detalle, auditoría y moderación de registros ---------- */

function findRecord(collection, id) {
  return state?.[collection]?.find((record) => record.id === id) || null;
}

function recordIsDonation(collection) {
  return collection === 'moneyDonations' || collection === 'inKindDonations';
}

const AUDIT_LABELS = {
  created: 'Registro creado',
  edited: 'Registro editado',
  resubmitted: 'Corrección reenviada',
  verified: 'Verificado y publicado',
  rejected: 'Devuelto con observaciones',
  verification_withdrawn: 'Verificación retirada'
};

function auditActionLabel(action) {
  return AUDIT_LABELS[action] || action;
}

function openRecordDetail(collection, id) {
  if (!state || !currentUser) return;
  const record = findRecord(collection, id);
  if (!record) {
    toast('No se encontró el registro. Actualiza la página.', 'error');
    return;
  }
  const donation = recordIsDonation(collection);
  const reviewStatus = reviewStatusOf(record);
  const verified = reviewStatus === 'verificado';
  const rejected = reviewStatus === 'rechazado';
  const campaign = getCampaign(state.campaigns, record.campaignId);
  const organization = campaign ? organizationForCampaign(state, campaign) : null;
  const title = collection === 'moneyDonations' ? 'Donación monetaria' : collection === 'inKindDonations' ? 'Donación en especie' : record.title;
  const evidence = record.evidence || {
    ref: record.reference || 'Registro de demostración',
    tipo: verified ? 'Aporte verificado' : 'Evidencia por confirmar',
    resumen: verified ? 'Aporte conciliado por el equipo de la campaña.' : 'Revisa el respaldo antes de verificar este registro.'
  };
  const canModerate = canModerateRecord(currentUser, record, campaign);
  const isOwn = record.createdBy === currentUser.id;
  const canEdit = canEditRecord(currentUser, record, campaign);
  const canVerifyNow = reviewStatus === 'pendiente' && canVerifyRecord(currentUser, record, campaign);
  const canRejectNow = reviewStatus === 'pendiente' && canModerate && !isOwn;
  const canWithdraw = verified && canModerate;

  const parts = [];
  parts.push('<div class="evidence-hero ' + (verified ? 'is-verified' : rejected ? 'is-rejected' : 'is-pending') + '">');
  parts.push('  ' + reviewBadge(record));
  parts.push('  <p>' + (verified ? 'Este registro está verificado, publicado y suma en los totales públicos.' : rejected ? 'Moderación devolvió este registro con observaciones. No se publica hasta que se corrija y se verifique de nuevo.' : 'Este registro está guardado, pero aún no se publica ni suma en los totales públicos.') + '</p>');
  parts.push('</div>');

  if (rejected && record.rejectionReason) {
    parts.push('<div class="review-reason">' + icon('alert') + '<div><strong>Observación de moderación</strong><p>' + esc(record.rejectionReason) + '</p><small>' + esc(getActorLabel(record.rejectedBy) + ' · ' + formatMoment(record.rejectedAt)) + '</small></div></div>');
  }

  parts.push('<dl class="evidence-grid">');
  if (donation) parts.push('  <div><dt>Donante público</dt><dd>' + esc(donorDisplayName(record)) + (record.anonymous ? ' <span class="admin-anon-note">(identidad reservada)</span>' : '') + '</dd></div>');
  parts.push('  <div><dt>Campaña</dt><dd>' + esc(campaign?.titulo || record.campaignId) + '</dd></div>');
  parts.push('  <div><dt>Fecha</dt><dd>' + esc(formatDate(record.date)) + '</dd></div>');
  if (collection === 'moneyDonations' || collection === 'moneyDeliveries') parts.push('  <div><dt>Monto</dt><dd class="num">' + formatUSD(record.amount || 0) + '</dd></div>');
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
  parts.push('  <div><dt>Registrado por</dt><dd>' + esc(getActorLabel(record.createdBy)) + '</dd></div>');
  parts.push('  <div><dt>Fecha de registro</dt><dd>' + esc(formatMoment(record.createdAt)) + '</dd></div>');
  if (record.verifiedBy) parts.push('  <div><dt>Verificado por</dt><dd>' + esc(getActorLabel(record.verifiedBy)) + '</dd></div>');
  if (record.verifiedAt) parts.push('  <div><dt>Fecha de verificación</dt><dd>' + esc(formatMoment(record.verifiedAt)) + '</dd></div>');
  parts.push('</dl>');

  if (record.issueUrl) parts.push('<a class="btn btn-secondary btn-full" href="' + esc(record.issueUrl) + '" target="_blank" rel="noopener">' + icon('external-link') + 'Abrir registro original en GitHub</a>');
  if (isOwn && canModerate && reviewStatus === 'pendiente') parts.push('<div class="info-callout admin-verify-callout">' + icon('shield-check') + '<p><strong>Separación de funciones.</strong> Tú creaste este registro, así que no puedes verificarlo. Pide a otra persona del equipo de moderación que revise la evidencia y lo publique.</p></div>');
  if (!canModerate && reviewStatus === 'pendiente' && currentUser.role === 'editor') parts.push('<div class="info-callout admin-verify-callout">' + icon('info') + '<p>Tu registro quedó en la bandeja de moderación. Cuando otra persona lo verifique, aparecerá en el libro público.</p></div>');

  const audit = Array.isArray(record.audit) ? record.audit.slice().reverse() : [];
  if (audit.length) {
    parts.push('<div class="audit-block"><h3>Bitácora de auditoría</h3><ol class="audit-list">' + audit.map((entry) => '<li><span class="audit-dot"></span><div><strong>' + esc(auditActionLabel(entry.action)) + '</strong><small>' + esc(getActorLabel(entry.by) + ' · ' + formatMoment(entry.at)) + '</small>' + (entry.detail ? '<p>' + esc(entry.detail) + '</p>' : '') + '</div></li>').join('') + '</ol></div>');
  }

  const footer = [];
  if (canEdit) footer.push('<button type="button" class="btn btn-secondary" data-edit-record>' + icon('pencil') + (rejected ? 'Corregir y reenviar' : 'Editar registro') + '</button>');
  if (donation) footer.push('<button type="button" class="btn btn-secondary" data-download-acta>' + icon('receipt') + 'Descargar acta PDF</button>');
  if (canRejectNow) footer.push('<button type="button" class="btn btn-quiet admin-danger-link" data-moderate-reject>' + icon('alert') + 'Devolver con observaciones</button>');
  if (canWithdraw) footer.push('<button type="button" class="btn btn-quiet admin-danger-link" data-moderate-withdraw>' + icon('alert') + 'Retirar del libro público</button>');
  footer.push('<button type="button" class="btn ' + (canVerifyNow ? 'btn-quiet' : 'btn-primary') + '" data-dialog-close>' + (canVerifyNow ? 'Ahora no' : 'Cerrar') + '</button>');
  if (canVerifyNow) footer.push('<button type="button" class="btn btn-primary" data-confirm-verify>' + icon('check') + 'Verificar y publicar</button>');

  openDialog({
    title,
    description: 'Revisa el detalle, la evidencia y la bitácora antes de decidir.',
    size: 'md',
    content: parts.join('\n'),
    footer: footer.join(''),
    onReady(dialogEl) {
      dialogEl.querySelector('[data-confirm-verify]')?.addEventListener('click', () => {
        try {
          moderateRecord(collection, id, 'verify');
          dialogEl.close();
          toast('Registro verificado. Ya forma parte del libro público.', 'success');
        } catch (error) {
          toast(error.message || 'No se pudo verificar el registro.', 'error');
        }
      });
      dialogEl.querySelector('[data-moderate-reject]')?.addEventListener('click', () => {
        dialogEl.close();
        openModerationReasonDialog(collection, id, record.verified ? 'withdraw' : 'reject');
      });
      dialogEl.querySelector('[data-moderate-withdraw]')?.addEventListener('click', () => {
        dialogEl.close();
        openModerationReasonDialog(collection, id, 'withdraw');
      });
      dialogEl.querySelector('[data-edit-record]')?.addEventListener('click', () => {
        dialogEl.close();
        openRecordEdit(collection, id);
      });
      dialogEl.querySelector('[data-download-acta]')?.addEventListener('click', async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          const { folio } = await downloadDonationActa({ record, collection, campaign, organization });
          toast('Acta PDF descargada · ' + folio, 'success');
        } catch (error) {
          toast(error.message || 'No se pudo generar el acta PDF.', 'error');
        } finally {
          button.disabled = false;
        }
      });
    }
  });
}

function openRecordEdit(collection, id) {
  const record = findRecord(collection, id);
  if (!record) { toast('No se encontró el registro.', 'error'); return; }
  const campaign = getCampaign(state.campaigns, record.campaignId);
  if (!canEditRecord(currentUser, record, campaign)) { toast('No puedes editar este registro en su estado actual.', 'error'); return; }
  if (collection === 'moneyDonations') openDonationForm('money', { collection, id });
  else if (collection === 'inKindDonations') openDonationForm('kind', { collection, id });
  else if (collection === 'moneyDeliveries') openDeliveryForm('money', { collection, id });
  else openDeliveryForm('kind', { collection, id });
}

function openModerationReasonDialog(collection, id, mode) {
  const record = findRecord(collection, id);
  if (!record) return;
  const withdraw = mode === 'withdraw';
  const content = [
    '<form id="moderation-reason-form" class="admin-form" novalidate>',
    '<p class="confirm-message">' + (withdraw ? 'Al retirar la verificación, el registro dejará de aparecer en el libro público y en los totales hasta que se corrija y se verifique otra vez.' : 'El registro quedará oculto con la etiqueta “Con observaciones”. La persona editora podrá leer el motivo, corregirlo y reenviarlo.') + '</p>',
    '<label class="form-field"><span class="form-label">Motivo de la decisión</span><textarea class="control" name="reason" required minlength="5" maxlength="300" rows="3" placeholder="Explica qué falta, qué no coincide o qué debe corregirse."></textarea><small class="form-hint">Se guardará en la bitácora de auditoría del registro.</small></label>',
    '<div class="form-error" role="alert" hidden></div>',
    '</form>'
  ].join('\n');
  const footer = '<button type="button" class="btn btn-quiet" data-dialog-close>Cancelar</button><button type="submit" form="moderation-reason-form" class="btn btn-danger">' + icon('alert') + (withdraw ? 'Retirar verificación' : 'Devolver con observaciones') + '</button>';
  openDialog({
    title: withdraw ? 'Retirar del libro público' : 'Devolver con observaciones',
    size: 'sm', content, footer,
    onReady(dialogEl) {
      const form = dialogEl.querySelector('#moderation-reason-form');
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        setFormError(form, '');
        if (!form.checkValidity()) { form.reportValidity(); return; }
        try {
          moderateRecord(collection, id, 'reject', form.querySelector('[name="reason"]').value);
          dialogEl.close();
          toast(withdraw ? 'Se retiró la verificación del registro.' : 'Registro devuelto con observaciones.', 'success');
        } catch (error) {
          setFormError(form, error.message || 'No se pudo aplicar la decisión.');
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

function itemsBuilderMarkup(heading, hint, items = null) {
  return [
    '<div class="admin-items-head"><h3>' + esc(heading) + '</h3><button type="button" class="btn btn-secondary btn-sm" data-action="add-item-row">' + icon('plus') + 'Agregar insumo</button></div>',
    '<div class="admin-item-rows" data-item-rows>' + (Array.isArray(items) && items.length ? items.map((item) => itemRowMarkup(item)).join('\n') : itemRowMarkup()) + '</div>',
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

function recordCampaignOptions(selectedId = '', includeId = null) {
  const list = state.campaigns.filter((campaign) => campaign.estado === 'activa' || (includeId && campaign.id === includeId));
  return list.map((campaign) => {
    const suffix = campaign.estado === 'activa' ? '' : ' (' + (CAMPAIGN_STATE_LABELS[campaign.estado] || campaign.estado) + ')';
    return '<option value="' + esc(campaign.id) + '"' + (campaign.id === selectedId ? ' selected' : '') + '>' + esc(campaign.titulo + suffix) + '</option>';
  }).join('');
}

function queueRecordSync(type, collection, recordId, payload) {
  try {
    enqueueMutation({ type, collection, recordId, payload, actorId: currentUser?.id || null });
    return true;
  } catch (error) {
    console.error('No se pudo añadir el cambio a la cola de sincronización.', error);
    toast('El registro se guardó, pero no se pudo añadir a la cola de sincronización: ' + (error.message || 'error de almacenamiento') + '. Exporta un respaldo antes de cerrar sesión.', 'error');
    return false;
  }
}

async function finishDonationSave({ saved, collection, wasEditing, payload, campaignId, shouldDownloadActa, message }) {
  // En la cola nunca se guarda el nombre ni el mensaje real de una donación anónima.
  queueRecordSync(wasEditing ? 'donation.update' : 'donation.create', collection, saved.id, sanitizeOfflineDonationPayload(payload));
  if (!shouldDownloadActa) {
    toast(message, 'success');
    return;
  }
  const campaign = getCampaign(state.campaigns, campaignId);
  const organization = campaign ? organizationForCampaign(state, campaign) : null;
  try {
    const { folio } = await downloadDonationActa({ record: saved, collection, campaign, organization });
    toast(message + ' Acta ' + folio + ' descargada.', 'success');
  } catch (error) {
    console.error('No se pudo generar el acta PDF.', error);
    toast(message + ' El acta no se pudo generar: ' + (error.message || 'error inesperado') + '. Puedes descargarla desde el detalle del registro.', 'error');
  }
}

function openDonationForm(preferredType = 'money', editing = null) {
  if (!state || !currentUser) return;
  const existing = editing ? findRecord(editing.collection, editing.id) : null;
  if (editing && !existing) { toast('No se encontró la donación a editar.', 'error'); return; }
  if (existing) {
    const existingCampaign = getCampaign(state.campaigns, existing.campaignId);
    if (!canEditRecord(currentUser, existing, existingCampaign)) {
      toast(existing.verified ? 'Un registro verificado no se edita directamente. Pide a moderación que retire la verificación.' : 'No tienes permiso para editar esta donación.', 'error');
      return;
    }
  } else if (!canCreateAnyRecord()) {
    toast('No tienes permiso para registrar donaciones en este momento.', 'error');
    return;
  }
  const initialType = existing ? (editing.collection === 'inKindDonations' ? 'kind' : 'money') : (preferredType === 'kind' ? 'kind' : 'money');
  const today = todayISO();
  const eligible = state.campaigns.filter((campaign) => canCreateRecord(currentUser, campaign) || (existing && existing.campaignId === campaign.id));
  const selectedCampaign = existing?.campaignId || eligible.find((campaign) => campaign.estado === 'activa')?.id || eligible[0]?.id || state.campaigns.find((campaign) => campaign.estado === 'activa')?.id || state.campaigns[0]?.id || '';
  const recordDate = existing?.date || today;
  const donorValue = existing && !existing.anonymous ? existing.donor : '';
  const messageValue = existing?.message || '';
  const methodValue = existing?.method || 'Transferencia';
  const amountFieldValue = existing?.amount !== undefined ? String(existing.amount) : '';
  const originValue = existing?.origin || '';
  const anonymousChecked = Boolean(existing?.anonymous);
  const lockedAttr = existing ? ' disabled' : '';
  const methodOptions = ['Transferencia', 'Tarjeta', 'Efectivo', 'Otro'].map((method) => '<option value="' + method + '"' + (method === methodValue ? ' selected' : '') + '>' + method + '</option>').join('');
  const typeHint = existing ? 'El tipo de donación no se cambia al editar un registro.' : '¿Qué tipo de aporte vas a registrar?';
  const content = [
    '<form id="donation-form" class="admin-form" novalidate>',
    itemSuggestionsMarkup(),
    '<div class="form-type-row"><div class="segmented form-type-toggle" id="donation-form-type" role="group" aria-label="Tipo de donación">',
    '  <button type="button" data-form-type="money" class="' + (initialType === 'money' ? 'is-active' : '') + '" aria-pressed="' + (initialType === 'money') + '"' + lockedAttr + '>' + icon('banknote') + 'Dinero</button>',
    '  <button type="button" data-form-type="kind" class="' + (initialType === 'kind' ? 'is-active' : '') + '" aria-pressed="' + (initialType === 'kind') + '"' + lockedAttr + '>' + icon('package') + 'En especie</button>',
    '</div><span class="form-type-hint">' + typeHint + '</span></div>',
    '<div class="form-grid two">',
    fieldMarkup('Campaña', selectWrapMarkup('campaign', recordCampaignOptions(selectedCampaign, existing?.campaignId), 'required')),
    fieldMarkup('Fecha', '<input class="control" type="date" name="date" required value="' + esc(recordDate) + '" max="' + today + '">'),
    '</div>',
    '<div class="form-grid two">',
    '  <label class="form-field" data-donor-field><span class="form-label">Nombre o alias público</span><input class="control" id="donation-donor" name="donor" maxlength="80" placeholder="Ej. Vecinos de Manta" autocomplete="off" value="' + esc(donorValue) + '"><small class="form-hint">Solo se mostrará si no eliges anonimato.</small></label>',
    '  <div class="form-field"><span class="form-label">Privacidad pública</span><label class="form-check"><input type="checkbox" id="donation-anonymous" name="anonymous"' + (anonymousChecked ? ' checked' : '') + '><span><strong>Publicar como anónima</strong><small>No mostraremos el nombre en la vitrina.</small></span></label></div>',
    '</div>',
    '<div class="form-grid two" data-form-group="money">',
    fieldMarkup('Monto recibido (USD)', '<div class="input-money"><span>$</span><input class="control" type="number" name="amount" min="0.01" step="0.01" inputmode="decimal" placeholder="0,00" required value="' + esc(amountFieldValue) + '"></div>'),
    fieldMarkup('Método de recepción', selectWrapMarkup('method', methodOptions)),
    '</div>',
    '<label class="form-field" data-form-group="kind"><span class="form-label">Procedencia <em>Opcional</em></span><input class="control" name="origin" maxlength="80" placeholder="Ciudad o sector de origen" value="' + esc(originValue) + '"><small class="form-hint">Aparecerá como contexto de la donación en especie.</small></label>',
    '<div data-form-group="kind" class="form-items-group">' + itemsBuilderMarkup('Insumos recibidos', 'Indica el nombre, la cantidad y la unidad de cada insumo. Ejemplo: Agua (1 L), 120, botellas.', existing?.items || null) + '</div>',
    '<label class="form-field"><span class="form-label">Mensaje público <em>Opcional</em></span><textarea class="control" name="message" maxlength="240" rows="2" placeholder="Una frase breve que acompañe tu aporte (máx. 240 caracteres).">' + esc(messageValue) + '</textarea><small class="form-hint">Solo se publica si no marcas la donación como anónima.</small></label>',
    (CONFIG.demoMode ? '<label class="form-check form-check-acta"><input type="checkbox" name="downloadActa" checked><span><strong>Descargar acta PDF al guardar</strong><small>Se genera en este dispositivo con folio, detalle del aporte e insignias de reconocimiento. También puedes descargarla después desde el detalle del registro.</small></span></label>' : ''),
    '<div class="form-error" role="alert" hidden></div>',
    '<p class="form-note">' + icon('shield-check') + '<span>' + (existing ? 'Al guardar, la corrección vuelve a la bandeja de moderación y reemplaza los datos anteriores.' : 'Se guarda como pendiente de verificación. Otra persona del equipo deberá revisarla antes de publicarla.') + '</span></p>',
    '</form>'
  ].join('\n');

  const footer = [
    '<button type="button" class="btn btn-quiet" data-dialog-close>Cancelar</button>',
    '<button type="submit" form="donation-form" class="btn btn-primary">' + icon(existing ? 'check' : 'plus') + (existing ? 'Guardar corrección' : (CONFIG.demoMode ? 'Guardar donación' : 'Abrir borrador en GitHub')) + '</button>'
  ].join('');

  openDialog({
    title: existing ? 'Editar donación' : 'Registrar donación',
    description: existing ? 'Corrige los datos. Al guardar, el registro vuelve a moderación y queda fuera del libro público hasta ser verificado otra vez.' : (CONFIG.demoMode ? 'El registro entra como pendiente. Otra persona del equipo deberá verificarlo para publicarlo.' : 'Completa los datos. Se abrirá GitHub con el borrador del issue para que lo revises y publiques.'),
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

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        setFormError(form, '');
        if (!form.checkValidity()) { form.reportValidity(); return; }
        const type = currentType();
        const campaignId = form.querySelector('[name="campaign"]').value;
        const date = form.querySelector('[name="date"]').value;
        const isAnonymous = anonymous.checked;
        const donor = donorInput.value.trim();
        const message = form.querySelector('[name="message"]').value.trim();
        const shouldDownloadActa = Boolean(form.querySelector('[name="downloadActa"]')?.checked);
        try {
          if (type === 'money') {
            const amount = Number(form.querySelector('[name="amount"]').value);
            const method = form.querySelector('[name="method"]').value;
            if (CONFIG.demoMode) {
              const payload = { campaignId, date, anonymous: isAnonymous, donor, amount, method, message };
              donationTab = 'money';
              donationLimit = 10;
              const saved = existing ? updateRecord(editing.collection, editing.id, payload) : addMoneyDonation(payload);
              dialogEl.close();
              await finishDonationSave({
                saved, collection: existing ? editing.collection : 'moneyDonations', wasEditing: Boolean(existing), payload, campaignId, shouldDownloadActa,
                message: existing ? 'Donación actualizada y reenviada a moderación.' : 'Donación registrada como pendiente de verificación.'
              });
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
              const payload = { campaignId, date, anonymous: isAnonymous, donor, origin, message, items };
              donationTab = 'kind';
              donationLimit = 10;
              const saved = existing ? updateRecord(editing.collection, editing.id, payload) : addInKindDonation(payload);
              dialogEl.close();
              await finishDonationSave({
                saved, collection: existing ? editing.collection : 'inKindDonations', wasEditing: Boolean(existing), payload, campaignId, shouldDownloadActa,
                message: existing ? 'Donación actualizada y reenviada a moderación.' : 'Donación en especie registrada como pendiente de verificación.'
              });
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

function openDeliveryForm(preferredType = 'money', editing = null) {
  if (!state || !currentUser) return;
  const existing = editing ? findRecord(editing.collection, editing.id) : null;
  if (editing && !existing) { toast('No se encontró la entrega a editar.', 'error'); return; }
  if (existing) {
    const existingCampaign = getCampaign(state.campaigns, existing.campaignId);
    if (!canEditRecord(currentUser, existing, existingCampaign)) {
      toast(existing.verified ? 'Un registro verificado no se edita directamente. Pide a moderación que retire la verificación.' : 'No tienes permiso para editar esta entrega.', 'error');
      return;
    }
  } else if (!canCreateAnyRecord()) {
    toast('No tienes permiso para registrar entregas en este momento.', 'error');
    return;
  }
  const initialType = existing ? (editing.collection === 'inKindDeliveries' ? 'kind' : 'money') : (preferredType === 'kind' ? 'kind' : 'money');
  const today = todayISO();
  const eligible = state.campaigns.filter((campaign) => canCreateRecord(currentUser, campaign) || (existing && existing.campaignId === campaign.id));
  const selectedCampaign = existing?.campaignId || eligible.find((campaign) => campaign.estado === 'activa')?.id || eligible[0]?.id || state.campaigns.find((campaign) => campaign.estado === 'activa')?.id || state.campaigns[0]?.id || '';
  const recordDate = existing?.date || today;
  const titleValue = existing?.title || '';
  const destinationValue = existing?.destination || '';
  const descriptionValue = existing?.description || '';
  const evidenceValue = existing?.evidence?.resumen || '';
  const referenceValue = existing?.evidence?.ref || '';
  const amountFieldValue = existing?.amount !== undefined ? String(existing.amount) : '';
  const lockedAttr = existing ? ' disabled' : '';
  const typeHint = existing ? 'El tipo de entrega no se cambia al editar un registro.' : 'Registra una salida de dinero o de insumos.';
  const content = [
    '<form id="delivery-form" class="admin-form" novalidate>',
    itemSuggestionsMarkup(),
    '<div class="form-type-row"><div class="segmented form-type-toggle" id="delivery-form-type" role="group" aria-label="Tipo de entrega">',
    '  <button type="button" data-form-type="money" class="' + (initialType === 'money' ? 'is-active' : '') + '" aria-pressed="' + (initialType === 'money') + '"' + lockedAttr + '>' + icon('banknote') + 'Dinero</button>',
    '  <button type="button" data-form-type="kind" class="' + (initialType === 'kind' ? 'is-active' : '') + '" aria-pressed="' + (initialType === 'kind') + '"' + lockedAttr + '>' + icon('package') + 'En especie</button>',
    '</div><span class="form-type-hint">' + typeHint + '</span></div>',
    '<div class="form-grid two">',
    fieldMarkup('Campaña', selectWrapMarkup('campaign', recordCampaignOptions(selectedCampaign, existing?.campaignId), 'required')),
    fieldMarkup('Fecha', '<input class="control" type="date" name="date" required value="' + esc(recordDate) + '" max="' + today + '">'),
    '</div>',
    '<label class="form-field"><span class="form-label">Concepto de la entrega</span><input class="control" name="title" required minlength="3" maxlength="120" placeholder="Ej. Jornada de entrega en La Pila" value="' + esc(titleValue) + '"><small class="form-hint">Una frase corta que explique qué se entregó.</small></label>',
    '<label class="form-field"><span class="form-label">Destino o comunidad</span><input class="control" name="destination" required minlength="2" maxlength="140" placeholder="Ej. Montecristi · La Pila" value="' + esc(destinationValue) + '"><small class="form-hint">Provincia, cantón, comunidad o ruta.</small></label>',
    '<div class="form-grid two" data-form-group="money">',
    fieldMarkup('Monto entregado (USD)', '<div class="input-money"><span>$</span><input class="control" type="number" name="amount" min="0.01" step="0.01" inputmode="decimal" placeholder="0,00" required value="' + esc(amountFieldValue) + '"></div>'),
    '</div>',
    '<label class="form-field" data-form-group="money"><span class="form-label">Descripción de la entrega</span><textarea class="control" name="description" required minlength="5" maxlength="800" rows="3" placeholder="Qué se compró, a quién se entregó y cualquier detalle útil para la rendición de cuentas.">' + esc(descriptionValue) + '</textarea></label>',
    '<div data-form-group="kind" class="form-items-group">' + itemsBuilderMarkup('Insumos entregados', 'Solo puedes entregar lo que tienes disponible. Si la cantidad supera el stock verificado, el sistema lo impedirá.', existing?.items || null) + '</div>',
    '<label class="form-field"><span class="form-label">Evidencia que respalda la entrega</span><textarea class="control" name="evidenceText" required minlength="5" maxlength="500" rows="3" placeholder="Ej. Factura 001-245 y acta de entrega firmada por el comité comunitario.">' + esc(evidenceValue) + '</textarea><small class="form-hint">Describe el comprobante, acta o respaldo. No incluyas datos personales sensibles.</small></label>',
    '<div class="form-grid two">',
    fieldMarkup('Referencia de evidencia <em>Opcional</em>', '<input class="control" name="reference" maxlength="60" placeholder="Ej. FAC-001-245" value="' + esc(referenceValue) + '">'),
    '</div>',
    '<div class="form-error" role="alert" hidden></div>',
    '<p class="form-note">' + icon('shield-check') + '<span>' + (existing ? 'Al guardar, la corrección vuelve a la bandeja de moderación y reemplaza los datos anteriores.' : 'La entrega entra como pendiente. Otra persona del equipo deberá verificarla para que pase al libro público y sume en el total entregado.') + '</span></p>',
    '</form>'
  ].join('\n');

  const footer = [
    '<button type="button" class="btn btn-quiet" data-dialog-close>Cancelar</button>',
    '<button type="submit" form="delivery-form" class="btn btn-primary">' + icon(existing ? 'check' : 'plus') + (existing ? 'Guardar corrección' : (CONFIG.demoMode ? 'Guardar entrega' : 'Abrir borrador en GitHub')) + '</button>'
  ].join('');

  openDialog({
    title: existing ? 'Editar entrega' : 'Registrar entrega',
    description: existing ? 'Corrige los datos. Al guardar, la entrega vuelve a moderación y queda fuera del libro público hasta ser verificada otra vez.' : (CONFIG.demoMode ? 'La entrega entra como pendiente. Otra persona del equipo deberá verificarla para publicarla y sumarla al total entregado.' : 'Completa los datos. Se abrirá GitHub con el borrador del issue para que lo revises y publiques.'),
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
              const payload = { campaignId, date, title, destination, description, amount, evidenceText, reference };
              deliveryTab = 'all';
              deliveryLimit = 10;
              const saved = existing ? updateRecord(editing.collection, editing.id, payload) : addMoneyDelivery(payload);
              queueRecordSync(existing ? 'delivery.update' : 'delivery.create', existing ? editing.collection : 'moneyDeliveries', saved.id, payload);
              dialogEl.close();
              toast(existing ? 'Entrega actualizada y reenviada a moderación.' : 'Entrega registrada como pendiente de verificación.', 'success');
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
              const payload = { campaignId, date, title, destination, evidenceText, reference, items };
              deliveryTab = 'all';
              deliveryLimit = 10;
              const saved = existing ? updateRecord(editing.collection, editing.id, payload) : addInKindDelivery(payload);
              queueRecordSync(existing ? 'delivery.update' : 'delivery.create', existing ? editing.collection : 'inKindDeliveries', saved.id, payload);
              dialogEl.close();
              toast(existing ? 'Entrega actualizada y reenviada a moderación.' : 'Entrega en especie registrada como pendiente de verificación.', 'success');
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

/* ---------- Equipo y organizaciones ---------- */

function roleBadge(role) {
  const meta = ROLE_META[role] || { short: role };
  return '<span class="role-badge role-' + esc(role) + '">' + esc(meta.short) + '</span>';
}

function scopeLabelForUser(user, orgs) {
  if (user.role === 'admin') return 'Todas las organizaciones';
  const org = (orgs || []).find((entry) => entry.id === user.organizationId);
  if (org) return org.nombre;
  return user.role === 'moderator' ? 'Moderación global' : 'Sin organización';
}

function renderTeamView(currentState) {
  if (!isAdmin(currentUser)) {
    return [
      pageIntro('Accesos', 'Esta sección es <em>solo para administración.</em>', 'Aquí se gestionan las cuentas y las organizaciones de la plataforma.', ''),
      '<div class="empty-state"><span class="empty-state-icon">' + icon('lock') + '</span><h3>Acceso reservado</h3><p>Tu rol puede trabajar en sus campañas y registros, pero no administrar cuentas ni organizaciones. Pide a administración si necesitas un cambio.</p><a class="btn btn-secondary" href="#resumen">Volver al resumen</a></div>'
    ].join('\n');
  }
  const users = listUsers();
  const organizations = currentState.organizations || [];
  const adminCount = users.filter((user) => user.role === 'admin' && user.active).length;
  const moderatorCount = users.filter((user) => user.role === 'moderator' && user.active).length;
  const roleCards = Object.entries(ROLE_META).map(([role, meta]) => [
    '<article class="admin-role-card role-card-' + role + '">',
    '  <span class="admin-role-icon">' + icon(role === 'admin' ? 'shield-check' : role === 'moderator' ? 'clipboard-check' : 'pencil') + '</span>',
    '  <div><strong>' + esc(meta.label) + '</strong><p>' + esc(meta.description) + '</p></div>',
    '</article>'
  ].join('\n')).join('\n');
  const userRows = users.map((user) => {
    const isMe = user.id === currentUser.id;
    return [
      '<tr>',
      '  <td data-label="Persona"><div class="admin-person"><span class="avatar tone-' + toneFor(user.name) + '" aria-hidden="true">' + esc(initialsFor(user.name)) + '</span><div><strong>' + esc(user.name) + (isMe ? ' <span class="admin-you">Tú</span>' : '') + '</strong><small>' + esc(user.email) + '</small></div></div></td>',
      '  <td data-label="Rol">' + roleBadge(user.role) + '</td>',
      '  <td data-label="Ámbito"><span class="admin-scope-cell">' + esc(scopeLabelForUser(user, organizations)) + '</span></td>',
      '  <td data-label="Estado">' + (user.active ? '<span class="status-badge status-verified">' + icon('check') + 'Activa</span>' : '<span class="status-badge status-neutral">' + icon('clock') + 'Desactivada</span>') + '</td>',
      '  <td class="admin-cell-action"><button type="button" class="admin-row-link" data-action="edit-user" data-user-id="' + esc(user.id) + '">Editar</button></td>',
      '</tr>'
    ].join('\n');
  }).join('\n');
  const organizationCards = organizations.map((org) => {
    const campaigns = currentState.campaigns.filter((campaign) => campaign.organizacionId === org.id);
    const members = users.filter((user) => user.organizationId === org.id).length;
    return [
      '<article class="admin-organization-card">',
      '  <div class="admin-organization-top"><span class="admin-organization-monogram">' + esc(org.initials || 'ORG') + '</span><div><h3>' + esc(org.nombre) + '</h3><p>' + esc((org.tipo || 'Organización social') + ' · ' + (org.base || 'Ecuador')) + '</p></div></div>',
      '  <p class="admin-organization-desc">' + esc(org.descripcion || 'Sin descripción todavía.') + '</p>',
      '  <div class="admin-organization-stats"><span><b>' + formatNumber(campaigns.length) + '</b> campaña' + (campaigns.length === 1 ? '' : 's') + '</span><span><b>' + formatNumber(members) + '</b> persona' + (members === 1 ? '' : 's') + '</span></div>',
      '  <div class="admin-campaign-actions"><button type="button" class="btn btn-secondary btn-sm" data-action="edit-organization" data-org-id="' + esc(org.id) + '">' + icon('pencil') + 'Editar organización</button></div>',
      '</article>'
    ].join('\n');
  }).join('\n');

  return [
    pageIntro(
      'Accesos',
      'Un equipo, <em>distintos permisos.</em>',
      'Administra quién puede entrar, qué rol tiene y a qué organización pertenece. La separación de funciones es lo que hace confiable la moderación.',
      '<button type="button" class="btn btn-primary" data-action="new-user">' + icon('user-plus') + 'Nuevo usuario</button><button type="button" class="btn btn-secondary" data-action="new-organization">' + icon('building') + 'Nueva organización</button>'
    ),
    '<div class="admin-mini-metrics">',
    miniMetric('Cuentas activas', formatNumber(users.filter((user) => user.active).length), adminCount + ' administración · ' + moderatorCount + ' moderación'),
    miniMetric('Organizaciones', formatNumber(organizations.length), 'Con campañas en la plataforma'),
    miniMetric('Cuentas totales', formatNumber(users.length), 'Invitaciones creadas por administración'),
    '</div>',
    '<div class="admin-role-grid">' + roleCards + '</div>',
    '<section class="admin-card admin-table-card">',
    '  <div class="admin-table-meta"><span><strong>Cuentas del equipo</strong></span><span>Los cambios de rol se aplican de inmediato.</span></div>',
    '  <div class="admin-table-tools admin-table-tools-plain"><div class="admin-card-head"><div><h3>Usuarios y roles</h3><p>Cada persona entra con su correo y contraseña local de demostración.</p></div></div></div>',
    '  <div class="admin-table-scroll"><table class="admin-table admin-team-table"><thead><tr><th>Persona</th><th>Rol</th><th>Ámbito</th><th>Estado</th><th><span class="sr-only">Acciones</span></th></tr></thead><tbody>' + userRows + '</tbody></table></div>',
    '</section>',
    '<div class="admin-section-heading"><div><span class="admin-kicker">Aliados</span><h3>Organizaciones</h3><p>Cada campaña y cada cuenta pertenece a una organización.</p></div></div>',
    organizations.length ? '<div class="admin-organization-grid">' + organizationCards + '</div>' : '<div class="empty-state"><h3>No hay organizaciones todavía</h3><p>Crea la primera organización para poder asignar campañas y usuarios.</p><button type="button" class="btn btn-primary" data-action="new-organization">Nueva organización</button></div>',
    '<div class="admin-note">' + icon('info') + '<div><strong>Seguridad de esta demostración.</strong> Las contraseñas se guardan con hash PBKDF2 y sal aleatoria en este navegador, nunca en claro. Aun así, la autenticación es local: para producción hay que conectar un proveedor de identidad y una base de datos con permisos por organización.</div></div>'
  ].join('\n');
}

function openUserForm(userId = null) {
  if (!isAdmin(currentUser)) return;
  const users = listUsers();
  const existing = userId ? users.find((user) => user.id === userId) : null;
  const organizations = state.organizations || [];
  const orgOptions = organizations.map((org) => '<option value="' + esc(org.id) + '"' + (existing?.organizationId === org.id ? ' selected' : '') + '>' + esc(org.nombre) + '</option>').join('');
  const roles = Object.entries(ROLE_META).map(([role, meta]) => '<option value="' + role + '"' + ((existing?.role || 'editor') === role ? ' selected' : '') + '>' + esc(meta.label) + '</option>').join('');
  const content = [
    '<form id="user-form" class="admin-form" novalidate>',
    '<div class="form-grid two">',
    fieldMarkup('Nombre visible', '<input class="control" name="name" required minlength="3" maxlength="80" value="' + esc(existing?.name || '') + '" placeholder="Nombre y apellido o nombre del equipo">'),
    fieldMarkup('Correo electrónico', '<input class="control" name="email" type="email" required maxlength="120" autocomplete="off" value="' + esc(existing?.email || '') + '" placeholder="equipo@organizacion.ec">'),
    '</div>',
    '<div class="form-grid two">',
    fieldMarkup('Rol', selectWrapMarkup('role', roles)),
    fieldMarkup('Organización', selectWrapMarkup('organizationId', '<option value="">Todas las organizaciones (solo moderación global)</option>' + orgOptions)),
    '</div>',
    '<p class="form-hint">Editor/a necesita una organización. Administración no necesita ámbito. Un/a moderador/a sin organización puede revisar todas las organizaciones.</p>',
    '<label class="form-check"><input type="checkbox" name="active"' + (existing ? (existing.active ? ' checked' : '') : ' checked') + '><span><strong>Cuenta activa</strong><small>Si se desactiva, la persona no puede iniciar sesión.</small></span></label>',
    fieldMarkup(existing ? 'Nueva contraseña (opcional)' : 'Contraseña temporal', '<input class="control" name="password" type="password" autocomplete="new-password" minlength="8" maxlength="100" placeholder="' + (existing ? 'Dejar en blanco para no cambiarla' : 'Mínimo 8 caracteres, con letra y número') + '"><small class="form-hint">' + (existing ? 'Si escribes una nueva, la anterior deja de funcionar de inmediato.' : 'Compártela por un canal privado con la persona.') + '</small>'),
    '<div class="form-error" role="alert" hidden></div>',
    '</form>'
  ].join('\n');
  const footer = '<button type="button" class="btn btn-quiet" data-dialog-close>Cancelar</button><button type="submit" form="user-form" class="btn btn-primary">' + icon('check') + (existing ? 'Guardar usuario' : 'Crear usuario') + '</button>';
  openDialog({
    title: existing ? 'Editar usuario' : 'Nuevo usuario',
    description: 'Los roles determinan qué puede hacer cada persona y sobre qué organización.',
    size: 'lg', content, footer,
    onReady(dialogEl) {
      const form = dialogEl.querySelector('#user-form');
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        setFormError(form, '');
        if (!form.checkValidity()) { form.reportValidity(); return; }
        const payload = {
          name: form.querySelector('[name="name"]').value,
          email: form.querySelector('[name="email"]').value,
          role: form.querySelector('[name="role"]').value,
          organizationId: form.querySelector('[name="organizationId"]').value,
          active: form.querySelector('[name="active"]').checked
        };
        const password = form.querySelector('[name="password"]').value;
        try {
          if (existing) {
            const patch = { ...payload };
            if (password) patch.password = password;
            await updateUser(existing.id, patch);
            dialogEl.close();
            toast('Usuario actualizado.', 'success');
          } else {
            await createUser({ ...payload, password });
            dialogEl.close();
            toast('Usuario creado. Ya puede iniciar sesión con la contraseña temporal.', 'success');
          }
        } catch (error) {
          setFormError(form, error.message || 'No se pudo guardar el usuario.');
        }
      });
    }
  });
}

function openOrganizationForm(orgId = null) {
  if (!canManageOrganizations(currentUser)) return;
  const existing = orgId ? state.organizations.find((org) => org.id === orgId) : null;
  if (orgId && !existing) { toast('No se encontró la organización.', 'error'); return; }
  const content = [
    '<form id="organization-form" class="admin-form" novalidate>',
    '<div class="form-grid two">',
    fieldMarkup('Nombre de la organización', '<input class="control" name="nombre" required minlength="3" maxlength="80" value="' + esc(existing?.nombre || '') + '" placeholder="Ej. Red Raíz Costera">'),
    fieldMarkup('Iniciales', '<input class="control" name="initials" required minlength="2" maxlength="4" value="' + esc(existing?.initials || '') + '" placeholder="Ej. RC" style="text-transform:uppercase">'),
    '</div>',
    '<div class="form-grid two">',
    fieldMarkup('Tipo de organización', '<input class="control" name="tipo" maxlength="80" value="' + esc(existing?.tipo || '') + '" placeholder="Ej. Red territorial de colectivos">'),
    fieldMarkup('Base territorial', '<input class="control" name="base" maxlength="60" value="' + esc(existing?.base || '') + '" placeholder="Ej. Manabí">'),
    '</div>',
    fieldMarkup('Descripción pública', '<textarea class="control" name="descripcion" maxlength="500" rows="3" placeholder="Qué hace la organización y cómo acompaña la ayuda.">' + esc(existing?.descripcion || '') + '</textarea>'),
    '<div class="form-error" role="alert" hidden></div>',
    '<p class="form-note">' + icon('shield-check') + '<span>El nombre y las iniciales se mostrarán en las campañas públicas de esta organización.</span></p>',
    '</form>'
  ].join('\n');
  const footer = '<button type="button" class="btn btn-quiet" data-dialog-close>Cancelar</button><button type="submit" form="organization-form" class="btn btn-primary">' + icon('check') + (existing ? 'Guardar organización' : 'Crear organización') + '</button>';
  openDialog({
    title: existing ? 'Editar organización' : 'Nueva organización',
    description: 'Las organizaciones agrupan campañas, movimientos y cuentas de equipo.',
    size: 'lg', content, footer,
    onReady(dialogEl) {
      const form = dialogEl.querySelector('#organization-form');
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        setFormError(form, '');
        if (!form.checkValidity()) { form.reportValidity(); return; }
        const payload = {
          nombre: form.querySelector('[name="nombre"]').value,
          initials: form.querySelector('[name="initials"]').value,
          tipo: form.querySelector('[name="tipo"]').value,
          base: form.querySelector('[name="base"]').value,
          descripcion: form.querySelector('[name="descripcion"]').value
        };
        try {
          saveOrganization(payload, { id: existing?.id || null });
          dialogEl.close();
          toast(existing ? 'Organización actualizada.' : 'Organización creada. Ya puedes asignarle campañas y usuarios.', 'success');
        } catch (error) {
          setFormError(form, error.message || 'No se pudo guardar la organización.');
        }
      });
    }
  });
}

function openCampaignForm(campaignId = null) {
  if (!currentUser) return;
  const existing = campaignId ? getCampaign(state.campaigns, campaignId) : null;
  if (campaignId && !existing) { toast('No se encontró la campaña.', 'error'); return; }
  if (existing && !canEditCampaign(currentUser, existing)) { toast('No tienes permiso para editar esta campaña.', 'error'); return; }
  if (!existing && !canCreateCampaign(currentUser)) { toast('Tu rol no permite crear campañas.', 'error'); return; }
  const organizations = isAdmin(currentUser)
    ? state.organizations
    : (isGlobalModerator(currentUser) ? state.organizations.filter((org) => !existing || org.id === existing.organizacionId) : state.organizations.filter((org) => org.id === currentUser.organizationId));
  if (!organizations.length) { toast('Primero crea una organización para poder crear campañas.', 'error'); return; }
  const today = todayISO();
  const value = {
    titulo: existing?.titulo || '', provincia: existing?.provincia || '', zona: existing?.zona || '',
    organizacionId: existing?.organizacionId || organizations[0].id, categoria: existing?.categoria || '',
    contexto: existing?.contexto || 'Respuesta solidaria en la costa ecuatoriana', tema: existing?.tema || 'agua',
    resumen: existing?.resumen || '', historia: Array.isArray(existing?.historia) ? existing.historia.join(String.fromCharCode(10) + String.fromCharCode(10)) : '',
    metaUsd: existing?.metaUsd !== undefined ? String(existing.metaUsd) : '', inicio: existing?.inicio || today,
    estado: existing?.estado || 'borrador', prioridades: Array.isArray(existing?.prioridades) ? existing.prioridades.join(', ') : '',
    centros: Array.isArray(existing?.centros) ? existing.centros.map((centro) => [centro.nombre, centro.horario || '', centro.recibe || ''].join(' | ')).join(String.fromCharCode(10)) : '',
    whatsappNumero: existing?.whatsapp?.numero || '', whatsappContacto: existing?.whatsapp?.contacto || '', whatsappMensaje: existing?.whatsapp?.mensaje || ''
  };
  const canConfigureWhatsapp = canModerateCampaign(currentUser, existing || { organizacionId: value.organizacionId });
  const orgOptions = organizations.map((org) => '<option value="' + esc(org.id) + '"' + (value.organizacionId === org.id ? ' selected' : '') + '>' + esc(org.nombre) + '</option>').join('');
  const themeOptions = [['agua', 'Agua · celeste'], ['hoja', 'Hoja · verde'], ['hogar', 'Hogar · coral'], ['salud', 'Salud · lavanda']].map(([key, label]) => '<option value="' + key + '"' + (value.tema === key ? ' selected' : '') + '>' + label + '</option>').join('');
  const stateOptions = [['borrador', 'Borrador — privado'], ['activa', 'Activa — visible y recibe registros'], ['pausada', 'Pausada — visible, sin registros'], ['finalizada', 'Finalizada — histórica']].map(([key, label]) => '<option value="' + key + '"' + (value.estado === key ? ' selected' : '') + '>' + label + '</option>').join('');
  const recordCount = existing ? RECORD_COLLECTIONS.reduce((sum, collection) => sum + state[collection].filter((record) => record.campaignId === existing.id).length, 0) : 0;
  const content = [
    '<form id="campaign-form" class="admin-form" novalidate>',
    fieldMarkup('Título de la campaña', '<input class="control" name="titulo" required minlength="5" maxlength="90" value="' + esc(value.titulo) + '" placeholder="Ej. Agua limpia para Manabí">'),
    '<div class="form-grid two">',
    fieldMarkup('Provincia', '<input class="control" name="provincia" required minlength="2" maxlength="40" value="' + esc(value.provincia) + '" placeholder="Ej. Manabí" list="province-suggestions"><datalist id="province-suggestions"><option value="Manabí"></option><option value="Esmeraldas"></option><option value="Guayas"></option><option value="El Oro"></option></datalist>'),
    fieldMarkup('Zona o comunidades', '<input class="control" name="zona" required minlength="2" maxlength="120" value="' + esc(value.zona) + '" placeholder="Ej. Portoviejo, Montecristi y Jipijapa">'),
    '</div>',
    '<div class="form-grid two">',
    fieldMarkup('Organización responsable', selectWrapMarkup('organizacionId', orgOptions, isAdmin(currentUser) ? '' : 'disabled')),
    fieldMarkup('Categoría', '<input class="control" name="categoria" required minlength="2" maxlength="60" value="' + esc(value.categoria) + '" placeholder="Ej. Agua y refugio">'),
    '</div>',
    '<div class="form-grid two">',
    fieldMarkup('Tema visual', selectWrapMarkup('tema', themeOptions)),
    fieldMarkup('Estado de publicación', selectWrapMarkup('estado', stateOptions)),
    '</div>',
    '<div class="form-grid two">',
    fieldMarkup('Meta de recaudación (USD)', '<div class="input-money"><span>$</span><input class="control" type="number" name="metaUsd" min="1" step="0.01" required value="' + esc(value.metaUsd) + '" placeholder="0,00"></div>'),
    fieldMarkup('Fecha de inicio', '<input class="control" type="date" name="inicio" required value="' + esc(value.inicio) + '">'),
    '</div>',
    fieldMarkup('Resumen público', '<textarea class="control" name="resumen" required minlength="10" maxlength="320" rows="2" placeholder="Una o dos frases que expliquen qué financiará la campaña.">' + esc(value.resumen) + '</textarea>'),
    fieldMarkup('Historia de la campaña', '<textarea class="control" name="historia" maxlength="6000" rows="4" placeholder="Contexto, necesidades y cómo se usarán los aportes. Separa los párrafos con una línea en blanco.">' + esc(value.historia) + '</textarea><small class="form-hint">Cada línea en blanco separa un párrafo. Se muestra en la página pública.</small>'),
    fieldMarkup('Prioridades', '<input class="control" name="prioridades" maxlength="500" value="' + esc(value.prioridades) + '" placeholder="Ej. Agua segura, Kits de higiene, Abrigo"><small class="form-hint">Sepáralas con comas. Se mostrarán como etiquetas en la campaña.</small>'),
    fieldMarkup('Contexto (etiqueta superior)', '<input class="control" name="contexto" maxlength="140" value="' + esc(value.contexto) + '">'),
    fieldMarkup('Centros de acopio', '<textarea class="control" name="centros" maxlength="2500" rows="3" placeholder="Nombre | Horario | Qué recibe&#10;Ej. Centro de acopio · Portoviejo | Lun a sáb · 09:00–17:00 | Agua, alimentos no perecibles">' + esc(value.centros) + '</textarea><small class="form-hint">Un centro por línea. Separa nombre, horario y lo que recibe con |. Déjalo vacío si aún no hay un centro confirmado.</small>'),
    (canConfigureWhatsapp ? [
      '<fieldset class="admin-whatsapp-fieldset">',
      '  <legend>' + icon('whatsapp') + ' Contacto por WhatsApp <span class="admin-channel-flag">Moderación</span></legend>',
      '  <p class="admin-whatsapp-intro">El botón <strong>Contáctanos por WhatsApp</strong> aparece en la página pública solo cuando la campaña está <strong>activa</strong>. Se abre WhatsApp con un mensaje listo para enviar; Cuenta Clara no envía mensajes ni procesa pagos.</p>',
      '  <div class="form-grid two">',
      fieldMarkup('Número de WhatsApp (código de país, sin +)', '<input class="control" name="whatsappNumero" type="tel" inputmode="tel" autocomplete="off" maxlength="20" value="' + esc(value.whatsappNumero) + '" placeholder="Ej. 593 99 123 4567"><small class="form-hint">Entre 8 y 15 dígitos. Déjalo vacío para ocultar el botón.</small>'),
      fieldMarkup('Persona, equipo u organización que atiende', '<input class="control" name="whatsappContacto" maxlength="80" autocomplete="off" value="' + esc(value.whatsappContacto) + '" placeholder="Ej. Equipo de campaña · Manabí"><small class="form-hint">Se muestra junto al botón de contacto.</small>'),
      '  </div>',
      fieldMarkup('Mensaje prellenado <em>Opcional</em>', '<textarea class="control" name="whatsappMensaje" maxlength="300" rows="2" placeholder="Si lo dejas vacío, se usará un mensaje de cortesía con el nombre de la campaña.">' + esc(value.whatsappMensaje) + '</textarea><small class="form-hint">Máximo 300 caracteres. La persona podrá editarlo antes de enviarlo.</small>'),
      '  <p class="form-hint admin-whatsapp-warning">' + icon('shield-check') + 'Verifica que el número sea institucional y que la persona u organización haya aceptado atender por este canal. No publiques números personales sin consentimiento.</p>',
      '</fieldset>'
    ].join('\n') : '<div class="admin-info-box admin-whatsapp-readonly">' + icon('lock') + '<p><strong>Contacto por WhatsApp.</strong> Solo administración o moderación pueden configurar este canal. ' + (existing?.whatsapp ? 'Canal actual: ' + esc(existing.whatsapp.contacto) + ' · ' + esc(formatWhatsappNumber(existing.whatsapp.numero)) + '.' : 'Esta campaña aún no tiene un canal de contacto configurado.') + '</p></div>'),
    '<div class="form-error" role="alert" hidden></div>',
    '<p class="form-note">' + icon('info') + '<span>Los borradores no son visibles en el portal ni admiten movimientos. Para que el público la vea, cambia el estado a <strong>Activa</strong>.</span></p>',
    '</form>'
  ].join('\n');
  const deleteBtn = existing && recordCount === 0 && canDeleteCampaign(currentUser, existing)
    ? '<button type="button" class="btn btn-quiet admin-danger-link" data-delete-campaign>' + icon('trash') + 'Eliminar campaña</button>' : '';
  const footer = deleteBtn + '<button type="button" class="btn btn-quiet" data-dialog-close>Cancelar</button><button type="submit" form="campaign-form" class="btn btn-primary">' + icon('check') + (existing ? 'Guardar cambios' : 'Crear campaña') + '</button>';
  openDialog({
    title: existing ? 'Editar campaña' : 'Nueva campaña',
    description: existing ? 'Actualiza la información pública y el estado de la campaña.' : 'Crea la campaña como borrador. Podrás publicarla cuando la información esté lista.',
    size: 'lg', content, footer,
    onReady(dialogEl) {
      const form = dialogEl.querySelector('#campaign-form');
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        setFormError(form, '');
        if (!form.checkValidity()) { form.reportValidity(); return; }
        const payload = {
          titulo: form.querySelector('[name="titulo"]').value,
          provincia: form.querySelector('[name="provincia"]').value,
          zona: form.querySelector('[name="zona"]').value,
          organizacionId: form.querySelector('[name="organizacionId"]').value,
          categoria: form.querySelector('[name="categoria"]').value,
          tema: form.querySelector('[name="tema"]').value,
          estado: form.querySelector('[name="estado"]').value,
          metaUsd: Number(form.querySelector('[name="metaUsd"]').value),
          inicio: form.querySelector('[name="inicio"]').value,
          resumen: form.querySelector('[name="resumen"]').value,
          historia: form.querySelector('[name="historia"]').value,
          prioridades: form.querySelector('[name="prioridades"]').value,
          contexto: form.querySelector('[name="contexto"]').value,
          centros: form.querySelector('[name="centros"]').value
        };
        const whatsappNumero = form.querySelector('[name="whatsappNumero"]');
        if (whatsappNumero) {
          payload.whatsapp = {
            numero: whatsappNumero.value,
            contacto: form.querySelector('[name="whatsappContacto"]').value,
            mensaje: form.querySelector('[name="whatsappMensaje"]').value
          };
        }
        try {
          const saved = saveCampaign(payload, { id: existing?.id || null });
          dialogEl.close();
          toast(existing ? 'Cambios de la campaña guardados.' : ('Campaña creada como ' + (CAMPAIGN_STATE_LABELS[saved.estado] || 'borrador') + '.'), 'success');
        } catch (error) {
          setFormError(form, error.message || 'No se pudo guardar la campaña.');
        }
      });
      dialogEl.querySelector('[data-delete-campaign]')?.addEventListener('click', async () => {
        if (!existing) return;
        const confirmed = await confirmDialog({
          title: '¿Eliminar la campaña?',
          message: 'Se eliminará la campaña de forma permanente. Solo es posible si no tiene movimientos registrados.',
          confirmLabel: 'Sí, eliminar', cancelLabel: 'Cancelar', tone: 'danger'
        });
        if (!confirmed) return;
        try {
          deleteCampaign(existing.id);
          dialogEl.close();
          toast('Campaña eliminada.', 'success');
        } catch (error) {
          setFormError(form, error.message || 'No se pudo eliminar la campaña.');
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
  if (action === 'logout') { logout(); window.location.replace('acceso.html?logout=1'); return; }
  if (action === 'new-donation') {
    if (!canCreateAnyRecord()) { toast('Tu rol no permite registrar donaciones. Pide acceso a una persona editora o administradora.', 'error'); return; }
    const requested = target.dataset.kind;
    const defaultType = target.closest('#admin-view')?.querySelector('[data-action="new-donation"]') === target && getRouteFromHash() === 'donaciones' ? donationTab : 'money';
    openDonationForm(requested || defaultType);
    return;
  }
  if (action === 'new-delivery') {
    if (!canCreateAnyRecord()) { toast('Tu rol no permite registrar entregas. Pide acceso a una persona editora o administradora.', 'error'); return; }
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
  if (action === 'edit-record') { openRecordEdit(target.dataset.collection, target.dataset.recordId); return; }
  if (action === 'new-campaign') { openCampaignForm(); return; }
  if (action === 'edit-campaign') { openCampaignForm(target.dataset.campaignId); return; }
  if (action === 'new-user') { if (isAdmin(currentUser)) openUserForm(); return; }
  if (action === 'edit-user') { if (isAdmin(currentUser)) openUserForm(target.dataset.userId); return; }
  if (action === 'new-organization') { if (canManageOrganizations(currentUser)) openOrganizationForm(); return; }
  if (action === 'edit-organization') { if (canManageOrganizations(currentUser)) openOrganizationForm(target.dataset.orgId); return; }
  if (action === 'copy-campaign-link') {
    const url = new URL('campana.html?id=' + encodeURIComponent(target.dataset.campaignId || ''), window.location.href).href;
    const ok = await copyText(url);
    toast(ok ? 'Enlace de la campaña copiado.' : 'No se pudo copiar el enlace.', ok ? 'success' : 'error');
    return;
  }
  if (action === 'export-backup') {
    if (!isAdmin(currentUser)) { toast('Solo la administración puede exportar el respaldo completo.', 'error'); return; }
    try {
      downloadFile('cuenta-clara-respaldo-' + todayISO() + '.json', exportBackup(), 'application/json;charset=utf-8');
      toast('Respaldo JSON descargado.', 'success');
    } catch (error) { toast(error.message || 'No se pudo exportar el respaldo.', 'error'); }
    return;
  }
  if (action === 'import-backup') {
    if (!isAdmin(currentUser)) { toast('Solo la administración puede importar un respaldo completo.', 'error'); return; }
    document.getElementById('admin-import-input')?.click();
    return;
  }
  if (action === 'reset-demo') {
    if (!isAdmin(currentUser)) { toast('Solo la administración puede restablecer la demostración.', 'error'); return; }
    const confirmed = await confirmDialog({
      title: '¿Restablecer los datos de ejemplo?',
      message: 'Se descartarán todos los cambios guardados en este navegador y volverán las donaciones y entregas originales de la demostración. Esta acción no se puede deshacer.',
      confirmLabel: 'Sí, restablecer',
      cancelLabel: 'Cancelar',
      tone: 'danger'
    });
    if (confirmed) {
      clearOutbox();
      resetDemo();
      await resetAuthDemo();
      window.location.replace('acceso.html?reset=1');
    }
    return;
  }
  if (action === 'refresh-live') {
    await refreshLive({ force: true });
    if (status.error) toast(status.error, 'error');
    else toast('Libro actualizado desde GitHub.', 'success');
    return;
  }
  if (action === 'sync-now') {
    try {
      const result = await flushOutbox();
      if (!result.online) toast('Sin conexión. Los cambios siguen en la cola y se enviarán al volver la señal.', 'info');
      else if (result.error) toast('No se pudo sincronizar: ' + result.error, 'error');
      else if (result.synced > 0) toast('Cola sincronizada (' + result.synced + ' cambio' + (result.synced === 1 ? '' : 's') + ').', 'success');
      else toast('No hay cambios pendientes en la cola.', 'success');
    } catch (error) {
      toast(error.message || 'No se pudo sincronizar la cola.', 'error');
    }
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
      clearOutbox();
      toast('Respaldo importado. El panel ya muestra los datos restaurados.', 'success');
    } catch (error) {
      toast(error.message || 'No se pudo importar el archivo.', 'error');
    } finally {
      importInput.value = '';
    }
  });
}

function redirectToLogin() {
  const next = window.location.pathname + window.location.search + window.location.hash;
  window.location.replace('acceso.html?next=' + encodeURIComponent(next));
}

async function boot() {
  try {
    currentUser = await initAuth();
    if (!currentUser) { redirectToLogin(); return; }
    initShell();
    wireGlobalEvents();
    subscribeSync(updateSyncUI);
    initOffline();
    updateSyncUI();
    if (!ROUTE_META[window.location.hash.replace('#', '')]) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search + '#resumen');
    }
    const initial = await initStore();
    state = scopeStateForUser(initial, currentUser);
    status = getStatus();
    updateShellUser();
    subscribe((nextState, nextStatus) => {
      state = scopeStateForUser(nextState, currentUser);
      status = nextStatus;
      updateShellUser();
      renderRoute();
    });
    subscribeAuth((user) => {
      if (!user) {
        if (!window.location.pathname.endsWith('acceso.html')) window.location.replace('acceso.html?logout=1');
        return;
      }
      currentUser = user;
      state = scopeStateForUser(getState(), currentUser);
      updateShellUser();
      renderRoute();
    });
    renderRoute();
  } catch (error) {
    console.error(error);
    appRoot.innerHTML = '<div class="admin-boot admin-boot-error"><strong>No pudimos abrir el panel.</strong><span>' + esc(error.message || 'Recarga la página para intentarlo de nuevo.') + '</span></div>';
  }
}

boot();
