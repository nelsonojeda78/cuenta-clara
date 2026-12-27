import { CONFIG, issueUrl, REPO_URL } from './config.js';
import { CAMPAIGNS } from './seed.js';

export const SCHEMA_ID = 'cuenta-clara/v1';
export const RECORD_TYPES = ['donacion_monetaria', 'donacion_especie', 'entrega_dinero', 'entrega_especie'];
export const ALLOWED_METHODS = ['transferencia', 'tarjeta', 'efectivo', 'otro'];
const ITEM_UNITS = new Set(['unidades', 'botellas', 'kits', 'kg', 'litros', 'paquetes', 'sobres', 'raciones', 'cajas']);
const CAMPAIGN_IDS = new Set(CAMPAIGNS.map((campaign) => campaign.id));
const MARKER_START = '<!-- cuenta-clara:inicio -->';
const MARKER_END = '<!-- cuenta-clara:fin -->';

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function hasText(value, min = 1, max = 500) {
  return typeof value === 'string' && value.trim().length >= min && value.trim().length <= max;
}

function isAmount(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return false;
  if (value <= 0 || value > 10000000) return false;
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-7;
}

function validDate(value, today) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return false;
  const limit = new Date((today || new Date().toISOString().slice(0, 10)) + 'T00:00:00Z');
  limit.setUTCDate(limit.getUTCDate() + 1);
  return date.getTime() <= limit.getTime();
}

function validateItems(items, errors) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 30) {
    errors.push('items debe ser una lista de entre 1 y 30 insumos.');
    return;
  }
  items.forEach((item, index) => {
    const label = 'items[' + index + ']';
    if (!isPlainObject(item)) {
      errors.push(label + ' debe ser un objeto.');
      return;
    }
    if (!hasText(item.nombre, 2, 70)) errors.push(label + '.nombre debe tener entre 2 y 70 caracteres.');
    if (typeof item.cantidad !== 'number' || !Number.isFinite(item.cantidad) || item.cantidad <= 0 || item.cantidad > 1000000) {
      errors.push(label + '.cantidad debe ser un número positivo.');
    } else if (Math.abs(item.cantidad * 100 - Math.round(item.cantidad * 100)) > 1e-7) {
      errors.push(label + '.cantidad admite como máximo dos decimales.');
    }
    if (!hasText(item.unidad, 1, 20) || !ITEM_UNITS.has(item.unidad)) {
      errors.push(label + '.unidad debe ser una de: ' + Array.from(ITEM_UNITS).join(', ') + '.');
    }
  });
}

// Valida la estructura pública de un registro. No sustituye la revisión humana de la evidencia.
export function validateRecord(record, { today = null } = {}) {
  const errors = [];
  if (!isPlainObject(record)) return { ok: false, errors: ['El registro debe ser un objeto JSON.'] };
  if (record.esquema !== SCHEMA_ID) errors.push('esquema debe ser "' + SCHEMA_ID + '".');
  if (!RECORD_TYPES.includes(record.tipo)) errors.push('tipo no es un tipo de registro reconocido.');
  if (!CAMPAIGN_IDS.has(record.campana)) errors.push('campana debe ser un identificador de campaña existente.');
  if (!validDate(record.fecha, today)) errors.push('fecha debe ser una fecha ISO válida (AAAA-MM-DD) y no puede ser futura.');
  if (record.mensaje !== undefined && !hasText(record.mensaje, 0, 280)) errors.push('mensaje no puede superar los 280 caracteres.');

  if (record.tipo === 'donacion_monetaria') {
    if (typeof record.anonimo !== 'boolean') errors.push('anonimo debe ser true o false.');
    if (!record.anonimo && !hasText(record.donante, 2, 80)) errors.push('donante debe tener entre 2 y 80 caracteres si el aporte no es anónimo.');
    if (!isAmount(record.monto)) errors.push('monto debe ser mayor que cero, con máximo dos decimales.');
    if (!ALLOWED_METHODS.includes(record.metodo)) errors.push('metodo debe ser transferencia, tarjeta, efectivo u otro.');
  }

  if (record.tipo === 'donacion_especie') {
    if (typeof record.anonimo !== 'boolean') errors.push('anonimo debe ser true o false.');
    if (!record.anonimo && !hasText(record.donante, 2, 80)) errors.push('donante debe tener entre 2 y 80 caracteres si el aporte no es anónimo.');
    if (record.origen !== undefined && !hasText(record.origen, 0, 80)) errors.push('origen no puede superar los 80 caracteres.');
    validateItems(record.items, errors);
  }

  if (record.tipo === 'entrega_dinero') {
    if (!hasText(record.titulo, 3, 120)) errors.push('titulo debe tener entre 3 y 120 caracteres.');
    if (!hasText(record.descripcion, 5, 800)) errors.push('descripcion debe tener entre 5 y 800 caracteres.');
    if (!isAmount(record.monto)) errors.push('monto debe ser mayor que cero, con máximo dos decimales.');
    if (!hasText(record.destino, 2, 140)) errors.push('destino debe tener entre 2 y 140 caracteres.');
    if (!hasText(record.evidencia, 5, 500)) errors.push('evidencia debe describir el respaldo de la entrega.');
    if (record.referencia !== undefined && !hasText(record.referencia, 0, 60)) errors.push('referencia no puede superar los 60 caracteres.');
  }

  if (record.tipo === 'entrega_especie') {
    if (!hasText(record.titulo, 3, 120)) errors.push('titulo debe tener entre 3 y 120 caracteres.');
    if (!hasText(record.destino, 2, 140)) errors.push('destino debe tener entre 2 y 140 caracteres.');
    if (!hasText(record.evidencia, 5, 500)) errors.push('evidencia debe describir el respaldo de la entrega.');
    if (record.referencia !== undefined && !hasText(record.referencia, 0, 60)) errors.push('referencia no puede superar los 60 caracteres.');
    validateItems(record.items, errors);
  }

  return { ok: errors.length === 0, errors };
}

