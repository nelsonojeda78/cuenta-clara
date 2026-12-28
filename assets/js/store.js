import { CONFIG } from './config.js';
import { seedDb, SEED_VERSION, ORGANIZATIONS, CAMPAIGNS } from './seed.js';
import { cloneCampaignList, inventoryForCampaign, isVerified, formatNumber, formatUSD, campaignStats } from './data.js';
import { emptyLedger, loadVerifiedLedger } from './github.js';
import { normalizeWhatsappChannel } from './whatsapp.js';
import {
  getCurrentUser, canCreateRecord, canVerifyRecord, canModerateCampaign, canModerateRecord,
  canEditCampaign, canDeleteCampaign, canEditRecord, canManageOrganizations, isAdmin
} from './auth.js';

const LOCAL_KEY = 'cuenta-clara:demo:v3';
const CHANNEL_NAME = 'cuenta-clara-sync';
export const RECORD_COLLECTIONS = ['moneyDonations', 'inKindDonations', 'moneyDeliveries', 'inKindDeliveries'];
export const CAMPAIGN_STATES = ['borrador', 'activa', 'pausada', 'finalizada'];
export const CAMPAIGN_STATE_LABELS = {
  borrador: 'Borrador', activa: 'Activa', pausada: 'Pausada', finalizada: 'Finalizada'
};
const UNITS = ['unidades', 'botellas', 'kits', 'kg', 'litros', 'paquetes', 'sobres', 'raciones', 'cajas'];
const METHODS = ['Transferencia', 'Tarjeta', 'Efectivo', 'Otro'];
const THEMES = ['agua', 'hoja', 'hogar', 'salud'];
const SEED_TIMESTAMP = '2026-12-24T18:00:00-05:00';

let state = null;
let initialized = false;
let listeners = new Set();
let refreshPromise = null;
let pollTimer = null;
let channel = null;
let idSeq = 0;

