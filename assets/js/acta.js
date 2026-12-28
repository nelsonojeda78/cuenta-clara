import { CONFIG } from './config.js';
import { donorDisplayName, formatDateLong, formatNumber, formatUSD, reviewStatusOf, getCampaign, organizationForCampaign } from './data.js';

/**
 * Acta PDF de recepción de donativos.
 * La construcción del modelo es pura y comprobable; jsPDF se carga solo al generar
 * el documento para no penalizar la carga normal del portal.
 */

export const DONATION_COLLECTIONS = ['moneyDonations', 'inKindDonations'];

const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const THEME_BADGES = {
  agua: { id: 'agua', label: 'Guardián del agua', icon: 'agua', color: 'brand', description: 'Tu aporte acerca agua segura y protección a comunidades que lo necesitan.' },
  hoja: { id: 'hoja', label: 'Aliado de la mesa', icon: 'hoja', color: 'brand', description: 'Tu aporte lleva alimentos y abrigo a familias que enfrentan momentos difíciles.' },
  hogar: { id: 'hogar', label: 'Gesto que abriga', icon: 'hogar', color: 'coral', description: 'Tu aporte ayuda a reconstruir hogares y a acompañar a quienes lo perdieron todo.' },
  salud: { id: 'salud', label: 'Manos que cuidan', icon: 'salud', color: 'brand', description: 'Tu aporte fortalece la atención y el cuidado de la salud en las comunidades.' }
};

const BASE_BADGES = [
  { id: 'corazon', label: 'Corazón solidario', icon: 'heart', color: 'coral', description: 'Tu generosidad impulsa una red de ayuda que rinde cuentas con evidencia.' },
  { id: 'grano', label: 'Grano de arena', icon: 'sparkles', color: 'sun', description: 'Cada aporte cuenta: tu grano de arena se transforma en ayuda concreta.' }
];

function hash32(value) {
  let hash = 0x811c9dc5;
  const text = String(value ?? '');
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

/**
 * Folio determinista: se deriva solo de la identidad del registro y de su fecha
 * de creación, que no se editan. Así no cambia si se corrige la fecha del
 * aporte, se mueve de campaña, se verifica o se rechaza.
 */
export function getActaFolio(record = {}) {
  const stamp = String(record.createdAt || record.date || '').slice(0, 10);
  const dateKey = stamp.replace(/\D/g, '').padEnd(8, '0');
  const seed = [record.id, record.createdAt || record.date || ''].join('|');
  return 'ACTA-CC-' + dateKey + '-' + hash32(seed).slice(0, 6);
}

export function getRecognitions(record, campaign = {}) {
  const text = [campaign.tema, campaign.categoria, campaign.titulo].filter(Boolean).join(' ').toLocaleLowerCase('es');
  let theme = THEME_BADGES[campaign.tema] ? campaign.tema : '';
  if (!theme) {
    if (/salud|médic|medic|botiqu|hospital/.test(text)) theme = 'salud';
    else if (/agua|hidr|tanque/.test(text)) theme = 'agua';
    else if (/hogar|abrigo|frazada|vivienda|refugio/.test(text)) theme = 'hogar';
    else theme = 'hoja';
  }
  return [...BASE_BADGES.map((badge) => ({ ...badge })), { ...THEME_BADGES[theme] }];
}

function localDateISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day;
}

function cleanCurrency(value) {
  return formatUSD(value).replace(/\u00a0/g, ' ');
}

function toDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  const parsed = value ? new Date(value) : new Date();
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function buildActaModel({ record, collection, campaign = null, organization = null, state = null, now = new Date() } = {}) {
  if (!record) throw new Error('No se encontró la donación para generar el acta.');
  if (!DONATION_COLLECTIONS.includes(collection)) throw new Error('El acta solo se genera para donaciones monetarias o en especie.');
  let resolvedCampaign = campaign;
  if (!resolvedCampaign && state) resolvedCampaign = getCampaign(state.campaigns, record.campaignId);
  let resolvedOrganization = organization;
  if (!resolvedOrganization && state && resolvedCampaign) resolvedOrganization = organizationForCampaign(state, resolvedCampaign);
  if (!resolvedCampaign) throw new Error('La campaña de la donación ya no está disponible.');
  if (!resolvedOrganization) throw new Error('La organización de la campaña ya no está disponible.');
  const emitted = toDate(now);
  const anonymous = Boolean(record.anonymous);
  const status = reviewStatusOf(record);
  const isMoney = collection === 'moneyDonations';
  const items = (record.items || []).map((item) => ({ name: String(item.name || 'Insumo'), qty: Number(item.qty) || 0, unit: String(item.unit || 'unidades') }));
  const evidence = record.evidence || {};
  const evidenceRef = String(record.reference || evidence.ref || 'Registro interno de la campaña');
  const evidenceType = String(evidence.tipo || 'Registro de recepción');
  const evidenceSummary = String(evidence.resumen || 'La organización conserva el respaldo de la recepción para su revisión interna.');
  const publicBase = String(CONFIG.siteUrl || '').replace(/\/?$/, '/');
  const publicUrl = new URL('campana.html?id=' + encodeURIComponent(record.campaignId), publicBase).href;
  return {
    siteName: CONFIG.siteName || 'Cuenta Clara',
    folio: getActaFolio(record),
    issuedOn: localDateISO(emitted),
    issuedOnLabel: formatDateLong(localDateISO(emitted)),
    issuedAtLabel: emitted.toLocaleString('es-EC', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    isMoney,
    typeLabel: isMoney ? 'Donación monetaria' : 'Donación en especie',
    status,
    statusLabel: status === 'verificado' ? 'Verificada y publicada' : status === 'rechazado' ? 'Con observaciones' : 'En verificación',
    statusShort: status === 'verificado' ? 'VERIFICADA' : status === 'rechazado' ? 'CON OBSERVACIONES' : 'EN VERIFICACIÓN',
    statusNote: status === 'verificado'
      ? 'El registro fue verificado y ya forma parte del libro público de la campaña.'
      : status === 'rechazado'
        ? 'Moderación devolvió el registro con observaciones. El acta acredita la recepción; el registro no está publicado.'
        : 'El registro está pendiente de revisión por otra persona del equipo. El acta acredita la recepción; la publicación ocurre al verificarse.',
    donorName: anonymous ? 'Una mano solidaria' : donorDisplayName(record),
    anonymous,
    donorNote: anonymous ? 'Identidad reservada en el libro público por decisión de la persona donante.' : 'Nombre o alias declarado al registrar el aporte.',
    organizationName: String(resolvedOrganization.nombre || 'Organización aliada'),
    organizationBase: String(resolvedOrganization.base || 'Ecuador'),
    organizationType: String(resolvedOrganization.tipo || 'Organización social'),
    campaignTitle: String(resolvedCampaign.titulo || record.campaignId),
    campaignZone: String(resolvedCampaign.zona || ''),
    campaignProvince: String(resolvedCampaign.provincia || ''),
    dateLabel: formatDateLong(record.date),
    date: record.date || '',
    amountValue: Number(record.amount) || 0,
    amountLabel: isMoney ? cleanCurrency(record.amount) : '',
    method: String(record.method || 'No especificado'),
    origin: String(record.origin || ''),
    message: anonymous ? '' : String(record.message || ''),
    reference: evidenceRef,
    evidenceType,
    evidenceSummary,
    items,
    itemsCount: items.length,
    badges: getRecognitions(record, resolvedCampaign),
    publicUrl,
    disclaimer: 'Este documento acredita el registro de un donativo en Cuenta Clara. No constituye comprobante tributario, factura ni certificado de donación deducible.',
    generatedLabel: 'Documento generado automáticamente el ' + formatDateLong(localDateISO(emitted)) + '.'
  };
}

/* ---------- Render visual con jsPDF (solo navegador) ---------- */

const PAGE = { width: 595.28, height: 841.89, margin: 44 };
const FOOTER_LINE = 772;
const CONTENT_BOTTOM = 754;
const COLORS = {
  ink: [16, 59, 55], inkStrong: [5, 47, 43], brand: [12, 98, 88], brandDark: [9, 70, 63],
  sun: [246, 200, 106], lime: [222, 243, 140], coral: [235, 119, 88],
  cream: [247, 242, 232], paper: [255, 253, 247], line: [224, 217, 201],
  muted: [91, 105, 100], white: [255, 255, 255], mint: [232, 245, 239], sunSoft: [251, 244, 221]
};
const BADGE_COLORS = { brand: COLORS.brand, coral: COLORS.coral, sun: COLORS.sun };

function fill(doc, rgb) { doc.setFillColor(rgb[0], rgb[1], rgb[2]); }
function inkColor(doc, rgb) { doc.setTextColor(rgb[0], rgb[1], rgb[2]); }
function strokeColor(doc, rgb) { doc.setDrawColor(rgb[0], rgb[1], rgb[2]); }

function drawWave(doc, x, y, width, color, weight) {
  strokeColor(doc, color); doc.setLineWidth(weight || 2);
  doc.moveTo(x, y);
  doc.curveTo(x + width * 0.22, y - 5, x + width * 0.32, y + 5, x + width * 0.5, y);
  doc.curveTo(x + width * 0.68, y - 5, x + width * 0.8, y + 2, x + width, y - 2);
  doc.stroke();
}

function drawBrandMark(doc, x, y, size) {
  fill(doc, COLORS.brand); doc.roundedRect(x, y, size, size, size * 0.28, size * 0.28, 'F');
  fill(doc, COLORS.sun); doc.circle(x + size * 0.5, y + size * 0.37, size * 0.115, 'F');
  drawWave(doc, x + size * 0.2, y + size * 0.63, size * 0.6, COLORS.paper, Math.max(1.4, size * 0.06));
  drawWave(doc, x + size * 0.27, y + size * 0.77, size * 0.46, COLORS.lime, Math.max(1.1, size * 0.05));
}

function drawHeader(doc, model) {
  const { width } = PAGE;
  fill(doc, COLORS.ink); doc.rect(0, 0, width, 92, 'F');
  fill(doc, COLORS.sun); doc.rect(0, 92, 180, 4, 'F');
  fill(doc, COLORS.lime); doc.rect(180, 92, 120, 4, 'F');
  drawBrandMark(doc, 44, 28, 36);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18.5); inkColor(doc, COLORS.white); doc.text('Cuenta Clara', 89, 46);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.2); inkColor(doc, COLORS.sun); doc.text('La ayuda se ve. La confianza se queda.', 89, 60);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(7.2); inkColor(doc, COLORS.lime); doc.text('DOCUMENTO DE RECONOCIMIENTO', width - 44, 42, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); inkColor(doc, [220, 231, 222]); doc.text('Emitida el ' + model.issuedOnLabel, width - 44, 57, { align: 'right' });
}