export function encodeIssueBody(record) {
  const lines = [
    '### Registro para revisión',
    '',
    '- **Tipo:** ' + record.tipo,
    '- **Campaña:** ' + record.campana,
    '- **Fecha:** ' + record.fecha
  ];
  if (record.donante && !record.anonimo) lines.push('- **Donante:** ' + record.donante);
  if (record.anonimo) lines.push('- **Donante:** anónimo');
  if (typeof record.monto === 'number') lines.push('- **Monto:** USD ' + record.monto);
  if (Array.isArray(record.items)) {
    lines.push('- **Insumos:** ' + record.items.map((item) => item.cantidad + ' ' + item.unidad + ' de ' + item.nombre).join('; '));
  }
  if (record.titulo) lines.push('- **Concepto:** ' + record.titulo);
  if (record.destino) lines.push('- **Destino:** ' + record.destino);
  lines.push('');
  lines.push('> No incluyas números de cuenta, cédulas, direcciones ni otros datos sensibles. Este issue será público.');
  lines.push('');
  lines.push(MARKER_START);
  lines.push('~~~json');
  lines.push(JSON.stringify(record, null, 2));
  lines.push('~~~');
  lines.push(MARKER_END);
  lines.push('');
  return lines.join('\n');
}

export function parseIssueBody(body) {
  if (typeof body !== 'string') return { ok: false, errors: ['El issue no tiene contenido.'] };
  const normalized = body.split(String.fromCharCode(13) + String.fromCharCode(10)).join(String.fromCharCode(10));
  const startMarker = '<!-- cuenta-clara:inicio -->';
  const endMarker = '<!-- cuenta-clara:fin -->';
  const start = normalized.indexOf(startMarker);
  const end = normalized.indexOf(endMarker, start + startMarker.length);
  if (start < 0 || end < 0) return { ok: false, errors: ['No se encontró el bloque de datos de Cuenta Clara con los marcadores esperados.'] };
  const chunk = normalized.slice(start + startMarker.length, end).trim();
  const contentLines = chunk.split(String.fromCharCode(10));
  if (contentLines.length && /^(~~~|```)json\s*$/.test(contentLines[0].trim())) contentLines.shift();
  if (contentLines.length && /^(~~~|```)\s*$/.test(contentLines[contentLines.length - 1].trim())) contentLines.pop();
  let record;
  try {
    record = JSON.parse(contentLines.join(String.fromCharCode(10)));
  } catch (error) {
    return { ok: false, errors: ['El bloque JSON no se puede interpretar: ' + error.message] };
  }
  const result = validateRecord(record);
  return result.ok ? { ok: true, record, errors: [] } : { ok: false, errors: result.errors };
}