const status = {
  mode: CONFIG.demoMode ? 'demo' : 'github',
  ready: false,
  loading: false,
  error: null,
  warning: null,
  stale: false,
  lastSync: null,
  lastChecked: null,
  lastLocalChange: null,
  invalidCount: 0
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function nowIso() {
  return new Date().toISOString();
}

function splitLines(value) {
  return String(value || '').split(String.fromCharCode(10));
}

function seedAudit(record, verified) {
  const at = record.date + 'T09:00:00-05:00';
  const audit = [{ id: 'audit:' + record.id + ':1', at, by: 'seed', action: 'created', detail: 'Registro de demostración.' }];
  if (verified) audit.push({ id: 'audit:' + record.id + ':2', at: record.date + 'T17:00:00-05:00', by: 'seed', action: 'verified', detail: 'Verificación de demostración.' });
  return audit;
}

function ensureRecordMeta(record) {
  const wasVerified = record.verified !== false;
  if (!record.reviewStatus) record.reviewStatus = wasVerified ? 'verificado' : (record.rejectedAt ? 'rechazado' : 'pendiente');
  if (typeof record.verified !== 'boolean') record.verified = record.reviewStatus === 'verificado';
  if (!record.createdBy) record.createdBy = 'seed';
  if (!record.createdAt) record.createdAt = record.date ? record.date + 'T09:00:00-05:00' : SEED_TIMESTAMP;
  if (!record.updatedAt) record.updatedAt = record.verifiedAt || record.createdAt;
  if (!record.updatedBy) record.updatedBy = record.verifiedBy || record.createdBy;
  if (wasVerified) {
    if (!record.verifiedBy) record.verifiedBy = 'seed';
    if (!record.verifiedAt) record.verifiedAt = record.date ? record.date + 'T17:00:00-05:00' : SEED_TIMESTAMP;
  } else if (record.verifiedBy || record.verifiedAt) {
    record.verifiedBy = null;
    record.verifiedAt = null;
  }
  if (!Array.isArray(record.audit) || record.audit.length === 0) record.audit = seedAudit(record, wasVerified);
  return record;
}

function ensureCampaignMeta(campaign) {
  if (!CAMPAIGN_STATES.includes(campaign.estado)) campaign.estado = 'activa';
  if (!campaign.creadoPor) campaign.creadoPor = 'seed';
  if (!campaign.creadoEn) campaign.creadoEn = (campaign.inicio || '2026-12-01') + 'T08:00:00-05:00';
  if (!campaign.actualizadoPor) campaign.actualizadoPor = 'seed';
  if (!campaign.actualizadoEn) campaign.actualizadoEn = SEED_TIMESTAMP;
  if (campaign.whatsapp) {
    try { campaign.whatsapp = normalizeWhatsappChannel(campaign.whatsapp, { campaign }); }
    catch { campaign.whatsapp = null; }
  } else {
    campaign.whatsapp = null;
  }
  return campaign;
}

function prepareDemoState(source) {
  const next = clone(source);
  next.version = SEED_VERSION;
  next.campaigns = (next.campaigns || []).map(ensureCampaignMeta);
  next.organizations = next.organizations || [];
  for (const collection of RECORD_COLLECTIONS) {
    next[collection] = (next[collection] || []).map(ensureRecordMeta);
  }
  return next;
}

function freshDemoState() {
  return prepareDemoState(seedDb);
}

function emptyState() {
  return {
    version: SEED_VERSION,
    campaigns: cloneCampaignList(seedDb.campaigns).map(ensureCampaignMeta),
    organizations: clone(seedDb.organizations),
    moneyDonations: [],
    inKindDonations: [],
    moneyDeliveries: [],
    inKindDeliveries: []
  };
}

function fromLedger(ledger) {
  return {
    ...emptyState(),
    moneyDonations: ledger.moneyDonations || [],
    inKindDonations: ledger.inKindDonations || [],
    moneyDeliveries: ledger.moneyDeliveries || [],
    inKindDeliveries: ledger.inKindDeliveries || []
  };
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidState(value) {
  if (!isPlainObject(value) || value.version !== SEED_VERSION) return false;
  if (!Array.isArray(value.campaigns)) return false;
  if (!Array.isArray(value.organizations)) return false;
  for (const collection of RECORD_COLLECTIONS) {
    if (!Array.isArray(value[collection])) return false;
    for (const record of value[collection]) {
      if (!isPlainObject(record) || !record.id || !record.campaignId || !record.date) return false;
      if (typeof record.verified !== 'boolean') return false;
    }
  }
  return true;
}

function readLocal() {
  try {
    const raw = globalThis.localStorage?.getItem(LOCAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidState(parsed) ? prepareDemoState(parsed) : null;
  } catch {
    return null;
  }
}

function writeLocal(next) {
  try {
    globalThis.localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
  } catch {
    throw new Error('No se pudo guardar en este navegador. Revisa el espacio disponible o la configuración de privacidad.');
  }
}

function notify() {
  const snapshotStatus = { ...status };
  for (const listener of Array.from(listeners)) {
    try { listener(state, snapshotStatus); } catch (error) { console.error('Error al actualizar la interfaz:', error); }
  }
}

function broadcastChange() {
  try { channel?.postMessage({ source: 'cuenta-clara', type: 'demo-updated' }); } catch { /* sin problema */ }
}

function commitDemo(next) {
  writeLocal(next);
  state = next;
  status.lastLocalChange = nowIso();
  notify();
  broadcastChange();
}

function attachListeners() {
  if (typeof window === 'undefined') return;
  window.addEventListener('storage', (event) => {
    if (event.key !== LOCAL_KEY || !CONFIG.demoMode) return;
    const loaded = readLocal();
    if (loaded) {
      state = loaded;
      status.lastLocalChange = nowIso();
      notify();
    }
  });
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.addEventListener('message', (event) => {
      if (!CONFIG.demoMode || event.data?.source !== 'cuenta-clara') return;
      const loaded = readLocal();
      if (loaded) {
        state = loaded;
        status.lastLocalChange = nowIso();
        notify();
      }
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (CONFIG.demoMode) {
      const loaded = readLocal();
      if (loaded) { state = loaded; notify(); }
    } else {
      refreshLive();
    }
  });
}

export function getState() {
  return state;
}

export function getStatus() {
  return { ...status };
}

export function isDemoMode() {
  return CONFIG.demoMode;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function initStore() {
  if (initialized && state) return state;
  initialized = true;
  attachListeners();
  if (CONFIG.demoMode) {
    const stored = readLocal();
    state = stored || freshDemoState();
    status.ready = true;
    status.lastLocalChange = state ? nowIso() : null;
    if (!stored) writeLocal(state);
    notify();
    return state;
  }
  state = emptyState();
  status.loading = true;
  await refreshLive();
  if (typeof window !== 'undefined' && !pollTimer) {
    pollTimer = window.setInterval(() => {
      if (!document.hidden) refreshLive();
    }, CONFIG.refreshMs);
  }
  return state;
}

export async function refreshLive(options = {}) {
  if (CONFIG.demoMode) return state;
  if (refreshPromise) return refreshPromise;
  status.loading = true;
  notify();
  refreshPromise = (async () => {
    try {
      const ledger = await loadVerifiedLedger({ force: Boolean(options.force) });
      state = fromLedger(ledger);
      status.ready = true;
      status.error = null;
      status.warning = ledger.warning || null;
      status.stale = Boolean(ledger.stale);
      status.lastSync = ledger.fetchedAt || status.lastSync;
      status.lastChecked = nowIso();
      status.invalidCount = ledger.invalidIssues?.length || 0;
    } catch (error) {
      status.ready = true;
      status.error = error.message || 'No se pudo consultar GitHub.';
    } finally {
      status.loading = false;
      refreshPromise = null;
      notify();
    }
    return state;
  })();
  return refreshPromise;
}

function assertDemo() {
  if (!CONFIG.demoMode) throw new Error('La gestión local de la v0.3 requiere demoMode activo. El modo GitHub de esta versión es solo de lectura.');
  if (!state) throw new Error('El almacén aún no está inicializado.');
}

function requireUser() {
  const user = getCurrentUser();
  if (!user) throw new Error('Tu sesión expiró. Inicia sesión nuevamente para continuar.');
  return user;
}

function requireCampaign(next, campaignId) {
  const campaign = next.campaigns.find((entry) => entry.id === campaignId);
  if (!campaign) throw new Error('La campaña indicada no existe.');
  return campaign;
}

export function todayISO() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return now.getFullYear() + '-' + month + '-' + day;
}

function clean(value, max) {
  return String(value ?? '').trim().slice(0, max);
}

function amountValue(value, label = 'monto') {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) throw new Error('El ' + label + ' debe ser mayor que cero.');
  return Math.round(numeric * 100) / 100;
}

function normalizeDateValue(value, { allowFuture = false } = {}) {
  const text = clean(value, 10) || todayISO();
  const parts = text.split('-');
  if (parts.length !== 3) throw new Error('La fecha no tiene un formato válido (AAAA-MM-DD).');
  const year = Number(parts[0]); const month = Number(parts[1]); const day = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) throw new Error('La fecha no es válida.');
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) throw new Error('La fecha no es válida.');
  const iso = String(year).padStart(4, '0') + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  if (!allowFuture && iso > todayISO()) throw new Error('La fecha no puede ser futura.');
  return iso;
}

