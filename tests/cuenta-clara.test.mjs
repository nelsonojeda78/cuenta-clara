import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { seedDb } from '../assets/js/seed.js';
import {
  overallStats, campaignStats, inventoryForCampaign, pendingItems, donorWall, movements, summarizeItems,
  formatUSD, formatNumber, donorDisplayName, getCampaign, isVerified, itemMeta
} from '../assets/js/data.js';
import {
  validateRecord, parseIssueBody, encodeIssueBody, buildIssueDraft, ledgerFromIssues, normalizeIssueRecord, loadVerifiedLedger
} from '../assets/js/github.js';

import * as auth from '../assets/js/auth.js';
import * as store from '../assets/js/store.js';
import * as whatsapp from '../assets/js/whatsapp.js';
import * as acta from '../assets/js/acta.js';
import * as offline from '../assets/js/offline.js';

const TODAY = '2026-12-26';
const validMoney = {
  esquema: 'cuenta-clara/v1', tipo: 'donacion_monetaria', campana: 'manabi-agua', fecha: '2026-12-20',
  anonimo: false, donante: 'Persona de prueba', monto: 25.5, metodo: 'transferencia', mensaje: 'Un aporte de prueba.'
};
const validKind = {
  esquema: 'cuenta-clara/v1', tipo: 'donacion_especie', campana: 'guayas-kits', fecha: '2026-12-21',
  anonimo: false, donante: 'Colectivo de prueba', origen: 'Guayaquil', mensaje: 'Sumamos.',
  items: [{ nombre: 'Agua (1 L)', cantidad: 10, unidad: 'botellas' }]
};
const validMoneyDelivery = {
  esquema: 'cuenta-clara/v1', tipo: 'entrega_dinero', campana: 'el-oro-salud', fecha: '2026-12-22',
  titulo: 'Compra de botiquines', descripcion: 'Compra de diez botiquines para la brigada.', monto: 300,
  destino: 'Machala · centro', evidencia: 'Factura 001 y acta de recepción.', referencia: 'FAC-001'
};
const validKindDelivery = {
  esquema: 'cuenta-clara/v1', tipo: 'entrega_especie', campana: 'esmeraldas-abrigo', fecha: '2026-12-22',
  titulo: 'Entrega de kits', destino: 'Río Verde', evidencia: 'Acta de entrega firmada por la comunidad.',
  items: [{ nombre: 'Kits de abrigo', cantidad: 3, unidad: 'kits' }]
};

test('las cifras públicas de la semilla son consistentes y excluyen pendientes', () => {
  const stats = overallStats(seedDb);
  assert.equal(stats.raised, 42160);
  assert.equal(stats.delivered, 27430);
  assert.equal(stats.balance, 14730);
  assert.equal(stats.contributions, 62);
  assert.equal(stats.moneyCount, 46);
  assert.equal(stats.kindCount, 16);
  assert.equal(stats.deliveryCount, 21);
  assert.equal(stats.donorCount, 47);
  assert.equal(stats.activeCampaigns, 4);
  assert.equal(stats.pendingCount, 5);
  assert.ok(Math.abs(stats.executionPct - 65.061669829222) < 0.01);
  const withPending = overallStats(seedDb, { includeUnverified: true });
  assert.equal(withPending.raised, 42160 + 1500);
  assert.equal(withPending.delivered, 27430 + 5400);
});

test('cada campaña tiene metas, aportes y entregas que cuadran', () => {
  const expected = {
    'manabi-agua': { raised: 10740, delivered: 7860, contributions: 17, deliveryCount: 6 },
    'esmeraldas-abrigo': { raised: 9235, delivered: 5630, contributions: 15, deliveryCount: 5 },
    'guayas-kits': { raised: 14560, delivered: 10220, contributions: 17, deliveryCount: 5 },
    'el-oro-salud': { raised: 7625, delivered: 3720, contributions: 13, deliveryCount: 5 }
  };
  for (const campaign of seedDb.campaigns) {
    const stats = campaignStats(seedDb, campaign.id);
    assert.equal(stats.raised, expected[campaign.id].raised, campaign.id + ' recaudado');
    assert.equal(stats.delivered, expected[campaign.id].delivered, campaign.id + ' entregado');
    assert.equal(stats.contributions, expected[campaign.id].contributions, campaign.id + ' aportes');
    assert.equal(stats.balance, stats.raised - stats.delivered, campaign.id + ' saldo');
    assert.ok(stats.goalPct > 0 && stats.goalPct < 100, campaign.id + ' avance de meta');
    assert.ok(stats.donorCount > 0, campaign.id + ' donantes');
  }
  assert.equal(getCampaign(seedDb.campaigns, 'manabi-agua').provincia, 'Manabí');
  assert.equal(getCampaign(seedDb.campaigns, 'no-existe'), null);
});

test('el inventario en especie se deriva de donaciones y entregas verificadas', () => {
  const manabi = inventoryForCampaign(seedDb, 'manabi-agua');
  const agua = manabi.find((item) => item.name === 'Agua (1 L)');
  assert.deepEqual({ received: agua.received, delivered: agua.delivered, available: agua.available, unit: agua.unit }, { received: 3600, delivered: 2400, available: 1200, unit: 'botellas' });
  assert.equal(agua.icon, 'droplet');
  assert.ok(manabi.every((item) => item.available >= 0 && item.received >= item.delivered));
  assert.equal(inventoryForCampaign(seedDb, 'manabi-agua').length, 4);
  assert.equal(inventoryForCampaign(seedDb, 'el-oro-salud').length, 4);
  assert.equal(manabi.find((item) => item.name === 'Kits de higiene').available, 70);
  assert.equal(manabi.find((item) => item.name === 'Kits de higiene').coverage, 310 / 380 * 100);
  const withPending = inventoryForCampaign(seedDb, 'manabi-agua', { includeUnverified: true });
  assert.equal(withPending.find((item) => item.name === 'Agua (1 L)').received, 3600);
});

