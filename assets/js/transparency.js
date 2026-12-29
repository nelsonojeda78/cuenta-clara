import { CONFIG, docsUrl } from './config.js';
import { mountPublicChrome, setPageMeta } from './layout.js';
import { icon, escapeHtml, openEvidenceDialog, downloadFile, toast } from './ui.js';
import { initStore, getState, getStatus, subscribe, todayISO } from './store.js';
import {
  overallStats, campaignStats, movements, donorWall, formatUSD, formatNumber, formatPercent,
  formatDate, getCampaign, summarizeItems, initialsFor
  , publicState
} from './data.js';

mountPublicChrome({ active: 'transparencia' });
setPageMeta('Libro abierto', 'Consulta en tiempo real las donaciones, entregas y evidencias verificadas de las campañas de Cuenta Clara.');

const PAGE_SIZE = 10;
const DONOR_PAGE_SIZE = 24;
const DONUT_COLORS = ['#0c6258', '#45a497', '#f6c86a', '#eb7758'];

let currentState = null;
let currentStatus = {};
let kindFilter = 'all';
let campaignFilter = '';
let searchQuery = '';
let ledgerLimit = PAGE_SIZE;
let donorLimit = DONOR_PAGE_SIZE;

const initialCampaign = new URLSearchParams(window.location.search).get('campana');
if (initialCampaign) campaignFilter = initialCampaign;

function setText(selector, value) {
  document.querySelectorAll(selector).forEach((node) => { node.textContent = value; });
}

function renderSummary(state) {
  const stats = overallStats(state);
  setText('[data-stat="raised"]', formatUSD(stats.raised));
  setText('[data-stat="delivered"]', formatUSD(stats.delivered));
  setText('[data-stat="balance"]', formatUSD(stats.balance));
  setText('[data-stat="contributions"]', formatNumber(stats.contributions));
  setText('#t-delivered-note', stats.raised > 0
    ? formatPercent(stats.delivered / stats.raised * 100, 0) + ' de los fondos recaudados'
    : 'Aún no hay fondos recaudados');
  setText('#t-deliveries-note', formatNumber(stats.deliveryCount) + ' entregas verificadas en total');
  if (CONFIG.demoMode) {
    setText('#t-updated', 'Datos de ejemplo · se actualizan en vivo en este navegador');
  } else if (currentStatus.error) {
    setText('#t-updated', 'Sin conexión con GitHub · mostrando la última copia disponible');
  } else if (currentStatus.lastSync) {
    const time = new Date(currentStatus.lastSync).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
    setText('#t-updated', 'Última lectura: ' + time + ' · se actualiza cada ' + Math.round(CONFIG.refreshMs / 1000) + ' segundos');
  } else {
    setText('#t-updated', 'Esperando los primeros movimientos verificados');
  }
}

function renderCampaignBars(state) {
  const root = document.getElementById('campaign-bars');
  if (!root) return;
  const rows = state.campaigns.map((campaign) => ({ campaign, stats: campaignStats(state, campaign.id) }));
  const maxValue = Math.max(1, ...rows.flatMap((row) => [row.stats.raised, row.stats.delivered]));
  if (!rows.length) {
    root.innerHTML = '<div class="empty-state"><p>No hay campañas configuradas.</p></div>';
    return;
  }
  root.innerHTML = rows.map(({ campaign, stats }) => [
    '<div class="campaign-bar">',
    '  <div class="campaign-bar-head">',
    '    <span class="campaign-bar-name">' + escapeHtml(campaign.titulo) + '</span>',
    '    <span class="campaign-bar-numbers"><strong>' + formatUSD(stats.raised) + '</strong> recaudado · ' + formatUSD(stats.delivered) + ' entregado</span>',
    '  </div>',
    '  <div class="bars-pair">',
    '    <div class="bar-line"><span class="bar-line-tag">Recaudado</span><div class="bar-line-track"><span class="bar-line-fill" style="width:' + (stats.raised / maxValue * 100).toFixed(1) + '%"></span></div></div>',
    '    <div class="bar-line"><span class="bar-line-tag">Entregado</span><div class="bar-line-track"><span class="bar-line-fill is-out" style="width:' + (stats.delivered / maxValue * 100).toFixed(1) + '%"></span></div></div>',
    '  </div>',
    '</div>'
  ].join('\n')).join('\n');
}