function nextId(prefix) {
  idSeq += 1;
  return prefix + '-local-' + Date.now().toString(36) + '-' + idSeq.toString(36);
}

function makeAuditEntry(action, user, detail) {
  return { id: nextId('audit'), at: nowIso(), by: user.id, action, detail: clean(detail, 400) };
}

function resetRecordForReview(record, user, action, detail) {
  record.reviewStatus = 'pendiente';
  record.verified = false;
  record.verifiedBy = null;
  record.verifiedAt = null;
  record.rejectedBy = null;
  record.rejectedAt = null;
  record.rejectionReason = '';
  record.updatedAt = nowIso();
  record.updatedBy = user.id;
  record.audit = Array.isArray(record.audit) ? record.audit : [];
  record.audit.push(makeAuditEntry(action, user, detail));
  return record;
}

function addCreatedMetadata(record, user, detail = 'Registro creado y enviado a moderación.') {
  record.createdBy = user.id;
  record.createdAt = nowIso();
  record.updatedBy = user.id;
  record.updatedAt = record.createdAt;
  record.reviewStatus = 'pendiente';
  record.verified = false;
  record.verifiedBy = null;
  record.verifiedAt = null;
  record.rejectedBy = null;
  record.rejectedAt = null;
  record.rejectionReason = '';
  record.audit = [makeAuditEntry('created', user, detail)];
  return record;
}

export function normalizeItems(items) {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => ({
      name: clean(item.name, 70),
      qty: Number(item.qty),
      unit: clean(item.unit, 20).toLowerCase()
    }))
    .filter((item) => item.name || item.qty);
}

