import test from 'node:test';
import assert from 'node:assert/strict';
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
  assert.equal(auth.canEditCampaign(moderator, campaign), false);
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
  assert.match(store.exportBackup(), /"version": 2/);

  await auth.resetAuthDemo();
  await store.resetDemo();
  delete globalThis.localStorage;
});
