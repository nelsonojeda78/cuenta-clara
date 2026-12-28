import { CONFIG } from './config.js';
import { mountPublicChrome, setPageMeta } from './layout.js';
import { icon, escapeHtml } from './ui.js';
import { initStore, getState, getStatus, subscribe } from './store.js';
import {
  overallStats, campaignStats, donorWall, movements, formatUSD, formatNumber, formatPercent,
  relativeDay, getCampaign, organizationForCampaign, summarizeItems, initialsFor, toneFor
  , publicState, CAMPAIGN_STATE_LABELS
} from './data.js';

mountPublicChrome({ active: 'inicio' });
setPageMeta('', 'Cuenta Clara es una plataforma abierta para seguir, en tiempo real, lo recaudado y lo entregado en campañas de ayuda solidaria en Ecuador.');

let activeProvince = 'Todas';
let lastState = null;
let lastStatus = null;

function setText(selector, value) {
  document.querySelectorAll(selector).forEach((node) => { node.textContent = value; });
}

function getInitialsMarkup(anonymous, name, tone, extraClass = '') {
  if (anonymous) {
    return '<span class="avatar tone-6 ' + extraClass + '" aria-hidden="true">' + icon('heart') + '</span>';
  }
  return '<span class="avatar tone-' + tone + ' ' + extraClass + '" aria-hidden="true">' + escapeHtml(initialsFor(name)) + '</span>';
}

function campaignArt(campaign, hero = false) {
  const symbolMap = { agua: 'droplet', hoja: 'leaf', hogar: 'home', salud: 'cross' };
  const symbol = symbolMap[campaign.tema] || 'heart';
  const wave = [
    '<svg class="campaign-art-lines" viewBox="0 0 400 85" preserveAspectRatio="none" aria-hidden="true">',
    '  <path d="M-20 47 C60 14 98 72 170 46 S282 20 424 57"></path>',
    '  <path d="M-20 62 C65 27 112 85 190 59 S297 39 424 70"></path>',
    '  <path d="M-20 77 C70 44 120 98 201 74 S312 56 424 83"></path>',
    '</svg>'
  ].join('');
  const rootClass = hero ? 'campaign-hero-art' : 'campaign-art';
  const inner = hero
    ? [
        '<div class="campaign-hero-art-top">',
        '  <span class="campaign-art-province">' + icon('map-pin') + escapeHtml(campaign.provincia) + '</span>',
        '  <span class="campaign-hero-art-label">' + escapeHtml(campaign.contexto || 'Respuesta solidaria') + '</span>',
        '</div>',
        '<div class="campaign-hero-art-symbol">' + icon(symbol) + '</div>',
        wave,
        '<div class="campaign-hero-art-note">',
        '  <span class="float-icon">' + icon('shield-check') + '</span>',
        '  <div><small>Campaña de demostración</small><strong>Datos ficticios, sin recaudación real</strong></div>',
        '</div>'
      ].join('\n')
    : [
        '<div class="campaign-art-top">',
        '  <span class="campaign-art-province">' + icon('map-pin') + escapeHtml(campaign.provincia) + '</span>',
        '  <span class="campaign-art-kind">' + escapeHtml(campaign.categoria + (campaign.estado && campaign.estado !== 'activa' ? ' · ' + (CAMPAIGN_STATE_LABELS[campaign.estado] || campaign.estado) : '')) + '</span>',
        '</div>',
        '<div class="campaign-art-symbol">' + icon(symbol) + '</div>',
        wave
      ].join('\n');
  return '<div class="' + rootClass + ' tema-' + escapeHtml(campaign.tema) + '" aria-hidden="true">' + inner + '</div>';
}