function validateItems(items) {
  if (!items.length) throw new Error('Agrega al menos un insumo.');
  for (const item of items) {
    if (item.name.length < 2) throw new Error('Cada insumo necesita un nombre.');
    if (!Number.isFinite(item.qty) || item.qty <= 0) throw new Error('La cantidad de ' + (item.name || 'cada insumo') + ' debe ser mayor que cero.');
    if (!UNITS.includes(item.unit)) throw new Error('La unidad de ' + item.name + ' no es válida.');
  }
  return items;
}

function checkStock(next, campaignId, items) {
  const stock = inventoryForCampaign(next, campaignId);
  for (const item of items) {
    const current = stock.find((entry) => entry.name === item.name && entry.unit === item.unit);
    const available = current ? current.available : 0;
    if (item.qty > available + 1e-9) {
      throw new Error('No hay inventario suficiente de ' + item.name + ': disponible ' + formatNumber(available) + ' ' + item.unit + '.');
    }
  }
}

function checkMoneyBalance(next, campaignId, amount) {
  const stats = campaignStats(next, campaignId);
  const available = stats ? stats.balance : 0;
  if (amount > available + 1e-9) {
    throw new Error('La entrega supera el saldo disponible de la campaña (' + formatUSD(available) + ').');
  }
}

function donationBase(input, existing) {
  const anonymous = Boolean(input.anonymous);
  const donor = anonymous ? 'Anónimo' : clean(input.donor, 80);
  if (!anonymous && donor.length < 2) throw new Error('Indica el nombre o alias de quien dona, o marca la opción anónima.');
  return {
    anonymous,
    donor,
    date: normalizeDateValue(input.date),
    message: anonymous ? '' : clean(input.message, 240)
  };
}

function applyMoneyDonationFields(record, input, existing) {
  const base = donationBase(input, existing);
  Object.assign(record, base);
  record.amount = amountValue(input.amount);
  record.method = METHODS.includes(input.method) ? input.method : 'Transferencia';
  record.nota = 'Registrado desde el panel; pendiente de verificación.';
  return record;
}

function applyInKindDonationFields(record, input, existing) {
  const base = donationBase(input, existing);
  Object.assign(record, base);
  record.origin = clean(input.origin, 80);
  record.items = validateItems(normalizeItems(input.items));
  return record;
}

function applyMoneyDeliveryFields(record, input, existing) {
  const title = clean(input.title, 120);
  const destination = clean(input.destination, 140);
  const description = clean(input.description, 800);
  const evidenceText = clean(input.evidenceText, 500);
  if (title.length < 3) throw new Error('Escribe un concepto para la entrega.');
  if (destination.length < 2) throw new Error('Indica el lugar de la entrega.');
  if (description.length < 5) throw new Error('Describe brevemente la entrega.');
  if (evidenceText.length < 5) throw new Error('Describe la evidencia que respalda la entrega.');
  record.date = normalizeDateValue(input.date);
  record.title = title;
  record.description = description;
  record.amount = amountValue(input.amount);
  record.destination = destination;
  record.evidence = {
    ref: clean(input.reference, 60) || existing?.evidence?.ref || nextId('EVI-L').toUpperCase(),
    tipo: existing?.evidence?.tipo || 'Evidencia declarada',
    resumen: evidenceText
  };
  record.nota = 'Registrado desde el panel; pendiente de verificación.';
  return record;
}

function applyInKindDeliveryFields(record, input, existing) {
  const title = clean(input.title, 120);
  const destination = clean(input.destination, 140);
  const evidenceText = clean(input.evidenceText, 500);
  if (title.length < 3) throw new Error('Escribe un concepto para la entrega.');
  if (destination.length < 2) throw new Error('Indica el lugar de la entrega.');
  if (evidenceText.length < 5) throw new Error('Describe la evidencia que respalda la entrega.');
  record.date = normalizeDateValue(input.date);
  record.title = title;
  record.destination = destination;
  record.items = validateItems(normalizeItems(input.items));
  record.evidence = {
    ref: clean(input.reference, 60) || existing?.evidence?.ref || nextId('EVI-KL').toUpperCase(),
    tipo: existing?.evidence?.tipo || 'Evidencia declarada',
    resumen: evidenceText
  };
  return record;
}

