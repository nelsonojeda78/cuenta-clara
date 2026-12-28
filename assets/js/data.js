import { CAMPAIGNS, ORGANIZATIONS } from './seed.js';

const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const numberFmt = new Intl.NumberFormat('es-EC');

export function formatNumber(value) {
  return numberFmt.format(Number(value) || 0);
}

export function formatUSD(value) {
  const numeric = Number(value) || 0;
  const isWhole = Math.abs(numeric - Math.round(numeric)) < 0.005;
  return new Intl.NumberFormat('es-EC', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2
  }).format(numeric);
}

export function formatPercent(value, decimals = 0) {
  const numeric = Number(value) || 0;
  return new Intl.NumberFormat('es-EC', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(numeric) + '%';
}

export function formatDate(iso) {
  const parts = String(iso || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
  const [year, month, day] = parts;
  return day + ' ' + (MONTHS_SHORT[month - 1] || '') + ' ' + year;
}

export function formatDateLong(iso) {
  const parts = String(iso || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
  const [year, month, day] = parts;
  return day + ' de ' + (MONTHS_LONG[month - 1] || '') + ' de ' + year;
}

export function relativeDay(iso, now = new Date()) {
  const parts = String(iso || '').split('-').map(Number);
  if (parts.length !== 3) return '';
  const then = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((today - then) / 86400000);
  if (days === 0) return 'hoy';
  if (days === 1) return 'ayer';
  if (days > 1 && days < 7) return 'hace ' + days + ' días';
  return formatDate(iso);
}

export function isVerified(record) {
  if (record?.reviewStatus) return record.reviewStatus === 'verificado';
  return record?.verified !== false;
}

export function reviewStatusOf(record) {
  if (record?.reviewStatus) return record.reviewStatus;
  return isVerified(record) ? 'verificado' : 'pendiente';
}

export const CAMPAIGN_STATE_LABELS = { borrador: 'Borrador', activa: 'Activa', pausada: 'Pausada', finalizada: 'Finalizada' };

export function isPublicCampaign(campaign) {
  return Boolean(campaign) && campaign.estado !== 'borrador';
}

export function publicState(state) {
  const campaigns = (state.campaigns || []).filter(isPublicCampaign);
  const ids = new Set(campaigns.map((campaign) => campaign.id));
  const filter = (list) => (list || []).filter((record) => ids.has(record.campaignId));
  return {
    ...state,
    campaigns,
    moneyDonations: filter(state.moneyDonations),
    inKindDonations: filter(state.inKindDonations),
    moneyDeliveries: filter(state.moneyDeliveries),
    inKindDeliveries: filter(state.inKindDeliveries)
  };
}

export function getCampaign(campaigns, id) {
  return campaigns.find((campaign) => campaign.id === id) || null;
}

export function getOrganization(organizations, id) {
  return organizations.find((org) => org.id === id) || null;
}

export function organizationForCampaign(state, campaign) {
  if (!campaign) return null;
  return (state.organizations || ORGANIZATIONS).find((org) => org.id === campaign.organizacionId) || null;
}

export function organizationName(state, campaign) {
  return organizationForCampaign(state, campaign)?.nombre || 'Organización aliada';
}

export function donorDisplayName(record) {
  if (!record || record.anonymous || !record.donor || record.donor === 'Anónimo') return 'Una mano solidaria';
  return record.donor;
}

export function initialsFor(name) {
  if (!name) return '?';
  const ignored = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'por', 'mi', 'mis', 'una', 'un', 'el']);
  const words = String(name)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((word) => word && !ignored.has(word.toLocaleLowerCase('es')));
  if (!words.length) return '?';
  return words.slice(0, 2).map((word) => word[0]).join('').toLocaleUpperCase('es');
}

export function toneFor(name) {
  let total = 0;
  for (const char of String(name || 'solidaridad')) total += char.codePointAt(0) || 0;
  return total % 6;
}

export function sumBy(list, pick) {
  return list.reduce((total, item) => total + (Number(pick(item)) || 0), 0);
}

export function campaignStats(state, campaignId, { includeUnverified = false } = {}) {
  const campaign = getCampaign(state.campaigns, campaignId);
  if (!campaign) return null;
  const visible = (record) => includeUnverified || isVerified(record);
  const money = state.moneyDonations.filter((d) => d.campaignId === campaignId && visible(d));
  const kindDonations = state.inKindDonations.filter((d) => d.campaignId === campaignId && visible(d));
  const out = state.moneyDeliveries.filter((d) => d.campaignId === campaignId && visible(d));
  const raised = sumBy(money, (d) => d.amount);
  const delivered = sumBy(out, (d) => d.amount);
  const donorNames = new Set();
  for (const record of [...money, ...kindDonations]) {
    if (!record.anonymous && record.donor && record.donor !== 'Anónimo') {
      donorNames.add(record.donor.trim().toLocaleLowerCase('es'));
    }
  }
  const goal = Number(campaign.metaUsd) || 0;
  return {
    campaignId,
    raised,
    delivered,
    balance: raised - delivered,
    metaUsd: goal,
    goalPct: goal > 0 ? (raised / goal) * 100 : 0,
    goalPctCapped: goal > 0 ? Math.min(100, (raised / goal) * 100) : 0,
    executionPct: raised > 0 ? Math.min(100, (delivered / raised) * 100) : 0,
    moneyCount: money.length,
    kindCount: kindDonations.length,
    contributions: money.length + kindDonations.length,
    deliveries: out.length,
    donorCount: donorNames.size,
    pendingMoney: state.moneyDeliveries.filter((d) => d.campaignId === campaignId && !isVerified(d)).length +
      state.moneyDonations.filter((d) => d.campaignId === campaignId && !isVerified(d)).length
  };
}

export function overallStats(state, { includeUnverified = false } = {}) {
  const allowedCampaigns = new Set((state.campaigns || []).filter((campaign) => campaign.estado !== 'borrador').map((campaign) => campaign.id));
  const visible = (record) => allowedCampaigns.has(record.campaignId) && (includeUnverified || isVerified(record));
  const money = state.moneyDonations.filter(visible);
  const kindDonations = state.inKindDonations.filter(visible);
  const out = state.moneyDeliveries.filter(visible);
  const allRecordLists = [state.moneyDonations, state.inKindDonations, state.moneyDeliveries, state.inKindDeliveries];
  const pendingCount = allRecordLists.reduce((count, list) => count + list.filter((record) => allowedCampaigns.has(record.campaignId) && reviewStatusOf(record) === 'pendiente').length, 0);
  const rejectedCount = allRecordLists.reduce((count, list) => count + list.filter((record) => allowedCampaigns.has(record.campaignId) && reviewStatusOf(record) === 'rechazado').length, 0);
  const raised = sumBy(money, (d) => d.amount);
  const delivered = sumBy(out, (d) => d.amount);
  const donorNames = new Set();
  for (const record of [...money, ...kindDonations]) {
    if (!record.anonymous && record.donor && record.donor !== 'Anónimo') {
      donorNames.add(record.donor.trim().toLocaleLowerCase('es'));
    }
  }
  return {
    raised,
    delivered,
    balance: raised - delivered,
    contributions: money.length + kindDonations.length,
    moneyCount: money.length,
    kindCount: kindDonations.length,
    donorCount: donorNames.size,
    deliveryCount: out.length + state.inKindDeliveries.filter(visible).length,
    moneyDeliveryCount: out.length,
    activeCampaigns: state.campaigns.filter((campaign) => campaign.estado === 'activa').length,
    campaignCount: state.campaigns.length,
    executionPct: raised > 0 ? Math.min(100, (delivered / raised) * 100) : 0,
    pendingCount,
    rejectedCount
  };
}

export function itemMeta(name) {
  const normalized = String(name || '').toLocaleLowerCase('es');
  if (normalized.includes('agua')) return { category: 'Agua', tone: 'agua', icon: 'droplet' };
  if (/arroz|aceite|alimento|leche/.test(normalized)) return { category: 'Alimentos', tone: 'alimento', icon: 'utensils' };
  if (/pañal|aseo|higiene/.test(normalized)) return { category: 'Higiene', tone: 'higiene', icon: 'sparkles' };
  if (/abrigo|frazada/.test(normalized)) return { category: 'Abrigo', tone: 'abrigo', icon: 'home' };
  if (/botiqu|suero|salud|medicina/.test(normalized)) return { category: 'Salud', tone: 'salud', icon: 'cross' };
  return { category: 'Otros', tone: 'otro', icon: 'package' };
}

export function inventoryForCampaign(state, campaignId, { includeUnverified = false } = {}) {
  const visible = (record) => includeUnverified || isVerified(record);
  const items = new Map();
  function ensure(item) {
    const key = item.name + '|||' + item.unit;
    if (!items.has(key)) {
      const meta = itemMeta(item.name);
      items.set(key, { name: item.name, unit: item.unit, received: 0, delivered: 0, ...meta });
    }
    return items.get(key);
  }
  for (const donation of state.inKindDonations) {
    if (donation.campaignId !== campaignId || !visible(donation)) continue;
    for (const item of donation.items || []) ensure(item).received += Number(item.qty) || 0;
  }
  for (const delivery of state.inKindDeliveries) {
    if (delivery.campaignId !== campaignId || !visible(delivery)) continue;
    for (const item of delivery.items || []) ensure(item).delivered += Number(item.qty) || 0;
  }
  return Array.from(items.values()).map((item) => ({
    ...item,
    available: Math.max(0, Math.round((item.received - item.delivered) * 100) / 100),
    coverage: item.received > 0 ? Math.min(100, (item.delivered / item.received) * 100) : 0
  }));
}

export function summarizeItems(items, max = 2) {
  const list = items || [];
  if (!list.length) return 'Sin insumos detallados';
  const parts = list.slice(0, max).map((item) => formatNumber(item.qty) + ' ' + item.unit + ' · ' + item.name);
  if (list.length > max) parts.push('+' + (list.length - max) + ' insumo' + (list.length - max === 1 ? '' : 's'));
  return parts.join('  /  ');
}

function donationEvidence(record, typeLabel) {
  const base = record.evidence || {};
  return {
    ref: base.ref || record.reference || 'Registro verificado',
    tipo: base.tipo || typeLabel,
    resumen: base.resumen || (record.anonymous
      ? 'Aporte verificado. La persona donante prefirió mantener su identidad en reserva.'
      : 'Aporte conciliado y verificado por el equipo de la campaña.'),
    url: base.url || record.issueUrl || ''
  };
}

export function movements(state, { campaignId = null, verifiedOnly = true } = {}) {
  const visible = (record) => !verifiedOnly || isVerified(record);
  const rows = [];
  for (const record of state.moneyDonations) {
    if (!visible(record) || (campaignId && record.campaignId !== campaignId)) continue;
    const name = donorDisplayName(record);
    rows.push({
      id: 'money-in:' + record.id,
      recordId: record.id,
      direction: 'in',
      type: 'money',
      date: record.date,
      campaignId: record.campaignId,
      title: 'Donación de ' + name,
      description: record.message || 'Aporte monetario por ' + String(record.method || 'transferencia').toLocaleLowerCase('es') + '.',
      amount: Number(record.amount) || 0,
      items: [],
      donorName: name,
      anonymous: Boolean(record.anonymous),
      message: record.message || '',
      method: record.method || '',
      destination: '',
      evidence: donationEvidence(record, 'Aporte monetario'),
      verified: isVerified(record),
      issueUrl: record.issueUrl || ''
    });
  }
  for (const record of state.inKindDonations) {
    if (!visible(record) || (campaignId && record.campaignId !== campaignId)) continue;
    const name = donorDisplayName(record);
    rows.push({
      id: 'kind-in:' + record.id,
      recordId: record.id,
      direction: 'in',
      type: 'kind',
      date: record.date,
      campaignId: record.campaignId,
      title: 'Donación en especie de ' + name,
      description: record.origin ? 'Recibido desde ' + record.origin + '.' : 'Insumos recibidos y contados por la organización.',
      amount: 0,
      items: record.items || [],
      donorName: name,
      anonymous: Boolean(record.anonymous),
      message: record.message || '',
      method: 'En especie',
      destination: record.origin || '',
      evidence: donationEvidence(record, 'Donación en especie'),
      verified: isVerified(record),
      issueUrl: record.issueUrl || ''
    });
  }
  for (const record of state.moneyDeliveries) {
    if (!visible(record) || (campaignId && record.campaignId !== campaignId)) continue;
    rows.push({
      id: 'money-out:' + record.id,
      recordId: record.id,
      direction: 'out',
      type: 'money',
      date: record.date,
      campaignId: record.campaignId,
      title: record.title,
      description: record.description || '',
      amount: Number(record.amount) || 0,
      items: [],
      donorName: '',
      anonymous: false,
      message: record.nota || '',
      method: 'Entrega verificada',
      destination: record.destination || '',
      evidence: donationEvidence(record, 'Entrega verificada'),
      verified: isVerified(record),
      issueUrl: record.issueUrl || record.evidence?.url || ''
    });
  }
  for (const record of state.inKindDeliveries) {
    if (!visible(record) || (campaignId && record.campaignId !== campaignId)) continue;
    rows.push({
      id: 'kind-out:' + record.id,
      recordId: record.id,
      direction: 'out',
      type: 'kind',
      date: record.date,
      campaignId: record.campaignId,
      title: record.title,
      description: 'Entrega de insumos en ' + (record.destination || 'el territorio') + '.',
      amount: 0,
      items: record.items || [],
      donorName: '',
      anonymous: false,
      message: '',
      method: 'Entrega en especie',
      destination: record.destination || '',
      evidence: donationEvidence(record, 'Acta de entrega'),
      verified: isVerified(record),
      issueUrl: record.issueUrl || ''
    });
  }
  rows.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  return rows;
}

export function donorWall(state, { campaignId = null, limit = null } = {}) {
  const entries = [];
  for (const record of state.moneyDonations) {
    if (!isVerified(record) || (campaignId && record.campaignId !== campaignId)) continue;
    const anonymous = Boolean(record.anonymous);
    entries.push({
      id: 'money:' + record.id,
      recordId: record.id,
      type: 'money',
      campaignId: record.campaignId,
      date: record.date,
      displayName: donorDisplayName(record),
      anonymous,
      initials: anonymous ? '' : initialsFor(record.donor),
      tone: anonymous ? 6 : toneFor(record.donor),
      amount: Number(record.amount) || 0,
      items: [],
      message: record.message || '',
      provenance: record.method || 'Aporte monetario'
    });
  }
  for (const record of state.inKindDonations) {
    if (!isVerified(record) || (campaignId && record.campaignId !== campaignId)) continue;
    const anonymous = Boolean(record.anonymous);
    entries.push({
      id: 'kind:' + record.id,
      recordId: record.id,
      type: 'kind',
      campaignId: record.campaignId,
      date: record.date,
      displayName: donorDisplayName(record),
      anonymous,
      initials: anonymous ? '' : initialsFor(record.donor),
      tone: anonymous ? 6 : toneFor(record.donor),
      amount: 0,
      items: record.items || [],
      message: record.message || '',
      provenance: record.origin ? 'Donación en especie · ' + record.origin : 'Donación en especie'
    });
  }
  entries.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.id < b.id ? -1 : 1));
  return limit ? entries.slice(0, limit) : entries;
}