function drawContinuationHeader(doc, model) {
  const { width } = PAGE;
  fill(doc, COLORS.ink); doc.rect(0, 0, width, 46, 'F');
  fill(doc, COLORS.sun); doc.rect(0, 46, 120, 2.5, 'F');
  drawBrandMark(doc, 44, 10, 26);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); inkColor(doc, COLORS.white); doc.text('Cuenta Clara', 79, 28);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.4); inkColor(doc, COLORS.lime); doc.text('Acta de recepción de donación · ' + model.folio, width - 44, 27, { align: 'right' });
}

function drawFooter(doc, model) {
  const { width, height } = PAGE;
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    strokeColor(doc, COLORS.line); doc.setLineWidth(0.6); doc.line(44, FOOTER_LINE, width - 44, FOOTER_LINE);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.8); inkColor(doc, COLORS.muted);
    const disclaimerLines = doc.splitTextToSize(model.disclaimer, width - 88);
    doc.text(disclaimerLines, 44, FOOTER_LINE + 11, { lineHeightFactor: 1.35 });
    const genY = FOOTER_LINE + 11 + disclaimerLines.length * 9.4 + 4;
    doc.setFontSize(6.5);
    doc.text(model.folio + ' · ' + model.siteName + ' · Página ' + page + ' de ' + pages, 44, genY);
    doc.text(model.generatedLabel, width - 44, genY, { align: 'right' });
    strokeColor(doc, COLORS.line); doc.setLineWidth(0.5); doc.line(0, height - 18, width, height - 18);
  }
}

function drawSectionTitle(doc, number, title, y) {
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8.1); inkColor(doc, COLORS.brand);
  doc.setCharSpace(0.7); doc.text(number, 44, y); doc.setCharSpace(0);
  inkColor(doc, COLORS.inkStrong); doc.setFontSize(8.6); doc.setCharSpace(0.9); doc.text(title, 66, y); doc.setCharSpace(0);
  strokeColor(doc, COLORS.line); doc.setLineWidth(0.6); doc.line(44, y + 6, PAGE.width - 44, y + 6);
}

