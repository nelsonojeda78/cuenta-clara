import { CONFIG } from './config.js';
import { mountPublicChrome, setPageMeta } from './layout.js';
import { icon, escapeHtml, openEvidenceDialog, downloadFile, copyText, toast } from './ui.js';
import { initStore, getState, getStatus, subscribe } from './store.js';
import {
  campaignStats, movements, inventoryForCampaign, formatUSD, formatNumber, formatPercent, formatDate,
  getCampaign, organizationForCampaign, summarizeItems
  , publicState, CAMPAIGN_STATE_LABELS
} from './data.js';
import { buildWhatsappUrl, formatWhatsappNumber, isExampleWhatsappChannel } from './whatsapp.js';

mountPublicChrome({ active: 'campanas' });

const campaignId = new URLSearchParams(window.location.search).get('id') || '';
const root = document.getElementById('campaign-root');
let currentState = null;
let currentStatus = {};

function campaignArt(campaign) {
  const symbolMap = { agua: 'droplet', hoja: 'leaf', hogar: 'home', salud: 'cross' };
  const symbol = symbolMap[campaign.tema] || 'heart';
  return [
    '<div class="campaign-hero-art tema-' + escapeHtml(campaign.tema) + '" aria-hidden="true">',
    '  <div class="campaign-hero-art-top"><span class="campaign-art-province">' + icon('map-pin') + escapeHtml(campaign.provincia) + '</span><span class="campaign-hero-art-label">' + escapeHtml(campaign.contexto || 'Respuesta solidaria') + '</span></div>',
    '  <div class="campaign-hero-art-symbol">' + icon(symbol) + '</div>',
    '  <svg class="campaign-hero-art-lines" viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M-20 65 C60 24 106 98 183 63 S290 39 424 77"></path><path d="M-20 86 C65 43 118 115 200 83 S309 58 424 97"></path><path d="M-20 108 C72 67 128 132 220 103 S329 81 424 115"></path></svg>',
    '  <div class="campaign-hero-art-note"><span class="float-icon">' + icon('shield-check') + '</span><div><small>Campaña de demostración</small><strong>Datos ficticios, sin recaudación real</strong></div></div>',
    '</div>'
  ].join('\n');
}

function showNotFound() {
  setPageMeta('Campaña no encontrada', 'La campaña solicitada no está disponible en Cuenta Clara.');
  root.innerHTML = [
    '<div class="page-hero"><div class="container page-hero-inner">',
    '  <ol class="breadcrumbs"><li><a href="index.html">Inicio</a></li><li aria-current="page">Campaña no encontrada</li></ol>',
    '</div></div>',
    '<div class="container transparency-main">',
    '  <div class="empty-state">',
    '    <span class="empty-state-icon">' + icon('search') + '</span>',
    '    <h2>No encontramos esa campaña</h2>',
    '    <p>Puede que el enlace esté incompleto o que la campaña haya cambiado de nombre. Revisa las campañas publicadas para seguir explorando.</p>',
    '    <a class="btn btn-primary" href="index.html#campanas">Ver campañas publicadas ' + icon('arrow-right') + '</a>',
    '  </div>',
    '</div>'
  ].join('\n');
}

function movementRowMarkup(movement, state, { withEvidence = false } = {}) {
  const classes = ['movement-icon'];
  if (movement.direction === 'out') classes.push('is-out');
  if (movement.type === 'kind') classes.push('is-kind');
  const glyph = movement.type === 'money'
    ? (movement.direction === 'in' ? 'wallet' : 'banknote')
    : (movement.direction === 'in' ? 'package' : 'boxes');
  const metaParts = [formatDate(movement.date), movement.direction === 'in' ? 'Ingreso verificado' : 'Entrega verificada'];
  if (movement.direction === 'out' && movement.destination) metaParts.push(movement.destination);
  const amount = movement.type === 'money'
    ? '<span class="movement-amount ' + (movement.direction === 'out' ? 'is-out' : '') + ' num">' + (movement.direction === 'in' ? '+' : '−') + formatUSD(movement.amount) + '</span>'
    : '<span class="movement-amount">' + formatNumber((movement.items || []).length) + ' insumo' + ((movement.items || []).length === 1 ? '' : 's') + '</span>';
  return [
    '<div class="movement-row">',
    '  <span class="' + classes.join(' ') + '" aria-hidden="true">' + icon(glyph) + '</span>',
    '  <div class="movement-copy"><div class="movement-title">' + escapeHtml(movement.title) + '</div><div class="movement-meta">' + escapeHtml(metaParts.join(' · ')) + '</div></div>',
    '  <div class="movement-side">' + amount + (withEvidence ? '<button type="button" class="ledger-view-btn" data-movement-id="' + escapeHtml(movement.id) + '">Ver evidencia</button>' : '') + '</div>',
    '</div>'
  ].join('\n');
}