test('la vitrina y el libro respetan el anonimato y el orden por fecha', () => {
  const wall = donorWall(seedDb);
  assert.equal(wall.length, 62);
  assert.equal(wall[0].date, '2026-12-23');
  assert.ok(wall.every((entry, index, list) => index === 0 || list[index - 1].date >= entry.date));
  const anonymous = wall.filter((entry) => entry.anonymous);
  assert.ok(anonymous.length >= 4);
  assert.ok(anonymous.every((entry) => entry.displayName === 'Una mano solidaria' && entry.initials === ''));
  assert.equal(donorDisplayName({ anonymous: true, donor: 'No debe salir' }), 'Una mano solidaria');
  assert.equal(donorDisplayName({ anonymous: false, donor: 'Ana' }), 'Ana');
  const publicMovements = movements(seedDb, { verifiedOnly: true });
  assert.equal(publicMovements.length, 83);
  const adminMovements = movements(seedDb, { verifiedOnly: false });
  assert.equal(adminMovements.length, 88);
  assert.ok(adminMovements.some((movement) => movement.verified === false));
  assert.ok(publicMovements.every((movement) => movement.verified));
  assert.ok(publicMovements.every((movement, index, list) => index === 0 || list[index - 1].date >= movement.date));
  assert.equal(pendingItems(seedDb).length, 5);
  assert.equal(pendingItems(seedDb)[0].record.id, 'dm-901');
  assert.ok(pendingItems(seedDb).some((item) => item.record.id === 'md-903'));
});

test('formatos locales y utilidades de presentación', () => {
  assert.equal(formatUSD(42160), '$42.160');
  assert.equal(formatUSD(123.45), '$123,45');
  assert.equal(formatNumber(1234), '1.234');
  assert.equal(summarizeItems([{ name: 'Agua (1 L)', qty: 800, unit: 'botellas' }, { name: 'Arroz', qty: 2, unit: 'kg' }, { name: 'Aceite', qty: 1, unit: 'litros' }], 2), '800 botellas · Agua (1 L)  /  2 kg · Arroz  /  +1 insumo');
  assert.equal(itemMeta('Kits de abrigo').tone, 'abrigo');
  assert.equal(itemMeta('Suero oral').tone, 'salud');
  assert.equal(itemMeta('Alimentos no perecibles').tone, 'alimento');
  assert.equal(isVerified({ verified: false }), false);
  assert.equal(isVerified({ verified: true }), true);
  assert.equal(donorWall(seedDb, { limit: 2 }).length, 2);
});

test('validación de registros: acepta los cuatro tipos válidos', () => {
  for (const record of [validMoney, validKind, validMoneyDelivery, validKindDelivery]) {
    const result = validateRecord(record, { today: TODAY });
    assert.deepEqual(result, { ok: true, errors: [] }, record.tipo + ': ' + result.errors.join('; '));
  }
});

test('validación de registros: rechaza estructura, montos, fechas y unidades inválidas', () => {
  const cases = [
    [{ ...validMoney, esquema: 'otro' }, /esquema/],
    [{ ...validMoney, campana: 'inexistente' }, /campana/],
    [{ ...validMoney, fecha: '2026-12-31' }, /fecha/],
    [{ ...validMoney, fecha: '2026-02-30' }, /fecha/],
    [{ ...validMoney, monto: 0 }, /monto/],
    [{ ...validMoney, monto: -5 }, /monto/],
    [{ ...validMoney, monto: 12.345 }, /monto/],
    [{ ...validMoney, metodo: 'cripto' }, /metodo/],
    [{ ...validMoney, anonimo: false, donante: '' }, /donante/],
    [{ ...validMoney, anonimo: true, donante: '' }, null],
    [{ ...validKind, items: [] }, /items/],
    [{ ...validKind, items: [{ nombre: 'Agua', cantidad: 0, unidad: 'botellas' }] }, /cantidad/],
    [{ ...validKind, items: [{ nombre: 'Agua', cantidad: 1, unidad: 'galones' }] }, /unidad/],
    [{ ...validKindDelivery, evidencia: '' }, /evidencia/],
    [{ ...validMoneyDelivery, descripcion: 'x' }, /descripcion/],
    [{ ...validMoneyDelivery, destino: '' }, /destino/]
  ];
  for (const [record, pattern] of cases) {
    const result = validateRecord(record, { today: TODAY });
    if (pattern === null) assert.equal(result.ok, true);
    else {
      assert.equal(result.ok, false, JSON.stringify(record));
      assert.ok(result.errors.some((error) => pattern.test(error)), 'Se esperaba ' + pattern + ' en ' + JSON.stringify(result.errors));
    }
  }
});

test('encodeIssueBody y parseIssueBody hacen ida y vuelta para cada tipo', () => {
  for (const record of [validMoney, validKind, validMoneyDelivery, validKindDelivery]) {
    const body = encodeIssueBody(record);
    assert.ok(body.includes('cuenta-clara:inicio'));
    assert.ok(body.includes('cuenta-clara:fin'));
    const parsed = parseIssueBody(body);
    assert.equal(parsed.ok, true, parsed.errors?.join('; '));
    assert.deepEqual(parsed.record, record);
  }
});

test('parseIssueBody detecta marcadores ausentes, JSON roto y datos inválidos', () => {
  assert.equal(parseIssueBody('texto sin marcadores').ok, false);
  assert.equal(parseIssueBody('<!-- cuenta-clara:inicio -->\n~~~json\n{no es json}\n~~~\n<!-- cuenta-clara:fin -->').ok, false);
  const invalid = { ...validMoney, campana: 'otra' };
  const response = parseIssueBody(encodeIssueBody(invalid));
  assert.equal(response.ok, false);
  assert.ok(response.errors.some((error) => /campana/.test(error)));
});

test('buildIssueDraft devuelve una URL de GitHub nueva solo con datos válidos', () => {
  const draft = buildIssueDraft(validKind);
  assert.equal(draft.ok, true);
  const url = new URL(draft.url);
  assert.equal(url.hostname, 'github.com');
  assert.ok(url.pathname.endsWith('/issues/new'));
  assert.ok(url.searchParams.get('title').startsWith('Registro · donacion_especie'));
  assert.ok(url.searchParams.get('body').includes('cuenta-clara:inicio'));
  const invalidDraft = buildIssueDraft({ ...validKind, items: [] });
  assert.equal(invalidDraft.ok, false);
  assert.equal(invalidDraft.url, '');
});

