import { CONFIG } from './config.js';
import { seedDb, SEED_VERSION } from './seed.js';
import { cloneCampaignList, inventoryForCampaign, isVerified, formatNumber } from './data.js';
import { emptyLedger, loadVerifiedLedger } from './github.js';

const LOCAL_KEY = 'cuenta-clara:demo:v1';
const CHANNEL_NAME = 'cuenta-clara-sync';
export const RECORD_COLLECTIONS = ['moneyDonations', 'inKindDonations', 'moneyDeliveries', 'inKindDeliveries'];
const UNITS = ['unidades', 'botellas', 'kits', 'kg', 'litros', 'paquetes', 'sobres', 'raciones', 'cajas'];
const METHODS = ['Transferencia', 'Tarjeta', 'Efectivo', 'Otro'];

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

function freshDemoState() {
  return clone(seedDb);
}

function emptyState() {
  return {
    version: SEED_VERSION,
    campaigns: cloneCampaignList(seedDb.campaigns),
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
  if (!Array.isArray(value.campaigns) || !value.campaigns.length) return false;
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
    return isValidState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeLocal(next) {
  try {
    globalThis.localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
  } catch (error) {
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
  status.lastLocalChange = new Date().toISOString();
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
      status.lastLocalChange = new Date().toISOString();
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
        status.lastLocalChange = new Date().toISOString();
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
    state = readLocal() || freshDemoState();
    status.ready = true;
    status.lastLocalChange = state ? new Date().toISOString() : null;
    if (!readLocal()) writeLocal(state);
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
      status.lastChecked = new Date().toISOString();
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
  if (!CONFIG.demoMode) throw new Error('El modo GitHub publica los cambios a través de issues y revisión humana.');
  if (!state) throw new Error('El almacén aún no está inicializado.');
}

function requireCampaign(next, campaignId) {
  if (!next.campaigns.some((campaign) => campaign.id === campaignId)) throw new Error('La campaña indicada no existe.');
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

function amountValue(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) throw new Error('El monto debe ser mayor que cero.');
  return Math.round(numeric * 100) / 100;
}

function nextId(prefix) {
  idSeq += 1;
  return prefix + '-local-' + Date.now().toString(36) + '-' + idSeq.toString(36);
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

export function addMoneyDonation(input) {
  assertDemo();
  const next = clone(state);
  requireCampaign(next, input.campaignId);
  const anonymous = Boolean(input.anonymous);
  const donor = anonymous ? 'Anónimo' : clean(input.donor, 80);
  if (!anonymous && donor.length < 2) throw new Error('Indica el nombre o alias de quien dona, o marca la opción anónima.');
  const amount = amountValue(input.amount);
  const method = METHODS.includes(input.method) ? input.method : 'Transferencia';
  const record = {
    id: nextId('dm'),
    campaignId: input.campaignId,
    donor,
    amount,
    date: input.date || todayISO(),
    method,
    message: anonymous ? '' : clean(input.message, 240),
    anonymous,
    verified: false,
    nota: 'Registrado desde el panel de demostración; pendiente de verificación.'
  };
  next.moneyDonations.unshift(record);
  commitDemo(next);
  return record;
}

export function addInKindDonation(input) {
  assertDemo();
  const next = clone(state);
  requireCampaign(next, input.campaignId);
  const anonymous = Boolean(input.anonymous);
  const donor = anonymous ? 'Anónimo' : clean(input.donor, 80);
  if (!anonymous && donor.length < 2) throw new Error('Indica el nombre o alias de quien dona, o marca la opción anónima.');
  const items = validateItems(normalizeItems(input.items));
  const record = {
    id: nextId('de'),
    campaignId: input.campaignId,
    donor,
    anonymous,
    date: input.date || todayISO(),
    origin: clean(input.origin, 80),
    message: anonymous ? '' : clean(input.message, 240),
    items,
    verified: false
  };
  next.inKindDonations.unshift(record);
  commitDemo(next);
  return record;
}

export function addMoneyDelivery(input) {
  assertDemo();
  const next = clone(state);
  requireCampaign(next, input.campaignId);
  const title = clean(input.title, 120);
  const destination = clean(input.destination, 140);
  const description = clean(input.description, 800);
  const evidenceText = clean(input.evidenceText, 500);
  if (title.length < 3) throw new Error('Escribe un concepto para la entrega.');
  if (destination.length < 2) throw new Error('Indica el lugar de la entrega.');
  if (description.length < 5) throw new Error('Describe brevemente la entrega.');
  if (evidenceText.length < 5) throw new Error('Describe la evidencia que respalda la entrega.');
  const ref = clean(input.reference, 60) || nextId('EVI-L').toUpperCase();
  const record = {
    id: nextId('md'),
    campaignId: input.campaignId,
    date: input.date || todayISO(),
    title,
    description,
    amount: amountValue(input.amount),
    destination,
    evidence: { ref, tipo: 'Evidencia declarada', resumen: evidenceText },
    verified: false,
    nota: 'Registrado desde el panel de demostración; pendiente de verificación.'
  };
  next.moneyDeliveries.unshift(record);
  commitDemo(next);
  return record;
}

export function addInKindDelivery(input) {
  assertDemo();
  const next = clone(state);
  requireCampaign(next, input.campaignId);
  const title = clean(input.title, 120);
  const destination = clean(input.destination, 140);
  const evidenceText = clean(input.evidenceText, 500);
  if (title.length < 3) throw new Error('Escribe un concepto para la entrega.');
  if (destination.length < 2) throw new Error('Indica el lugar de la entrega.');
  if (evidenceText.length < 5) throw new Error('Describe la evidencia que respalda la entrega.');
  const items = validateItems(normalizeItems(input.items));
  checkStock(next, input.campaignId, items);
  const ref = clean(input.reference, 60) || nextId('EVI-KL').toUpperCase();
  const record = {
    id: nextId('kd'),
    campaignId: input.campaignId,
    date: input.date || todayISO(),
    title,
    destination,
    items,
    evidence: { ref, tipo: 'Evidencia declarada', resumen: evidenceText },
    verified: false
  };
  next.inKindDeliveries.unshift(record);
  commitDemo(next);
  return record;
}

export function verifyRecord(collection, id) {
  assertDemo();
  if (!RECORD_COLLECTIONS.includes(collection)) throw new Error('Tipo de registro no reconocido.');
  const next = clone(state);
  const record = next[collection].find((entry) => entry.id === id);
  if (!record) throw new Error('No se encontró el registro.');
  if (record.verified) return record;
  if (collection === 'inKindDeliveries') checkStock(next, record.campaignId, record.items || []);
  record.verified = true;
  if (collection === 'moneyDeliveries' || collection === 'moneyDonations') record.nota = '';
  commitDemo(next);
  return record;
}

export function resetDemo() {
  assertDemo();
  const next = freshDemoState();
  commitDemo(next);
  return next;
}

export function exportBackup() {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);
}

export function importBackup(text) {
  assertDemo();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('El archivo no contiene un JSON válido.');
  }
  if (!isValidState(parsed)) throw new Error('El archivo no corresponde a un respaldo compatible de Cuenta Clara.');
  const next = {
    ...clone(parsed),
    version: SEED_VERSION,
    campaigns: cloneCampaignList(seedDb.campaigns),
    organizations: clone(seedDb.organizations)
  };
  commitDemo(next);
  return next;
}

export function stateIsVerified(record) {
  return isVerified(record);
}

export { emptyLedger };