function renderCampaign(state, status) {
  if (!state) return;
  currentState = state;
  currentStatus = status || {};
  const campaign = getCampaign(state.campaigns, campaignId);
  if (!campaign) {
    showNotFound();
    return;
  }
  const stats = campaignStats(state, campaign.id);
  const org = organizationForCampaign(state, campaign);
  const allMovements = movements(state, { campaignId: campaign.id, verifiedOnly: true });
  const recent = allMovements.slice(0, 6);
  const deliveries = allMovements.filter((movement) => movement.direction === 'out');
  const inventory = inventoryForCampaign(state, campaign.id);
  const pct = Math.min(100, stats.goalPct || 0);
  const statusLabel = CAMPAIGN_STATE_LABELS[campaign.estado] || 'Activa';
  const statusChipClass = campaign.estado === 'activa' ? 'chip chip-outline' : (campaign.estado === 'finalizada' ? 'chip' : 'chip chip-warm');
  const ledgerUrl = 'transparencia.html?campana=' + encodeURIComponent(campaign.id) + '#libro';
  const centers = campaign.centros || [];
  const demoNotice = state.campaigns.some((item) => item.centros?.some((centro) => centro.nombre.includes('ejemplo')));
  const whatsappUrl = buildWhatsappUrl(campaign);
  const whatsappChannel = whatsappUrl ? campaign.whatsapp : null;
  const whatsappExample = Boolean(whatsappChannel && isExampleWhatsappChannel(campaign));
  const whatsappAria = whatsappChannel
    ? 'Contáctanos por WhatsApp con ' + whatsappChannel.contacto + ' (se abre en una pestaña nueva)'
    : 'Contáctanos por WhatsApp';

  setPageMeta(campaign.titulo, campaign.resumen);
  root.innerHTML = [
    '<section class="page-hero campaign-hero" aria-labelledby="campaign-title">',
    '  <div class="container page-hero-inner">',
    '    <ol class="breadcrumbs" aria-label="Migas de pan"><li><a href="index.html">Inicio</a></li><li><a href="index.html#campanas">Campañas</a></li><li aria-current="page">' + escapeHtml(campaign.provincia) + '</li></ol>',
    '    <div class="campaign-hero-grid">',
    '      <div class="campaign-hero-copy">',
    '        <div class="campaign-hero-chip-row"><span class="chip">' + icon('map-pin') + escapeHtml(campaign.provincia) + '</span><span class="chip chip-sun">' + escapeHtml(campaign.categoria) + '</span><span class="' + statusChipClass + '"><span class="pill-dot" aria-hidden="true"></span> ' + escapeHtml(statusLabel) + '</span></div>',
    '        <h1 id="campaign-title">' + escapeHtml(campaign.titulo) + '</h1>',
    '        <p class="campaign-summary-lead">' + escapeHtml(campaign.resumen) + '</p>',
    '        <div class="campaign-hero-meta"><span>' + icon('users') + 'Lidera ' + escapeHtml(org?.nombre || 'Organización aliada') + '</span><span>' + icon('map-pin') + escapeHtml(campaign.zona) + '</span><span>' + icon('clock') + 'Inicio ' + escapeHtml(formatDate(campaign.inicio)) + '</span></div>',
    '        <div class="campaign-hero-actions">' + (whatsappUrl ? '<a class="btn btn-whatsapp" href="' + escapeHtml(whatsappUrl) + '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeHtml(whatsappAria) + '">' + icon('whatsapp') + 'Contáctanos por WhatsApp</a>' : '') + '<a class="btn btn-primary" href="#como-ayudar">' + icon('heart') + 'Cómo ayudar</a><button class="btn btn-secondary" type="button" data-action="share">' + icon('share') + 'Compartir</button><button class="btn btn-quiet" type="button" data-action="download-report">' + icon('download') + 'Descargar reporte</button></div>',
    '      </div>',
    '      <div>' + campaignArt(campaign) + '</div>',
    '    </div>',
    '  </div>',
    '</section>',
    '<div class="container campaign-detail-main">',
    '  <div class="campaign-detail-grid">',
    '    <div class="campaign-content">',
    '      <section class="content-card story-card" aria-labelledby="story-title">',
    '        <span class="eyebrow">Sobre esta campaña</span>',
    '        <h2 id="story-title">Por qué existe esta campaña</h2>',
    (campaign.historia || []).map((paragraph) => '<p>' + escapeHtml(paragraph) + '</p>').join('\n'),
    '        <div class="priority-list">' + (campaign.prioridades || []).map((priority) => '<span class="priority-pill">' + icon('check') + escapeHtml(priority) + '</span>').join('') + '</div>',
    '      </section>',
    '      <section class="content-card" id="movimientos" aria-labelledby="movements-title">',
    '        <div class="content-card-head"><div><span class="eyebrow">Trazabilidad</span><h2 id="movements-title">Últimos movimientos</h2></div><a class="link-arrow" href="' + ledgerUrl + '">Ver todo en el libro ' + icon('arrow-right') + '</a></div>',
    recent.length ? '<div class="movement-list">' + recent.map((movement) => movementRowMarkup(movement, state)).join('\n') + '</div>' : '<p class="content-empty">Todavía no hay movimientos verificados en esta campaña.</p>',
    '        <p class="ledger-foot"><svg class="icon" aria-hidden="true"><use href="#i-shield-check"></use></svg> Solo se muestran ingresos y entregas con respaldo revisado.</p>',
    '      </section>',
    '      <section class="content-card" id="entregas" aria-labelledby="deliveries-title">',
    '        <div class="content-card-head"><div><span class="eyebrow">Prueba de destino</span><h2 id="deliveries-title">Entregas y evidencias</h2></div><span class="chip">' + formatNumber(deliveries.length) + ' entregas verificadas</span></div>',
    deliveries.length ? '<div class="movement-list">' + deliveries.map((movement) => movementRowMarkup(movement, state, { withEvidence: true })).join('\n') + '</div>' : '<p class="content-empty">Aún no hay entregas verificadas para esta campaña.</p>',
    '        <p class="ledger-foot"><svg class="icon" aria-hidden="true"><use href="#i-file-text"></use></svg> Cada salida enlaza con su referencia y el resumen de la evidencia. Las donaciones en especie se detallan en el libro.</p>',
    '      </section>',
    '    </div>',
    '    <aside class="campaign-sidebar" aria-label="Resumen y cómo ayudar">',
    '      <section class="donate-card" aria-labelledby="donate-title">',
    '        <div class="donate-card-kicker"><span class="live-dot" aria-hidden="true"></span> <span id="donate-title">Recaudado verificado</span></div>',
    '        <div class="donate-total num">' + formatUSD(stats.raised) + '</div>',
    '        <div class="donate-of"><span>de ' + formatUSD(stats.metaUsd) + ' · ' + formatPercent(pct, 0) + '</span><strong>' + (stats.raised >= stats.metaUsd && stats.metaUsd > 0 ? 'Meta alcanzada' : 'Faltan ' + formatUSD(Math.max(0, stats.metaUsd - stats.raised))) + '</strong></div>',
    '        <div class="donate-track" role="progressbar" aria-label="Avance de la meta de la campaña" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct) + '"><span style="--progress:' + pct.toFixed(1) + '%"></span></div>',
    '        <div class="donate-breakdown">',
    '          <div class="donate-breakdown-row"><span>Entregado con evidencia</span><strong>' + formatUSD(stats.delivered) + '</strong></div>',
    '          <div class="donate-breakdown-row"><span>Aportes verificados</span><strong>' + formatNumber(stats.contributions) + '</strong></div>',
    '          <div class="donate-breakdown-row"><span>Personas y colectivos</span><strong>' + formatNumber(stats.donorCount) + '</strong></div>',
    '          <div class="donate-breakdown-row is-highlight"><span>Saldo por ejecutar</span><strong>' + formatUSD(stats.balance) + '</strong></div>',
    '        </div>',
    '        <div class="donate-actions">' + (whatsappUrl ? '<a class="btn btn-whatsapp btn-full" href="' + escapeHtml(whatsappUrl) + '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeHtml(whatsappAria) + '">' + icon('whatsapp') + 'Contáctanos por WhatsApp</a>' : '') + '<a class="btn ' + (whatsappUrl ? 'btn-outline-light' : 'btn-accent') + ' btn-full" href="#como-ayudar">' + (whatsappUrl ? 'Ver cómo ayudar' : 'Quiero ayudar') + ' ' + icon('arrow-right') + '</a></div>',
    '        <p class="donate-fine">' + (whatsappUrl ? 'La coordinación ocurre en WhatsApp, fuera de Cuenta Clara. No envíes dinero sin confirmar los canales oficiales de la organización. ' : '') + 'Cifras verificadas al día de hoy. Lo que aún no tiene evidencia no suma en estos totales.</p>',
    '      </section>',
    '      <section class="help-card" id="como-ayudar" aria-labelledby="help-title">',
    '        <h2 id="help-title">Cómo sumarte</h2>',
    '        <p>Puntos de acopio y lo que esta campaña necesita. En producción, aquí se muestran los canales oficiales confirmados por la organización.</p>',
    (campaign.estado !== 'activa' ? '<div class="help-demo-warning">' + icon('info') + '<span>Esta campaña está ' + escapeHtml(statusLabel.toLocaleLowerCase('es')) + '. Ya no recibe nuevos registros; su historial sigue visible para rendir cuentas.</span></div>' : ''),
    (whatsappUrl ? [
      '<div class="help-whatsapp" data-whatsapp-channel>',
      '  <div class="help-whatsapp-head"><span class="help-whatsapp-icon" aria-hidden="true">' + icon('whatsapp') + '</span><div><strong>¿Quieres donar o coordinar tu aporte?</strong><p>Escríbele a <b>' + escapeHtml(whatsappChannel.contacto) + '</b>. Se abrirá WhatsApp con un mensaje listo para enviar; la conversación ocurre fuera de Cuenta Clara.</p></div></div>',
      '  <a class="btn btn-whatsapp btn-full" href="' + escapeHtml(whatsappUrl) + '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeHtml(whatsappAria) + '">' + icon('whatsapp') + 'Contáctanos por WhatsApp</a>',
      '  <p class="help-whatsapp-note">' + (whatsappExample ? 'Canal de ejemplo de esta demostración: el número y el contacto son ficticios. En producción, cada organización configura su canal real desde el panel.' : 'Número de contacto: ' + escapeHtml(formatWhatsappNumber(whatsappChannel.numero)) + '. Confirma el canal oficial antes de enviar tu aporte.') + '</p>',
      '</div>'
    ].join('\n') : ''),
    centers.map((centro) => '<div class="help-center"><strong>' + icon('map-pin') + escapeHtml(centro.nombre) + '</strong><p>' + escapeHtml(centro.horario) + '</p><p>' + escapeHtml(centro.recibe) + '</p></div>').join('\n'),
    (demoNotice ? '<div class="help-demo-warning">' + icon('alert') + '<span>No envíes dinero ni donaciones a estos centros: son datos de ejemplo de un prototipo sin recaudación real.</span></div>' : ''),
    '        <div class="help-needs"><h3>Inventario disponible verificado</h3>',
    inventory.length ? inventory.map((item) => '<div class="need-row"><span>' + escapeHtml(item.name) + '</span><strong>' + formatNumber(item.available) + ' ' + escapeHtml(item.unit) + '</strong></div>').join('\n') : '<p class="content-empty">Aún no hay insumos contados en el inventario.</p>',
    '        </div>',
    '      </section>',
    '    </aside>',
    '  </div>',
    '</div>'
  ].join('\n');
}

function findMovement(id) {
  if (!currentState) return null;
  return movements(currentState, { campaignId, verifiedOnly: true }).find((movement) => movement.id === id) || null;
}

async function shareCampaign() {
  const campaign = currentState ? getCampaign(currentState.campaigns, campaignId) : null;
  if (!campaign) return;
  const url = window.location.href;
  const payload = { title: campaign.titulo + ' · Cuenta Clara', text: 'Mira lo recaudado y lo entregado en esta campaña:', url };
  const canNativeShare = typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;
  try {
    if (canNativeShare) {
      await navigator.share(payload);
      return;
    }
  } catch (error) {
    if (error && error.name === 'AbortError') return;
  }
  const copied = await copyText(url);
  toast(copied ? 'Enlace de la campaña copiado.' : 'No se pudo copiar el enlace. Cópialo desde la barra del navegador.', copied ? 'success' : 'info');
}

function downloadReport() {
  if (!currentState) return;
  const campaign = getCampaign(currentState.campaigns, campaignId);
  if (!campaign) return;
  const payload = {
    generadoEn: new Date().toISOString(),
    nota: 'Reporte de demostración con datos ficticios. No corresponde a una campaña real.',
    campana: campaign,
    organizacion: organizationForCampaign(currentState, campaign),
    cifras: campaignStats(currentState, campaign.id),
    inventario: inventoryForCampaign(currentState, campaign.id),
    movimientosVerificados: movements(currentState, { campaignId: campaignId, verifiedOnly: true })
  };
  downloadFile('cuenta-clara-' + campaign.id + '.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  toast('Reporte de la campaña descargado.', 'success');
}

root.addEventListener('click', async (event) => {
  const evidence = event.target.closest('button[data-movement-id]');
  if (evidence && currentState) {
    const movement = findMovement(evidence.dataset.movementId);
    if (movement) openEvidenceDialog(movement, currentState);
    return;
  }
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action === 'share') await shareCampaign();
  if (action === 'download-report') downloadReport();
});

async function boot() {
  if (!campaignId) {
    showNotFound();
    return;
  }
  const state = await initStore();
  subscribe((nextState, status) => renderCampaign(publicState(nextState), status));
  renderCampaign(publicState(state), getStatus());
}

boot().catch((error) => {
  console.error(error);
  root.innerHTML = '<div class="container transparency-main"><div class="empty-state"><span class="empty-state-icon">' + icon('alert') + '</span><h2>No pudimos mostrar la campaña</h2><p>Revisa tu conexión y recarga la página para intentarlo otra vez.</p><a class="btn btn-primary" href="index.html">Volver al inicio</a></div></div>';
});
