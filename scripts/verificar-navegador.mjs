#!/usr/bin/env node
/**
 * Prueba de humo E2E de Cuenta Clara usando un navegador Chromium instalado.
 * Uso: node scripts/verificar-navegador.mjs
 * Requiere: pnpm install (solo playwright-core) y Microsoft Edge o Google Chrome.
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
const port = server.address().port;
const base = 'http://127.0.0.1:' + port;
let browser;
const pageErrors = [];
function watch(page, label) {
  page.on('pageerror', (error) => pageErrors.push('[' + label + '] ' + error.message));
  page.on('console', (message) => { if (message.type() === 'error') pageErrors.push('[' + label + '] consola: ' + message.text()); });
}

try {
  browser = await chromium.launch({ executablePath: findBrowser(), headless: true, args: ['--disable-gpu', '--hide-scrollbars', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 }, locale: 'es-EC', acceptDownloads: true,
    permissions: ['clipboard-read', 'clipboard-write']
  });
  const page = await context.newPage(); watch(page, 'público');
  const publicPage = await context.newPage(); watch(publicPage, 'portal');
  const campaignPage = await context.newPage(); watch(campaignPage, 'campaña');
  const panel = await context.newPage(); watch(panel, 'panel');

  console.log('1. Portada y filtros');
  await page.goto(base + '/index.html', { waitUntil: 'networkidle' });
  assert.equal(await page.locator('.campaign-card').count(), 4);
  assert.equal((await page.locator('.stats-card [data-stat="raised"]').innerText()).trim(), '$42.160');
  assert.equal((await page.locator('.proof-card').count()), 6);
  await page.locator('#campaign-filter button[data-province="Manabí"]').click();
  assert.equal(await page.locator('.campaign-card').count(), 1);
  await page.locator('#campaign-filter button[data-province="Todas"]').click();
  assert.equal(await page.locator('.campaign-card').count(), 4);
  await page.locator('[data-demo-more]').click();
  await page.locator('dialog[open]').waitFor();
  assert.match(await page.locator('dialog[open] #dialog-title').innerText(), /prototipo/i);
  await page.locator('dialog[open] [data-dialog-close]').last().click();
  await page.locator('dialog[open]').waitFor({ state: 'detached' });

  await publicPage.goto(base + '/index.html', { waitUntil: 'networkidle' });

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
  assert.match(csvDownload.suggestedFilename(), /^cuenta-clara-libro-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = await fs.readFile(await csvDownload.path(), 'utf8');
  assert.ok(csv.startsWith(String.fromCharCode(0xFEFF) + '"fecha","direccion","tipo"'));
  assert.equal(csv.trimEnd().split('\n').length, 84);
  await page.locator('#ledger-search').fill('');
  await page.waitForFunction(() => document.querySelectorAll('#ledger-body tr').length === 6);
  await page.locator('#ledger-kind button[data-kind="all"]').click();
  await page.locator('#ledger-campaign').selectOption('');
  await page.locator('#ledger-more').click();
  assert.equal(await page.locator('#ledger-body tr').count(), 20);
  await page.locator('#donor-wall-more').click();
  assert.ok(await page.locator('.donor-tile').count() > 24);

  console.log('3. Detalle de campaña, evidencia, enlace y reporte');
  await campaignPage.goto(base + '/campana.html?id=manabi-agua', { waitUntil: 'networkidle' });
  assert.equal(await campaignPage.locator('h1').innerText(), 'Agua limpia para Manabí');
  assert.equal((await campaignPage.locator('.donate-total').innerText()).trim(), '$10.740');
  assert.ok(await campaignPage.locator('#entregas button[data-movement-id]').count() >= 6);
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

  console.log('4. Panel: donación monetaria, verificación y sincronización en vivo');
  await panel.goto(base + '/panel.html#resumen', { waitUntil: 'networkidle' });
  await panel.locator('#admin-top-title').waitFor();
  assert.equal(await panel.locator('#admin-top-title').innerText(), 'Resumen');
  assert.equal(await panel.locator('.admin-pending-row').count(), 5);
  assert.equal((await panel.locator('.admin-kpi-value').first().innerText()).trim(), '$42.160');
  await panel.getByRole('button', { name: /Registrar donación/i }).first().click();
  let dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="campaign"]').selectOption('manabi-agua');
  await dialog.locator('[name="donor"]').fill('Prueba Automática E2E');
  await dialog.locator('[name="amount"]').fill('123.45');
  await dialog.locator('[name="method"]').selectOption('Transferencia');
  await dialog.locator('[name="message"]').fill('Aporte de prueba automatizada.');
  await dialog.getByRole('button', { name: /Guardar donación/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await panel.locator('.toast', { hasText: 'Donación registrada como pendiente de verificación.' }).last().waitFor();
  await publicPage.waitForTimeout(250);
  assert.equal((await publicPage.locator('[data-stat="raised"]').first().innerText()).trim(), '$42.160');
  assert.equal((await panel.locator('.admin-kpi-value').first().innerText()).trim(), '$42.160');
  await panel.locator('.admin-pending-row', { hasText: 'Prueba Automática E2E' }).getByRole('button', { name: 'Revisar' }).click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[data-confirm-verify]').click();
  await dialog.waitFor({ state: 'detached' });
  assert.equal((await panel.locator('.admin-kpi-value').first().innerText()).trim(), '$42.283,45');
  await publicPage.waitForFunction(() => document.querySelector('[data-stat="raised"]').textContent.includes('42.283'), null, { timeout: 6000 });
  assert.match(await publicPage.locator('.proof-card').first().innerText(), /Prueba Automática E2E/);

  console.log('5. Inventario: donación en especie, validación de stock y entrega');
  await panel.evaluate(() => { location.hash = 'inventario'; });
  await panel.locator('.admin-inv-card').first().waitFor();
  const invCard = panel.locator('.admin-inv-card', { hasText: 'Agua limpia para Manabí' });
  const kitsRow = invCard.locator('.admin-inventory-row', { hasText: 'Kits de higiene' });
  assert.match(await kitsRow.locator('.inv-available').innerText(), /70 kits disponibles/);

  await panel.locator('[data-action="new-donation"][data-kind="kind"]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="campaign"]').selectOption('manabi-agua');
  await dialog.locator('[name="donor"]').fill('Especie E2E');
  await dialog.locator('[data-item-name]').fill('Kits de higiene');
  await dialog.locator('[data-item-qty]').fill('5');
  await dialog.locator('[data-item-unit]').selectOption('kits');
  await dialog.getByRole('button', { name: /Guardar donación/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await panel.evaluate(() => { location.hash = 'donaciones'; });
  await panel.locator('.admin-tabs button.is-active').waitFor();
  assert.match(await panel.locator('.admin-tabs button.is-active').innerText(), /En especie/);
  let row = panel.locator('.admin-table tbody tr', { hasText: 'Especie E2E' }).first();
  await row.getByRole('button', { name: 'Revisar' }).click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[data-confirm-verify]').click();
  await dialog.waitFor({ state: 'detached' });
  await panel.evaluate(() => { location.hash = 'inventario'; });
  await panel.locator('.admin-inv-card').first().waitFor();
  assert.match(await panel.locator('.admin-inv-card', { hasText: 'Agua limpia para Manabí' }).locator('.admin-inventory-row', { hasText: 'Kits de higiene' }).locator('.inv-available').innerText(), /75 kits disponibles/);

  await panel.locator('[data-action="new-delivery"][data-kind="kind"]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="campaign"]').selectOption('manabi-agua');
  await dialog.locator('[name="title"]').fill('Salida de prueba E2E');
  await dialog.locator('[name="destination"]').fill('Portoviejo · prueba');
  await dialog.locator('[data-item-name]').fill('Kits de higiene');
  await dialog.locator('[data-item-qty]').fill('9999');
  await dialog.locator('[data-item-unit]').selectOption('kits');
  await dialog.locator('[name="evidenceText"]').fill('Acta de prueba E2E.');
  await dialog.locator('[name="reference"]').fill('E2E-SAL-01');
  await dialog.getByRole('button', { name: /Guardar entrega/i }).click();
  assert.match(await dialog.locator('.form-error').innerText(), /No hay inventario suficiente de Kits de higiene/);
  await dialog.locator('[data-item-qty]').fill('2');
  await dialog.getByRole('button', { name: /Guardar entrega/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await panel.evaluate(() => { location.hash = 'entregas'; });
  await panel.locator('.admin-table tbody tr').first().waitFor();
  row = panel.locator('.admin-table tbody tr', { hasText: 'Salida de prueba E2E' }).first();
  await row.getByRole('button', { name: 'Revisar' }).click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[data-confirm-verify]').click();
  await dialog.waitFor({ state: 'detached' });
  await panel.evaluate(() => { location.hash = 'inventario'; });
  await panel.locator('.admin-inv-card').first().waitFor();
  assert.match(await panel.locator('.admin-inv-card', { hasText: 'Agua limpia para Manabí' }).locator('.admin-inventory-row', { hasText: 'Kits de higiene' }).locator('.inv-available').innerText(), /73 kits disponibles/);

  console.log('6. Respaldo JSON y otras secciones del panel');
  await panel.evaluate(() => { location.hash = 'ajustes'; });
  await panel.locator('[data-action="export-backup"]').waitFor();
  const [backupDownload] = await Promise.all([panel.waitForEvent('download'), panel.locator('[data-action="export-backup"]').click()]);
  const backup = JSON.parse(await fs.readFile(await backupDownload.path(), 'utf8'));
  assert.equal(backup.moneyDonations.length, 49);
  assert.equal(backup.inKindDeliveries.length, 10);
  for (const route of ['campanas', 'donaciones', 'entregas']) {
    await panel.evaluate((value) => { location.hash = value; }, route);
    await panel.locator('#admin-view').waitFor();
  }

  console.log('7. Móvil: sin desbordamiento horizontal y menús utilizables');
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-EC', isMobile: true, hasTouch: true });
  const mobilePage = await mobile.newPage(); watch(mobilePage, 'móvil');
  await mobilePage.goto(base + '/campana.html?id=manabi-agua', { waitUntil: 'networkidle' });
  const overflowCampaign = await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.equal(overflowCampaign, 0);
  await mobilePage.goto(base + '/index.html', { waitUntil: 'networkidle' });
  await mobilePage.locator('.menu-toggle').click();
  assert.equal(await mobilePage.locator('.menu-toggle').getAttribute('aria-expanded'), 'true');
  await mobilePage.keyboard.press('Escape');
  await mobilePage.goto(base + '/panel.html#resumen', { waitUntil: 'networkidle' });
  await mobilePage.locator('.admin-menu-btn').click();
  assert.match(await mobilePage.locator('#admin-sidebar').getAttribute('class'), /is-open/);
  assert.equal(await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0);
  await mobile.close();

  console.log('8. Accesibilidad automatizada con axe-core');
  const a11yPage = await context.newPage(); watch(a11yPage, 'accesibilidad');
  const a11yTargets = [
    ['inicio', 'index.html'], ['transparencia', 'transparencia.html'], ['campaña', 'campana.html?id=manabi-agua'],
    ['panel-resumen', 'panel.html#resumen'], ['panel-donaciones', 'panel.html#donaciones'], ['panel-entregas', 'panel.html#entregas'],
    ['panel-inventario', 'panel.html#inventario'], ['panel-campañas', 'panel.html#campanas'], ['panel-ajustes', 'panel.html#ajustes']
  ];
  for (const [name, url] of a11yTargets) {
    await a11yPage.goto(base + '/' + url, { waitUntil: 'networkidle' });
    await a11yPage.waitForTimeout(300);
    await a11yPage.addScriptTag({ path: axePath });
    const violations = await a11yPage.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.length, targets: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')) })));
    assert.equal(violations.length, 0, name + ': ' + JSON.stringify(violations));
  }
  await a11yPage.close();

  assert.deepEqual(pageErrors, [], 'Errores de página/consola durante la prueba');
  console.log('E2E OK · 8 grupos de comprobaciones superados (incluye 9 vistas sin violaciones de axe-core).');
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