function requireRecordCreator(user, campaign, message = 'No tienes permiso para registrar movimientos en esta campaña.') {
  if (!canCreateRecord(user, campaign)) throw new Error(message);
}

export function addMoneyDonation(input) {
  assertDemo();
  const user = requireUser();
  const next = clone(state);
  const campaign = requireCampaign(next, input.campaignId);
  requireRecordCreator(user, campaign);
  const record = { id: nextId('dm'), campaignId: input.campaignId };
  applyMoneyDonationFields(record, input, null);
  addCreatedMetadata(record, user);
  next.moneyDonations.unshift(record);
  commitDemo(next);
  return record;
}

export function addInKindDonation(input) {
  assertDemo();
  const user = requireUser();
  const next = clone(state);
  const campaign = requireCampaign(next, input.campaignId);
  requireRecordCreator(user, campaign);
  const record = { id: nextId('de'), campaignId: input.campaignId };
  applyInKindDonationFields(record, input, null);
  addCreatedMetadata(record, user);
  next.inKindDonations.unshift(record);
  commitDemo(next);
  return record;
}

export function addMoneyDelivery(input) {
  assertDemo();
  const user = requireUser();
  const next = clone(state);
  const campaign = requireCampaign(next, input.campaignId);
  requireRecordCreator(user, campaign);
  const record = { id: nextId('md'), campaignId: input.campaignId };
  applyMoneyDeliveryFields(record, input, null);
  checkMoneyBalance(next, input.campaignId, record.amount);
  addCreatedMetadata(record, user);
  next.moneyDeliveries.unshift(record);
  commitDemo(next);
  return record;
}

export function addInKindDelivery(input) {
  assertDemo();
  const user = requireUser();
  const next = clone(state);
  const campaign = requireCampaign(next, input.campaignId);
  requireRecordCreator(user, campaign);
  const record = { id: nextId('kd'), campaignId: input.campaignId };
  applyInKindDeliveryFields(record, input, null);
  checkStock(next, input.campaignId, record.items);
  addCreatedMetadata(record, user);
  next.inKindDeliveries.unshift(record);
  commitDemo(next);
  return record;
}

export function updateRecord(collection, id, input) {
  assertDemo();
  if (!RECORD_COLLECTIONS.includes(collection)) throw new Error('Tipo de registro no reconocido.');
  const user = requireUser();
  const next = clone(state);
  const record = next[collection].find((entry) => entry.id === id);
  if (!record) throw new Error('No se encontró el registro.');
  const campaign = requireCampaign(next, record.campaignId);
  if (!canEditRecord(user, record, campaign)) {
    if (record.verified) throw new Error('Un registro verificado no se puede editar. Pide a moderación que retire su verificación para corregirlo.');
    throw new Error('No tienes permiso para editar este registro.');
  }
  const wasRejected = record.reviewStatus === 'rechazado';
  const previousCampaignId = record.campaignId;
  if (input.campaignId && input.campaignId !== record.campaignId) {
    if (user.role !== 'admin' && campaign.organizacionId !== user.organizationId) throw new Error('No puedes mover el registro a otra organización.');
    const target = requireCampaign(next, input.campaignId);
    if (user.role !== 'admin' && target.organizacionId !== user.organizationId) throw new Error('No puedes mover el registro a otra organización.');
    record.campaignId = input.campaignId;
  }
  if (collection === 'moneyDonations') applyMoneyDonationFields(record, input, record);
  else if (collection === 'inKindDonations') applyInKindDonationFields(record, input, record);
  else if (collection === 'moneyDeliveries') {
    applyMoneyDeliveryFields(record, input, record);
    if (record.campaignId === previousCampaignId) checkMoneyBalance(next, record.campaignId, record.amount);
    else checkMoneyBalance({ ...next, moneyDeliveries: next.moneyDeliveries.filter((entry) => entry.id !== id) }, record.campaignId, record.amount);
  } else {
    applyInKindDeliveryFields(record, input, record);
    checkStock({ ...next, inKindDeliveries: next.inKindDeliveries.filter((entry) => entry.id !== id) }, record.campaignId, record.items);
  }
  resetRecordForReview(record, user, wasRejected ? 'resubmitted' : 'edited', wasRejected ? 'Corregido y reenviado a moderación.' : 'Registro actualizado y reenviado a moderación.');
  commitDemo(next);
  return record;
}