test('ledgerFromIssues solo publica registros válidos y normaliza la evidencia', () => {
  const issue = (number, record) => ({
    number, html_url: 'https://github.com/acme/cuenta-clara/issues/' + number, title: 'Registro · prueba',
    body: encodeIssueBody(record), labels: [{ name: 'verificado' }]
  });
  const invalid = { ...validMoney, monto: -1 };
  const issues = [
    issue(1, validMoney), issue(2, validKind), issue(3, validMoneyDelivery), issue(4, validKindDelivery),
    issue(5, invalid),
    { number: 6, html_url: 'x', body: encodeIssueBody(validMoney), pull_request: { url: 'x' } },
    { number: 7, html_url: 'x', body: 'Sugerencia de mejora: cambiar el color de un botón.' }
  ];
  const ledger = ledgerFromIssues(issues);
  assert.equal(ledger.moneyDonations.length, 1);
  assert.equal(ledger.inKindDonations.length, 1);
  assert.equal(ledger.moneyDeliveries.length, 1);
  assert.equal(ledger.inKindDeliveries.length, 1);
  assert.equal(ledger.invalidIssues.length, 2);
  const donation = ledger.moneyDonations[0];
  assert.equal(donation.id, 'gh-1');
  assert.equal(donation.amount, 25.5);
  assert.equal(donation.verified, true);
  assert.equal(donation.issueUrl, 'https://github.com/acme/cuenta-clara/issues/1');
  assert.equal(donation.evidence.url, donation.issueUrl);
  assert.equal(ledger.inKindDeliveries[0].items[0].unit, 'kits');
  assert.equal(ledger.moneyDeliveries[0].evidence.ref, 'FAC-001');
});

test('normalizeIssueRecord conserva el anonimato y la evidencia de GitHub', () => {
  const record = { ...validMoney, anonimo: true, donante: 'No mostrar', mensaje: 'Privado' };
  const issue = { number: 42, html_url: 'https://github.com/acme/cuenta-clara/issues/42' };
  const normalized = normalizeIssueRecord(record, issue);
  assert.equal(normalized.donor, 'Anónimo');
  assert.equal(normalized.anonymous, true);
  assert.equal(normalized.message, '');
  assert.equal(normalized.verified, true);
  assert.equal(normalized.issueNumber, 42);
});

test('loadVerifiedLedger pagina, usa ETag y devuelve la caché si falla la red', async () => {
  const storageMap = new Map();
  const storage = {
    getItem(key) { return storageMap.has(key) ? storageMap.get(key) : null; },
    setItem(key, value) { storageMap.set(key, value); }
  };
  const headings = new Headers({ etag: '"etag-1"', link: '<https://api.github.com/repos/acme/demo/issues?state=all&labels=verificado&per_page=100&page=2>; rel="next"' });
  const firstIssue = { number: 11, html_url: 'https://github.com/acme/demo/issues/11', body: encodeIssueBody(validMoney), labels: [{ name: 'verificado' }] };
  const secondIssue = { number: 12, html_url: 'https://github.com/acme/demo/issues/12', body: encodeIssueBody(validKind), labels: [{ name: 'verificado' }] };
  const calls = [];
  let mode = 'ok';
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url: String(url), headers: options.headers || {} });
    if (mode === 'fail') throw new Error('sin red');
    if (new URL(String(url)).searchParams.get('page') === '1') {
      if (options.headers && options.headers['If-None-Match'] === '"etag-1"') {
        return { status: 304, ok: false, headers: new Headers(), json: async () => ({}) };
      }
      return { status: 200, ok: true, headers: headings, json: async () => [firstIssue] };
    }
    return { status: 200, ok: true, headers: new Headers(), json: async () => [secondIssue] };
  };

  const first = await loadVerifiedLedger({ owner: 'acme', name: 'demo', label: 'verificado', fetchImpl, storage });
  assert.equal(calls.length, 2);
  assert.equal(first.moneyDonations.length, 1);
  assert.equal(first.inKindDonations.length, 1);
  assert.equal(first.issueCount, 2);
  assert.equal(first.etag, '"etag-1"');
  assert.ok(storageMap.size === 1);

  const cached = await loadVerifiedLedger({ owner: 'acme', name: 'demo', label: 'verificado', fetchImpl, storage });
  assert.equal(cached.notModified, true);
  assert.equal(calls.length, 3);
  assert.equal(calls[2].headers['If-None-Match'], '"etag-1"');
  assert.equal(cached.moneyDonations.length, 1);

  mode = 'fail';
  const stale = await loadVerifiedLedger({ owner: 'acme', name: 'demo', label: 'verificado', fetchImpl, storage });
  assert.equal(stale.stale, true);
  assert.match(stale.warning, /Sin conexión/);
  assert.equal(stale.inKindDonations.length, 1);
});

test('loadVerifiedLedger reporta errores si no existe caché', async () => {
  const storage = { getItem() { return null; }, setItem() {} };
  const fetchImpl = async () => ({ status: 403, ok: false, headers: new Headers(), json: async () => ({ message: 'rate limit' }) });
  await assert.rejects(
    () => loadVerifiedLedger({ owner: 'acme', name: 'demo', label: 'verificado', fetchImpl, storage }),
    /limitó temporalmente/
  );
});


/* ---------- v0.2: autenticación, roles, alcance y gestión ---------- */

class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(key) { return this.map.has(key) ? this.map.get(key) : null; }
  setItem(key, value) { this.map.set(key, String(value)); }
  removeItem(key) { this.map.delete(key); }
  clear() { this.map.clear(); }
}

function useMemoryStorage() {
  const memory = new MemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { value: memory, configurable: true });
  return memory;
}