function renderDonut(state) {
  const donut = document.getElementById('donut');
  const legend = document.getElementById('donut-legend');
  const total = document.getElementById('donut-total');
  if (!donut || !legend || !total) return;
  const rows = state.campaigns.map((campaign, index) => ({
    campaign,
    index,
    stats: campaignStats(state, campaign.id),
    color: DONUT_COLORS[index % DONUT_COLORS.length]
  }));
  const totalRaised = rows.reduce((sum, row) => sum + row.stats.raised, 0);
  total.textContent = formatUSD(totalRaised);
  if (totalRaised <= 0) {
    donut.style.background = '#e9ebdf';
    donut.setAttribute('aria-label', 'Aún no hay recaudación verificada por campaña.');
    legend.innerHTML = rows.map((row) => '<div class="donut-legend-item"><span class="donut-legend-label"><i class="donut-dot" style="background:' + row.color + '"></i><span>' + escapeHtml(row.campaign.provincia) + '</span></span><strong>0%</strong></div>').join('');
    return;
  }
  let acc = 0;
  const parts = [];
  const labels = [];
  rows.forEach((row) => {
    const share = totalRaised > 0 ? row.stats.raised / totalRaised * 100 : 0;
    const start = acc;
    acc += share;
    parts.push(row.color + ' ' + start.toFixed(2) + '% ' + acc.toFixed(2) + '%');
    labels.push(row.campaign.provincia + ' ' + formatPercent(share, 0));
    row.share = share;
  });
  donut.style.background = 'conic-gradient(' + parts.join(', ') + ')';
  donut.setAttribute('aria-label', 'Distribución del recaudado por campaña: ' + labels.join(', ') + '.');
  legend.innerHTML = rows.map((row) => [
    '<div class="donut-legend-item">',
    '  <span class="donut-legend-label"><i class="donut-dot" style="background:' + row.color + '"></i><span>' + escapeHtml(row.campaign.provincia) + '</span></span>',
    '  <strong>' + formatPercent(row.share || 0, 0) + '</strong>',
    '</div>'
  ].join('')).join('');
}

function normalizeSearch(value) {
  return String(value || '').trim().toLocaleLowerCase('es');
}

function filteredMovements(state) {
  const query = normalizeSearch(searchQuery);
  return movements(state, { verifiedOnly: true }).filter((movement) => {
    if (kindFilter !== 'all' && movement.direction !== kindFilter) return false;
    if (campaignFilter && movement.campaignId !== campaignFilter) return false;
    if (!query) return true;
    const campaign = getCampaign(state.campaigns, movement.campaignId);
    const haystack = [
      movement.title, movement.description, movement.donorName, movement.destination,
      movement.method, movement.evidence?.ref, movement.evidence?.tipo, movement.evidence?.resumen,
      campaign?.titulo, campaign?.provincia,
      ...(movement.items || []).flatMap((item) => [item.name, item.unit])
    ].filter(Boolean).join(' ').toLocaleLowerCase('es');
    return haystack.includes(query);
  });
}

function movementRow(movement, state) {
  const campaign = getCampaign(state.campaigns, movement.campaignId);
  const directionClasses = ['ledger-direction'];
  if (movement.direction === 'out') directionClasses.push('is-out');
  if (movement.type === 'kind') directionClasses.push('is-kind');
  const glyph = movement.type === 'money'
    ? (movement.direction === 'in' ? 'wallet' : 'banknote')
    : (movement.direction === 'in' ? 'package' : 'boxes');
  const detail = movement.type === 'money'
    ? '<span class="ledger-amount ' + (movement.direction === 'in' ? 'is-in' : 'is-out') + ' num">' + (movement.direction === 'in' ? '+' : '−') + formatUSD(movement.amount) + '</span>'
    : '<div class="ledger-item-detail" title="' + escapeHtml(summarizeItems(movement.items, 10)) + '">' + escapeHtml(summarizeItems(movement.items, 2)) + '</div>';
  return [
    '<tr>',
    '  <td class="ledger-date" data-label="Fecha">' + escapeHtml(formatDate(movement.date)) + '</td>',
    '  <td data-label="Movimiento"><div class="ledger-movement"><span class="' + directionClasses.join(' ') + '" aria-hidden="true">' + icon(glyph) + '</span><div><strong>' + escapeHtml(movement.title) + '</strong><small>' + escapeHtml(movement.description) + '</small></div></div></td>',
    '  <td data-label="Campaña"><div class="ledger-campaign-cell">' + escapeHtml(campaign?.titulo || movement.campaignId) + '</div></td>',
    '  <td data-label="Monto / insumos">' + detail + '</td>',
    '  <td data-label="Evidencia"><span class="status-badge status-verified">' + icon('check') + 'Verificado</span><button type="button" class="ledger-view-btn" data-movement-id="' + escapeHtml(movement.id) + '">Ver evidencia</button></td>',
    '</tr>'
  ].join('\n');
}