export function moderateRecord(collection, id, decision, reason = '') {
  assertDemo();
  if (!RECORD_COLLECTIONS.includes(collection)) throw new Error('Tipo de registro no reconocido.');
  if (decision !== 'verify' && decision !== 'reject') throw new Error('Decisión de moderación no reconocida.');
  const user = requireUser();
  const next = clone(state);
  const record = next[collection].find((entry) => entry.id === id);
  if (!record) throw new Error('No se encontró el registro.');
  const campaign = requireCampaign(next, record.campaignId);
  if (!canModerateRecord(user, record, campaign)) {
    throw new Error('Tu rol no permite moderar registros de esta campaña.');
  }
  if (record.createdBy === user.id) {
    throw new Error('No puedes moderar un registro que tú mismo creaste. Pide a otra persona del equipo que lo revise.');
  }
  if (decision === 'verify') {
    if (record.reviewStatus === 'verificado' && record.verified) return record;
    if (collection === 'inKindDeliveries') checkStock(next, record.campaignId, record.items || []);
    if (collection === 'moneyDeliveries') checkMoneyBalance(next, record.campaignId, Number(record.amount) || 0);
    record.verified = true;
    record.reviewStatus = 'verificado';
    record.verifiedBy = user.id;
    record.verifiedAt = nowIso();
    record.rejectedBy = null;
    record.rejectedAt = null;
    record.rejectionReason = '';
    record.nota = '';
    record.updatedBy = user.id;
    record.updatedAt = nowIso();
    record.audit = Array.isArray(record.audit) ? record.audit : [];
    record.audit.push(makeAuditEntry('verified', user, 'Evidencia revisada. Registro publicado.'));
  } else {
    const cleanedReason = clean(reason, 300);
    if (cleanedReason.length < 5) throw new Error('Escribe un motivo de al menos 5 caracteres para rechazar o retirar el registro.');
    const wasVerified = record.verified === true;
    record.verified = false;
    record.reviewStatus = 'rechazado';
    record.verifiedBy = null;
    record.verifiedAt = null;
    record.rejectedBy = user.id;
    record.rejectedAt = nowIso();
    record.rejectionReason = cleanedReason;
    record.updatedBy = user.id;
    record.updatedAt = nowIso();
    record.audit = Array.isArray(record.audit) ? record.audit : [];
    record.audit.push(makeAuditEntry(wasVerified ? 'verification_withdrawn' : 'rejected', user, cleanedReason));
  }
  commitDemo(next);
  return record;
}

export function verifyRecord(collection, id) {
  return moderateRecord(collection, id, 'verify');
}

export function rejectRecord(collection, id, reason) {
  return moderateRecord(collection, id, 'reject', reason);
}

/* ---------- Organizaciones y campañas ---------- */

function slugify(value, maxLength = 48) {
  let text = String(value || '').normalize('NFD').toLowerCase();
  let result = '';
  for (const char of text) {
    const code = char.charCodeAt(0);
    const isLetter = code >= 97 && code <= 122;
    const isDigit = code >= 48 && code <= 57;
    if (isLetter || isDigit) result += char;
    else if (result && !result.endsWith('-')) result += '-';
  }
  while (result.startsWith('-')) result = result.slice(1);
  while (result.endsWith('-')) result = result.slice(0, -1);
  return result.slice(0, maxLength).replace(/-+$/g, '') || 'campana';
}

function uniqueId(base, taken) {
  let candidate = base;
  let suffix = 2;
  while (taken.includes(candidate)) { candidate = base + '-' + suffix; suffix += 1; }
  return candidate;
}

function parsePriorities(value) {
  const list = Array.isArray(value) ? value : String(value || '').split(',');
  const cleaned = list.map((item) => clean(item, 80)).filter((item) => item.length >= 2).slice(0, 8);
  return cleaned.length ? cleaned : ['Aporte general'];
}