test('auth v0.2: PBKDF2 con sal aleatoria y permisos finos', async () => {
  const first = await auth.hashPassword('ClaveSegura2026', '00112233445566778899aabbccddeeff', 1000);
  const again = await auth.hashPassword('ClaveSegura2026', '00112233445566778899aabbccddeeff', 1000);
  const other = await auth.hashPassword('ClaveSegura2026', 'ffeeddccbbaa99887766554433221100', 1000);
  assert.equal(first, again);
  assert.notEqual(first, other);
  assert.equal(first.length, 64);
  assert.match(auth.validatePassword('corta'), /8 caracteres/);
  assert.equal(auth.validatePassword('ClaveSegura2026'), '');

  const campaign = { id: 'c1', organizacionId: 'org-a', estado: 'activa' };
  const admin = { id: 'u-admin', role: 'admin', organizationId: null };
  const moderator = { id: 'u-mod', role: 'moderator', organizationId: null };
  const editor = { id: 'u-ed', role: 'editor', organizationId: 'org-a' };
  const otherEditor = { id: 'u-other', role: 'editor', organizationId: 'org-b' };
  const ownRecord = { id: 'r1', createdBy: 'u-mod', verified: false, reviewStatus: 'pendiente' };
  const editorRecord = { id: 'r2', createdBy: 'u-ed', verified: false, reviewStatus: 'pendiente' };

  assert.equal(auth.canCreateRecord(editor, campaign), true);
  assert.equal(auth.canCreateRecord(otherEditor, campaign), false);
  assert.equal(auth.canCreateRecord(admin, { ...campaign, estado: 'borrador' }), false);
  assert.equal(auth.canVerifyRecord(moderator, ownRecord, campaign), false);
  assert.equal(auth.canVerifyRecord(moderator, editorRecord, campaign), true);
  assert.equal(auth.canVerifyRecord(admin, { ...editorRecord, createdBy: 'u-admin' }, campaign), false);
  assert.equal(auth.canModerateCampaign(editor, campaign), false);
  assert.equal(auth.canEditRecord(editor, editorRecord, campaign), true);
  assert.equal(auth.canEditRecord(editor, { ...editorRecord, verified: true, reviewStatus: 'verificado' }, campaign), false);
  assert.equal(auth.canEditRecord(otherEditor, editorRecord, campaign), false);
  assert.equal(auth.canEditCampaign(moderator, campaign), true);
  assert.equal(auth.canDeleteCampaign(moderator, campaign), false);
  assert.equal(auth.canDeleteCampaign(editor, campaign), true);
  assert.equal(auth.canDeleteCampaign(otherEditor, campaign), false);
  assert.equal(auth.canDeleteCampaign(admin, campaign), true);
  assert.equal(auth.canEditCampaign({ id: 'u-mod', role: 'moderator', organizationId: 'org-a' }, campaign), true);

  const scoped = auth.scopeStateForUser({
    campaigns: [campaign, { id: 'c2', organizacionId: 'org-b', estado: 'activa' }],
    organizations: [{ id: 'org-a' }, { id: 'org-b' }],
    moneyDonations: [{ id: 'd1', campaignId: 'c1' }, { id: 'd2', campaignId: 'c2' }],
    inKindDonations: [], moneyDeliveries: [], inKindDeliveries: []
  }, editor);
  assert.equal(scoped.campaigns.length, 1);
  assert.equal(scoped.organizations.length, 1);
  assert.equal(scoped.moneyDonations.length, 1);
  assert.equal(scoped.moneyDonations[0].id, 'd1');
  assert.equal(auth.scopeStateForUser({ campaigns: [campaign], organizations: [], moneyDonations: [], inKindDonations: [], moneyDeliveries: [], inKindDeliveries: [] }, admin).campaigns.length, 1);
});

test('auth v0.2: login, sesión, alta y cambio de rol con protecciones', async () => {
  useMemoryStorage();
  await auth.resetAuthDemo();
  await auth.initAuth();
  assert.equal(auth.getCurrentUser(), null);
  await assert.rejects(() => auth.login('admin@cuentaclara.ec', 'incorrecta'), /Correo o contraseña incorrectos/);
  const admin = await auth.login('admin@cuentaclara.ec', 'AdminDemo2026!');
  assert.equal(admin.role, 'admin');
  assert.equal(auth.listUsers().length, 4);
  assert.equal(JSON.stringify(auth.listUsers()).includes('passwordHash'), false);

  const created = await auth.createUser({ name: 'Nueva Editora', email: 'nueva@cuentaclara.ec', password: 'NuevaClave2026', role: 'editor', organizationId: 'raiz-costera' });
  assert.equal(created.role, 'editor');
  await assert.rejects(() => auth.createUser({ name: 'Duplicada', email: 'nueva@cuentaclara.ec', password: 'NuevaClave2026', role: 'editor', organizationId: 'raiz-costera' }), /Ya existe/);
  await assert.rejects(() => auth.createUser({ name: 'Malo', email: 'mal@cuentaclara.ec', password: 'corta', role: 'editor', organizationId: 'raiz-costera' }), /8 caracteres/);
  await assert.rejects(() => auth.updateUser(created.id, { role: 'editor', organizationId: '' }), /organización/);
  await assert.rejects(() => auth.updateUser('usr-admin', { role: 'editor', organizationId: 'raiz-costera' }), /No puedes quitarte/);

  await auth.updateUser(created.id, { role: 'moderator', organizationId: null });
  auth.logout();
  assert.equal(auth.getCurrentUser(), null);
  const mod = await auth.login('nueva@cuentaclara.ec', 'NuevaClave2026');
  assert.equal(mod.role, 'moderator');
  assert.equal(mod.organizationId, null);
  await auth.updateUser(created.id, { active: false }).catch((error) => { assert.match(error.message, /Solo la administración/); });
  await auth.updateUser('usr-editor', { active: false }).catch((error) => { assert.match(error.message, /Solo la administración/); });
  await auth.resetAuthDemo();
  assert.equal(auth.getCurrentUser(), null);
  delete globalThis.localStorage;
});

