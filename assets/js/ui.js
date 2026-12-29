import { formatUSD, formatDate, formatNumber, summarizeItems } from './data.js';

const ICONS = {
  'arrow-right': '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  'arrow-up-right': '<path d="M7 17 17 7"/><path d="M7 7h10v10"/>',
  'check': '<path d="m5 12 4 4L19 6"/>',
  'check-circle': '<circle cx="12" cy="12" r="9.5"/><path d="m8.5 12 2.4 2.4 4.6-5"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.6 1.1-1.1a5.5 5.5 0 0 0-.1-7.7Z"/>',
  'shield-check': '<path d="M20 13c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V5l8-3 8 3v8Z"/><path d="m9 12 2 2 4-4"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  package: '<path d="m7.5 4.3 9 5.2"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  'map-pin': '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
  droplet: '<path d="M12 2.8S5.5 9.5 5.5 14.6a6.5 6.5 0 0 0 13 0C18.5 9.5 12 2.8 12 2.8Z"/>',
  utensils: '<path d="M4 3v7a3 3 0 0 0 3 3v8"/><path d="M4 3v7"/><path d="M7 3v7"/><path d="M10 3v7a3 3 0 0 1-3 3"/><path d="M18 3c-2 5-2 9 0 11v10"/><path d="M18 3c2 2 2 6 0 9"/>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z"/><path d="M9 21v-7h6v7"/>',
  cross: '<circle cx="12" cy="12" r="9.5"/><path d="M12 8v8"/><path d="M8 12h8"/>',
  sparkles: '<path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/><path d="m5 2 .6 1.8L7.5 4.5 5.7 5.2 5 7l-.7-1.8L2.5 4.5l1.8-.7Z"/>',
  menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
  x: '<path d="m6 6 12 12"/><path d="m18 6-12 12"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  upload: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  filter: '<path d="M3 5h18"/><path d="M6 12h12"/><path d="M10 19h4"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'external-link': '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  refresh: '<path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M6.1 8.3A7.5 7.5 0 0 1 19 10"/><path d="M17.9 15.7A7.5 7.5 0 0 1 5 14"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  leaf: '<path d="M20 3c-8 0-14 5-14 12 0 2 .6 4 2 6 0-6 4-10 10-12-5 3-8 6-9 11 3 1 6 0 8-2 3-3 3-8 3-15Z"/>',
  banknote: '<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01"/><path d="M18 15v.01"/>',
  boxes: '<path d="m7.5 4.3 9 5.2"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  'clipboard-check': '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2"/><path d="m9 13 2 2 4-4"/>',
  settings: '<path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/>',
  'layout-dashboard': '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6"/><path d="M12 7.5v.01"/>',
  alert: '<path d="M10.3 3.8 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4"/><path d="m8.2 13.2 7.6 4.4"/>',
  'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h8"/>',
  'trending-up': '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 15H6L5 6"/><path d="M10 11v5"/><path d="M14 11v5"/>',
  'circle-check-big': '<circle cx="12" cy="12" r="9.5"/><path d="m8 12 2.8 2.8L16 9"/>',
  'corner-down-right': '<path d="m15 10 5 5-5 5"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/>',
  'log-out': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/>',
  pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/><path d="m15 5 3 3"/>',
  'user-plus': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6"/><path d="M22 11h-6"/>',
  building: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M9 7h2"/><path d="M13 7h2"/><path d="M9 11h2"/><path d="M13 11h2"/><path d="M9 15h2"/><path d="M13 15h2"/><path d="M10 21v-3h4v3"/>',
  'key-round': '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9"/><path d="m17 6 3 3"/><path d="m14 9 2 2"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-1.5 3L16 10H5"/>',
  whatsapp: '<path d="M20.5 11.6a8.4 8.4 0 0 1-12.4 7.4L3.5 20.5l1.5-4.5a8.4 8.4 0 1 1 15.5-4.4Z"/><path d="M9.2 8.2c.3-.6.6-.6.9-.6h.5c.2 0 .4 0 .6.5l.8 1.9c.1.3 0 .5-.1.7l-.5.6c-.1.2-.2.3 0 .6.5.9 1.4 1.8 2.4 2.3.3.2.5.2.7 0l.6-.7c.2-.2.4-.2.7-.1l1.8.9c.4.2.4.4.4.6 0 .4-.3 1.2-.7 1.5-.4.3-1 .5-1.6.5-.4 0-.9 0-1.6-.2-.7-.2-1.8-.7-2.8-1.7-1-1-1.8-2.1-2.2-2.9-.4-.8-.4-1.5-.4-1.9 0-.5.2-1.1.5-1.6Z"/>',
  wifi: '<path d="M2.5 8.5a15 15 0 0 1 19 0"/><path d="M5.5 12a10.5 10.5 0 0 1 13 0"/><path d="M8.5 15.5a6 6 0 0 1 7 0"/><circle cx="12" cy="19" r="1"/>',
  'wifi-off': '<path d="M3 3l18 18"/><path d="M8.5 15.5a6 6 0 0 1 7 0"/><path d="M5.5 12a10.5 10.5 0 0 1 2.4-2"/><path d="M12 8.5c2.2 0 4.3.8 6 2.3"/><path d="M2.5 8.5a15 15 0 0 1 4.1-2.7"/><path d="M12 4a15 15 0 0 1 9.5 4.5"/><circle cx="12" cy="19" r="1"/>',
  cloud: '<path d="M17.5 19H7a5 5 0 0 1-.7-9.95A6.5 6.5 0 0 1 19 10.5a4.25 4.25 0 0 1-1.5 8.5Z"/>',
  'cloud-off': '<path d="M3 3l18 18"/><path d="M8.2 6.3A6.5 6.5 0 0 1 19 10.5a4.25 4.25 0 0 1 1.2 7.7"/><path d="M17.5 19H7a5 5 0 0 1-3.4-8.65"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z"/><path d="M9 8h6"/><path d="M9 12h6"/><path d="M9 16h3"/>',
  award: '<circle cx="12" cy="9" r="5.5"/><path d="m8.5 13.5-1.5 7 5-2.5 5 2.5-1.5-7"/><path d="m10.2 9 1.3 1.3 2.4-2.5"/>'
};