function parseCenters(value) {
  const rows = Array.isArray(value) ? value : splitLines(value);
  const centers = [];
  for (const row of rows) {
    if (typeof row === 'string') {
      if (!row.trim()) continue;
      const parts = row.split('|').map((part) => clean(part, 160));
      const nombre = parts[0] || '';
      const horario = parts[1] || '';
      const recibe = parts.slice(2).join(' | ').trim();
      if (!nombre) continue;
      if (nombre.length < 2) throw new Error('Cada centro de acopio necesita un nombre de al menos 2 caracteres.');
      centers.push({ nombre, horario, recibe });
    } else if (isPlainObject(row)) {
      const nombre = clean(row.nombre, 160);
      const horario = clean(row.horario, 160);
      const recibe = clean(row.recibe, 300);
      if (!nombre) continue;
      if (nombre.length < 2) throw new Error('Cada centro de acopio necesita un nombre de al menos 2 caracteres.');
      centers.push({ nombre, horario, recibe });
    }
    if (centers.length > 8) throw new Error('Puedes registrar hasta 8 centros de acopio por campaña.');
  }
  return centers;
}

function parseHistory(value, fallback) {
  let paragraphs;
  if (Array.isArray(value)) paragraphs = value.map((item) => clean(item, 1200));
  else paragraphs = splitLines(value).map((line) => clean(line, 1200));
  paragraphs = paragraphs.filter((item) => item.length > 0);
  return paragraphs.length ? paragraphs.slice(0, 8) : [fallback];
}

export function saveOrganization(input, options = {}) {
  assertDemo();
  const user = requireUser();
  if (!canManageOrganizations(user)) throw new Error('Solo la administración puede gestionar organizaciones.');
  const next = clone(state);
  const id = options.id || null;
  const existing = id ? next.organizations.find((org) => org.id === id) : null;
  if (id && !existing) throw new Error('No se encontró la organización.');
  const nombre = clean(input.nombre, 80);
  const initials = clean(input.initials, 4).toUpperCase() || nombre.split(' ').filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
  const tipo = clean(input.tipo, 80) || 'Organización social';
  const base = clean(input.base, 60) || 'Ecuador';
  const descripcion = clean(input.descripcion, 500);
  if (nombre.length < 3) throw new Error('El nombre de la organización debe tener al menos 3 caracteres.');
  if (initials.length < 2 || initials.length > 4) throw new Error('Las iniciales deben tener entre 2 y 4 caracteres.');
  if (!existing) {
    if (next.organizations.some((org) => org.nombre.toLocaleLowerCase('es') === nombre.toLocaleLowerCase('es'))) throw new Error('Ya existe una organización con ese nombre.');
    const orgId = uniqueId(slugify(nombre), next.organizations.map((org) => org.id));
    const org = { id: orgId, nombre, initials, tipo, base, descripcion };
    next.organizations.push(org);
    commitDemo(next);
    return org;
  }
  existing.nombre = nombre; existing.initials = initials; existing.tipo = tipo; existing.base = base; existing.descripcion = descripcion;
  existing.updatedAt = nowIso(); existing.updatedBy = user.id;
  commitDemo(next);
  return existing;
}