test('store v0.2: editor registra, moderador decide, auditoría y campañas editables', async () => {
  useMemoryStorage();
  await auth.initAuth();
  await auth.login('editora@cuentaclara.ec', 'EditorDemo2026!');
  await store.initStore();
  assert.equal(store.getState().campaigns.length, 4);

  await assert.rejects(async () => store.addMoneyDonation({ campaignId: 'esmeraldas-abrigo', anonymous: false, donor: 'No permitido', amount: 10, method: 'Transferencia', message: '' }), /permiso/);
  const donation = store.addMoneyDonation({ campaignId: 'manabi-agua', anonymous: false, donor: 'Prueba unitaria', amount: 50, method: 'Transferencia', message: 'Aporte de prueba.' });
  assert.equal(donation.reviewStatus, 'pendiente');
  assert.equal(donation.createdBy, 'usr-editor');
  assert.equal(donation.audit.at(-1).action, 'created');
  assert.equal(store.getState().moneyDonations.filter((record) => record.id === donation.id).length, 1);
  await assert.rejects(async () => store.moderateRecord('moneyDonations', donation.id, 'verify'), /no permite moderar/);
  const edited = store.updateRecord('moneyDonations', donation.id, { campaignId: 'manabi-agua', anonymous: false, donor: 'Prueba unitaria', amount: 75, method: 'Transferencia', message: 'Aporte corregido.', date: donation.date });
  assert.equal(edited.amount, 75);
  assert.equal(edited.audit.at(-1).action, 'edited');
  await assert.rejects(async () => store.saveOrganization({ nombre: 'No permitida', initials: 'NP' }), /Solo la administración/);

  const draft = store.saveCampaign({ titulo: 'Campaña de prueba unitaria', provincia: 'Manabí', zona: 'Zona de prueba', organizacionId: 'esmeraldas-abrigo', categoria: 'Alimentos', tema: 'hoja', estado: 'borrador', metaUsd: 1000, inicio: '2026-12-27', resumen: 'Una campaña creada para probar el store v0.2.', historia: 'Historia de prueba.', prioridades: 'Alimentos', contexto: 'Prueba', centros: 'Centro de prueba | Diario | Alimentos' }, {});
  assert.equal(draft.estado, 'borrador');
  assert.equal(draft.organizacionId, 'raiz-costera');
  await assert.rejects(async () => store.addMoneyDonation({ campaignId: draft.id, anonymous: true, amount: 10, method: 'Transferencia', message: '', date: '2026-12-27' }), /permiso|no existe|no permite/);
  const published = store.saveCampaign({ titulo: draft.titulo, provincia: draft.provincia, zona: draft.zona, categoria: draft.categoria, tema: draft.tema, estado: 'activa', metaUsd: 1000, inicio: draft.inicio, resumen: draft.resumen, historia: draft.historia, prioridades: 'Alimentos', contexto: 'Prueba', centros: 'Centro de prueba | Diario | Alimentos' }, { id: draft.id });
  assert.equal(published.estado, 'activa');
  const inDraft = store.addMoneyDonation({ campaignId: draft.id, anonymous: true, amount: 10, method: 'Transferencia', message: '', date: '2026-12-27' });
  assert.equal(inDraft.reviewStatus, 'pendiente');
  assert.throws(() => store.deleteCampaign(draft.id), /movimientos/);

  auth.logout();
  await auth.login('moderador@cuentaclara.ec', 'ModeradorDemo2026!');
  const verified = store.moderateRecord('moneyDonations', donation.id, 'verify');
  assert.equal(verified.verified, true);
  assert.equal(verified.verifiedBy, 'usr-moderator');
  assert.equal(verified.audit.at(-1).action, 'verified');
  assert.ok(store.getState().moneyDonations.find((record) => record.id === donation.id));
  const rejected = store.moderateRecord('moneyDonations', donation.id, 'reject', 'Motivo de prueba suficientemente largo.');
  assert.equal(rejected.verified, false);
  assert.equal(rejected.reviewStatus, 'rechazado');
  assert.equal(rejected.audit.at(-1).action, 'verification_withdrawn');

  auth.logout();
  await auth.login('editora@cuentaclara.ec', 'EditorDemo2026!');
  assert.throws(() => store.exportBackup(), /Solo la administración/);
  const inKind = store.addInKindDonation({ campaignId: 'manabi-agua', anonymous: true, items: [{ name: 'Kits de higiene', qty: 5, unit: 'kits' }], date: '2026-12-27' });
  assert.equal(inKind.reviewStatus, 'pendiente');
  assert.throws(() => store.addInKindDelivery({ campaignId: 'manabi-agua', title: 'Salida excesiva de prueba', destination: 'Portoviejo', evidenceText: 'Acta de prueba E2E.', reference: 'TEST-STOCK', items: [{ name: 'Kits de higiene', qty: 9999, unit: 'kits' }], date: '2026-12-27' }), /No hay inventario suficiente/);
  assert.throws(() => store.addMoneyDelivery({ campaignId: 'manabi-agua', title: 'Entrega excesiva de prueba', destination: 'Portoviejo', description: 'Compra de prueba que supera el saldo.', amount: 999999, evidenceText: 'Evidencia de prueba.', reference: 'TEST-FONDOS', date: '2026-12-27' }), /saldo disponible/);
  const out = store.addInKindDelivery({ campaignId: 'manabi-agua', title: 'Salida de prueba unitaria', destination: 'Portoviejo', evidenceText: 'Acta de prueba suficientemente descriptiva.', reference: 'TEST-OUT', items: [{ name: 'Kits de higiene', qty: 2, unit: 'kits' }], date: '2026-12-27' });
  const moneyOut = store.addMoneyDelivery({ campaignId: 'manabi-agua', title: 'Gasto de prueba unitaria', destination: 'Portoviejo', description: 'Gasto pequeño de prueba con evidencia declarada.', amount: 10, evidenceText: 'Factura de prueba unitaria.', reference: 'TEST-GASTO', date: '2026-12-27' });
  assert.equal(moneyOut.reviewStatus, 'pendiente');

  auth.logout();
  await auth.login('moderador@cuentaclara.ec', 'ModeradorDemo2026!');
  store.moderateRecord('inKindDonations', inKind.id, 'verify');
  store.moderateRecord('inKindDeliveries', out.id, 'verify');
  store.moderateRecord('moneyDeliveries', moneyOut.id, 'verify');
  const inventory = inventoryForCampaign(store.getState(), 'manabi-agua');
  assert.equal(inventory.find((item) => item.name === 'Kits de higiene').available, 73);

  auth.logout();
  await auth.login('admin@cuentaclara.ec', 'AdminDemo2026!');
  const own = store.addMoneyDonation({ campaignId: 'manabi-agua', anonymous: true, amount: 10, method: 'Transferencia', message: '', date: '2026-12-27' });
  assert.throws(() => store.moderateRecord('moneyDonations', own.id, 'verify'), /mismo creaste/);
  assert.match(store.exportBackup(), /"version": 3/);

  await auth.resetAuthDemo();
  await store.resetDemo();
  delete globalThis.localStorage;
});


/* ---------- v0.3: WhatsApp, acta PDF y cola offline ---------- */

