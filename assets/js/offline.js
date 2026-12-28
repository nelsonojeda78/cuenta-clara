import { CONFIG } from './config.js';

/**
 * Soporte offline y cola de salida de Cuenta Clara.
 *
 * - Registra el service worker que cachea la aplicación (ver sw.js).
 * - Mantiene una cola persistente en localStorage con las mutaciones hechas
 *   sin conexión y la vacía automáticamente al volver la señal.
 * - En la demo el adaptador confirma los cambios contra el almacenamiento local.
 *   En producción se debe registrar un adaptador que llame a Supabase (RPC idempotente).
 */

export const OUTBOX_KEY = 'cuenta-clara:outbox:v1';
const FLASH_MS = 4200;
const RETRY_BASE_MS = 5000;
const RETRY_MAX_MS = 60000;
const listeners = new Set();
let initialized = false;
let adapter = null;
let flushing = null;
let flashTimer = null;
let retryTimer = null;
let swRegistration = null;
const memory = new Map();

const syncState = {
  online: true,
  pending: 0,
  syncing: false,
  lastSyncAt: null,
  lastError: null,
  flash: null,
  nextRetryAt: null,
  serviceWorker: 'inactive',
  demoAdapter: true
};

function storage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch { /* almacenamiento bloqueado: se usa memoria */ }
  return {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => { memory.set(key, String(value)); },
    removeItem: (key) => { memory.delete(key); }
  };
}

function validOperation(value) {
  return Boolean(value) && typeof value === 'object' && typeof value.id === 'string' && typeof value.type === 'string' && typeof value.recordId === 'string';
}