export function icon(name, className = '') {
  return '<svg class="icon ' + className + '" aria-hidden="true" focusable="false"><use href="#i-' + name + '"></use></svg>';
}

export function iconSprite() {
  const symbols = Object.entries(ICONS).map(([name, paths]) => '<symbol id="i-' + name + '" viewBox="0 0 24 24">' + paths + '</symbol>').join('');
  return '<svg class="icon-sprite" aria-hidden="true" focusable="false" width="0" height="0">' + symbols + '</svg>';
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function toast(message, type = 'success') {
  let root = document.getElementById('toast-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toast-root';
    root.className = 'toast-root';
    root.setAttribute('aria-live', 'polite');
    document.body.appendChild(root);
  }
  const el = document.createElement('div');
  el.className = 'toast toast-' + type;
  const glyph = type === 'error' ? 'alert' : type === 'info' ? 'info' : 'check-circle';
  el.innerHTML = icon(glyph) + '<span>' + escapeHtml(message) + '</span>';
  root.appendChild(el);
  window.setTimeout(() => {
    el.classList.add('is-leaving');
    window.setTimeout(() => el.remove(), 180);
  }, 4200);
}

export function openDialog({ title = '', content = '', size = 'md', footer = '', onReady = null, description = '' }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog dialog-' + size;
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.innerHTML = [
    '<div class="dialog-panel">',
    '  <header class="dialog-head">',
    '    <div>',
    '      <h2 id="dialog-title" class="dialog-title">' + escapeHtml(title) + '</h2>',
    description ? '      <p class="dialog-desc">' + escapeHtml(description) + '</p>' : '',
    '    </div>',
    '    <button type="button" class="icon-btn dialog-close" data-dialog-close aria-label="Cerrar">' + icon('x') + '</button>',
    '  </header>',
    '  <div class="dialog-body">' + content + '</div>',
    footer ? '  <footer class="dialog-footer">' + footer + '</footer>' : '',
    '</div>'
  ].join('\n');
  function close() {
    if (dialog.open) dialog.close();
  }
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  });
  dialog.querySelectorAll('[data-dialog-close]').forEach((button) => button.addEventListener('click', close));
  document.body.appendChild(dialog);
  document.documentElement.classList.add('modal-open');
  dialog.addEventListener('close', () => {
    if (!document.querySelector('dialog[open]')) document.documentElement.classList.remove('modal-open');
  }, { once: true });
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  // En móvil el cuerpo del diálogo es la única zona desplazable de la hoja.
  // Si su contenido no cabe, debe poder recibir foco por teclado (WCAG 2.1.1).
  const dialogBody = dialog.querySelector('.dialog-body');
  if (dialogBody && dialogBody.scrollHeight > dialogBody.clientHeight + 1) dialogBody.tabIndex = 0;
  if (typeof onReady === 'function') onReady(dialog, close);
  window.setTimeout(() => dialog.querySelector('[data-autofocus]')?.focus(), 30);
  return { dialog, close };
}