function drawField(doc, label, value, x, y, width, options = {}) {
  doc.setFont('helvetica', 'bold'); doc.setFontSize(6.9); inkColor(doc, COLORS.muted);
  doc.setCharSpace(0.45); doc.text(label.toLocaleUpperCase('es'), x, y); doc.setCharSpace(0);
  doc.setFont('helvetica', options.bold === false ? 'normal' : 'bold'); doc.setFontSize(options.size || 10.2); inkColor(doc, options.color || COLORS.inkStrong);
  const lines = doc.splitTextToSize(String(value || '—'), width);
  doc.text(lines.slice(0, options.maxLines || 2), x, y + 13, { lineHeightFactor: 1.25 });
  return (lines.slice(0, options.maxLines || 2).length) * (options.size || 10.2) * 1.25;
}

function drawPill(doc, label, x, y, options = {}) {
  const width = options.width || 118; const height = options.height || 20;
  fill(doc, options.fill || COLORS.mint); doc.roundedRect(x, y, width, height, height / 2, height / 2, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(options.size || 7.1); inkColor(doc, options.color || COLORS.brandDark);
  doc.text(label, x + width / 2, y + height / 2 + 2.5, { align: 'center' });
}

function drawDiamond(doc, cx, cy, rx, ry) {
  doc.moveTo(cx, cy - ry); doc.lineTo(cx + rx, cy); doc.lineTo(cx, cy + ry); doc.lineTo(cx - rx, cy); doc.close(); doc.fill();
}

function drawBadgeIcon(doc, kind, cx, cy, radius, color) {
  fill(doc, color);
  if (kind === 'heart') {
    doc.moveTo(cx, cy + radius * 0.82);
    doc.curveTo(cx - radius * 1.35, cy - radius * 0.05, cx - radius * 0.62, cy - radius * 1.1, cx, cy - radius * 0.38);
    doc.curveTo(cx + radius * 0.62, cy - radius * 1.1, cx + radius * 1.35, cy - radius * 0.05, cx, cy + radius * 0.82);
    doc.close(); doc.fill();
  } else if (kind === 'sparkles') {
    drawDiamond(doc, cx, cy + 1, radius * 0.42, radius * 0.8);
    drawDiamond(doc, cx + radius * 0.62, cy - radius * 0.6, radius * 0.2, radius * 0.34);
    drawDiamond(doc, cx - radius * 0.58, cy + radius * 0.58, radius * 0.17, radius * 0.28);
  } else if (kind === 'agua') {
    doc.triangle(cx, cy - radius * 1.05, cx - radius * 0.72, cy + radius * 0.12, cx + radius * 0.72, cy + radius * 0.12, 'F');
    doc.circle(cx, cy + radius * 0.22, radius * 0.68, 'F');
  } else if (kind === 'hoja') {
    doc.ellipse(cx, cy, radius * 0.55, radius * 0.88, 'F');
    strokeColor(doc, COLORS.white); doc.setLineWidth(1); doc.line(cx - radius * 0.2, cy + radius * 0.68, cx + radius * 0.22, cy - radius * 0.62);
  } else if (kind === 'hogar') {
    doc.triangle(cx, cy - radius * 0.95, cx - radius * 0.86, cy - radius * 0.02, cx + radius * 0.86, cy - radius * 0.02, 'F');
    doc.rect(cx - radius * 0.62, cy - radius * 0.04, radius * 1.24, radius * 0.82, 'F');
    fill(doc, COLORS.white); doc.rect(cx - radius * 0.16, cy + radius * 0.22, radius * 0.32, radius * 0.56, 'F');
  } else if (kind === 'salud') {
    doc.rect(cx - radius * 0.26, cy - radius * 0.82, radius * 0.52, radius * 1.64, 'F');
    doc.rect(cx - radius * 0.82, cy - radius * 0.26, radius * 1.64, radius * 0.52, 'F');
  }
}

function drawBadges(doc, model, top) {
  const gap = 12; const cardWidth = (PAGE.width - PAGE.margin * 2 - gap * 2) / 3;
  const cardHeight = 96;
  model.badges.slice(0, 3).forEach((badge, index) => {
    const x = PAGE.margin + index * (cardWidth + gap);
    fill(doc, COLORS.cream); doc.roundedRect(x, top, cardWidth, cardHeight, 11, 11, 'F');
    strokeColor(doc, COLORS.line); doc.setLineWidth(0.6); doc.roundedRect(x, top, cardWidth, cardHeight, 11, 11, 'S');
    const accent = BADGE_COLORS[badge.color] || COLORS.brand;
    fill(doc, accent); doc.roundedRect(x + 10, top + 10, 26, 3.5, 1.7, 1.7, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(5.8); inkColor(doc, COLORS.muted); doc.setCharSpace(0.5); doc.text('RECONOCIMIENTO', x + cardWidth - 10, top + 17, { align: 'right' }); doc.setCharSpace(0);
    fill(doc, accent); doc.circle(x + 25, top + 35, 13, 'F');
    drawBadgeIcon(doc, badge.icon, x + 25, top + 35, 8.3, badge.color === 'sun' ? COLORS.inkStrong : COLORS.white);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); inkColor(doc, COLORS.inkStrong);
    const titleLines = doc.splitTextToSize(badge.label, cardWidth - 50);
    doc.text(titleLines.slice(0, 2), x + 43, top + 33, { lineHeightFactor: 1.15 });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); inkColor(doc, COLORS.muted);
    const descriptionLines = doc.splitTextToSize(badge.description, cardWidth - 24);
    doc.text(descriptionLines.slice(0, 3), x + 12, top + 62, { lineHeightFactor: 1.35 });
  });
  return cardHeight;
}