export function getOutbox() {
  try {
    const parsed = JSON.parse(storage().getItem(OUTBOX_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter(validOperation) : [];
  } catch { return []; }
}

function writeOutbox(list) {
  storage().setItem(OUTBOX_KEY, JSON.stringify(list));
  syncState.pending = list.length;
}

function liveOnline() {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

function notify() {
  const snapshot = getSyncState();
  listeners.forEach((listener) => {
    try { listener(snapshot); } catch (error) { console.error('No se pudo actualizar la interfaz de sincronización.', error); }
  });
}

export function getSyncState() {
  return { ...syncState, pending: syncState.pending };
}

export function isOnline() {
  return liveOnline();
}

export function subscribeSync(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Deja el payload de una donación listo para la cola sin datos que el donante
 * pidió no publicar. El nombre y el mensaje reales no deben viajar al backend
 * ni persistir en localStorage cuando la donación es anónima.
 */
export function sanitizeOfflineDonationPayload(payload = {}) {
  const source = payload && typeof payload === 'object' ? payload : {};
  const anonymous = Boolean(source.anonymous);
  return {
    ...source,
    anonymous,
    donor: anonymous ? '' : String(source.donor ?? ''),
    message: anonymous ? '' : String(source.message ?? '')
  };
}

function scheduleFlashClear() {
  if (typeof window === 'undefined') return;
  if (flashTimer) window.clearTimeout(flashTimer);
  flashTimer = window.setTimeout(() => {
    syncState.flash = null;
    notify();
  }, FLASH_MS);
}

function clearRetry() {
  if (retryTimer && typeof window !== 'undefined') window.clearTimeout(retryTimer);
  retryTimer = null;
  syncState.nextRetryAt = null;
}

/** Reintento con espera creciente (5 s, 10 s, 20 s… hasta 60 s) mientras haya red. */
function scheduleRetry() {
  if (typeof window === 'undefined' || retryTimer) return;
  if (!liveOnline() || !syncState.lastError || getOutbox().length === 0) return;
  const attempts = Math.max(...getOutbox().map((entry) => Number(entry.attempts) || 1));
  const delay = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * Math.pow(2, Math.max(0, attempts - 1)));
  syncState.nextRetryAt = new Date(Date.now() + delay).toISOString();
  notify();
  retryTimer = window.setTimeout(() => {
    retryTimer = null;
    flushOutbox().catch(() => {});
  }, delay);
}

async function localDemoAdapter(operation) {
  // En la demo la escritura ya quedó en localStorage. Esperamos un instante para
  // representar el viaje de ida y vuelta y confirmar la operación.
  await new Promise((resolve) => setTimeout(resolve, 160));
  return { ok: true, appliedAt: new Date().toISOString(), operationId: operation.id };
}

async function productionAdapter(operation) {
  throw new Error('No hay un backend configurado para sincronizar ' + operation.type + '. Conecta Supabase y registra el adaptador en assets/js/offline.js.');
}

export function setSyncAdapter(nextAdapter) {
  if (nextAdapter !== null && typeof nextAdapter !== 'function') throw new Error('El adaptador de sincronización debe ser una función.');
  adapter = nextAdapter;
  syncState.demoAdapter = Boolean(CONFIG.demoMode && !adapter);
}

function currentAdapter() {
  if (adapter) return adapter;
  return CONFIG.demoMode ? localDemoAdapter : productionAdapter;
}

/**
 * Añade una operación a la cola. Si hay señal, intenta vaciarla de inmediato.
 * La operación incluye un id propio que el backend debe usar como clave de idempotencia.
 */
export function enqueueMutation({ type, collection = null, recordId, payload = {}, actorId = null } = {}) {
  if (!type || !recordId) throw new Error('La operación de sincronización necesita tipo y registro.');
  const outbox = getOutbox();
  const operation = {
    id: 'op-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9),
    type,
    collection,
    recordId,
    actorId,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
    status: 'pending'
  };
  outbox.push(operation);
  writeOutbox(outbox);
  syncState.online = liveOnline();
  syncState.lastError = null;
  clearRetry();
  notify();
  if (syncState.online) flushOutbox().catch(() => {});
  return operation;
}

async function runFlush() {
  syncState.online = liveOnline();
  if (!syncState.online) {
    syncState.pending = getOutbox().length;
    notify();
    return { online: false, pending: syncState.pending, synced: 0, error: null };
  }
  let outbox = getOutbox();
  if (!outbox.length) {
    syncState.syncing = false;
    syncState.pending = 0;
    notify();
    return { online: true, pending: 0, synced: 0, error: null };
  }
  syncState.syncing = true;
  syncState.lastError = null;
  notify();
  const syncAdapter = currentAdapter();
  let synced = 0;
  let failure = null;
  for (const operation of outbox) {
    try {
      await syncAdapter({ ...operation, attempts: (operation.attempts || 0) + 1 });
      writeOutbox(getOutbox().filter((entry) => entry.id !== operation.id));
      synced += 1;
    } catch (error) {
      failure = error instanceof Error ? error : new Error(String(error));
      const current = getOutbox();
      const index = current.findIndex((entry) => entry.id === operation.id);
      if (index >= 0) {
        current[index] = { ...current[index], attempts: (current[index].attempts || 0) + 1, status: 'error', lastError: failure.message, lastAttemptAt: new Date().toISOString() };
        writeOutbox(current);
      }
      syncState.lastError = failure.message;
      break;
    }
  }
  syncState.syncing = false;
  syncState.pending = getOutbox().length;
  syncState.online = liveOnline();
  if (synced > 0 && !failure) {
    syncState.lastSyncAt = new Date().toISOString();
    syncState.flash = 'synced';
    syncState.nextRetryAt = null;
    scheduleFlashClear();
  }
  notify();
  return { online: syncState.online, pending: syncState.pending, synced, error: failure ? failure.message : null };
}

/** Vacía la cola en orden. Si una operación falla, se detiene y conserva el resto. */
export function flushOutbox() {
  if (flushing) return flushing;
  clearRetry();
  flushing = (async () => {
    let result = await runFlush();
    let synced = result.synced || 0;
    // Si llegaron operaciones nuevas mientras se enviaba el lote, vaciarlas
    // también en esta misma pasada para no dejar cambios huérfanos.
    while (result.online && !result.error && getOutbox().length > 0) {
      const next = await runFlush();
      synced += next.synced || 0;
      result = { ...next, synced };
    }
    return result;
  })().finally(() => {
    flushing = null;
    // Una operación encolada justo al terminar el lote se atiende en el siguiente tick.
    if (liveOnline() && getOutbox().length > 0) {
      if (!syncState.lastError) queueMicrotask(() => { flushOutbox().catch(() => {}); });
      else scheduleRetry();
    }
  });
  return flushing;
}

export function clearOutbox() {
  clearRetry();
  writeOutbox([]);
  syncState.lastError = null;
  syncState.flash = null;
  notify();
}

function handleOnline() {
  syncState.online = true;
  clearRetry();
  notify();
  flushOutbox().catch(() => {});
}

function handleOffline() {
  syncState.online = false;
  syncState.pending = getOutbox().length;
  notify();
}

async function registerServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    syncState.serviceWorker = 'unsupported';
    return;
  }
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    syncState.serviceWorker = 'insecure';
    return;
  }
  try {
    const swUrl = new URL('../../sw.js', import.meta.url);
    const scope = new URL('../../', import.meta.url);
    swRegistration = await navigator.serviceWorker.register(swUrl.href, { scope: scope.href });
    syncState.serviceWorker = swRegistration.active ? 'ready' : 'installing';
    notify();
    navigator.serviceWorker.ready.then(() => {
      syncState.serviceWorker = 'ready';
      notify();
    }).catch(() => {});
    swRegistration.addEventListener?.('updatefound', () => {
      syncState.serviceWorker = 'updating';
      notify();
    });
  } catch (error) {
    console.warn('No se pudo registrar el service worker.', error);
    syncState.serviceWorker = 'error';
    notify();
  }
}

/**
 * Inicializa la cola, los listeners de red y el service worker. Es idempotente
 * y se puede llamar desde el portal público, el acceso y el panel.
 */
export function initOffline() {
  if (initialized) return;
  initialized = true;
  syncState.online = liveOnline();
  syncState.pending = getOutbox().length;
  syncState.demoAdapter = Boolean(CONFIG.demoMode && !adapter);
  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
  }
  notify();
  registerServiceWorker();
  if (syncState.online) flushOutbox().catch(() => {});
}

export const SW_CACHE_VERSION = 'cuenta-clara-v0.3.0';