function renderCampaigns(state) {
  const grid = document.getElementById('campaign-grid');
  if (!grid) return;
  const campaigns = state.campaigns || [];
  const provinces = Array.from(new Set(campaigns.map((campaign) => campaign.provincia)));
  if (activeProvince !== 'Todas' && !provinces.includes(activeProvince)) activeProvince = 'Todas';
  const filter = document.getElementById('campaign-filter');
  if (filter) {
    const options = ['Todas'].concat(provinces);
    filter.innerHTML = options.map((province) =>
      '<button type="button" class="filter-chip' + (province === activeProvince ? ' is-active' : '') + '" data-province="' + escapeHtml(province) + '" aria-pressed="' + (province === activeProvince ? 'true' : 'false') + '">' + escapeHtml(province) + '</button>'
    ).join('');
  }
  const visible = campaigns.filter((campaign) => activeProvince === 'Todas' || campaign.provincia === activeProvince);
  if (!visible.length) {
    grid.innerHTML = '<div class="empty-state"><h3>No hay campañas en esta provincia</h3><p>Prueba con otra provincia o vuelve a ver todas las campañas publicadas.</p></div>';
    return;
  }
  grid.innerHTML = visible.map((campaign) => {
    const stats = campaignStats(state, campaign.id);
    const org = organizationForCampaign(state, campaign);
    const pct = Math.min(100, stats.goalPct || 0);
    return [
      '<article class="campaign-card tema-' + escapeHtml(campaign.tema) + '-card">',
      campaignArt(campaign),
      '  <div class="campaign-card-body">',
      '    <div class="campaign-org"><span class="campaign-org-dot">' + escapeHtml(org?.initials || '') + '</span>' + escapeHtml(org?.nombre || 'Organización aliada') + '</div>',
      '    <h3 class="campaign-title">' + escapeHtml(campaign.titulo) + '</h3>',
      '    <p class="campaign-summary">' + escapeHtml(campaign.resumen) + '</p>',
      '    <div class="campaign-progress">',
      '      <div class="campaign-progress-top"><div class="campaign-raised num">' + formatUSD(stats.raised) + '<small>recaudados</small></div><div class="campaign-goal">Meta ' + formatUSD(stats.metaUsd) + '</div></div>',
      '      <div class="progress-track" role="progressbar" aria-label="Avance de ' + escapeHtml(campaign.titulo) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct) + '"><span class="progress-fill" style="--progress:' + pct.toFixed(1) + '%"></span></div>',
      '      <div class="campaign-meta">',
      '        <span>' + icon('check-circle') + formatUSD(stats.delivered) + ' entregados</span>',
      '        <span>' + icon('users') + formatNumber(stats.contributions) + ' aportes</span>',
      '        <span>' + icon('map-pin') + escapeHtml(campaign.zona) + '</span>',
      '      </div>',
      '    </div>',
      '    <div class="campaign-card-foot"><span>Conocer la campaña</span><span class="campaign-card-arrow">' + icon('arrow-right') + '</span></div>',
      '  </div>',
      '  <a class="campaign-card-hit" href="campana.html?id=' + encodeURIComponent(campaign.id) + '" aria-label="Ver la campaña: ' + escapeHtml(campaign.titulo) + '"></a>',
      '</article>'
    ].join('\n');
  }).join('\n');
}

function latestDonorMarkup(state) {
  const entries = donorWall(state, { limit: 1 });
  if (!entries.length) {
    return [
      '<span class="avatar tone-6" aria-hidden="true">' + icon('heart') + '</span>',
      '<div class="live-latest-copy"><small>Aún no hay aportes verificados</small><strong>El primer aporte aparecerá aquí.</strong></div>'
    ].join('');
  }
  const entry = entries[0];
  const campaign = getCampaign(state.campaigns, entry.campaignId);
  const detail = entry.type === 'money'
    ? 'aportó ' + formatUSD(entry.amount)
    : 'donó ' + summarizeItems(entry.items, 1);
  return [
    getInitialsMarkup(entry.anonymous, entry.displayName, entry.tone),
    '<div class="live-latest-copy"><small>Último aporte verificado</small><strong>' + escapeHtml(entry.displayName + ' ' + detail + ' · ' + (campaign?.provincia || 'Ecuador')) + '</strong></div>',
    '<span class="live-check" aria-hidden="true">' + icon('check-circle') + '</span>'
  ].join('');
}

function donorStackMarkup(state, stats) {
  const entries = donorWall(state);
  const unique = [];
  const seen = new Set();
  for (const entry of entries) {
    if (entry.anonymous) continue;
    const key = entry.displayName.trim().toLocaleLowerCase('es');
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(entry);
    if (unique.length === 4) break;
  }
  if (!unique.length) {
    return '<span class="avatar tone-6" aria-hidden="true">' + icon('heart') + '</span><span class="avatar avatar-stack-more">tu</span>';
  }
  const extra = Math.max(0, stats.donorCount - unique.length);
  return unique.map((entry) => '<span class="avatar tone-' + entry.tone + '" aria-hidden="true">' + escapeHtml(entry.initials) + '</span>').join('') +
    (extra > 0 ? '<span class="avatar avatar-stack-more">+' + formatNumber(extra) + '</span>' : '');
}

function proofCardMarkup(entry, state, index) {
  const campaign = getCampaign(state.campaigns, entry.campaignId);
  const quote = entry.message
    ? '<p class="proof-quote">“' + escapeHtml(entry.message) + '”</p>'
    : '<p class="proof-quiet">' + (entry.anonymous ? 'Aportó sin compartir su nombre. Su grano de arena también cuenta.' : 'Un aporte verificado que ya forma parte del libro abierto.') + '</p>';
  let giftLabel;
  if (entry.type === 'money') {
    giftLabel = 'Aportó ' + formatUSD(entry.amount);
  } else {
    const items = entry.items || [];
    giftLabel = items.length > 1
      ? 'Donó ' + formatNumber(items[0].qty) + ' ' + items[0].unit + ' + ' + (items.length - 1) + ' insumo' + (items.length === 2 ? '' : 's')
      : 'Donó ' + summarizeItems(items, 1);
  }
  const title = entry.type === 'kind' ? summarizeItems(entry.items, 10) : giftLabel;
  return [
    '<article class="proof-card" data-proof-index="' + index + '">',
    '  <div class="proof-top">',
    '    <div class="proof-person">',
    getInitialsMarkup(entry.anonymous, entry.displayName, entry.tone),
    '      <div><div class="proof-name">' + escapeHtml(entry.displayName) + '</div><div class="proof-campaign">' + escapeHtml((campaign?.provincia || '') + ' · ' + (campaign?.titulo || 'Campaña')) + '</div></div>',
    '    </div>',
    '    <span class="proof-verified" title="Aporte verificado">' + icon('check') + '</span>',
    '  </div>',
    quote,
    '  <div class="proof-foot">',
    '    <span class="proof-amount" title="' + escapeHtml(title) + '">' + escapeHtml(giftLabel) + '</span>',
    '    <span class="proof-date">' + escapeHtml(relativeDay(entry.date)) + '</span>',
    '  </div>',
    '</article>'
  ].join('\n');
}