export function buildIssueDraft(record) {
  const validation = validateRecord(record);
  if (!validation.ok) return { ok: false, errors: validation.errors, url: '' };
  const labels = [CONFIG.labels.valid];
  const title = 'Registro · ' + record.tipo + ' · ' + record.campana + ' · ' + record.fecha;
  const query = new URLSearchParams({ title, body: encodeIssueBody(record) });
  return { ok: true, errors: [], url: REPO_URL + '/issues/new?' + query.toString() };
}

function evidenceFor(record, issue) {
  const url = issue.html_url || issueUrl(issue.number);
  if (record.tipo === 'donacion_monetaria' || record.tipo === 'donacion_especie') {
    return {
      ref: 'GH-' + issue.number,
      tipo: record.tipo === 'donacion_monetaria' ? 'Aporte monetario' : 'Donación en especie',
      resumen: record.evidencia || 'Registro verificado por la organización en GitHub.',
      url
    };
  }
  return {
    ref: record.referencia || ('GH-' + issue.number),
    tipo: record.tipo === 'entrega_dinero' ? 'Entrega de dinero' : 'Acta de entrega de insumos',
    resumen: record.evidencia,
    url
  };
}

export function normalizeIssueRecord(record, issue) {
  const id = 'gh-' + issue.number;
  const evidence = evidenceFor(record, issue);
  const issueLink = issue.html_url || issueUrl(issue.number);
  if (record.tipo === 'donacion_monetaria') {
    return {
      id,
      campaignId: record.campana,
      donor: record.anonimo ? 'Anónimo' : record.donante.trim(),
      amount: record.monto,
      date: record.fecha,
      method: record.metodo,
      message: record.anonimo ? '' : (record.mensaje || ''),
      anonymous: record.anonimo,
      verified: true,
      evidence,
      issueUrl: issueLink,
      issueNumber: issue.number,
      note: ''
    };
  }
  if (record.tipo === 'donacion_especie') {
    return {
      id,
      campaignId: record.campana,
      donor: record.anonimo ? 'Anónimo' : record.donante.trim(),
      anonymous: record.anonimo,
      date: record.fecha,
      origin: record.origen || '',
      message: record.anonimo ? '' : (record.mensaje || ''),
      items: record.items.map((item) => ({ name: item.nombre, qty: item.cantidad, unit: item.unidad })),
      verified: true,
      evidence,
      issueUrl: issueLink,
      issueNumber: issue.number
    };
  }
  if (record.tipo === 'entrega_dinero') {
    return {
      id,
      campaignId: record.campana,
      date: record.fecha,
      title: record.titulo,
      description: record.descripcion,
      amount: record.monto,
      destination: record.destino,
      evidence,
      verified: true,
      issueUrl: issueLink,
      issueNumber: issue.number,
      nota: ''
    };
  }
  return {
    id,
    campaignId: record.campana,
    date: record.fecha,
    title: record.titulo,
    destination: record.destino,
    items: record.items.map((item) => ({ name: item.nombre, qty: item.cantidad, unit: item.unidad })),
    evidence,
    verified: true,
    issueUrl: issueLink,
    issueNumber: issue.number
  };
}

export function emptyLedger() {
  return { moneyDonations: [], inKindDonations: [], moneyDeliveries: [], inKindDeliveries: [], invalidIssues: [] };
}

export function ledgerFromIssues(issues) {
  const ledger = emptyLedger();
  for (const issue of issues) {
    if (!issue || issue.pull_request) continue;
    const parsed = parseIssueBody(issue.body);
    if (!parsed.ok) {
      ledger.invalidIssues.push({ number: issue.number, errors: parsed.errors });
      continue;
    }
    const record = normalizeIssueRecord(parsed.record, issue);
    if (parsed.record.tipo === 'donacion_monetaria') ledger.moneyDonations.push(record);
    else if (parsed.record.tipo === 'donacion_especie') ledger.inKindDonations.push(record);
    else if (parsed.record.tipo === 'entrega_dinero') ledger.moneyDeliveries.push(record);
    else if (parsed.record.tipo === 'entrega_especie') ledger.inKindDeliveries.push(record);
  }
  return ledger;
}