export function saveCampaign(input, options = {}) {
  assertDemo();
  const user = requireUser();
  const next = clone(state);
  const existingId = options.id || null;
  const existing = existingId ? next.campaigns.find((campaign) => campaign.id === existingId) : null;
  if (existingId && !existing) throw new Error('No se encontró la campaña.');
  if (existing && !canEditCampaign(user, existing)) throw new Error('No tienes permiso para editar esta campaña.');
  const isNew = !existing;
  if (isNew) {
    const canCreate = user.role === 'admin' || ((user.role === 'editor' || user.role === 'moderator') && Boolean(user.organizationId));
    if (!canCreate) throw new Error('Tu rol no permite crear campañas.');
  }
  let organizationId = clean(input.organizacionId, 80) || (existing ? existing.organizacionId : (user.organizationId || ''));
  // Moderación global no tiene organización propia: al editar conserva la de la campaña.
  if (user.role !== 'admin') organizationId = user.organizationId || (existing ? existing.organizacionId : '');
  if (!next.organizations.some((org) => org.id === organizationId)) throw new Error('Selecciona una organización válida.');
  const titulo = clean(input.titulo, 90);
  const provincia = clean(input.provincia, 40);
  const zona = clean(input.zona, 120);
  const categoria = clean(input.categoria, 60);
  const contexto = clean(input.contexto, 140) || 'Respuesta solidaria en la costa ecuatoriana';
  const tema = THEMES.includes(input.tema) ? input.tema : (existing?.tema || 'agua');
  const resumen = clean(input.resumen, 320);
  const metaUsd = amountValue(input.metaUsd, 'meta');
  const inicio = normalizeDateValue(input.inicio, { allowFuture: true });
  const estado = CAMPAIGN_STATES.includes(input.estado) ? input.estado : (existing?.estado || 'borrador');
  const historia = parseHistory(input.historia, resumen);
  const prioridades = parsePriorities(input.prioridades);
  const centros = parseCenters(input.centros);
  // El canal de WhatsApp solo lo configura administración o moderación del ámbito.
  // Un editor/a puede editar la campaña, pero nunca el contacto de ayuda.
  const canConfigureWhatsapp = canModerateCampaign(user, existing || { organizacionId: organizationId });
  let whatsapp = existing?.whatsapp ?? null;
  if (canConfigureWhatsapp && input.whatsapp !== undefined) {
    whatsapp = normalizeWhatsappChannel(input.whatsapp, { campaign: { titulo } });
  }
  if (titulo.length < 5) throw new Error('El título de la campaña debe tener al menos 5 caracteres.');
  if (provincia.length < 2) throw new Error('Indica la provincia de la campaña.');
  if (zona.length < 2) throw new Error('Indica la zona o comunidad de la campaña.');
  if (categoria.length < 2) throw new Error('Indica una categoría para la campaña.');
  if (resumen.length < 10) throw new Error('El resumen debe tener al menos 10 caracteres.');
  if (estado === 'borrador' && existing && existing.estado !== 'borrador') {
    const hasRecords = RECORD_COLLECTIONS.some((collection) => next[collection].some((record) => record.campaignId === existing.id));
    if (hasRecords) throw new Error('No puedes volver a borrador una campaña que ya tiene movimientos. Usa pausada o finalizada.');
  }
  const now = nowIso();
  let campaign;
  if (isNew) {
    campaign = {
      id: uniqueId(slugify(titulo), next.campaigns.map((entry) => entry.id)),
      titulo, provincia, zona, organizacionId: organizationId, categoria, contexto, tema, resumen, historia, metaUsd, inicio, estado,
      prioridades, centros, whatsapp, creadoPor: user.id, creadoEn: now, actualizadoPor: user.id, actualizadoEn: now
    };
    next.campaigns.unshift(campaign);
  } else {
    campaign = existing;
    Object.assign(campaign, { titulo, provincia, zona, organizacionId: organizationId, categoria, contexto, tema, resumen, historia, metaUsd, inicio, estado, prioridades, centros, whatsapp, actualizadoPor: user.id, actualizadoEn: now });
  }
  commitDemo(next);
  return campaign;
}

export function deleteCampaign(id) {
  assertDemo();
  const user = requireUser();
  const next = clone(state);
  const campaign = next.campaigns.find((entry) => entry.id === id);
  if (!campaign) throw new Error('No se encontró la campaña.');
  if (!canDeleteCampaign(user, campaign)) throw new Error('No tienes permiso para eliminar esta campaña. Moderación global puede editarla, pero no eliminarla.');
  const hasRecords = RECORD_COLLECTIONS.some((collection) => next[collection].some((record) => record.campaignId === id));
  if (hasRecords) throw new Error('No puedes eliminar una campaña con movimientos registrados. Puedes pausarla o finalizarla.');
  next.campaigns = next.campaigns.filter((entry) => entry.id !== id);
  commitDemo(next);
  return true;
}

export function resetDemo() {
  assertDemo();
  const next = freshDemoState();
  commitDemo(next);
  return next;
}

export function exportBackup() {
  const user = requireUser();
  if (!isAdmin(user)) throw new Error('Solo la administración puede exportar el respaldo completo.');
  return JSON.stringify({ ...state, exportedAt: nowIso() }, null, 2);
}

export function importBackup(text) {
  assertDemo();
  const user = requireUser();
  if (!isAdmin(user)) throw new Error('Solo la administración puede importar un respaldo completo.');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo no contiene un JSON válido.');
  }
  if (!isValidState(parsed)) throw new Error('El archivo no corresponde a un respaldo v0.3 compatible de Cuenta Clara. Los respaldos v0.2 se pueden reiniciar desde la demo.');
  const next = prepareDemoState(parsed);
  next.version = SEED_VERSION;
  commitDemo(next);
  return next;
}

export function stateIsVerified(record) {
  return isVerified(record);
}

export { emptyLedger };