function drawDetailsCard(doc, model, top) {
  const cardX = PAGE.margin; const cardW = PAGE.width - PAGE.margin * 2;
  fill(doc, COLORS.paper); doc.roundedRect(cardX, top, cardW, 112, 13, 13, 'F');
  strokeColor(doc, COLORS.line); doc.setLineWidth(0.6); doc.roundedRect(cardX, top, cardW, 112, 13, 13, 'S');
  const left = cardX + 14; const right = cardX + 256; const colWidth = 228;
  drawField(doc, 'Donante', model.donorName, left, top + 18, colWidth);
  drawField(doc, 'Organización responsable', model.organizationName + ' · ' + model.organizationBase, right, top + 18, colWidth, { size: 9.4 });
  strokeColor(doc, COLORS.line); doc.setLineWidth(0.5); doc.line(left, top + 56, cardX + cardW - 14, top + 56);
  drawField(doc, 'Campaña', model.campaignTitle + (model.campaignProvince ? ' · ' + model.campaignProvince : ''), left, top + 68, colWidth, { size: 9.4 });
  drawField(doc, 'Fecha del aporte', model.dateLabel, right, top + 68, colWidth, { size: 9.6 });
  return 112;
}

function drawMoneyHighlight(doc, model, top) {
  const x = PAGE.margin; const width = PAGE.width - PAGE.margin * 2;
  fill(doc, COLORS.ink); doc.roundedRect(x, top, width, 78, 13, 13, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(6.9); inkColor(doc, COLORS.lime); doc.setCharSpace(0.7); doc.text('MONTO RECIBIDO', x + 16, top + 21); doc.setCharSpace(0);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(25); inkColor(doc, COLORS.white); doc.text(model.amountLabel, x + 16, top + 51);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.6); inkColor(doc, [200, 216, 207]); doc.text('Dólares de los Estados Unidos (USD)', x + 16, top + 66);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(6.7); inkColor(doc, COLORS.lime); doc.setCharSpace(0.6); doc.text('TIPO DE DONATIVO', x + 326, top + 21); doc.setCharSpace(0);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9.4); inkColor(doc, COLORS.white); doc.text(model.typeLabel, x + 326, top + 35);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(6.7); inkColor(doc, COLORS.lime); doc.setCharSpace(0.6); doc.text('MÉTODO DE RECEPCIÓN', x + 326, top + 51); doc.setCharSpace(0);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9.4); inkColor(doc, COLORS.white); doc.text(model.method, x + 326, top + 65);
  return 78;
}

function drawBadgeNote(doc, model, top) {
  const x = PAGE.margin; const width = PAGE.width - PAGE.margin * 2;
  fill(doc, COLORS.sunSoft); doc.roundedRect(x, top, width, 38, 8, 8, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(7.2); inkColor(doc, [95, 72, 20]);
  doc.text('Estado del registro: ' + model.statusLabel + '.', x + 12, top + 12);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.2); inkColor(doc, [95, 72, 20]);
  doc.text(doc.splitTextToSize(model.statusNote, width - 24), x + 12, top + 22, { lineHeightFactor: 1.25 });
  return 38;
}

