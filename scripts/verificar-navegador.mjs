#!/usr/bin/env node
/**
 * Prueba de humo E2E de Cuenta Clara v0.3.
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
async function disableActaDownload(dialog) {
  const checkbox = dialog.locator('[name="downloadActa"]');
  if (await checkbox.count()) await checkbox.uncheck();
}
async function assertAxe(page, label) {
  await page.addScriptTag({ path: axePath });
  const violations = await page.evaluate(async () => (await axe.run(document, { resultTypes: ['violations'] })).violations.map((violation) => ({ id: violation.id, impact: violation.impact, nodes: violation.nodes.length, targets: violation.nodes.slice(0, 3).map((node) => node.target.join(' ')) })));
  assert.equal(violations.length, 0, label + ': ' + JSON.stringify(violations));
}
async function assertMobileFit(page, label, expectedWidth = 390) {
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    visualScale: window.visualViewport ? window.visualViewport.scale : 1
  }));
  assert.equal(metrics.innerWidth, expectedWidth, label + ': el viewport móvil no debe expandirse (shrink-to-fit).');
  assert.equal(metrics.clientWidth, expectedWidth, label + ': el ancho de layout debe coincidir con el del teléfono.');
  assert.equal(metrics.scrollWidth, metrics.clientWidth, label + ': sin desbordamiento horizontal del documento.');
  assert.equal(metrics.bodyScrollWidth, metrics.clientWidth, label + ': el cuerpo no debe superar el viewport.');
  assert.ok(metrics.visualScale <= 1.0001, label + ': sin zoom automático.');
}
async function assertMobileSheet(page, label) {
  const sheet = await page.evaluate(() => {
    const dialog = document.querySelector('dialog[open]');
    if (!dialog) return null;
    const rect = dialog.getBoundingClientRect();
    const pick = (selector) => {
      const element = dialog.querySelector(selector);
      if (!element) return null;
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return { top: box.top, bottom: box.bottom, height: box.height, overflowY: style.overflowY, scrollHeight: element.scrollHeight, clientHeight: element.clientHeight };
    };
    const style = getComputedStyle(dialog);
    return { x: rect.x, y: rect.y, width: rect.width, bottom: rect.bottom, viewportWidth: window.innerWidth, viewportHeight: window.innerHeight, radiusBottom: style.borderBottomLeftRadius, head: pick('.dialog-head'), body: pick('.dialog-body'), footer: pick('.dialog-footer') };
  });
  assert.ok(sheet, label + ': debe haber un diálogo abierto.');
  assert.ok(sheet.x >= -0.5 && sheet.x + sheet.width <= sheet.viewportWidth + 0.5, label + ': el diálogo debe caber a lo ancho.');
  assert.ok(sheet.y >= -0.5 && sheet.bottom <= sheet.viewportHeight + 0.5, label + ': el diálogo debe caber a lo alto.');
  assert.ok(sheet.head && sheet.head.top >= -0.5 && sheet.head.bottom <= sheet.viewportHeight + 0.5, label + ': la cabecera debe quedar dentro del viewport.');
  assert.ok(sheet.footer && sheet.footer.top >= -0.5 && sheet.footer.bottom <= sheet.viewportHeight + 0.5, label + ': las acciones deben quedar dentro del viewport.');
  assert.ok(sheet.body && sheet.body.height > 0, label + ': el cuerpo del diálogo debe tener altura visible.');
  if (sheet.body.scrollHeight > sheet.body.clientHeight + 1) {
    assert.ok(['auto', 'scroll'].includes(sheet.body.overflowY), label + ': el cuerpo largo debe desplazarse dentro de la hoja.');
  }
  return sheet;
}
async function assertCardTable(page, selector, label) {
  const info = await page.evaluate((query) => {
    const table = document.querySelector(query);
    if (!table) return null;
    const cell = table.querySelector('tbody td[data-label]');
    if (!cell) return null;
    const style = getComputedStyle(table);
    const before = getComputedStyle(cell, '::before');
    return { display: style.display, minWidth: style.minWidth, label: cell.dataset.label, beforeContent: before.content, beforeDisplay: before.display, scrollWidth: table.scrollWidth, clientWidth: table.clientWidth };
  }, selector);
  assert.ok(info, label + ': debe existir una tabla con celdas etiquetadas.');
  assert.equal(info.display, 'block', label + ': la tabla debe mostrarse como tarjetas apiladas.');
  assert.equal(info.minWidth, '0px', label + ': la tabla no debe imponer un ancho mínimo.');
  assert.ok(info.label && info.beforeContent.includes(info.label), label + ': cada tarjeta debe mostrar la etiqueta de su columna.');
  assert.equal(info.beforeDisplay, 'block', label + ': la etiqueta de columna debe ser visible.');
  assert.ok(info.scrollWidth <= info.clientWidth + 2, label + ': la tabla no debe desbordar su contenedor.');
  return info;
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
  await dialog.locator('[name="descripcion"]').fill('Organización creada por la prueba automatizada v0.3.');
  await dialog.getByRole('button', { name: /Crear organización/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await panel.waitForFunction(() => document.querySelectorAll('.admin-organization-card').length === 5);

  await gotoHash(panel, 'campanas', '.admin-campaign-card');
  assert.equal(await panel.locator('.admin-campaign-card').count(), 4);
  // Contacto WhatsApp: solo administración/moderación lo configura; validación y publicación.
  await panel.locator('[data-action="edit-campaign"][data-campaign-id="manabi-agua"]').click();
  dialog = panel.locator('dialog[open]');
  assert.equal(await dialog.locator('[name="whatsappNumero"]').count(), 1);
  assert.match(await dialog.locator('[name="whatsappNumero"]').inputValue(), /593000000000/);
  await dialog.locator('[name="whatsappNumero"]').fill('123');
  await dialog.getByRole('button', { name: /Guardar cambios/i }).click();
  await panel.waitForTimeout(300);
  assert.match(await dialog.locator('.form-error').innerText(), /8 y 15 dígitos/);
  await dialog.locator('[name="whatsappNumero"]').fill('+593 98 765 4321');
  await dialog.locator('[name="whatsappContacto"]').fill('Equipo E2E · Manabí');
  await dialog.locator('[name="whatsappMensaje"]').fill('Hola, quiero coordinar un aporte para Agua limpia para Manabí.');
  await dialog.getByRole('button', { name: /Guardar cambios/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await panel.waitForTimeout(400);
  const adminWhatsapp = await panel.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:demo:v3')).campaigns.find((entry) => entry.id === 'manabi-agua').whatsapp);
  assert.equal(adminWhatsapp.numero, '593987654321');
  assert.equal(adminWhatsapp.contacto, 'Equipo E2E · Manabí');
  await publicPage.goto(base + '/campana.html?id=manabi-agua', { waitUntil: 'networkidle' });
  await publicPage.locator('[data-whatsapp-channel]').waitFor();
  assert.match(await publicPage.locator('[data-whatsapp-channel]').innerText(), /Equipo E2E · Manabí/);
  assert.equal(await publicPage.locator('a[href^="https://wa.me/"]').count(), 3);
  const waHref = await publicPage.locator('.help-whatsapp a[href^="https://wa.me/"]').getAttribute('href');
  assert.ok(waHref.startsWith('https://wa.me/593987654321?text='));
  assert.match(decodeURIComponent(waHref), /Hola, quiero coordinar un aporte/);
  assert.equal(await publicPage.locator('a[href^="https://wa.me/"]').first().getAttribute('target'), '_blank');
  // Vaciar solo el número oculta el botón: el canal se guarda como null.
  await panel.locator('[data-action="edit-campaign"][data-campaign-id="manabi-agua"]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="whatsappNumero"]').fill('');
  await dialog.getByRole('button', { name: /Guardar cambios/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await panel.waitForTimeout(400);
  assert.equal(await panel.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:demo:v3')).campaigns.find((entry) => entry.id === 'manabi-agua').whatsapp), null);
  await publicPage.reload({ waitUntil: 'networkidle' });
  assert.equal(await publicPage.locator('a[href^="https://wa.me/"]').count(), 0);
  assert.equal(await publicPage.locator('[data-whatsapp-channel]').count(), 0);
  // Restaura el canal para las pruebas posteriores de moderación.
  await panel.locator('[data-action="edit-campaign"][data-campaign-id="manabi-agua"]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="whatsappNumero"]').fill('+593 98 765 4321');
  await dialog.locator('[name="whatsappContacto"]').fill('Equipo E2E · Manabí');
  await dialog.locator('[name="whatsappMensaje"]').fill('Hola, quiero coordinar un aporte para Agua limpia para Manabí.');
  await dialog.getByRole('button', { name: /Guardar cambios/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await panel.waitForTimeout(400);
  await panel.locator('[data-action="new-campaign"]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="titulo"]').fill('Jornada E2E v0.3');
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
  const draftCard = panel.locator('.admin-campaign-card', { hasText: 'Jornada E2E v0.3' });
  assert.match(await draftCard.innerText(), /Borrador/);
  assert.match(await draftCard.innerText(), /No visible en el portal/);
  await publicPage.goto(base + '/index.html', { waitUntil: 'networkidle' });
  await publicPage.waitForTimeout(300);
  assert.equal(await publicPage.locator('.campaign-card').count(), 4);
  await draftCard.locator('[data-action="edit-campaign"]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="estado"]').selectOption('activa');
  await dialog.getByRole('button', { name: /Guardar cambios/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await publicPage.waitForFunction(() => document.querySelectorAll('.campaign-card').length === 5, null, { timeout: 5000 });
  const newCampaignId = await panel.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:demo:v3')).campaigns.find((campaign) => campaign.titulo === 'Jornada E2E v0.3').id);
  await publicPage.goto(base + '/campana.html?id=' + encodeURIComponent(newCampaignId), { waitUntil: 'networkidle' });
  assert.equal(await publicPage.locator('h1').innerText(), 'Jornada E2E v0.3');
  assert.equal(await publicPage.locator('a[href^="https://wa.me/"]').count(), 0);
  assert.equal(await publicPage.locator('[data-whatsapp-channel]').count(), 0);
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
  // El editor/a ve el canal en solo lectura y no puede modificarlo ni borrarlo.
  await panel.locator('[data-action="edit-campaign"][data-campaign-id="manabi-agua"]').click();
  dialog = panel.locator('dialog[open]');
  assert.equal(await dialog.locator('[name="whatsappNumero"]').count(), 0);
  assert.match(await dialog.locator('.admin-whatsapp-readonly').innerText(), /Solo administración o moderación/);
  assert.match(await dialog.locator('.admin-whatsapp-readonly').innerText(), /Equipo E2E · Manabí/);
  await dialog.getByRole('button', { name: /Guardar cambios/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await panel.waitForTimeout(400);
  assert.equal(await panel.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:demo:v3')).campaigns.find((entry) => entry.id === 'manabi-agua').whatsapp.contacto), 'Equipo E2E · Manabí');
  await gotoHash(panel, 'equipo');
  await panel.getByText('Acceso reservado').waitFor();
  await gotoHash(panel, 'donaciones', '.admin-table');
  await panel.getByRole('button', { name: /Registrar donación/i }).first().click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="campaign"]').selectOption('manabi-agua');
  await dialog.locator('[name="donor"]').fill('Donante E2E v0.3');
  await dialog.locator('[name="amount"]').fill('100');
  await dialog.locator('[name="message"]').fill('Registro para probar la moderación por roles.');
  assert.equal(await dialog.locator('[name="downloadActa"]').isChecked(), true);
  const [actaDownload] = await Promise.all([
    panel.waitForEvent('download', { timeout: 25000 }),
    dialog.getByRole('button', { name: /Guardar donación/i }).click()
  ]);
  await dialog.waitFor({ state: 'detached' });
  const actaBytes = await fs.readFile(await actaDownload.path());
  assert.equal(actaBytes.subarray(0, 5).toString(), '%PDF-');
  assert.ok(actaBytes.length > 8000, 'El acta PDF debe tener contenido suficiente.');
  assert.match(actaDownload.suggestedFilename(), /^acta-donacion-acta-cc-\d{8}-[0-9a-f]{6}\.pdf$/);
  await panel.locator('.toast', { hasText: 'Acta' }).last().waitFor();
  let row = panel.locator('.admin-table tbody tr', { hasText: 'Donante E2E v0.3' }).first();
  assert.match(await row.innerText(), /Por verificar/);
  await row.getByRole('button', { name: 'Ver' }).click();
  dialog = panel.locator('dialog[open]');
  assert.equal(await dialog.locator('[data-confirm-verify]').count(), 0);
  assert.equal(await dialog.locator('[data-edit-record]').count(), 1);
  assert.match(await dialog.locator('.dialog-body').innerText(), /bandeja de moderación/);
  await dialog.locator('[data-dialog-close]').last().click();
  const recordId = await panel.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:demo:v3')).moneyDonations.find((record) => record.donor === 'Donante E2E v0.3').id);
  let audit = await panel.evaluate((id) => { const record = JSON.parse(localStorage.getItem('cuenta-clara:demo:v3')).moneyDonations.find((entry) => entry.id === id); return { status: record.reviewStatus, actions: record.audit.map((entry) => entry.action) }; }, recordId);
  assert.equal(audit.status, 'pendiente');
  assert.deepEqual(audit.actions, ['created']);

  await logoutPanel(panel);
  await loginDemo(panel, 1);
  // La moderación global también puede configurar el contacto de una campaña.
  await gotoHash(panel, 'campanas', '.admin-campaign-card');
  assert.equal(await panel.locator('.admin-campaign-card').count(), 5);
  await panel.locator('[data-action="edit-campaign"][data-campaign-id="manabi-agua"]').click();
  dialog = panel.locator('dialog[open]');
  assert.equal(await dialog.locator('[name="whatsappNumero"]').count(), 1);
  await dialog.locator('[name="whatsappContacto"]').fill('Moderación E2E · Manabí');
  await dialog.getByRole('button', { name: /Guardar cambios/i }).click();
  await dialog.waitFor({ state: 'detached' });
  await panel.waitForTimeout(400);
  assert.equal(await panel.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:demo:v3')).campaigns.find((entry) => entry.id === 'manabi-agua').whatsapp.contacto), 'Moderación E2E · Manabí');
  await publicPage.goto(base + '/campana.html?id=manabi-agua', { waitUntil: 'networkidle' });
  assert.match(await publicPage.locator('[data-whatsapp-channel]').innerText(), /Moderación E2E · Manabí/);
  await gotoHash(panel, 'donaciones', '.admin-table');
  row = panel.locator('.admin-table tbody tr', { hasText: 'Donante E2E v0.3' }).first();
  await row.getByRole('button', { name: 'Revisar' }).click();
  dialog = panel.locator('dialog[open]');
  assert.equal(await dialog.locator('[data-confirm-verify]').count(), 1);
  assert.equal(await dialog.locator('[data-moderate-reject]').count(), 1);
  await dialog.locator('[data-moderate-reject]').click();
  dialog = panel.locator('dialog[open]');
  await dialog.locator('[name="reason"]').fill('Falta confirmar el comprobante de la transferencia.');
  await dialog.getByRole('button', { name: /Devolver con observaciones/i }).click();
  await dialog.waitFor({ state: 'detached' });
  audit = await panel.evaluate((id) => { const record = JSON.parse(localStorage.getItem('cuenta-clara:demo:v3')).moneyDonations.find((entry) => entry.id === id); return { status: record.reviewStatus, reason: record.rejectionReason, actions: record.audit.map((entry) => entry.action) }; }, recordId);
  assert.equal(audit.status, 'rechazado');
  assert.match(audit.reason, /comprobante/);
  assert.deepEqual(audit.actions, ['created', 'rejected']);

  await logoutPanel(panel);
  await loginCredentials(panel, 'editora.e2e@cuentaclara.ec', 'E2eEditora2026!');
  await gotoHash(panel, 'donaciones', '.admin-table');
  row = panel.locator('.admin-table tbody tr', { hasText: 'Donante E2E v0.3' }).first();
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
  await disableActaDownload(dialog);
  await dialog.getByRole('button', { name: /Guardar corrección/i }).click();
  await dialog.waitFor({ state: 'detached' });
  audit = await panel.evaluate((id) => { const record = JSON.parse(localStorage.getItem('cuenta-clara:demo:v3')).moneyDonations.find((entry) => entry.id === id); return { status: record.reviewStatus, amount: record.amount, actions: record.audit.map((entry) => entry.action) }; }, recordId);
  assert.equal(audit.status, 'pendiente');
  assert.equal(audit.amount, 125);
  assert.deepEqual(audit.actions, ['created', 'rejected', 'resubmitted']);

  await logoutPanel(panel);
  await loginDemo(panel, 1);
  await gotoHash(panel, 'donaciones', '.admin-table');
  row = panel.locator('.admin-table tbody tr', { hasText: 'Donante E2E v0.3' }).first();
  await row.getByRole('button', { name: 'Revisar' }).click();
  dialog = panel.locator('dialog[open]');
  assert.equal(await dialog.locator('[data-download-acta]').count(), 1);
  const [detailActaDownload] = await Promise.all([
    panel.waitForEvent('download', { timeout: 25000 }),
    dialog.locator('[data-download-acta]').click()
  ]);
  const detailActaBytes = await fs.readFile(await detailActaDownload.path());
  assert.equal(detailActaBytes.subarray(0, 5).toString(), '%PDF-');
  assert.match(detailActaDownload.suggestedFilename(), /^acta-donacion-acta-cc-/);
  await panel.locator('.toast', { hasText: 'Acta PDF descargada' }).last().waitFor();
  await dialog.locator('[data-confirm-verify]').click();
  await dialog.waitFor({ state: 'detached' });
  audit = await panel.evaluate((id) => { const record = JSON.parse(localStorage.getItem('cuenta-clara:demo:v3')).moneyDonations.find((entry) => entry.id === id); return { status: record.reviewStatus, verifiedBy: record.verifiedBy, actions: record.audit.map((entry) => entry.action) }; }, recordId);
  assert.equal(audit.status, 'verificado');
  assert.equal(audit.verifiedBy, 'usr-moderator');
  assert.deepEqual(audit.actions, ['created', 'rejected', 'resubmitted', 'verified']);
  await publicPage.goto(base + '/index.html', { waitUntil: 'networkidle' });
  await publicPage.waitForFunction(() => document.querySelector('[data-stat="raised"]').textContent.includes('42.285'), null, { timeout: 6000 });
  assert.equal((await publicPage.locator('[data-stat="raised"]').first().innerText()).trim(), '$42.285');
  assert.match(await publicPage.locator('.proof-card').first().innerText(), /Donante E2E v0.3/);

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
  await dialog.locator('[name="donor"]').fill('Especie E2E v0.3');
  await dialog.locator('[data-item-name]').fill('Kits de higiene');
  await dialog.locator('[data-item-qty]').fill('5');
  await dialog.locator('[data-item-unit]').selectOption('kits');
  await disableActaDownload(dialog);
  await dialog.getByRole('button', { name: /Guardar donación/i }).click();
  await dialog.waitFor({ state: 'detached' });

  await logoutPanel(panel);
  await loginDemo(panel, 1);
  await gotoHash(panel, 'donaciones', '.admin-tabs');
  await panel.locator('[data-action="donation-tab"][data-tab="kind"]').click();
  await panel.locator('.admin-tabs button.is-active', { hasText: 'En especie' }).waitFor();
  row = panel.locator('.admin-table tbody tr', { hasText: 'Especie E2E v0.3' }).first();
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
  await dialog.locator('[name="title"]').fill('Salida de prueba E2E v0.3');
  await dialog.locator('[name="destination"]').fill('Portoviejo · prueba');
  await dialog.locator('[data-item-name]').fill('Kits de higiene');
  await dialog.locator('[data-item-qty]').fill('9999');
  await dialog.locator('[data-item-unit]').selectOption('kits');
  await dialog.locator('[name="evidenceText"]').fill('Acta de prueba E2E.');
  await dialog.locator('[name="reference"]').fill('E2E-SAL-V03');
  await dialog.getByRole('button', { name: /Guardar entrega/i }).click();
  assert.match(await dialog.locator('.form-error').innerText(), /No hay inventario suficiente de Kits de higiene/);
  await dialog.locator('[data-item-qty]').fill('2');
  await dialog.getByRole('button', { name: /Guardar entrega/i }).click();
  await dialog.waitFor({ state: 'detached' });

  await logoutPanel(panel);
  await loginDemo(panel, 1);
  await gotoHash(panel, 'entregas', '.admin-table tbody tr');
  row = panel.locator('.admin-table tbody tr', { hasText: 'Salida de prueba E2E v0.3' }).first();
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
  assert.equal(backup.version, 3);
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


  console.log('9. Offline: registro sin conexión, acta local, cola persistente y sincronización automática');
  const offlineContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'es-EC', acceptDownloads: true });
  const offPage = await offlineContext.newPage();
  const offlinePageErrors = [];
  offPage.on('pageerror', (error) => offlinePageErrors.push(error.message));
  await offPage.goto(base + '/panel.html#donaciones', { waitUntil: 'networkidle' });
  await loginDemo(offPage, 0);
  const swReady = await offPage.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    const registration = await Promise.race([navigator.serviceWorker.ready, new Promise((resolve) => setTimeout(() => resolve(null), 12000))]);
    return Boolean(registration && registration.active);
  });
  assert.equal(swReady, true, 'El service worker debe quedar activo.');
  if (!(await offPage.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
    await offPage.reload({ waitUntil: 'networkidle' });
    await offPage.locator('#admin-top-title').waitFor();
    await offPage.waitForTimeout(500);
  }
  await offlineContext.setOffline(true);
  await offPage.waitForFunction(() => navigator.onLine === false, null, { timeout: 8000 });
  await offPage.locator('#sync-banner').waitFor({ state: 'visible', timeout: 8000 });
  assert.match(await offPage.locator('#sync-banner').innerText(), /Sin conexión/);
  await offPage.locator('[data-action="new-donation"]').first().click();
  dialog = offPage.locator('dialog[open]');
  await dialog.locator('[name="campaign"]').selectOption('manabi-agua');
  await dialog.locator('[name="donor"]').fill('Donante Offline E2E');
  await dialog.locator('[name="amount"]').fill('35');
  await dialog.locator('[name="message"]').fill('Registrado en campo sin conexión.');
  await dialog.locator('[name="date"]').fill('2026-12-28');
  // La donación es anónima: el nombre y el mensaje no deben persistir en la cola.
  await dialog.locator('[name="anonymous"]').check();
  assert.equal(await dialog.locator('[name="downloadActa"]').isChecked(), true);
  const [offlineActa] = await Promise.all([
    offPage.waitForEvent('download', { timeout: 25000 }),
    dialog.getByRole('button', { name: /Guardar donación/i }).click()
  ]);
  await dialog.waitFor({ state: 'detached' });
  const offlineActaBytes = await fs.readFile(await offlineActa.path());
  assert.equal(offlineActaBytes.subarray(0, 5).toString(), '%PDF-');
  assert.ok(offlineActaBytes.length > 8000, 'El acta debe generarse sin conexión.');
  const pendingOffline = await offPage.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:outbox:v1') || '[]'));
  assert.equal(pendingOffline.length, 1);
  assert.equal(pendingOffline[0].type, 'donation.create');
  assert.equal(pendingOffline[0].collection, 'moneyDonations');
  assert.equal(pendingOffline[0].payload.anonymous, true);
  assert.equal(pendingOffline[0].payload.donor, '');
  assert.equal(pendingOffline[0].payload.message, '');
  assert.equal(JSON.stringify(pendingOffline).includes('Donante Offline E2E'), false);
  assert.equal(JSON.stringify(pendingOffline).includes('Registrado en campo sin conexión.'), false);
  assert.match(await offPage.locator('#sync-banner').innerText(), /1 cambio en cola/);
  // Recarga sin conexión: el service worker sirve el panel y la cola sigue guardada.
  await offPage.reload({ waitUntil: 'domcontentloaded' });
  await offPage.locator('#admin-top-title').waitFor({ timeout: 15000 });
  await offPage.waitForFunction(() => (document.getElementById('sync-banner')?.innerText || '').includes('1 cambio en cola'), null, { timeout: 10000 });
  assert.equal(await offPage.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:outbox:v1') || '[]').length), 1);
  // El portal público también carga desde la caché y avisa que está sin conexión.
  const offlinePublic = await offlineContext.newPage();
  offlinePublic.on('pageerror', (error) => offlinePageErrors.push(error.message));
  await offlinePublic.goto(base + '/index.html', { waitUntil: 'domcontentloaded' });
  await offlinePublic.locator('.campaign-card').first().waitFor({ timeout: 10000 });
  assert.match(await offlinePublic.locator('.connectivity-strip').innerText(), /Sin conexión/);
  await offlinePublic.close();
  // Vuelve la señal: la cola se vacía sola.
  await offlineContext.setOffline(false);
  await offPage.waitForFunction(() => JSON.parse(localStorage.getItem('cuenta-clara:outbox:v1') || '[]').length === 0, null, { timeout: 15000 });
  await offPage.waitForFunction(() => (document.getElementById('sync-banner')?.innerText || '').includes('Cambios sincronizados'), null, { timeout: 8000 });
  await gotoHash(offPage, 'ajustes', '#settings-sync-card');
  const syncCardText = await offPage.locator('#settings-sync-card').innerText();
  assert.match(syncCardText, /Trabajo sin conexión/);
  assert.match(syncCardText, /Cola de salida\s+0/);
  assert.match(syncCardText, /En línea/);
  assert.match(syncCardText, /Service Worker/);
  assert.deepEqual(offlinePageErrors, [], 'Errores de página durante la prueba offline.');
  await offlineContext.close();

  console.log('10. Accesibilidad automatizada con axe-core (11 vistas)');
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

  console.log('11. Restablecimiento de la demo y cierre de sesión');
  await gotoHash(panel, 'ajustes', '[data-action="reset-demo"]');
  await panel.locator('[data-action="reset-demo"]').click();
  const confirm = panel.locator('dialog[open]');
  await confirm.waitFor();
  await confirm.getByRole('button', { name: /Sí, restablecer/i }).click();
  await panel.waitForURL((url) => isAccessUrl(url) && String(url).includes('reset=1'), { timeout: 10000 });
  await panel.locator('#access-notice').waitFor();
  assert.match(await panel.locator('#access-notice').innerText(), /restablecieron/);
  assert.equal(await panel.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:demo:v3')).campaigns.length), 4);
  assert.equal(await panel.evaluate(() => JSON.parse(localStorage.getItem('cuenta-clara:outbox:v1') || '[]').length), 0);

  console.log('12. Móvil: tipografía, tarjetas, diálogos hoja inferior, axe y sin desbordamiento');
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'es-EC', isMobile: true, hasTouch: true });
  const mobilePage = await mobile.newPage(); watch(mobilePage, 'móvil');

  await mobilePage.goto(base + '/index.html', { waitUntil: 'networkidle' });
  await mobilePage.locator('.campaign-card').first().waitFor();
  await assertMobileFit(mobilePage, 'inicio');
  assert.ok(parseFloat(await mobilePage.evaluate(() => getComputedStyle(document.body).fontSize)) >= 16, 'La tipografía base móvil debe ser de al menos 16px.');
  await assertAxe(mobilePage, 'móvil inicio');
  await mobilePage.locator('.menu-toggle').click();
  assert.equal(await mobilePage.locator('.menu-toggle').getAttribute('aria-expanded'), 'true');
  await mobilePage.keyboard.press('Escape');
  assert.equal(await mobilePage.locator('.menu-toggle').getAttribute('aria-expanded'), 'false');

  await mobilePage.goto(base + '/acceso.html', { waitUntil: 'networkidle' });
  await mobilePage.locator('#login-email').waitFor();
  await assertMobileFit(mobilePage, 'acceso');
  assert.equal(await mobilePage.evaluate(() => getComputedStyle(document.querySelector('#login-email')).fontSize), '16px', 'Los campos deben usar 16px para evitar el zoom automático de iOS.');
  await assertAxe(mobilePage, 'móvil acceso');

  await mobilePage.goto(base + '/campana.html?id=manabi-agua', { waitUntil: 'networkidle' });
  await mobilePage.locator('[data-whatsapp-channel]').waitFor();
  assert.ok(await mobilePage.locator('a[href^="https://wa.me/"]').count() >= 1);
  await assertMobileFit(mobilePage, 'campaña');
  assert.notEqual(await mobilePage.evaluate(() => getComputedStyle(document.querySelector('.movement-meta')).whiteSpace), 'nowrap', 'Los metadatos de movimientos deben poder envolver en móvil.');
  await assertAxe(mobilePage, 'móvil campaña');

  await mobilePage.goto(base + '/transparencia.html', { waitUntil: 'networkidle' });
  await mobilePage.locator('.ledger-table tbody tr').first().waitFor();
  await assertMobileFit(mobilePage, 'transparencia');
  await assertCardTable(mobilePage, '.ledger-table', 'libro público');
  await assertAxe(mobilePage, 'móvil transparencia');

  await mobilePage.goto(base + '/panel.html#resumen', { waitUntil: 'networkidle' });
  await mobilePage.locator('.demo-account').first().waitFor({ timeout: 10000 });
  await assertMobileFit(mobilePage, 'acceso al panel');
  await loginDemo(mobilePage, 0);
  await assertMobileFit(mobilePage, 'panel resumen');
  assert.equal(await mobilePage.locator('.admin-bottom-nav').evaluate((element) => element.tagName), 'NAV', 'La navegación inferior debe ser un landmark <nav>.');
  await mobilePage.locator('.admin-menu-btn').click();
  assert.match(await mobilePage.locator('#admin-sidebar').getAttribute('class'), /is-open/);
  await assertAxe(mobilePage, 'móvil panel con menú abierto');
  await mobilePage.locator('[data-action="close-menu"]').click();
  await mobilePage.waitForTimeout(300);
  await assertMobileFit(mobilePage, 'panel con menú cerrado');
  await assertAxe(mobilePage, 'móvil panel resumen');

  for (const [hash, selector, label] of [
    ['donaciones', '.admin-table tbody tr', 'panel donaciones'],
    ['entregas', '.admin-table-deliveries tbody tr', 'panel entregas'],
    ['campanas', '.admin-campaign-card', 'panel campañas'],
    ['inventario', '.admin-inventory-row', 'panel inventario'],
    ['equipo', '.admin-team-table tbody tr', 'panel equipo'],
    ['ajustes', '#settings-sync-card', 'panel ajustes']
  ]) {
    await gotoHash(mobilePage, hash, selector);
    await mobilePage.waitForTimeout(350);
    await assertMobileFit(mobilePage, label);
    await assertAxe(mobilePage, 'móvil ' + label);
  }

  await gotoHash(mobilePage, 'donaciones', '.admin-table tbody tr');
  await mobilePage.waitForTimeout(300);
  await assertCardTable(mobilePage, '.admin-table', 'tabla de donaciones');
  await gotoHash(mobilePage, 'entregas', '.admin-table-deliveries tbody tr');
  await mobilePage.waitForTimeout(300);
  await assertCardTable(mobilePage, '.admin-table-deliveries', 'tabla de entregas');
  await gotoHash(mobilePage, 'equipo', '.admin-team-table tbody tr');
  await mobilePage.waitForTimeout(300);
  await assertCardTable(mobilePage, '.admin-team-table', 'tabla de equipo');

  // Formulario de donación: hoja inferior con cabecera y acciones fijas.
  await gotoHash(mobilePage, 'donaciones', '[data-action="new-donation"]');
  await mobilePage.waitForTimeout(300);
  await mobilePage.locator('[data-action="new-donation"]').first().click();
  await mobilePage.locator('dialog[open]').waitFor();
  await mobilePage.waitForTimeout(350);
  await assertMobileFit(mobilePage, 'panel con diálogo de donación');
  const donationSheet = await assertMobileSheet(mobilePage, 'formulario de donación');
  assert.equal(donationSheet.radiusBottom, '0px', 'En móvil el diálogo debe anclarse al borde inferior.');
  assert.ok(donationSheet.body.scrollHeight > donationSheet.body.clientHeight + 1, 'El formulario largo debe desplazarse dentro de la hoja.');
  assert.equal(await mobilePage.evaluate(() => getComputedStyle(document.querySelector('dialog[open] .dialog-body')).overflowY), 'auto');
  await assertAxe(mobilePage, 'móvil diálogo de donación');
  await mobilePage.keyboard.press('Escape');
  await mobilePage.locator('dialog[open]').waitFor({ state: 'detached' });

  // Detalle de un registro: el cuerpo desplazable debe ser enfocable.
  await gotoHash(mobilePage, 'donaciones', '.admin-table tbody tr');
  await mobilePage.waitForTimeout(300);
  await mobilePage.locator('.admin-table tbody tr').first().locator('[data-action="review-record"]').click();
  await mobilePage.locator('dialog[open]').waitFor();
  await mobilePage.waitForTimeout(350);
  await assertMobileSheet(mobilePage, 'detalle de registro');
  assert.equal(await mobilePage.evaluate(() => document.querySelector('dialog[open] .dialog-body').tabIndex), 0, 'El cuerpo desplazable del detalle debe poder recibir foco.');
  await assertAxe(mobilePage, 'móvil detalle de registro');
  await mobilePage.keyboard.press('Escape');
  await mobilePage.locator('dialog[open]').waitFor({ state: 'detached' });

  // Formulario de campaña: el selector de estado no debe desbordar la hoja.
  await gotoHash(mobilePage, 'campanas', '.admin-campaign-card');
  await mobilePage.waitForTimeout(300);
  await mobilePage.locator('[data-action="edit-campaign"]').first().click();
  await mobilePage.locator('dialog[open]').waitFor();
  await mobilePage.waitForTimeout(350);
  await assertMobileSheet(mobilePage, 'formulario de campaña');
  const stateSelect = await mobilePage.evaluate(() => {
    const select = document.querySelector('dialog[open] select[name="estado"]');
    if (!select) return null;
    const box = select.getBoundingClientRect();
    return { left: box.left, right: box.right, viewportWidth: window.innerWidth, option: select.options[select.selectedIndex]?.textContent || '' };
  });
  assert.ok(stateSelect && stateSelect.left >= 0 && stateSelect.right <= stateSelect.viewportWidth + 0.5, 'El selector de estado no debe salirse de la hoja.');
  await assertAxe(mobilePage, 'móvil formulario de campaña');
  await mobilePage.keyboard.press('Escape');
  await mobilePage.locator('dialog[open]').waitFor({ state: 'detached' });

  // Formulario de usuario.
  await gotoHash(mobilePage, 'equipo', '.admin-team-table tbody tr');
  await mobilePage.waitForTimeout(300);
  await mobilePage.locator('[data-action="edit-user"]').first().click();
  await mobilePage.locator('dialog[open]').waitFor();
  await mobilePage.waitForTimeout(350);
  await assertMobileSheet(mobilePage, 'formulario de usuario');
  await assertAxe(mobilePage, 'móvil formulario de usuario');
  await mobilePage.keyboard.press('Escape');
  await mobilePage.locator('dialog[open]').waitFor({ state: 'detached' });

  // Teléfono en horizontal: la hoja sigue cabiendo y el formulario se desplaza.
  await mobilePage.setViewportSize({ width: 844, height: 390 });
  await mobilePage.goto(base + '/panel.html#donaciones', { waitUntil: 'networkidle' });
  await mobilePage.locator('.admin-table tbody tr').first().waitFor();
  await mobilePage.waitForTimeout(400);
  await assertMobileFit(mobilePage, 'panel en horizontal', 844);
  await mobilePage.locator('[data-action="new-donation"]').first().click();
  await mobilePage.locator('dialog[open]').waitFor();
  await mobilePage.waitForTimeout(350);
  await assertMobileFit(mobilePage, 'diálogo en horizontal', 844);
  const landscapeSheet = await assertMobileSheet(mobilePage, 'formulario de donación en horizontal');
  assert.ok(landscapeSheet.body.scrollHeight > landscapeSheet.body.clientHeight + 1, 'En horizontal el formulario también debe desplazarse dentro de la hoja.');
  await mobilePage.keyboard.press('Escape');
  await mobilePage.locator('dialog[open]').waitFor({ state: 'detached' });
  await mobile.close();

  assert.deepEqual(pageErrors, [], 'Errores de página/consola durante la prueba');
  console.log('E2E OK · 12 grupos de comprobaciones superados (incluye 11 vistas de escritorio y 16 estados móviles sin violaciones de axe-core).');
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