test('whatsapp v0.3: canal por campaña, enlace wa.me y validación', () => {
  const campaign = seedDb.campaigns.find((entry) => entry.id === 'manabi-agua');
  assert.ok(campaign.whatsapp);
  assert.equal(campaign.whatsapp.numero, '593000000000');
  assert.equal(whatsapp.isExampleWhatsappChannel(campaign), true);
  assert.equal(whatsapp.formatWhatsappNumber('593987654321'), '+593 98 765 4321');
  assert.equal(whatsapp.normalizeWhatsappNumber('+593 (98) 765-4321'), '593987654321');
  const url = whatsapp.buildWhatsappUrl({ ...campaign, whatsapp: { numero: '593 98 765 4321', contacto: 'Equipo de ayuda', mensaje: 'Hola mundo & paz' } });
  assert.equal(url, 'https://wa.me/593987654321?text=Hola%20mundo%20%26%20paz');
  // Sin mensaje propio se usa el mensaje de cortesía con el título de la campaña.
  const generated = whatsapp.buildWhatsappUrl({ titulo: 'Agua limpia para Manabí', estado: 'activa', whatsapp: { numero: '593987654321', contacto: 'Equipo', mensaje: '' } });
  assert.match(generated, /^https:\/\/wa\.me\/593987654321\?text=/);
  assert.match(decodeURIComponent(generated.split('?text=')[1]), /Agua limpia para Manabí/);
  // Una campaña pausada o sin canal no publica el botón.
  assert.equal(whatsapp.buildWhatsappUrl({ ...campaign, estado: 'pausada' }), null);
  assert.equal(whatsapp.buildWhatsappUrl({ titulo: 'Sin canal', estado: 'activa' }), null);
  assert.equal(whatsapp.buildWhatsappUrl({ titulo: 'Número inválido', estado: 'activa', whatsapp: { numero: '123', contacto: 'Equipo' } }), null);
  // Normalización y errores legibles.
  const normalized = whatsapp.normalizeWhatsappChannel({ numero: '+593 98 765 4321', contacto: '  Equipo   de ayuda ', mensaje: '   ' }, { campaign: { titulo: 'Campaña de prueba' } });
  assert.equal(normalized.numero, '593987654321');
  assert.equal(normalized.contacto, 'Equipo de ayuda');
  assert.match(normalized.mensaje, /Campaña de prueba/);
  assert.equal(whatsapp.normalizeWhatsappChannel({ numero: '', contacto: '', mensaje: '' }), null);
  // Vaciar solo el número oculta el botón aunque el formulario conserve contacto y mensaje.
  assert.equal(whatsapp.normalizeWhatsappChannel({ numero: '', contacto: 'Equipo', mensaje: 'Mensaje' }), null);
  assert.equal(whatsapp.formatWhatsappNumber('15551234567'), '+15551234567');
  assert.throws(() => whatsapp.normalizeWhatsappChannel({ numero: '123', contacto: 'Equipo' }), /8 y 15 dígitos/);
  assert.throws(() => whatsapp.normalizeWhatsappChannel({ numero: '05931234567', contacto: 'Equipo' }), /empezar por 0/);
  assert.throws(() => whatsapp.normalizeWhatsappChannel({ numero: '593987654321', contacto: 'X' }), /nombre de la persona/);
  assert.throws(() => whatsapp.normalizeWhatsappChannel({ numero: '593987654321', contacto: 'Equipo', mensaje: 'x'.repeat(301) }), /300 caracteres/);
  for (const seedCampaign of seedDb.campaigns) assert.equal(whatsapp.isExampleWhatsappChannel(seedCampaign), true);
  assert.equal(whatsapp.isExampleWhatsappChannel({ whatsapp: { numero: '593987654321', contacto: 'Equipo real' } }), false);
});