function drawRecognitionPage(doc, model) {
  const { width } = PAGE;
  drawContinuationHeader(doc, model);
  const heroTop = 68; const heroHeight = 112; const heroX = 44; const heroW = width - 88;
  fill(doc, COLORS.ink); doc.roundedRect(heroX, heroTop, heroW, heroHeight, 14, 14, 'F');
  fill(doc, COLORS.sun); doc.circle(width - 96, heroTop + 36, 14, 'F');
  drawWave(doc, width - 170, heroTop + 63, 122, COLORS.paper, 2.2);
  drawWave(doc, width - 156, heroTop + 80, 98, COLORS.lime, 1.8);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(6.9); inkColor(doc, COLORS.lime); doc.setCharSpace(0.8); doc.text('RECONOCIMIENTO A LA SOLIDARIDAD', 60, heroTop + 25); doc.setCharSpace(0);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(24); inkColor(doc, COLORS.white); doc.text('Gracias por sumarte.', 60, heroTop + 54);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.2); inkColor(doc, [219, 231, 223]);
  const thanks = 'Tu aporte a ' + model.campaignTitle + ' ya forma parte de una cadena de solidaridad que rinde cuentas con evidencia. Gracias por confiar.';
  const thanksLines = doc.splitTextToSize(thanks, 315);
  doc.text(thanksLines.slice(0, 3), 60, heroTop + 72, { lineHeightFactor: 1.4 });
  drawSectionTitle(doc, '04', 'INSIGNIAS DE RECONOCIMIENTO', 202);
  drawBadges(doc, model, 216);
  // Sello circular de reconocimiento
  const cx = width / 2; const cy = 408;
  fill(doc, COLORS.cream); doc.circle(cx, cy, 48, 'F');
  strokeColor(doc, COLORS.brand); doc.setLineWidth(1.6); doc.circle(cx, cy, 48, 'S');
  strokeColor(doc, COLORS.sun); doc.setLineWidth(1.1); doc.circle(cx, cy, 42.5, 'S');
  drawBadgeIcon(doc, 'heart', cx, cy - 21, 8.2, COLORS.coral);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(6.1); inkColor(doc, COLORS.brand); doc.setCharSpace(0.9); doc.text('CUENTA CLARA', cx, cy + 4, { align: 'center' }); doc.setCharSpace(0);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(7.3); inkColor(doc, COLORS.inkStrong); doc.text('RECONOCIMIENTO', cx, cy + 15, { align: 'center' });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(7.3); inkColor(doc, COLORS.inkStrong); doc.text('SOLIDARIO', cx, cy + 25, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(6.2); inkColor(doc, COLORS.muted); doc.text('Sello digital · ' + model.issuedOn.slice(0, 4), cx, cy + 35, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(6.7); inkColor(doc, COLORS.muted); doc.text('Sello de reconocimiento digital · ' + model.folio, cx, cy + 58, { align: 'center' });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); inkColor(doc, COLORS.brand); doc.text('"La ayuda se ve. La confianza se queda."', cx, 532, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.3); inkColor(doc, COLORS.muted); doc.text('Gracias por hacer posible esta campaña.', cx, 548, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.1); inkColor(doc, COLORS.muted); doc.text('Emitida en ' + model.organizationBase + ' el ' + model.issuedOnLabel + '.', 44, 576);
  const lineY = 602; const leftX = 44; const rightX = 340; const lineW = 200;
  strokeColor(doc, COLORS.ink); doc.setLineWidth(0.8); doc.line(leftX, lineY, leftX + lineW, lineY); doc.line(rightX, lineY, rightX + lineW, lineY);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8.1); inkColor(doc, COLORS.inkStrong);
  doc.text('Recibe por la organización', leftX, lineY + 14); doc.text('Entrega la persona donante', rightX, lineY + 14);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.4); inkColor(doc, COLORS.ink);
  const orgLines = doc.splitTextToSize(model.organizationName, lineW);
  doc.text(orgLines.slice(0, 1), leftX, lineY + 27);
  doc.text(model.anonymous ? 'Una mano solidaria' : model.donorName, rightX, lineY + 27);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.1); inkColor(doc, COLORS.muted);
  doc.text('Nombre, cargo y firma', leftX, lineY + 41);
  doc.text(model.anonymous ? 'Firma de quien entrega el aporte' : 'Nombre y firma', rightX, lineY + 41);
  // Ondas tenues de cierre, dentro del margen de la hoja
  drawWave(doc, 44, 702, width - 88, COLORS.line, 1.2);
  drawWave(doc, 82, 716, width - 164, COLORS.line, 1.1);
}

