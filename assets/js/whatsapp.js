/**
 * Canal de contacto por WhatsApp de una campaña.
 * Es un enlace wa.me: Cuenta Clara no envía mensajes ni procesa pagos.
 * El canal solo se publica cuando la campaña está activa y fue configurado
 * por administración o moderación desde el panel.
 */

export const WHATSAPP_NUMBER_MIN = 8;
export const WHATSAPP_NUMBER_MAX = 15;
export const WHATSAPP_CONTACT_MAX = 80;
export const WHATSAPP_MESSAGE_MAX = 300;

export function normalizeWhatsappNumber(value) {
  return String(value ?? '').replace(/\D/g, '');
}

export function defaultWhatsappMessage(campaign = {}) {
  const title = String(campaign.titulo || 'esta campaña').replace(/\s+/g, ' ').trim();
  return 'Hola, quisiera coordinar un donativo (monetario o en especie) para la campaña "' + title + '" que vi en Cuenta Clara. ¿Me pueden indicar cómo hacerlo?';
}

/**
 * Normaliza y valida el canal recibido del formulario o de una importación.
 * Devuelve null si el número está vacío. Lanza un error legible si está incompleto.
 */
export function normalizeWhatsappChannel(input, { campaign = null } = {}) {
  if (input === null || input === undefined) return null;
  const source = typeof input === 'string' ? { numero: input } : input;
  if (typeof source !== 'object' || Array.isArray(source)) throw new Error('El canal de WhatsApp no tiene un formato válido.');
  const numero = normalizeWhatsappNumber(source.numero);
  const contacto = String(source.contacto ?? '').replace(/\s+/g, ' ').trim();
  const mensaje = String(source.mensaje ?? '').trim();
  // Dejar el número vacío oculta el botón; el contacto y el mensaje se conservan
  // en el formulario durante la edición, pero no se publican ni se guardan.
  if (!numero) return null;
  if (numero.length < WHATSAPP_NUMBER_MIN || numero.length > WHATSAPP_NUMBER_MAX) throw new Error('El número de WhatsApp debe tener entre 8 y 15 dígitos, con código de país y sin el signo +.');
  if (numero.startsWith('0')) throw new Error('El número de WhatsApp debe incluir el código de país y no puede empezar por 0. Ejemplo: 593 99 123 4567.');
  if (contacto.length < 2) throw new Error('Indica el nombre de la persona, equipo u organización que atenderá por WhatsApp.');
  if (contacto.length > WHATSAPP_CONTACT_MAX) throw new Error('El nombre del contacto de WhatsApp no puede superar los ' + WHATSAPP_CONTACT_MAX + ' caracteres.');
  if (mensaje.length > WHATSAPP_MESSAGE_MAX) throw new Error('El mensaje prellenado de WhatsApp no puede superar los ' + WHATSAPP_MESSAGE_MAX + ' caracteres.');
  return { numero, contacto, mensaje: mensaje || defaultWhatsappMessage(campaign || {}) };
}

/** URL wa.me lista para abrir, o null si el canal no aplica. */
export function buildWhatsappUrl(campaign) {
  if (!campaign || (campaign.estado && campaign.estado !== 'activa')) return null;
  const channel = campaign.whatsapp;
  if (!channel || typeof channel !== 'object') return null;
  const digits = normalizeWhatsappNumber(channel.numero);
  if (digits.length < WHATSAPP_NUMBER_MIN || digits.length > WHATSAPP_NUMBER_MAX || digits.startsWith('0')) return null;
  const message = String(channel.mensaje || '').trim() || defaultWhatsappMessage(campaign);
  return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(message);
}

/** Presentación legible del número para el panel (nunca se usa para el enlace). */
export function formatWhatsappNumber(value) {
  const digits = normalizeWhatsappNumber(value);
  if (!digits) return '';
  if (digits.startsWith('593') && digits.length >= 11) {
    const rest = digits.slice(3);
    return ('+593 ' + [rest.slice(0, 2), rest.slice(2, 5), rest.slice(5)].filter(Boolean).join(' ')).trim();
  }
  // Sin tabla de países propia: para otros prefijos se muestra el número completo
  // con + para no inventar una agrupación incorrecta.
  return '+' + digits;
}

export function isExampleWhatsappChannel(campaign) {
  const contact = String(campaign?.whatsapp?.contacto || '');
  return /ejemplo|demo|ficticio/i.test(contact) || String(campaign?.whatsapp?.numero || '') === '593000000000';
}