test('acta v0.3: folio determinista, datos, anonimato e insignias', () => {
  const campaign = seedDb.campaigns.find((entry) => entry.id === 'manabi-agua');
  const organization = seedDb.organizations.find((entry) => entry.id === 'raiz-costera');
  const record = {
    id: 'dm-acta-001', campaignId: 'manabi-agua', anonymous: false, donor: 'Vecinos de Manta', amount: 125,
    method: 'Transferencia', date: '2026-12-28', message: 'Con cariño para las familias.', reference: 'TRF-001',
    evidence: { ref: 'TRF-001', tipo: 'Comprobante de transferencia', resumen: 'Transferencia conciliada por tesorería.' },
    reviewStatus: 'pendiente', verified: false, createdAt: '2026-12-28T10:00:00-05:00'
  };
  const folio = acta.getActaFolio(record);
  assert.match(folio, /^ACTA-CC-20261228-[0-9A-F]{6}$/);
  assert.equal(acta.getActaFolio({ ...record, verified: true, reviewStatus: 'verificado', amount: 999 }), folio);
  assert.equal(acta.getActaFolio({ ...record, date: '2026-12-20', campaignId: 'otra-campana' }), folio);
  assert.notEqual(acta.getActaFolio({ ...record, id: 'dm-acta-002' }), folio);
  const now = new Date('2026-12-28T12:00:00');
  const model = acta.buildActaModel({ record, collection: 'moneyDonations', campaign, organization, now });
  assert.equal(model.folio, folio);
  assert.equal(model.isMoney, true);
  assert.equal(model.typeLabel, 'Donación monetaria');
  assert.equal(model.donorName, 'Vecinos de Manta');
  assert.equal(model.statusLabel, 'En verificación');
  assert.equal(model.amountLabel, '$125');
  assert.equal(model.method, 'Transferencia');
  assert.equal(model.organizationName, 'Red Raíz Costera');
  assert.equal(model.campaignTitle, 'Agua limpia para Manabí');
  assert.equal(model.reference, 'TRF-001');
  assert.equal(model.message, 'Con cariño para las familias.');
  assert.deepEqual(model.badges.map((badge) => badge.label), ['Corazón solidario', 'Grano de arena', 'Guardián del agua']);
  assert.match(model.publicUrl, /campana\.html\?id=manabi-agua$/);
  assert.match(model.publicUrl, /^https:\/\/nelsonojeda78\.github\.io\/cuenta-clara\//);
  assert.match(model.disclaimer, /No constituye comprobante tributario/);
  assert.equal(model.issuedOnLabel, '28 de diciembre de 2026');

  const verified = acta.buildActaModel({ record: { ...record, verified: true, reviewStatus: 'verificado' }, collection: 'moneyDonations', campaign, organization, now });
  assert.equal(verified.statusLabel, 'Verificada y publicada');
  assert.equal(verified.statusShort, 'VERIFICADA');

  const anonymous = acta.buildActaModel({ record: { ...record, anonymous: true, donor: 'Nombre Secreto', message: 'Mensaje privado' }, collection: 'moneyDonations', campaign, organization, now });
  assert.equal(anonymous.donorName, 'Una mano solidaria');
  assert.equal(anonymous.message, '');
  assert.equal(JSON.stringify(anonymous).includes('Nombre Secreto'), false);
  assert.equal(JSON.stringify(anonymous).includes('Mensaje privado'), false);

  const inKindCampaign = seedDb.campaigns.find((entry) => entry.id === 'guayas-kits');
  const inKind = acta.buildActaModel({
    record: { ...record, id: 'de-acta-001', campaignId: 'guayas-kits', items: [{ name: 'Leche en polvo', qty: 12, unit: 'unidades' }, { name: 'Pañales', qty: 3, unit: 'paquetes' }] },
    collection: 'inKindDonations', campaign: inKindCampaign, organization, now
  });
  assert.equal(inKind.isMoney, false);
  assert.equal(inKind.typeLabel, 'Donación en especie');
  assert.equal(inKind.items.length, 2);
  assert.equal(inKind.items[0].name, 'Leche en polvo');
  assert.deepEqual(inKind.badges.map((badge) => badge.label), ['Corazón solidario', 'Grano de arena', 'Gesto que abriga']);
  assert.deepEqual(acta.getRecognitions(record, { tema: 'salud' }).map((badge) => badge.label), ['Corazón solidario', 'Grano de arena', 'Manos que cuidan']);
  assert.throws(() => acta.buildActaModel({ record, collection: 'moneyDeliveries', campaign, organization }), /solo se genera para donaciones/);
  assert.throws(() => acta.buildActaModel({ record: { ...record, campaignId: 'no-existe' }, collection: 'moneyDonations', campaign: null }), /campaña de la donación ya no está disponible/);
});

test('store v0.3: WhatsApp solo lo configura administración o moderación', async () => {
  useMemoryStorage();
  await auth.initAuth();
  await auth.login('admin@cuentaclara.ec', 'AdminDemo2026!');
  await store.initStore();
  const base = seedDb.campaigns.find((entry) => entry.id === 'manabi-agua');
  const payload = {
    titulo: base.titulo, provincia: base.provincia, zona: base.zona, organizacionId: base.organizacionId,
    categoria: base.categoria, contexto: base.contexto, tema: base.tema, resumen: base.resumen, historia: base.historia,
    metaUsd: base.metaUsd, inicio: base.inicio, estado: base.estado, prioridades: base.prioridades, centros: base.centros
  };
  let saved = store.saveCampaign({ ...payload, whatsapp: { numero: '+593 98 765 4321', contacto: 'Equipo territorial', mensaje: '' } }, { id: 'manabi-agua' });
  assert.equal(saved.whatsapp.numero, '593987654321');
  assert.equal(saved.whatsapp.contacto, 'Equipo territorial');
  assert.match(saved.whatsapp.mensaje, /Agua limpia para Manabí/);
  assert.throws(() => store.saveCampaign({ ...payload, whatsapp: { numero: '123', contacto: 'Equipo' } }, { id: 'manabi-agua' }), /8 y 15 dígitos/);

  // La moderación del ámbito también puede configurar el canal.
  auth.logout();
  await auth.login('moderador@cuentaclara.ec', 'ModeradorDemo2026!');
  saved = store.saveCampaign({ ...payload, whatsapp: { numero: '+593 99 111 2222', contacto: 'Moderación territorial', mensaje: 'Hola desde moderación.' } }, { id: 'manabi-agua' });
  assert.equal(saved.whatsapp.numero, '593991112222');
  assert.equal(saved.whatsapp.contacto, 'Moderación territorial');
  assert.equal(saved.whatsapp.mensaje, 'Hola desde moderación.');

  auth.logout();
  await auth.login('editora@cuentaclara.ec', 'EditorDemo2026!');
  // Un editor/a puede editar la campaña, pero no puede cambiar ni borrar el canal.
  saved = store.saveCampaign({ ...payload, whatsapp: { numero: '593111111111', contacto: 'Canal no permitido', mensaje: 'No permitido' } }, { id: 'manabi-agua' });
  assert.equal(saved.whatsapp.numero, '593991112222');
  assert.equal(saved.whatsapp.contacto, 'Moderación territorial');
  saved = store.saveCampaign(payload, { id: 'manabi-agua' });
  assert.equal(saved.whatsapp.numero, '593991112222');
  const byEditor = store.saveCampaign({ ...payload, titulo: 'Campaña creada por editora', whatsapp: { numero: '593111111111', contacto: 'No permitido' } }, {});
  assert.equal(byEditor.whatsapp, null);
  assert.equal(store.getState().campaigns.find((entry) => entry.id === 'manabi-agua').whatsapp.contacto, 'Moderación territorial');

  await auth.resetAuthDemo();
  await store.resetDemo();
  delete globalThis.localStorage;
});

test('offline v0.3: la cola conserva cambios sin conexión y los envía al volver', async () => {
  const navDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  offline.clearOutbox();
  const applied = [];
  offline.setSyncAdapter(async (operation) => { applied.push({ id: operation.id, type: operation.type, attempt: operation.attempts }); return { ok: true }; });
  const sanitized = offline.sanitizeOfflineDonationPayload({ campaignId: 'manabi-agua', anonymous: true, donor: 'Nombre Privado', message: 'Mensaje privado', amount: 10 });
  assert.equal(sanitized.donor, '');
  assert.equal(sanitized.message, '');
  assert.equal(JSON.stringify(sanitized).includes('Nombre Privado'), false);
  assert.equal(JSON.stringify(sanitized).includes('Mensaje privado'), false);
  const publicPayload = offline.sanitizeOfflineDonationPayload({ anonymous: false, donor: 'Colectivo público', message: 'Sumamos.', amount: 20 });
  assert.equal(publicPayload.donor, 'Colectivo público');
  assert.equal(publicPayload.message, 'Sumamos.');
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });
  const operation = offline.enqueueMutation({ type: 'donation.create', collection: 'moneyDonations', recordId: 'dm-offline-001', payload: { amount: 35 }, actorId: 'usr-admin' });
  await new Promise((resolve) => setTimeout(resolve, 250));
  assert.equal(offline.isOnline(), false);
  assert.equal(offline.getOutbox().length, 1);
  assert.equal(offline.getSyncState().pending, 1);
  assert.equal(applied.length, 0);

  Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
  const result = await offline.flushOutbox();
  assert.equal(result.synced, 1);
  assert.equal(result.pending, 0);
  assert.equal(offline.getOutbox().length, 0);
  assert.deepEqual(applied, [{ id: operation.id, type: 'donation.create', attempt: 1 }]);
  assert.equal(offline.getSyncState().lastError, null);
  assert.equal(offline.getSyncState().flash, 'synced');

  // Una operación encolada mientras se envía otra no debe quedar huérfana.
  const concurrentApplied = [];
  offline.setSyncAdapter(async (operation) => {
    concurrentApplied.push(operation.recordId);
    await new Promise((resolve) => setTimeout(resolve, 70));
    return { ok: true };
  });
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
  offline.enqueueMutation({ type: 'donation.create', collection: 'moneyDonations', recordId: 'dm-race-1', payload: {} });
  await new Promise((resolve) => setTimeout(resolve, 15));
  offline.enqueueMutation({ type: 'donation.create', collection: 'moneyDonations', recordId: 'dm-race-2', payload: {} });
  const raceResult = await offline.flushOutbox();
  assert.equal(raceResult.pending, 0);
  assert.equal(raceResult.synced, 2);
  assert.deepEqual(concurrentApplied, ['dm-race-1', 'dm-race-2']);
  assert.equal(offline.getOutbox().length, 0);

  // Un adaptador que falla conserva la operación y registra el error.
  offline.setSyncAdapter(async () => { throw new Error('Sin respuesta del servidor'); });
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });
  offline.enqueueMutation({ type: 'delivery.create', collection: 'moneyDeliveries', recordId: 'md-offline-001', payload: {} });
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
  const failed = await offline.flushOutbox();
  assert.equal(failed.synced, 0);
  assert.equal(failed.pending, 1);
  assert.match(failed.error, /Sin respuesta/);
  assert.equal(offline.getOutbox()[0].status, 'error');
  assert.equal(offline.getOutbox()[0].attempts, 1);

  offline.clearOutbox();
  offline.setSyncAdapter(null);
  if (navDescriptor) Object.defineProperty(globalThis, 'navigator', navDescriptor); else delete globalThis.navigator;
});