export function drawActa(doc, model) {
  const { width } = PAGE;
  let y = 122;
  drawHeader(doc, model);
  // Encabezado del acta
  doc.setFont('helvetica', 'bold'); doc.setFontSize(7.2); inkColor(doc, COLORS.brand); doc.setCharSpace(1); doc.text('ACTA DE RECEPCIÓN DE DONACIÓN', 44, 122); doc.setCharSpace(0);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(21); inkColor(doc, COLORS.inkStrong); doc.text('Acta de recepción de donación', 44, 146);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.7); inkColor(doc, COLORS.muted); doc.text('Documento de reconocimiento al aporte solidario · ' + model.siteName, 44, 162);
  drawPill(doc, model.statusShort, width - 44 - 118, 118, { width: 118, fill: model.status === 'rechazado' ? COLORS.sunSoft : COLORS.mint, color: model.status === 'rechazado' ? [102, 72, 15] : COLORS.brandDark });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(6.4); inkColor(doc, COLORS.muted); doc.setCharSpace(0.5); doc.text('FOLIO', width - 44, 151, { align: 'right' }); doc.setCharSpace(0);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8.4); inkColor(doc, COLORS.inkStrong); doc.text(model.folio, width - 44, 163, { align: 'right' });
  strokeColor(doc, COLORS.line); doc.setLineWidth(0.6); doc.line(44, 176, width - 44, 176);
  // Introducción
  fill(doc, COLORS.cream); doc.roundedRect(44, 188, width - 88, 50, 11, 11, 'F');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8); inkColor(doc, COLORS.ink);
  const intro = 'Cuenta Clara deja constancia de que ' + model.organizationName + ' registró el aporte descrito en este documento. El acta se entrega a la persona donante y sirve como respaldo del registro para la organización.';
  const introLines = doc.splitTextToSize(intro, width - 88 - 28);
  doc.text(introLines.slice(0, 3), 58, 207, { lineHeightFactor: 1.45 });
  y = 252;
  const ensure = (needed) => {
    if (y + needed > CONTENT_BOTTOM) {
      doc.addPage(); drawContinuationHeader(doc, model); y = 68; return true;
    }
    return false;
  };
  // 01 · Datos
  drawSectionTitle(doc, '01', 'DATOS DEL APORTE', y + 4);
  y += 16;
  drawDetailsCard(doc, model, y);
  y += 112 + 14;
  // 02 · Detalle
  ensure(92);
  drawSectionTitle(doc, '02', 'DETALLE DEL APORTE', y + 4);
  y += 16;
  if (model.isMoney) {
    drawMoneyHighlight(doc, model, y);
    y += 78 + 10;
  } else {
    const tableX = PAGE.margin; const tableW = width - PAGE.margin * 2;
    const headerH = 22;
    const drawTableHeader = () => {
      fill(doc, COLORS.brand); doc.roundedRect(tableX, y, tableW, headerH, 5, 5, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.2); inkColor(doc, COLORS.white); doc.setCharSpace(0.4);
      doc.text('INSUMO', tableX + 12, y + 14); doc.text('CANTIDAD', tableX + 372, y + 14, { align: 'right' }); doc.text('UNIDAD', tableX + 424, y + 14); doc.setCharSpace(0);
      y += headerH;
    };
    drawTableHeader();
    model.items.forEach((item, index) => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8);
      const nameLines = doc.splitTextToSize(item.name, 300);
      const rowH = Math.max(23, nameLines.length * 11.2 + 11);
      if (ensure(rowH + 2)) drawTableHeader();
      if (index % 2 === 1) { fill(doc, COLORS.cream); doc.rect(tableX, y, tableW, rowH, 'F'); }
      inkColor(doc, COLORS.inkStrong); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8); doc.text(nameLines.slice(0, 2), tableX + 12, y + 14.5, { lineHeightFactor: 1.25 });
      doc.setFont('helvetica', 'bold'); doc.text(formatNumber(item.qty), tableX + 372, y + 14.5, { align: 'right' });
      doc.setFont('helvetica', 'normal'); doc.text(item.unit, tableX + 424, y + 14.5);
      strokeColor(doc, COLORS.line); doc.setLineWidth(0.4); doc.line(tableX, y + rowH, tableX + tableW, y + rowH);
      y += rowH;
    });
    y += 8;
    ensure(18);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.6); inkColor(doc, COLORS.muted);
    doc.text(model.itemsCount + ' insumo' + (model.itemsCount === 1 ? '' : 's') + ' recibido' + (model.itemsCount === 1 ? '' : 's') + ' en especie. Las cantidades se registran en la unidad indicada por la organización.', tableX, y);
    y += 12;
  }
  // Nota de estado
  ensure(46);
  drawBadgeNote(doc, model, y);
  y += 38 + 12;
  // 03 · Evidencia y trazabilidad
  ensure(100);
  drawSectionTitle(doc, '03', 'EVIDENCIA Y TRAZABILIDAD', y + 4);
  y += 16;
  const rows = [
    ['Referencia de respaldo', model.reference],
    ['Tipo de evidencia', model.evidenceType],
    ['Resumen de la evidencia', model.evidenceSummary]
  ];
  if (!model.isMoney && model.origin) rows.push(['Procedencia', model.origin]);
  if (model.message) rows.push(['Mensaje del donante', '"' + model.message + '"']);
  rows.push(['Consulta pública', ' ']);
  for (const [label, value] of rows) {
    const valueWidth = 338;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.3);
    const lines = label === 'Consulta pública' ? [] : doc.splitTextToSize(String(value || '—'), valueWidth);
    const rowH = Math.max(18, (label === 'Consulta pública' ? 2 : lines.length) * 11 + 6);
    if (ensure(rowH + 2)) { /* la nueva página ya está lista */ }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(6.8); inkColor(doc, COLORS.muted); doc.setCharSpace(0.35); doc.text(label.toLocaleUpperCase('es'), 44, y + 9); doc.setCharSpace(0);
    if (label === 'Consulta pública') {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.2); inkColor(doc, COLORS.brand);
    doc.textWithLink(model.publicUrl, 190, y + 9, { url: model.publicUrl, maxWidth: valueWidth });
    } else {
      inkColor(doc, COLORS.inkStrong); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.3);
      doc.text(lines, 190, y + 9, { lineHeightFactor: 1.3 });
    }
    y += rowH;
  }
  // La página de reconocimiento se emite siempre como hoja independiente para
  // que pueda imprimirse y entregarse como diploma, sin mezclarse con las tablas.
  doc.addPage();
  drawRecognitionPage(doc, model);
  drawFooter(doc, model);
  return doc;
}