function renderLedger(state) {
  const body = document.getElementById('ledger-body');
  if (!body) return;
  document.querySelectorAll('#ledger-kind button').forEach((button) => {
    const active = button.dataset.kind === kindFilter;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const select = document.getElementById('ledger-campaign');
  if (select) {
    const options = state.campaigns.map((campaign) => '<option value="' + escapeHtml(campaign.id) + '">' + escapeHtml(campaign.titulo) + '</option>').join('');
    select.innerHTML = '<option value="">Todas las campañas</option>' + options;
    if (campaignFilter && !state.campaigns.some((campaign) => campaign.id === campaignFilter)) campaignFilter = '';
    select.value = campaignFilter;
  }
  const all = filteredMovements(state);
  const visible = all.slice(0, ledgerLimit);
  if (!visible.length) {
    const hasAny = movements(state, { verifiedOnly: true }).length > 0;
    body.innerHTML = '<tr><td colspan="5"><div class="ledger-empty">' + (hasAny
      ? 'Ningún movimiento coincide con estos filtros. Prueba con otra búsqueda o restablece los filtros. <button type="button" class="ledger-view-btn" data-reset-filters>Restablecer filtros</button>'
      : 'Todavía no hay movimientos verificados que mostrar.') + '</div></td></tr>';
  } else {
    body.innerHTML = visible.map((movement) => movementRow(movement, state)).join('\n');
  }
  const more = document.getElementById('ledger-more');
  if (more) {
    const remaining = Math.max(0, all.length - visible.length);
    more.hidden = remaining === 0;
    more.textContent = 'Mostrar más movimientos (' + remaining + ' restantes)';
  }
  const count = document.getElementById('ledger-count');
  if (count) count.textContent = all.length === 0 ? '' : 'Mostrando ' + visible.length + ' de ' + all.length + ' movimientos verificados.';
}

function donorTile(entry, state) {
  const campaign = getCampaign(state.campaigns, entry.campaignId);
  const avatar = entry.anonymous
    ? '<span class="avatar tone-6" aria-hidden="true">' + icon('heart') + '</span>'
    : '<span class="avatar tone-' + entry.tone + '" aria-hidden="true">' + escapeHtml(initialsFor(entry.displayName)) + '</span>';
  const meta = entry.type === 'money'
    ? formatUSD(entry.amount) + ' · ' + (campaign?.provincia || '')
    : 'Donación en especie · ' + (campaign?.provincia || '');
  const tooltip = entry.message || (entry.type === 'kind' ? summarizeItems(entry.items, 10) : 'Aporte verificado');
  return [
    '<div class="donor-tile" title="' + escapeHtml(tooltip) + '">',
    avatar,
    '  <div class="donor-tile-copy"><div class="donor-tile-name">' + escapeHtml(entry.displayName) + '</div><div class="donor-tile-meta">' + escapeHtml(meta) + '</div></div>',
    '</div>'
  ].join('');
}

function renderDonorWall(state) {
  const root = document.getElementById('donor-wall-grid');
  if (!root) return;
  const entries = donorWall(state);
  if (!entries.length) {
    root.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1;"><span class="empty-state-icon">' + icon('heart') + '</span><h3>Aún no hay personas en la vitrina</h3><p>Los aportes verificados aparecerán aquí con el nombre o alias autorizado.</p></div>';
  } else {
    root.innerHTML = entries.slice(0, donorLimit).map((entry) => donorTile(entry, state)).join('\n');
  }
  const more = document.getElementById('donor-wall-more');
  if (more) {
    const remaining = Math.max(0, entries.length - donorLimit);
    more.hidden = remaining === 0;
    more.textContent = 'Ver más personas y colectivos (' + remaining + ' restantes)';
  }
}

function renderAll(state, status) {
  if (!state) return;
  currentState = state;
  currentStatus = status || {};
  renderSummary(state);
  renderCampaignBars(state);
  renderDonut(state);
  renderLedger(state);
  renderDonorWall(state);
}

function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  const first = text.charAt(0);
  if (first === '=' || first === '+' || first === '-' || first === '@' || first === String.fromCharCode(9) || first === String.fromCharCode(13)) text = "'" + text;
  return '"' + text.split('"').join('""') + '"';
}

function buildCsv(state) {
  const headers = ['fecha', 'direccion', 'tipo', 'campana_id', 'campana', 'concepto', 'descripcion', 'monto_usd', 'insumos', 'donante', 'anonimo', 'metodo', 'destino', 'evidencia_ref', 'evidencia_tipo', 'evidencia_resumen', 'url_registro', 'estado'];
  const rows = movements(state, { verifiedOnly: true }).map((movement) => {
    const campaign = getCampaign(state.campaigns, movement.campaignId);
    const items = (movement.items || []).map((item) => formatNumber(item.qty) + ' ' + item.unit + ' de ' + item.name).join(' | ');
    return [
      movement.date,
      movement.direction === 'in' ? 'ingreso' : 'entrega',
      movement.type === 'money' ? 'monetario' : 'especie',
      movement.campaignId,
      campaign?.titulo || '',
      movement.title,
      movement.description,
      movement.type === 'money' ? movement.amount : '',
      items,
      movement.direction === 'in' ? movement.donorName : '',
      movement.direction === 'in' ? (movement.anonymous ? 'si' : 'no') : '',
      movement.method,
      movement.destination,
      movement.evidence?.ref || '',
      movement.evidence?.tipo || '',
      movement.evidence?.resumen || '',
      movement.issueUrl || '',
      'verificado'
    ].map(csvCell).join(',');
  });
  return String.fromCharCode(0xFEFF) + headers.map(csvCell).join(',') + String.fromCharCode(10) + rows.join(String.fromCharCode(10)) + String.fromCharCode(10);
}

function downloadCsv() {
  if (!currentState) return;
  const csv = buildCsv(currentState);
  const count = movements(currentState, { verifiedOnly: true }).length;
  downloadFile('cuenta-clara-libro-' + todayISO() + '.csv', csv, 'text/csv;charset=utf-8');
  toast('Descargamos el libro con ' + count + ' movimientos verificados.', 'success');
}

function wireEvents() {
  const kindRoot = document.getElementById('ledger-kind');
  kindRoot?.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-kind]');
    if (!button) return;
    kindFilter = button.dataset.kind || 'all';
    ledgerLimit = PAGE_SIZE;
    if (currentState) renderLedger(currentState);
  });
  document.getElementById('ledger-campaign')?.addEventListener('change', (event) => {
    campaignFilter = event.target.value;
    ledgerLimit = PAGE_SIZE;
    if (currentState) renderLedger(currentState);
  });
  document.getElementById('ledger-search')?.addEventListener('input', (event) => {
    searchQuery = event.target.value;
    ledgerLimit = PAGE_SIZE;
    if (currentState) renderLedger(currentState);
  });
  document.getElementById('ledger-more')?.addEventListener('click', () => {
    ledgerLimit += PAGE_SIZE;
    if (currentState) renderLedger(currentState);
  });
  document.getElementById('donor-wall-more')?.addEventListener('click', () => {
    donorLimit += DONOR_PAGE_SIZE;
    if (currentState) renderDonorWall(currentState);
  });
  document.getElementById('ledger-body')?.addEventListener('click', (event) => {
    const reset = event.target.closest('[data-reset-filters]');
    if (reset) {
      kindFilter = 'all';
      campaignFilter = '';
      searchQuery = '';
      ledgerLimit = PAGE_SIZE;
      const select = document.getElementById('ledger-campaign');
      const search = document.getElementById('ledger-search');
      if (select) select.value = '';
      if (search) search.value = '';
      if (currentState) renderLedger(currentState);
      return;
    }
    const button = event.target.closest('button[data-movement-id]');
    if (!button || !currentState) return;
    const id = button.dataset.movementId;
    const movement = movements(currentState, { verifiedOnly: true }).find((entry) => entry.id === id);
    if (movement) openEvidenceDialog(movement, currentState);
  });
  document.getElementById('btn-download-csv')?.addEventListener('click', downloadCsv);
}

async function boot() {
  wireEvents();
  const state = await initStore();
  subscribe((nextState, status) => renderAll(publicState(nextState), status));
  renderAll(publicState(state), getStatus());
}

boot().catch((error) => {
  console.error(error);
  const body = document.getElementById('ledger-body');
  if (body) body.innerHTML = '<tr><td colspan="5"><div class="ledger-empty">No pudimos cargar el libro. Recarga la página para intentarlo otra vez.</div></td></tr>';
});
