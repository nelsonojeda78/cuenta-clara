#!/usr/bin/env node
/**
 * Prueba de humo E2E de Cuenta Clara v0.2.
 * Uso: node scripts/verificar-navegador.mjs
 * Requiere: pnpm install (playwright-core + axe-core) y Edge/Chrome instalado.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createStaticServer } from './serve.mjs';

if (!process.env.TEMP) {
  const tmp = path.resolve('.playwright', 'tmp');
  mkdirSync(tmp, { recursive: true });
  process.env.TEMP = tmp;
  process.env.TMP = tmp;
}

const { chromium } = await import('playwright-core');
const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');

function findBrowser() {
  if (process.env.BROWSER_PATH) return process.env.BROWSER_PATH;
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
  ];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error('No se encontró Edge/Chrome. Define BROWSER_PATH con la ruta a un navegador Chromium.');
  return found;
}

const server = createStaticServer();
await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});
const base = 'http://127.0.0.1:' + server.address().port;
let browser;
const pageErrors = [];
function watch(page, label) {
  page.on('pageerror', (error) => pageErrors.push('[' + label + '] ' + error.message));
  page.on('console', (message) => { if (message.type() === 'error') pageErrors.push('[' + label + '] consola: ' + message.text()); });
}
function isPanelUrl(url) { return new URL(url).pathname.endsWith('/panel.html'); }
function isAccessUrl(url) { return new URL(url).pathname.endsWith('/acceso.html'); }

async function waitForPanel(page) {
  await page.waitForURL((url) => isPanelUrl(url), { timeout: 15000 });
  await page.locator('#admin-top-title').waitFor();
  await page.waitForTimeout(350);
}
async function loginDemo(page, index) {
  await page.locator('.demo-account').nth(index).waitFor();
  await page.locator('.demo-account').nth(index).click();
  await waitForPanel(page);
}
async function loginCredentials(page, email, password) {
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);
  await page.locator('#login-submit').click();
  await waitForPanel(page);
}
async function logoutPanel(page) {
  await page.locator('.admin-logout').click();
  await page.waitForURL((url) => isAccessUrl(url), { timeout: 10000 });
  await page.locator('.demo-account').first().waitFor();
}
async function gotoHash(page, hash, selector = null) {
  await page.evaluate((value) => { location.hash = value; }, hash);
  if (selector) await page.locator(selector).first().waitFor({ timeout: 10000 });
  else await page.waitForTimeout(300);
}
async function assertAxe(page, label) {
  await page.addScriptTag({ path: axePath });
  const violations = await page.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.length, targets: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')) })));
  assert.equal(violations.length, 0, label + ': ' + JSON.stringify(violations));
}

try {
  browser = await chromium.launch({ executablePath: findBrowser(), headless: true, args: ['--disable-gpu', '--hide-scrollbars', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'es-EC', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage(); watch(page, 'público');
  const publicPage = await context.newPage(); watch(publicPage, 'portal');
  const campaignPage = await context.newPage(); watch(campaignPage, 'campaña');
  const panel = await context.newPage(); watch(panel, 'panel');

  console.log('1. Portada y filtros públicos');
  await page.goto(base + '/index.html', { waitUntil: 'networkidle' });
  assert.equal(await page.locator('.campaign-card').count(), 4);
  assert.equal((await page.locator('.stats-card [data-stat="raised"]').innerText()).trim(), '$42.160');
  assert.equal(await page.locator('.proof-card').count(), 6);
  await page.locator('#campaign-filter button[data-province="Manabí"]').click();
  assert.equal(await page.locator('.campaign-card').count(), 1);
  await page.locator('#campaign-filter button[data-province="Todas"]').click();
  await page.locator('[data-demo-more]').click();
  await page.locator('dialog[open]').waitFor();
  assert.match(await page.locator('dialog[open] #dialog-title').innerText(), /prototipo/i);
  await page.locator('dialog[open] [data-dialog-close]').last().click();
  await page.locator('dialog[open]').waitFor({ state: 'detached' });

  console.log('2. Libro abierto, filtros y descarga CSV');
  await page.goto(base + '/transparencia.html', { waitUntil: 'networkidle' });
  assert.equal(await page.locator('#ledger-body tr').count(), 10);
  assert.match(await page.locator('#ledger-count').innerText(), /Mostrando 10 de 83/);
  await page.locator('#ledger-kind button[data-kind="out"]').click();
  await page.locator('#ledger-campaign').selectOption('manabi-agua');
  assert.equal(await page.locator('#ledger-count').innerText(), 'Mostrando 6 de 6 movimientos verificados.');
  await page.locator('#ledger-search').fill('tanques');
  await page.waitForFunction(() => document.querySelectorAll('#ledger-body tr').length === 1);
  await page.locator('#ledger-body button[data-movement-id]').first().click();
  await page.locator('dialog[open]').waitFor();
  assert.equal(await page.locator('dialog[open] #dialog-title').innerText(), 'Detalle del movimiento');
  assert.match(await page.locator('dialog[open] .dialog-body').innerText(), /Instalación de 6 tanques comunitarios/);
  await page.locator('dialog[open] [data-dialog-close]').last().click();
  const [csvDownload] = await Promise.all([page.waitForEvent('download'), page.locator('#btn-download-csv').click()]);
  assert.ok(csvDownload.suggestedFilename().startsWith('cuenta-clara-libro-'));
  const csv = await fs.readFile(await csvDownload.path(), 'utf8');
  assert.ok(csv.startsWith(String.fromCharCode(0xFEFF) + '"fecha","direccion","tipo"'));
  assert.equal(csv.trimEnd().split('\n').length, 84);
  await page.locator('#ledger-search').fill('');
  await page.locator('#ledger-kind button[data-kind="all"]').click();
  await page.waitForFunction(() => document.querySelectorAll('#ledger-body tr').length === 10);

  console.log('3. Detalle de campaña, evidencia, enlace y reporte');
  await campaignPage.goto(base + '/campana.html?id=manabi-agua', { waitUntil: 'networkidle' });
  assert.equal(await campaignPage.locator('h1').innerText(), 'Agua limpia para Manabí');
  assert.equal((await campaignPage.locator('.donate-total').innerText()).trim(), '$10.740');
  await campaignPage.locator('#entregas button[data-movement-id]').first().click();
  await campaignPage.locator('dialog[open]').waitFor();
  assert.equal(await campaignPage.locator('dialog[open] #dialog-title').innerText(), 'Detalle del movimiento');
  await campaignPage.locator('dialog[open] [data-dialog-close]').last().click();
  await campaignPage.locator('[data-action="share"]').click();
  await campaignPage.locator('.toast', { hasText: 'Enlace de la campaña copiado.' }).last().waitFor();
  assert.equal(await campaignPage.evaluate(() => navigator.clipboard.readText()), campaignPage.url());
  const [reportDownload] = await Promise.all([campaignPage.waitForEvent('download'), campaignPage.locator('[data-action="download-report"]').click()]);
  const report = JSON.parse(await fs.readFile(await reportDownload.path(), 'utf8'));
  assert.equal(report.cifras.raised, 10740);
  assert.equal(report.cifras.delivered, 7860);
  assert.equal(report.movimientosVerificados.length, 23);

  console.log('4. Acceso: guardia de sesión, login inválido y login demo');
  await panel.goto(base + '/panel.html#resumen', { waitUntil: 'networkidle' });
  await panel.locator('.demo-account').first().waitFor({ timeout: 10000 });
  assert.ok(isAccessUrl(panel.url()));
  assert.equal(await panel.locator('.demo-account').count(), 4);
  await assertAxe(panel, 'acceso');
  await panel.locator('#login-email').fill('admin@cuentaclara.ec');
  await panel.locator('#login-password').fill('Incorrecta1');
  await panel.locator('#login-submit').click();
  await panel.locator('#login-error').waitFor();
  assert.match(await panel.locator('#login-error').innerText(), /Correo o contraseña incorrectos/);
  await loginDemo(panel, 0);
  assert.match(await panel.locator('#admin-user').innerText(), /Administración Cuenta Clara/);
  assert.equal(await panel.locator('[data-nav="equipo"]').count(), 1);
  assert.equal(await panel.locator('.admin-pending-row').count(), 5);
  assert.equal((await panel.locator('.admin-kpi-value').first().innerText()).trim(), '$42.160');
  const plainAuth = await panel.evaluate(() => localStorage.getItem('cuenta-clara:auth:v1') || '');
  assert.equal(plainAuth.includes('AdminDemo2026!'), false);

  console.log('5. Administración: equipo, organizaciones y campañas');
  await publicPage.goto(base + '/index.html', { waitUntil: 'networkidle' });
  await gotoHash(panel, 'equipo', '.admin-team-table');
  assert.equal(await panel.locator('.admin-team-table tbody tr').count(), 4);
  assert.equal(await panel.locator('.admin-organization-card').count(), 4);
  assert.equal(await panel.locator('.admin-role-card').count(), 3);
  await panel.locator('[data-action="new-user"]').click();
  let dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="name"]').fill('Editora E2E');
  await dialog.locator('[name="email"]').fill('editora.e2e@cuentaclara.ec');
  await dialog.locator('[name="role"]').selectOption('editor');
  await dialog.locator('[name="organizationId"]').selectOption('raiz-costera');
  await dialog.locator('[name="password"]').fill('E2eEditora2026!');
  await dialog.getByRole('button', { name: /Crear usuario/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await panel.waitForFunction(() => document.querySelectorAll('.admin-team-table tbody tr').length === 5);
  assert.equal((await panel.evaluate(() => localStorage.getItem('cuenta-clara:auth:v1') || '')).includes('E2eEditora2026!'), false);

  await panel.locator('[data-action="new-organization"]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="nombre"]').fill('Organización E2E');
  await dialog.locator('[name="initials"]').fill('OE');
  await dialog.locator('[name="tipo"]').fill('Colectivo de prueba');
  await dialog.locator('[name="base"]').fill('Guayas');
  await dialog.locator('[name="descripcion"]').fill('Organización creada por la prueba automatizada v0.2.');
  await dialog.getByRole('button', { name: /Crear organización/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await panel.waitForFunction(() => document.querySelectorAll('.admin-organization-card').length === 5);

  await gotoHash(panel, 'campanas', '.admin-campaign-card');
  assert.equal(await panel.locator('.admin-campaign-card').count(), 4);
  await panel.locator('[data-action="new-campaign"]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="titulo"]').fill('Jornada E2E v0.2');
  await dialog.locator('[name="provincia"]').fill('Guayas');
  await dialog.locator('[name="zona"]').fill('Daule · zona de prueba');
  await dialog.locator('[name="organizacionId"]').selectOption('manos-guayas');
  await dialog.locator('[name="categoria"]').fill('Alimentos');
  await dialog.locator('[name="metaUsd"]').fill('5000');
  await dialog.locator('[name="resumen"]').fill('Campaña de demostración para validar la gestión desde el panel.');
  await dialog.locator('[name="historia"]').fill('Primer párrafo de la campaña de prueba.' + String.fromCharCode(10) + String.fromCharCode(10) + 'Segundo párrafo con contexto.');
  await dialog.locator('[name="prioridades"]').fill('Alimentos, Agua');
  await dialog.locator('[name="centros"]').fill('Centro de prueba | Lunes a viernes | Alimentos no perecibles');
  await dialog.getByRole('button', { name: /Crear campaña/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await panel.waitForFunction(() => document.querySelectorAll('.admin-campaign-card').length === 5);
  const draftCard = panel.locator('.admin-campaign-card', { hasText: 'Jornada E2E v0.2' });
  assert.match(await draftCard.innerText(), /Borrador/);
  assert.match(await draftCard.innerText(), /No visible en el portal/);
  await publicPage.waitForTimeout(300);
  assert.equal(await publicPage.locator('.campaign-card').count(), 4);
  await draftCard.locator('[data-action="edit-campaign"]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="estado"]').selectOption('activa');
  await dialog.getByRole('button', { name: /Guardar cambios/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await publicPage.waitForFunction(() => document.querySelectorAll('.campaign-card').length === 5, null, { timeout: 5000 });
  const newCampaignId = await panel.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:demo:v2')).campaigns.find((campaign) => campaign.titulo === 'Jornada E2E v0.2').id);
  await publicPage.goto(base + '/campana.html?id=' + encodeURIComponent(newCampaignId), { waitUntil: 'networkidle' });
  assert.equal(await publicPage.locator('h1').innerText(), 'Jornada E2E v0.2');
  assert.match(await publicPage.locator('.help-center').innerText(), /Centro de prueba/);

  console.log('6. Editor: alcance por organización, registro y circuito de moderación');
  await logoutPanel(panel);
  await loginCredentials(panel, 'editora.e2e@cuentaclara.ec', 'E2eEditora2026!');
  assert.match(await panel.locator('#admin-user').innerText(), /Editora E2E/);
  assert.equal(await panel.locator('[data-nav="equipo"]').count(), 0);
  assert.equal((await panel.locator('.admin-kpi-value').first().innerText()).trim(), '$10.740');
  await gotoHash(panel, 'campanas', '.admin-campaign-card');
  assert.equal(await panel.locator('.admin-campaign-card').count(), 1);
  assert.match(await panel.locator('.admin-campaign-card h3').innerText(), /Agua limpia para Manabí/);
  await gotoHash(panel, 'equipo');
  await panel.getByText('Acceso reservado').waitFor();
  await gotoHash(panel, 'donaciones', '.admin-table');
  await panel.getByRole('button', { name: /Registrar donación/i }).first().click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="campaign"]').selectOption('manabi-agua');
  await dialog.locator('[name="donor"]').fill('Donante E2E v0.2');
  await dialog.locator('[name="amount"]').fill('100');
  await dialog.locator('[name="message"]').fill('Registro para probar la moderación por roles.');
  await dialog.getByRole('button', { name: /Guardar donación/i }).click();
  await dialog.waitFor({ state: 'detached' });
  let row = panel.locator('.admin-table tbody tr', { hasText: 'Donante E2E v0.2' }).first();
  assert.match(await row.innerText(), /Por verificar/);
  await row.getByRole('button', { name: 'Ver' }).click();
  dialog = panel.locator('dialog[open]');
  assert.equal(await dialog.locator('[data-confirm-verify]').count(), 0);
  assert.equal(await dialog.locator('[data-edit-record]').count(), 1);
  assert.match(await dialog.locator('.dialog-body').innerText(), /bandeja de moderación/);
  await dialog.locator('[data-dialog-close]').last().click();
  const recordId = await panel.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:demo:v2')).moneyDonations.find((record) => record.donor === 'Donante E2E v0.2').id);
  let audit = await panel.evaluate((id) => { const record = JSON.parse(localStorage.getItem('cuenta-clara:demo:v2')).moneyDonations.find((entry) => entry.id === id); return { status: record.reviewStatus, actions: record.audit.map((entry) => entry.action) }; }, recordId);
  assert.equal(audit.status, 'pendiente');
  assert.deepEqual(audit.actions, ['created']);

  await logoutPanel(panel);
  await loginDemo(panel, 1);
  await gotoHash(panel, 'donaciones', '.admin-table');
  row = panel.locator('.admin-table tbody tr', { hasText: 'Donante E2E v0.2' }).first();
  await row.getByRole('button', { name: 'Revisar' }).click();
  dialog = panel.locator('dialog[open]');
  assert.equal(await dialog.locator('[data-confirm-verify]').count(), 1);
  assert.equal(await dialog.locator('[data-moderate-reject]').count(), 1);
  await dialog.locator('[data-moderate-reject]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="reason"]').fill('Falta confirmar el comprobante de la transferencia.');
  await dialog.getByRole('button', { name: /Devolver con observaciones/i }).click();
  await dialog.waitFor({ state: 'detached' });
  audit = await panel.evaluate((id) => { const record = JSON.parse(localStorage.getItem('cuenta-clara:demo:v2')).moneyDonations.find((entry) => entry.id === id); return { status: record.reviewStatus, reason: record.rejectionReason, actions: record.audit.map((entry) => entry.action) }; }, recordId);
  assert.equal(audit.status, 'rechazado');
  assert.match(audit.reason, /comprobante/);
  assert.deepEqual(audit.actions, ['created', 'rejected']);

  await logoutPanel(panel);
  await loginCredentials(panel, 'editora.e2e@cuentaclara.ec', 'E2eEditora2026!');
  await gotoHash(panel, 'donaciones', '.admin-table');
  row = panel.locator('.admin-table tbody tr', { hasText: 'Donante E2E v0.2' }).first();
  assert.match(await row.innerText(), /Con observaciones/);
  await row.getByRole('button', { name: 'Ver' }).click();
  dialog = panel.locator('dialog[open]');
  assert.match(await dialog.locator('.review-reason').innerText(), /Falta confirmar el comprobante/);
  await dialog.locator('[data-edit-record]').click();
  dialog = panel.locator('dialog[open]');
  assert.equal(await dialog.locator('#dialog-title').innerText(), 'Editar donación');
  assert.equal(await dialog.locator('[name="amount"]').inputValue(), '100');
  await dialog.locator('[name="amount"]').fill('125');
  await dialog.locator('[name="message"]').fill('Corregido: comprobante confirmado.');
  await dialog.getByRole('button', { name: /Guardar corrección/i }).click();
  await dialog.waitFor({ state: 'detached' });
  audit = await panel.evaluate((id) => { const record = JSON.parse(localStorage.getItem('cuenta-clara:demo:v2')).moneyDonations.find((entry) => entry.id === id); return { status: record.reviewStatus, amount: record.amount, actions: record.audit.map((entry) => entry.action) }; }, recordId);
  assert.equal(audit.status, 'pendiente');
  assert.equal(audit.amount, 125);
  assert.deepEqual(audit.actions, ['created', 'rejected', 'resubmitted']);

  await logoutPanel(panel);
  await loginDemo(panel, 1);
  await gotoHash(panel, 'donaciones', '.admin-table');
  row = panel.locator('.admin-table tbody tr', { hasText: 'Donante E2E v0.2' }).first();
  await row.getByRole('button', { name: 'Revisar' }).click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[data-confirm-verify]').click();
  await dialog.waitFor({ state: 'detached' });
  audit = await panel.evaluate((id) => { const record = JSON.parse(localStorage.getItem('cuenta-clara:demo:v2')).moneyDonations.find((entry) => entry.id === id); return { status: record.reviewStatus, verifiedBy: record.verifiedBy, actions: record.audit.map((entry) => entry.action) }; }, recordId);
  assert.equal(audit.status, 'verificado');
  assert.equal(audit.verifiedBy, 'usr-moderator');
  assert.deepEqual(audit.actions, ['created', 'rejected', 'resubmitted', 'verified']);
  await publicPage.goto(base + '/index.html', { waitUntil: 'networkidle' });
  await publicPage.waitForFunction(() => document.querySelector('[data-stat="raised"]').textContent.includes('42.285'), null, { timeout: 6000 });
  assert.equal((await publicPage.locator('[data-stat="raised"]').first().innerText()).trim(), '$42.285');
  assert.match(await publicPage.locator('.proof-card').first().innerText(), /Donante E2E v0.2/);

  console.log('7. Inventario en especie: entrada, control de stock, entrega y verificación');
  await logoutPanel(panel);
  await loginCredentials(panel, 'editora.e2e@cuentaclara.ec', 'E2eEditora2026!');
  await gotoHash(panel, 'inventario', '.admin-inv-card');
  let invCard = panel.locator('.admin-inv-card', { hasText: 'Agua limpia para Manabí' });
  let kitsRow = invCard.locator('.admin-inventory-row', { hasText: 'Kits de higiene' });
  assert.match(await kitsRow.locator('.inv-available').innerText(), /70 kits disponibles/);
  await panel.locator('[data-action="new-donation"][data-kind="kind"]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="campaign"]').selectOption('manabi-agua');
  await dialog.locator('[name="donor"]').fill('Especie E2E v0.2');
  await dialog.locator('[data-item-name]').fill('Kits de higiene');
  await dialog.locator('[data-item-qty]').fill('5');
  await dialog.locator('[data-item-unit]').selectOption('kits');
  await dialog.getByRole('button', { name: /Guardar donación/i }).click();
  await dialog.waitFor({ state: 'detached' });

  await logoutPanel(panel);
  await loginDemo(panel, 1);
  await gotoHash(panel, 'donaciones', '.admin-tabs');
  await panel.locator('[data-action="donation-tab"][data-tab="kind"]').click();
  await panel.locator('.admin-tabs button.is-active', { hasText: 'En especie' }).waitFor();
  row = panel.locator('.admin-table tbody tr', { hasText: 'Especie E2E v0.2' }).first();
  await row.getByRole('button', { name: 'Revisar' }).click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[data-confirm-verify]').click();
  await dialog.waitFor({ state: 'detached' });

  await logoutPanel(panel);
  await loginCredentials(panel, 'editora.e2e@cuentaclara.ec', 'E2eEditora2026!');
  await gotoHash(panel, 'inventario', '.admin-inv-card');
  invCard = panel.locator('.admin-inv-card', { hasText: 'Agua limpia para Manabí' });
  kitsRow = invCard.locator('.admin-inventory-row', { hasText: 'Kits de higiene' });
  assert.match(await kitsRow.locator('.inv-available').innerText(), /75 kits disponibles/);
  await panel.locator('[data-action="new-delivery"][data-kind="kind"]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="campaign"]').selectOption('manabi-agua');
  await dialog.locator('[name="title"]').fill('Salida de prueba E2E v0.2');
  await dialog.locator('[name="destination"]').fill('Portoviejo · prueba');
  await dialog.locator('[data-item-name]').fill('Kits de higiene');
  await dialog.locator('[data-item-qty]').fill('9999');
  await dialog.locator('[data-item-unit]').selectOption('kits');
  await dialog.locator('[name="evidenceText"]').fill('Acta de prueba E2E.');
  await dialog.locator('[name="reference"]').fill('E2E-SAL-V02');
  await dialog.getByRole('button', { name: /Guardar entrega/i }).click();
  assert.match(await dialog.locator('.form-error').innerText(), /No hay inventario suficiente de Kits de higiene/);
  await dialog.locator('[data-item-qty]').fill('2');
  await dialog.getByRole('button', { name: /Guardar entrega/i }).click();
  await dialog.waitFor({ state: 'detached' });

  await logoutPanel(panel);
  await loginDemo(panel, 1);
  await gotoHash(panel, 'entregas', '.admin-table tbody tr');
  row = panel.locator('.admin-table tbody tr', { hasText: 'Salida de prueba E2E v0.2' }).first();
  await row.getByRole('button', { name: 'Revisar' }).click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[data-confirm-verify]').click();
  await dialog.waitFor({ state: 'detached' });
  await gotoHash(panel, 'inventario', '.admin-inv-card');
  invCard = panel.locator('.admin-inv-card', { hasText: 'Agua limpia para Manabí' });
  kitsRow = invCard.locator('.admin-inventory-row', { hasText: 'Kits de higiene' });
  assert.match(await kitsRow.locator('.inv-available').innerText(), /73 kits disponibles/);

  console.log('8. Administración: respaldo y cifras finales');
  await logoutPanel(panel);
  await loginDemo(panel, 0);
  await gotoHash(panel, 'ajustes', '[data-action="export-backup"]');
  const [backupDownload] = await Promise.all([panel.waitForEvent('download'), panel.locator('[data-action="export-backup"]').click()]);
  const backup = JSON.parse(await fs.readFile(await backupDownload.path(), 'utf8'));
  assert.equal(backup.version, 2);
  assert.equal(backup.campaigns.length, 5);
  assert.equal(backup.organizations.length, 5);
  assert.equal(backup.moneyDonations.length, 49);
  assert.equal(backup.inKindDonations.length, 17);
  assert.equal(backup.inKindDeliveries.length, 10);
  const finalDonation = backup.moneyDonations.find((record) => record.id === recordId);
  assert.equal(finalDonation.amount, 125);
  assert.equal(finalDonation.reviewStatus, 'verificado');
  assert.deepEqual(finalDonation.audit.map((entry) => entry.action), ['created', 'rejected', 'resubmitted', 'verified']);
  await gotoHash(panel, 'resumen', '.admin-kpi-value');
  assert.equal((await panel.locator('.admin-kpi-value').first().innerText()).trim(), '$42.285');
  assert.equal(await panel.locator('.admin-pending-row').count(), 5);

  console.log('9. Accesibilidad automatizada con axe-core (11 vistas)');
  const a11yPage = await context.newPage(); watch(a11yPage, 'accesibilidad');
  const a11yTargets = [
    ['inicio', 'index.html'], ['transparencia', 'transparencia.html'], ['campaña', 'campana.html?id=manabi-agua'],
    ['panel-resumen', 'panel.html#resumen'], ['panel-donaciones', 'panel.html#donaciones'], ['panel-entregas', 'panel.html#entregas'],
    ['panel-inventario', 'panel.html#inventario'], ['panel-campañas', 'panel.html#campanas'], ['panel-equipo', 'panel.html#equipo'], ['panel-ajustes', 'panel.html#ajustes']
  ];
  for (const [name, url] of a11yTargets) {
    await a11yPage.goto(base + '/' + url, { waitUntil: 'networkidle' });
    await a11yPage.waitForTimeout(450);
    await assertAxe(a11yPage, name);
  }
  await a11yPage.close();

  console.log('10. Restablecimiento de la demo y cierre de sesión');
  await gotoHash(panel, 'ajustes', '[data-action="reset-demo"]');
  await panel.locator('[data-action="reset-demo"]').click();
  const confirm = panel.locator('dialog[open]');
  await confirm.waitFor();
  await confirm.getByRole('button', { name: /Sí, restablecer/i }).click();
  await panel.waitForURL((url) => isAccessUrl(url) && String(url).includes('reset=1'), { timeout: 10000 });
  await panel.locator('#access-notice').waitFor();
  assert.match(await panel.locator('#access-notice').innerText(), /restablecieron/);
  assert.equal(await panel.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:demo:v2')).campaigns.length), 4);

  console.log('11. Móvil: sin desbordamiento, login, panel y menú');
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-EC', isMobile: true, hasTouch: true });
  const mobilePage = await mobile.newPage(); watch(mobilePage, 'móvil');
  await mobilePage.goto(base + '/campana.html?id=manabi-agua', { waitUntil: 'networkidle' });
  assert.equal(await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0);
  await mobilePage.goto(base + '/index.html', { waitUntil: 'networkidle' });
  await mobilePage.locator('.menu-toggle').click();
  assert.equal(await mobilePage.locator('.menu-toggle').getAttribute('aria-expanded'), 'true');
  await mobilePage.keyboard.press('Escape');
  await mobilePage.goto(base + '/panel.html#resumen', { waitUntil: 'networkidle' });
  await mobilePage.locator('.demo-account').first().waitFor({ timeout: 10000 });
  assert.equal(await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0);
  await loginDemo(mobilePage, 0);
  await mobilePage.locator('.admin-menu-btn').click();
  assert.match(await mobilePage.locator('#admin-sidebar').getAttribute('class'), /is-open/);
  await mobilePage.locator('[data-action="close-menu"]').click();
  assert.equal(await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0);
  await mobile.close();

  assert.deepEqual(pageErrors, [], 'Errores de página/consola durante la prueba');
  console.log('E2E OK · 11 grupos de comprobaciones superados (incluye 11 vistas sin violaciones de axe-core).');
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