function getStorage(storage) {
  if (storage) return storage;
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

function readCache(storage, key) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCache(storage, key, value) {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // El caché es opcional; si el navegador lo bloquea seguimos con la red.
  }
}

function issuesApiUrl(owner, name, label, page = 1) {
  const query = new URLSearchParams({ state: 'all', labels: label, per_page: '100', page: String(page) });
  return 'https://api.github.com/repos/' + owner + '/' + name + '/issues?' + query.toString();
}

function nextLink(linkHeader) {
  if (!linkHeader) return null;
  const part = linkHeader.split(',').find((piece) => /rel="next"/.test(piece));
  if (!part) return null;
  const match = part.match(/<([^>]+)>/);
  return match ? match[1] : null;
}

/**
 * Lee únicamente issues con la etiqueta de verificación. Usa caché + ETag para respetar
 * el límite de la API pública de GitHub y devolver la última copia si falla la red.
 */
export async function loadVerifiedLedger(options = {}) {
  const owner = options.owner || CONFIG.repo.owner;
  const name = options.name || CONFIG.repo.name;
  const label = options.label || CONFIG.labels.verified;
  const fetchImpl = options.fetchImpl || globalThis.fetch?.bind(globalThis);
  const storage = getStorage(options.storage);
  const cacheKey = 'cuenta-clara:github-cache:v1:' + owner + '/' + name + '/' + label;
  const cached = readCache(storage, cacheKey);
  if (typeof fetchImpl !== 'function') throw new Error('Este navegador no permite consultar la API de GitHub.');

  const baseHeaders = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  const headers = options.force || !cached?.etag ? baseHeaders : { ...baseHeaders, 'If-None-Match': cached.etag };
  let first;
  try {
    first = await fetchImpl(issuesApiUrl(owner, name, label, 1), { headers, cache: 'no-store' });
  } catch (error) {
    if (cached) return { ...cached, fetchedAt: cached.fetchedAt, stale: true, warning: 'Sin conexión con GitHub. Mostrando la última copia local.' };
    throw new Error('No se pudo conectar con GitHub: ' + error.message);
  }

  if (first.status === 304 && cached) return { ...cached, stale: false, notModified: true };
  if (!first.ok) {
    let detail = '';
    try { const body = await first.json(); detail = body.message || ''; } catch { /* respuesta sin JSON */ }
    const message = first.status === 403 || first.status === 429
      ? 'GitHub limitó temporalmente las consultas públicas.' + (detail ? ' ' + detail : '')
      : 'GitHub respondió con error ' + first.status + (detail ? ': ' + detail : '.');
    if (cached) return { ...cached, stale: true, warning: message + ' Mostrando la última copia local.' };
    throw new Error(message);
  }

  const firstIssues = await first.json();
  const issues = Array.isArray(firstIssues) ? [...firstIssues] : [];
  let next = nextLink(first.headers?.get?.('link') || first.headers?.get?.('Link'));
  let guard = 0;
  while (next && guard < 10) {
    guard += 1;
    const response = await fetchImpl(next, { headers: baseHeaders, cache: 'no-store' });
    if (!response.ok) {
      if (cached) return { ...cached, stale: true, warning: 'No se pudieron leer todas las páginas de GitHub. Mostrando la última copia local.' };
      throw new Error('No se pudieron leer todas las páginas de GitHub (' + response.status + ').');
    }
    const more = await response.json();
    if (Array.isArray(more)) issues.push(...more);
    next = nextLink(response.headers?.get?.('link') || response.headers?.get?.('Link'));
  }

  const ledger = ledgerFromIssues(issues);
  const snapshot = {
    ...ledger,
    fetchedAt: new Date().toISOString(),
    etag: first.headers?.get?.('etag') || cached?.etag || '',
    issueCount: issues.length,
    stale: false
  };
  writeCache(storage, cacheKey, snapshot);
  return snapshot;
}

export function issueSummaryText(record) {
  if (record.tipo === 'donacion_monetaria') return 'USD ' + record.monto + ' · ' + record.campana;
  if (record.tipo === 'donacion_especie') return record.items.length + ' insumo(s) · ' + record.campana;
  if (record.tipo === 'entrega_dinero') return 'USD ' + record.monto + ' · ' + record.titulo;
  return record.items.length + ' insumo(s) · ' + record.titulo;
}