export function confirmDialog({ title, message, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', tone = 'primary' }) {
  return new Promise((resolve) => {
    let settled = false;
    const { dialog, close } = openDialog({
      title,
      size: 'sm',
      content: '<p class="confirm-message">' + escapeHtml(message) + '</p>',
      footer: '<button type="button" class="btn btn-quiet" data-cancel>' + escapeHtml(cancelLabel) + '</button><button type="button" class="btn ' + (tone === 'danger' ? 'btn-danger' : 'btn-primary') + '" data-confirm>' + escapeHtml(confirmLabel) + '</button>',
      onReady(dialogEl) {
        dialogEl.querySelector('[data-cancel]').addEventListener('click', () => close());
        dialogEl.querySelector('[data-confirm]').addEventListener('click', () => {
          settled = true;
          close();
          resolve(true);
        });
      }
    });
    dialog.addEventListener('close', () => {
      if (!settled) resolve(false);
    }, { once: true });
  });
}

export function downloadFile(filename, contents, mime = 'text/plain;charset=utf-8') {
  const blob = contents instanceof Blob ? contents : new Blob([contents], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    return ok;
  }
}

export function openEvidenceDialog(movement, state) {
  const campaign = state.campaigns.find((item) => item.id === movement.campaignId);
  const verified = movement.verified;
  const evidence = movement.evidence || {};
  const parts = [];
  parts.push('<div class="evidence-hero ' + (verified ? 'is-verified' : 'is-pending') + '">');
  parts.push('  <span class="status-badge ' + (verified ? 'status-verified' : 'status-pending') + '">' + icon(verified ? 'check-circle' : 'clock') + (verified ? 'Verificado' : 'Por verificar') + '</span>');
  parts.push('  <p>' + (verified ? 'Este movimiento fue revisado y ya forma parte del libro público.' : 'Este movimiento aún no se publica ni suma en los totales públicos.') + '</p>');
  parts.push('</div>');
  parts.push('<dl class="evidence-grid">');
  parts.push('  <div><dt>Movimiento</dt><dd>' + escapeHtml(movement.title) + '</dd></div>');
  parts.push('  <div><dt>Campaña</dt><dd>' + escapeHtml(campaign ? campaign.titulo : movement.campaignId) + '</dd></div>');
  parts.push('  <div><dt>Fecha</dt><dd>' + escapeHtml(formatDate(movement.date)) + '</dd></div>');
  if (movement.type === 'money') parts.push('  <div><dt>Monto</dt><dd class="num">' + formatUSD(movement.amount || 0) + '</dd></div>');
  if (movement.type === 'kind') parts.push('  <div class="evidence-wide"><dt>Insumos</dt><dd>' + movement.items.map((item) => escapeHtml(formatNumber(item.qty) + ' ' + item.unit + ' · ' + item.name)).join('<br>') + '</dd></div>');
  if (movement.destination) parts.push('  <div><dt>Destino</dt><dd>' + escapeHtml(movement.destination) + '</dd></div>');
  parts.push('  <div><dt>Referencia</dt><dd>' + escapeHtml(evidence.ref || 'Registro verificado') + '</dd></div>');
  parts.push('  <div><dt>Tipo de respaldo</dt><dd>' + escapeHtml(evidence.tipo || 'Evidencia de la organización') + '</dd></div>');
  parts.push('  <div class="evidence-wide"><dt>Resumen de la evidencia</dt><dd>' + escapeHtml(evidence.resumen || 'Sin detalle adicional.') + '</dd></div>');
  if (campaign) parts.push('  <div class="evidence-wide"><dt>Organización responsable</dt><dd>' + escapeHtml((state.organizations || []).find((org) => org.id === campaign.organizacionId)?.nombre || 'Organización de la campaña') + '</dd></div>');
  parts.push('</dl>');
  if (movement.issueUrl) parts.push('<a class="btn btn-secondary btn-full" target="_blank" rel="noopener" href="' + escapeHtml(movement.issueUrl) + '">' + icon('external-link') + 'Abrir registro original en GitHub</a>');
  parts.push('<p class="fine-print">' + (state.campaigns.some((item) => item.centros?.some((centro) => centro.nombre.includes('ejemplo'))) ? 'Evidencia de demostración: el contenido y las cifras son ficticios.' : 'La evidencia corresponde al respaldo publicado por la organización responsable.') + '</p>');
  return openDialog({
    title: 'Detalle del movimiento',
    size: 'sm',
    content: parts.join('\n'),
    footer: '<button type="button" class="btn btn-primary" data-dialog-close>Cerrar</button>'
  });
}