function pickProofEntries(entries) {
  const chosen = [];
  const seen = new Set();
  function add(entry) {
    if (!entry || seen.has(entry.id) || chosen.length >= 6) return;
    seen.add(entry.id);
    chosen.push(entry);
  }
  entries.filter((entry) => entry.message && entry.type === 'money').slice(0, 3).forEach(add);
  entries.filter((entry) => entry.message && entry.type === 'kind').slice(0, 1).forEach(add);
  entries.filter((entry) => entry.type === 'kind').slice(0, 1).forEach(add);
  entries.forEach(add);
  return chosen;
}

function renderProof(state) {
  const grid = document.getElementById('proof-grid');
  if (!grid) return;
  const entries = donorWall(state);
  if (!entries.length) {
    grid.innerHTML = '<div class="empty-state proof-empty"><span class="empty-state-icon">' + icon('heart') + '</span><h3>Aún no hay aportes publicados</h3><p>Cuando la organización verifique los primeros registros, aparecerán aquí con su nombre o de forma anónima.</p><a class="btn btn-secondary btn-sm" href="panel.html">Ir al panel de gestión ' + icon('arrow-right') + '</a></div>';
    return;
  }
  grid.innerHTML = pickProofEntries(entries).map((entry, index) => proofCardMarkup(entry, state, index)).join('\n');
}

function renderAll(state, status) {
  if (!state) return;
  lastState = state;
  lastStatus = status || {};
  const stats = overallStats(state);
  setText('[data-stat="raised"]', formatUSD(stats.raised));
  setText('[data-stat="delivered"]', formatUSD(stats.delivered));
  setText('[data-stat="contributions"]', formatNumber(stats.contributions));
  setText('[data-stat="activeCampaigns"]', formatNumber(stats.activeCampaigns));
  setText('[data-stat="balance"]', formatUSD(stats.balance));
  setText('[data-stat-note="delivered"]', stats.raised > 0
    ? formatPercent(stats.delivered / stats.raised * 100, 0) + ' de lo recaudado ya se ejecutó'
    : 'Aún no hay fondos verificados');

  const totalGoal = state.campaigns.reduce((total, campaign) => total + (Number(campaign.metaUsd) || 0), 0);
  const goalPct = totalGoal > 0 ? Math.min(100, stats.raised / totalGoal * 100) : 0;
  setText('[data-live-goal-total]', formatUSD(totalGoal));
  setText('[data-live-goal-pct]', formatPercent(goalPct, 0));
  const progress = document.querySelector('[data-live-progress]');
  if (progress) {
    progress.style.setProperty('--progress', goalPct.toFixed(1) + '%');
    progress.parentElement?.setAttribute('aria-valuenow', String(Math.round(goalPct)));
  }
  setText('[data-live-label]', CONFIG.demoMode ? 'Vista en vivo' : (status?.error ? 'Copia local' : 'En vivo'));

  const latestRoot = document.getElementById('hero-latest');
  if (latestRoot) latestRoot.innerHTML = latestDonorMarkup(state);
  const stackRoot = document.querySelector('[data-avatar-stack]');
  if (stackRoot) stackRoot.innerHTML = donorStackMarkup(state, stats);

  const latestOutgoing = movements(state, { verifiedOnly: true }).find((movement) => movement.direction === 'out');
  setText('[data-last-delivery]', latestOutgoing ? latestOutgoing.title : 'Aún sin entregas verificadas');

  document.querySelectorAll('[data-bar="delivered"]').forEach((bar) => { bar.style.width = stats.executionPct.toFixed(1) + '%'; });
  document.querySelectorAll('[data-bar="balance"]').forEach((bar) => { bar.style.width = Math.max(0, 100 - stats.executionPct).toFixed(1) + '%'; });

  renderCampaigns(state);
  renderProof(state);
}

document.getElementById('campaign-filter')?.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-province]');
  if (!button || !lastState) return;
  activeProvince = button.dataset.province || 'Todas';
  renderCampaigns(lastState);
});

async function boot() {
  const state = await initStore();
  subscribe((nextState, status) => renderAll(publicState(nextState), status));
  renderAll(publicState(state), getStatus());
}

boot().catch((error) => {
  console.error(error);
  const grid = document.getElementById('campaign-grid');
  if (grid) grid.innerHTML = '<div class="empty-state"><h3>No pudimos cargar las campañas</h3><p>Recarga la página para intentarlo de nuevo.</p></div>';
});