test('PWA v0.3: manifiesto, iconos y precaché coherentes con los archivos publicados', async () => {
  const root = path.resolve(import.meta.dirname, '..');
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.name, 'Cuenta Clara · Transparencia solidaria');
  assert.equal(manifest.start_url, './index.html');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.theme_color, '#052f2b');
  assert.ok(manifest.icons.some((icon) => icon.sizes === '192x192'));
  assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'any'));
  assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable'));
  for (const icon of manifest.icons) {
    const info = await fs.stat(path.join(root, icon.src));
    assert.ok(info.size > 500, 'El icono ' + icon.src + ' debe existir.');
  }
  const sw = await fs.readFile(path.join(root, 'sw.js'), 'utf8');
  assert.ok(sw.includes("const VERSION = 'cuenta-clara-v0.3.1'"));
  assert.ok(sw.includes('assets/vendor/jspdf.umd.min.js'));
  assert.ok(sw.includes('assets/js/acta.js'));
  assert.ok(sw.includes('assets/js/offline.js'));
  assert.equal(sw.includes('jspdf.es.min.js'), false);
  assert.ok(sw.includes('function isStaticAsset'));
  assert.ok(sw.includes('function isAppPage'));
  assert.ok(sw.includes('PRIVATE_PATH'));
  assert.ok(sw.includes('throw error'));
  // Todos los scripts y hojas de estilo de la aplicación deben estar precacheados.
  const precache = [...sw.matchAll(/^\s*'([^']+)',$/gm)].map((match) => match[1]);
  assert.ok(precache.length >= 30);
  for (const entry of precache) {
    const info = await fs.stat(path.join(root, entry));
    assert.ok(info.size > 0, 'El recurso precacheado ' + entry + ' debe existir.');
  }
  for (const asset of ['styles.css', 'admin.css', 'access.css', 'mobile.css']) assert.ok(precache.includes('assets/css/' + asset));
  for (const script of ['access', 'acta', 'auth', 'campaign', 'config', 'data', 'github', 'home', 'layout', 'offline', 'panel', 'seed', 'store', 'transparency', 'ui', 'whatsapp']) {
    assert.ok(precache.includes('assets/js/' + script + '.js'), 'Falta ' + script + '.js en el precaché.');
  }
  for (const page of ['index.html', 'transparencia.html', 'campana.html', 'acceso.html', 'panel.html']) {
    assert.ok(precache.includes(page), 'Falta ' + page + ' en el precaché.');
    const html = await fs.readFile(path.join(root, page), 'utf8');
    assert.ok(html.includes('rel="manifest"') && html.includes('manifest.webmanifest'));
    assert.ok(html.includes('apple-touch-icon'));
    assert.ok(html.includes('assets/css/mobile.css'), 'Debe cargar la capa móvil.');
  }
  assert.match(await fs.readFile(path.join(root, 'assets/js/offline.js'), 'utf8'), /export const SW_CACHE_VERSION = 'cuenta-clara-v0\.3\.1'/);
  assert.match(await fs.readFile(path.join(root, 'assets/js/layout.js'), 'utf8'), /initOffline\(\)/);
  assert.match(await fs.readFile(path.join(root, 'assets/js/panel.js'), 'utf8'), /initOffline\(\)/);
});


test('offline v0.3: un fallo con red programa reintento automático con espera creciente', async () => {
  const navDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  offline.clearOutbox();
  let attempts = 0;
  offline.setSyncAdapter(async () => {
    attempts += 1;
    throw new Error('Fallo temporal del servidor');
  });
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
  Object.defineProperty(globalThis, 'window', {
    value: { setTimeout: globalThis.setTimeout.bind(globalThis), clearTimeout: globalThis.clearTimeout.bind(globalThis) },
    configurable: true
  });
  offline.enqueueMutation({ type: 'donation.create', collection: 'moneyDonations', recordId: 'dm-retry-001', payload: {} });
  await new Promise((resolve) => setTimeout(resolve, 80));
  const state = offline.getSyncState();
  assert.equal(attempts, 1);
  assert.equal(state.pending, 1);
  assert.match(state.lastError, /Fallo temporal/);
  assert.ok(state.nextRetryAt, 'Debe programar el siguiente intento.');
  const wait = new Date(state.nextRetryAt).getTime() - Date.now();
  assert.ok(wait > 3000 && wait <= 5000, 'El primer reintento debe esperar unos 5 s.');
  assert.equal(offline.getOutbox()[0].attempts, 1);
  offline.clearOutbox();
  offline.setSyncAdapter(null);
  if (windowDescriptor) Object.defineProperty(globalThis, 'window', windowDescriptor); else delete globalThis.window;
  if (navDescriptor) Object.defineProperty(globalThis, 'navigator', navDescriptor); else delete globalThis.navigator;
});