let jsPdfLoading = null;

async function loadJsPdf() {
  if (typeof window === 'undefined' || typeof document === 'undefined') throw new Error('El acta PDF solo se puede generar en el navegador.');
  if (window.jspdf?.jsPDF) return window.jspdf.jsPDF;
  if (!jsPdfLoading) {
    jsPdfLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('../vendor/jspdf.umd.min.js', import.meta.url).href;
      script.async = true;
      script.onload = () => {
        if (window.jspdf?.jsPDF) resolve(window.jspdf.jsPDF);
        else reject(new Error('El generador de PDF se cargó, pero no se inicializó correctamente.'));
      };
      script.onerror = () => reject(new Error('No se pudo cargar el generador de PDF. Comprueba la conexión o recarga la página.'));
      document.head.appendChild(script);
    }).catch((error) => { jsPdfLoading = null; throw error; });
  }
  return jsPdfLoading;
}

export async function createActaDocument({ record, collection, campaign = null, organization = null, state = null, now = new Date() } = {}) {
  const model = buildActaModel({ record, collection, campaign, organization, state, now });
  const jsPDF = await loadJsPdf();
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  doc.setProperties({
    title: 'Acta de recepción de donación · ' + model.folio,
    subject: model.typeLabel + ' · ' + model.campaignTitle,
    author: model.siteName,
    creator: model.siteName + ' · ' + model.folio,
    keywords: 'Cuenta Clara, acta, donación, reconocimiento, ' + model.folio
  });
  drawActa(doc, model);
  return { doc, model };
}

export async function downloadDonationActa(options = {}) {
  const { doc, model } = await createActaDocument(options);
  const filename = 'acta-donacion-' + model.folio.toLowerCase() + '.pdf';
  doc.save(filename);
  return { filename, folio: model.folio, model };
}