export function progressLabel(stats) {
  if (stats.raised >= stats.metaUsd && stats.metaUsd > 0) return 'Meta alcanzada';
  return formatPercent(stats.goalPct, 0) + ' de la meta';
}

export function byDateDesc(a, b) {
  return a.date !== b.date ? (a.date < b.date ? 1 : -1) : 0;
}

export function pendingItems(state) {
  const rows = [];
  for (const record of state.moneyDonations) if (reviewStatusOf(record) === 'pendiente') rows.push({ type: 'money-in', record });
  for (const record of state.inKindDonations) if (reviewStatusOf(record) === 'pendiente') rows.push({ type: 'kind-in', record });
  for (const record of state.moneyDeliveries) if (reviewStatusOf(record) === 'pendiente') rows.push({ type: 'money-out', record });
  for (const record of state.inKindDeliveries) if (reviewStatusOf(record) === 'pendiente') rows.push({ type: 'kind-out', record });
  return rows.sort((a, b) => byDateDesc(a.record, b.record));
}

export function rejectedItems(state) {
  const rows = [];
  for (const record of state.moneyDonations) if (reviewStatusOf(record) === 'rechazado') rows.push({ type: 'money-in', record });
  for (const record of state.inKindDonations) if (reviewStatusOf(record) === 'rechazado') rows.push({ type: 'kind-in', record });
  for (const record of state.moneyDeliveries) if (reviewStatusOf(record) === 'rechazado') rows.push({ type: 'money-out', record });
  for (const record of state.inKindDeliveries) if (reviewStatusOf(record) === 'rechazado') rows.push({ type: 'kind-out', record });
  return rows.sort((a, b) => byDateDesc(a.record, b.record));
}

export function evidenceSummary(evidence) {
  if (!evidence) return 'Sin evidencia registrada';
  return [evidence.tipo, evidence.ref].filter(Boolean).join(' · ');
}

export function cloneCampaignList(campaigns = CAMPAIGNS) {
  return campaigns.map((campaign) => ({ ...campaign, prioridades: [...campaign.prioridades], centros: campaign.centros.map((centro) => ({ ...centro })), historia: [...campaign.historia] }));
}
