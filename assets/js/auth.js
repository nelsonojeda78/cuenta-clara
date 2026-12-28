/**
 * Cuenta Clara · autenticación local de demostración (v0.2, vigente en v0.3)
 *
 * IMPORTANTE: en la demo las cuentas viven en localStorage. El hash PBKDF2 evita
 * guardar contraseñas en claro, pero NO es una frontera de seguridad: cualquiera con
 * acceso al navegador puede editar el almacenamiento. Para producción se requiere un
 * proveedor de identidad y una base de datos con RLS (ver docs/arquitectura.md).
 */

const AUTH_KEY = 'cuenta-clara:auth:v1';
const SESSION_KEY = 'cuenta-clara:session:v1';
const SESSION_HOURS = 8;
const ITERATIONS = 120000;

export const ROLE_META = Object.freeze({
  admin: { label: 'Administración', short: 'Admin', description: 'Configura organizaciones, equipo, campañas y puede moderar cualquier organización. No puede verificar registros propios.' },
  moderator: { label: 'Moderación', short: 'Moderación', description: 'Revisa, verifica, rechaza o retira registros de su ámbito, edita campañas y configura su contacto por WhatsApp. No puede verificar registros propios.' },
  editor: { label: 'Editor/a', short: 'Editor', description: 'Crea y edita campañas, donaciones y entregas de su organización. Sus registros quedan pendientes hasta que otra persona los verifique.' }
});

export const DEMO_ACCOUNTS = Object.freeze([
  { label: 'Administración', email: 'admin@cuentaclara.ec', password: 'AdminDemo2026!', role: 'admin', hint: 'Organizaciones, equipo, campañas y moderación global.' },
  { label: 'Moderación', email: 'moderador@cuentaclara.ec', password: 'ModeradorDemo2026!', role: 'moderator', hint: 'Revisa y verifica registros de todas las organizaciones.' },
  { label: 'Editor · Manabí', email: 'editora@cuentaclara.ec', password: 'EditorDemo2026!', role: 'editor', hint: 'Crea campañas y registros para Red Raíz Costera.' },
  { label: 'Editor · Esmeraldas', email: 'editor.esmeraldas@cuentaclara.ec', password: 'EditorDemo2026!', role: 'editor', hint: 'Crea campañas y registros para Juntanza Esmeraldas.' }
]);

const DEMO_USER_DEFS = [
  { id: 'usr-admin', name: 'Administración Cuenta Clara', email: DEMO_ACCOUNTS[0].email, password: DEMO_ACCOUNTS[0].password, role: 'admin', organizationId: null },
  { id: 'usr-moderator', name: 'Moderación Cuenta Clara', email: DEMO_ACCOUNTS[1].email, password: DEMO_ACCOUNTS[1].password, role: 'moderator', organizationId: null },
  { id: 'usr-editor', name: 'Editora Red Raíz Costera', email: DEMO_ACCOUNTS[2].email, password: DEMO_ACCOUNTS[2].password, role: 'editor', organizationId: 'raiz-costera' },
  { id: 'usr-editor-esmeraldas', name: 'Editor Juntanza Esmeraldas', email: DEMO_ACCOUNTS[3].email, password: DEMO_ACCOUNTS[3].password, role: 'editor', organizationId: 'juntanza-esmeraldas' }
];

let authDb = null;
let currentUser = null;
let session = null;
let initialized = false;
let listeners = new Set();

function byteToHex(bytes) {
  let out = '';
  for (const value of bytes) out += value.toString(16).padStart(2, '0');
  return out;
}

function hexToBytes(hex) {
  const length = Math.floor(String(hex).length / 2);
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) out[i] = parseInt(String(hex).substring(i * 2, i * 2 + 2), 16);
  return out;
}

function randomHex(byteCount = 16) {
  const bytes = new Uint8Array(byteCount);
  globalThis.crypto.getRandomValues(bytes);
  return byteToHex(bytes);
}

export async function hashPassword(password, saltHex, iterations = ITERATIONS) {
  const encoder = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey('raw', encoder.encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await globalThis.crypto.subtle.deriveBits({ name: 'PBKDF2', salt: hexToBytes(saltHex), iterations, hash: 'SHA-256' }, key, 256);
  return byteToHex(new Uint8Array(bits));
}

async function verifyPassword(password, user) {
  const computed = await hashPassword(password, user.passwordSalt, user.passwordIterations || ITERATIONS);
  const expected = String(user.passwordHash || '');
  if (computed.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i += 1) diff |= computed.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function storage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

function readJson(key) {
  try {
    const raw = storage()?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  const area = storage();
  if (!area) throw new Error('El almacenamiento local no está disponible en este navegador.');
  try {
    area.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error('No se pudo guardar la sesión en este navegador. Revisa el espacio disponible o la privacidad.');
  }
}

function removeKey(key) {
  try { storage()?.removeItem(key); } catch { /* almacenamiento bloqueado */ }
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    organizationId: user.organizationId || null,
    active: user.active !== false,
    createdAt: user.createdAt || null,
    updatedAt: user.updatedAt || null,
    lastLoginAt: user.lastLoginAt || null
  };
}

function validAuthDb(value) {
  return Boolean(value) && typeof value === 'object' && value.version === 1 && Array.isArray(value.users) && value.users.length > 0;
}

function validEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!email || email.length > 120) return false;
  const at = email.indexOf('@');
  if (at < 1 || at !== email.lastIndexOf('@') || at === email.length - 1) return false;
  const domain = email.slice(at + 1);
  return domain.indexOf('.') > 0 && !domain.endsWith('.') && !domain.includes('..') && !email.includes(' ');
}

export function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

export function validatePassword(password) {
  const text = String(password || '');
  if (text.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(text)) return 'La contraseña debe incluir al menos una letra.';
  if (!/[0-9]/.test(text)) return 'La contraseña debe incluir al menos un número.';
  return '';
}

export function normalizeRole(value) {
  return Object.prototype.hasOwnProperty.call(ROLE_META, value) ? value : null;
}

export function normalizeOrganizationForRole(role, organizationId) {
  if (role === 'admin') return null;
  const org = String(organizationId || '').trim();
  if (role === 'editor' && !org) throw new Error('Un editor debe pertenecer a una organización.');
  return org || null;
}

async function seedAuthDb() {
  const users = [];
  for (const definition of DEMO_USER_DEFS) {
    const salt = randomHex(16);
    users.push({
      id: definition.id,
      name: definition.name,
      email: normalizeEmail(definition.email),
      passwordHash: await hashPassword(definition.password, salt),
      passwordSalt: salt,
      passwordIterations: ITERATIONS,
      role: definition.role,
      organizationId: definition.organizationId || null,
      active: true,
      createdAt: '2026-12-27T09:00:00-05:00',
      updatedAt: '2026-12-27T09:00:00-05:00'
    });
  }
  return { version: 1, users };
}

function readSessionUser() {
  const raw = readJson(SESSION_KEY);
  if (!raw || !raw.userId || !raw.expiresAt || new Date(raw.expiresAt).getTime() <= Date.now()) {
    removeKey(SESSION_KEY);
    return null;
  }
  const rawUser = authDb?.users.find((user) => user.id === raw.userId);
  if (!rawUser || rawUser.active === false) {
    removeKey(SESSION_KEY);
    return null;
  }
  return rawUser;
}

function notifyAuth() {
  for (const listener of Array.from(listeners)) {
    try { listener(currentUser); } catch (error) { console.error('Error en suscripción de autenticación:', error); }
  }
}

function attachAuthListeners() {
  if (typeof window === 'undefined' || attachAuthListeners.done) return;
  attachAuthListeners.done = true;
  window.addEventListener('storage', (event) => {
    if (event.key !== AUTH_KEY && event.key !== SESSION_KEY) return;
    const nextDb = readJson(AUTH_KEY);
    if (validAuthDb(nextDb)) authDb = nextDb;
    const rawUser = readSessionUser();
    currentUser = rawUser ? publicUser(rawUser) : null;
    session = rawUser ? readJson(SESSION_KEY) : null;
    notifyAuth();
  });
}

export async function initAuth() {
  if (initialized && authDb) {
    currentUser = readSessionUser() ? publicUser(readSessionUser()) : null;
    return currentUser;
  }
  initialized = true;
  attachAuthListeners();
  let stored = readJson(AUTH_KEY);
  if (!validAuthDb(stored)) {
    stored = await seedAuthDb();
    writeJson(AUTH_KEY, stored);
  }
  authDb = stored;
  const rawUser = readSessionUser();
  currentUser = rawUser ? publicUser(rawUser) : null;
  session = rawUser ? readJson(SESSION_KEY) : null;
  return currentUser;
}

export function getCurrentUser() {
  return currentUser;
}

export function subscribeAuth(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function login(email, password) {
  if (!authDb) await initAuth();
  const normalized = normalizeEmail(email);
  const rawUser = authDb.users.find((user) => user.email === normalized);
  // Se calcula siempre PBKDF2 para no filtrar por tiempo si el correo existe.
  const salt = rawUser?.passwordSalt || '00000000000000000000000000000000';
  const enteredHash = await hashPassword(password, salt, rawUser?.passwordIterations || ITERATIONS);
  const matches = Boolean(rawUser) && rawUser.active !== false && rawUser.passwordHash === enteredHash;
  if (!matches) throw new Error('Correo o contraseña incorrectos.');
  rawUser.lastLoginAt = new Date().toISOString();
  writeJson(AUTH_KEY, authDb);
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600 * 1000).toISOString();
  session = { token: randomHex(24), userId: rawUser.id, issuedAt: new Date().toISOString(), expiresAt };
  writeJson(SESSION_KEY, session);
  currentUser = publicUser(rawUser);
  notifyAuth();
  return currentUser;
}

export function logout() {
  removeKey(SESSION_KEY);
  session = null;
  currentUser = null;
  notifyAuth();
}

export function getSessionMeta() {
  return session ? { ...session } : null;
}

export function listUsers() {
  return (authDb?.users || []).map(publicUser);
}

export function getUserById(id) {
  return publicUser(authDb?.users.find((user) => user.id === id)) || null;
}

export function getActorLabel(id) {
  if (!id || id === 'seed') return 'Equipo de ejemplo';
  const user = authDb?.users.find((entry) => entry.id === id);
  return user ? user.name : 'Cuenta eliminada';
}

function requireAdmin() {
  if (!currentUser || currentUser.role !== 'admin') throw new Error('Solo la administración puede realizar esta acción.');
  if (!authDb) throw new Error('La autenticación aún no está inicializada.');
}

function assertActiveAdminRemains(nextUsers) {
  if (!nextUsers.some((user) => user.role === 'admin' && user.active !== false)) {
    throw new Error('Debe quedar al menos una cuenta de administración activa.');
  }
}

function prepareUserPatch(raw, patch, fallbackId = '') {
  if (!raw || typeof raw !== 'object') raw = {};
  const isNew = !fallbackId;
  const name = String(patch.name !== undefined ? patch.name : (raw.name || '')).trim();
  if (name.length < 3 || name.length > 80) throw new Error('El nombre debe tener entre 3 y 80 caracteres.');
  const email = normalizeEmail(patch.email !== undefined ? patch.email : (raw.email || ''));
  if (!validEmail(email)) throw new Error('Ingresa un correo electrónico válido.');
  const role = normalizeRole(patch.role !== undefined ? patch.role : raw.role);
  if (!role) throw new Error('Selecciona un rol válido.');
  let organizationId = patch.organizationId !== undefined ? patch.organizationId : raw.organizationId;
  organizationId = normalizeOrganizationForRole(role, organizationId);
  const active = patch.active !== undefined ? Boolean(patch.active) : (raw.active !== false);
  return { isNew, name, email, role, organizationId, active };
}

export async function createUser(input) {
  requireAdmin();
  const prepared = prepareUserPatch(null, input, '');
  if (authDb.users.some((user) => user.email === prepared.email)) throw new Error('Ya existe una cuenta con ese correo.');
  const passwordError = validatePassword(input.password);
  if (passwordError) throw new Error(passwordError);
  const salt = randomHex(16);
  const now = new Date().toISOString();
  const user = {
    id: 'usr-' + Date.now().toString(36) + '-' + randomHex(2),
    name: prepared.name, email: prepared.email, passwordHash: await hashPassword(input.password, salt),
    passwordSalt: salt, passwordIterations: ITERATIONS, role: prepared.role,
    organizationId: prepared.organizationId, active: prepared.active, createdAt: now, updatedAt: now,
    createdBy: currentUser.id
  };
  authDb.users.push(user);
  writeJson(AUTH_KEY, authDb);
  notifyAuth();
  return publicUser(user);
}

export async function updateUser(id, patch) {
  requireAdmin();
  const user = authDb?.users.find((entry) => entry.id === id);
  if (!user) throw new Error('No se encontró la cuenta.');
  const merged = { ...user, ...patch };
  const prepared = prepareUserPatch(user, merged, id);
  if (prepared.email !== user.email && authDb.users.some((entry) => entry.id !== id && entry.email === prepared.email)) {
    throw new Error('Ya existe una cuenta con ese correo.');
  }
  if (id === currentUser.id && (prepared.role !== 'admin' || prepared.active === false)) {
    throw new Error('No puedes quitarte a ti mismo el acceso de administración ni desactivar tu cuenta.');
  }
  const { isNew: _marker, ...patchData } = prepared;
  const nextUsers = authDb.users.map((entry) => entry.id === id ? { ...entry, ...patchData, updatedAt: new Date().toISOString() } : entry);
  assertActiveAdminRemains(nextUsers);
  if (patch.password !== undefined && String(patch.password) !== '') {
    const passwordError = validatePassword(patch.password);
    if (passwordError) throw new Error(passwordError);
    const salt = randomHex(16);
    prepared.passwordHash = await hashPassword(patch.password, salt);
    prepared.passwordSalt = salt;
    prepared.passwordIterations = ITERATIONS;
  }
  const nextUser = nextUsers.find((entry) => entry.id === id);
  Object.assign(nextUser, { passwordHash: prepared.passwordHash || nextUser.passwordHash, passwordSalt: prepared.passwordSalt || nextUser.passwordSalt, passwordIterations: prepared.passwordIterations || nextUser.passwordIterations });
  authDb.users = nextUsers;
  writeJson(AUTH_KEY, authDb);
  if (id === currentUser.id) currentUser = publicUser(nextUser);
  notifyAuth();
  return publicUser(nextUser);
}

export async function resetAuthDemo() {
  authDb = await seedAuthDb();
  writeJson(AUTH_KEY, authDb);
  removeKey(SESSION_KEY);
  currentUser = null;
  session = null;
  notifyAuth();
}

export function isAdmin(user = currentUser) {
  return Boolean(user) && user.role === 'admin';
}

export function isGlobalModerator(user = currentUser) {
  return Boolean(user) && user.role === 'moderator' && !user.organizationId;
}

export function roleLabel(role) {
  return ROLE_META[role]?.short || 'Sin rol';
}

export function canAccessOrganization(user, organizationId) {
  if (!user) return false;
  if (user.role === 'admin' || isGlobalModerator(user)) return true;
  return Boolean(organizationId) && user.organizationId === organizationId;
}

export function canManageTeam(user = currentUser) {
  return isAdmin(user);
}

export function canManageOrganizations(user = currentUser) {
  return isAdmin(user);
}

export function canEditCampaign(user, campaign) {
  if (!user || !campaign) return false;
  if (user.role === 'admin' || isGlobalModerator(user)) return true;
  if (user.role !== 'editor' && user.role !== 'moderator') return false;
  return Boolean(user.organizationId) && user.organizationId === campaign.organizacionId;
}

/** Eliminar una campaña sin movimientos sigue reservado a quien pertenece a la organización. */
export function canDeleteCampaign(user, campaign) {
  if (!user || !campaign) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'editor' && user.role !== 'moderator') return false;
  return Boolean(user.organizationId) && user.organizationId === campaign.organizacionId;
}

export function canCreateCampaign(user = currentUser) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return (user.role === 'editor' || user.role === 'moderator') && Boolean(user.organizationId);
}

export function canModerateCampaign(user, campaign) {
  if (!user || !campaign) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'moderator') return false;
  return !user.organizationId || user.organizationId === campaign.organizacionId;
}

export function canCreateRecord(user, campaign) {
  if (!user || !campaign || campaign.estado !== 'activa') return false;
  if (user.role === 'admin') return true;
  return user.role === 'editor' && Boolean(user.organizationId) && user.organizationId === campaign.organizacionId;
}

export function canModerateRecord(user, record, campaign) {
  return Boolean(record) && canModerateCampaign(user, campaign);
}

export function canVerifyRecord(user, record, campaign) {
  if (!canModerateCampaign(user, campaign)) return false;
  return record.createdBy !== user.id;
}

export function canEditRecord(user, record, campaign) {
  if (!user || !record || !campaign || record.verified === true) return false;
  if (user.role === 'admin') return true;
  return user.role === 'editor' && Boolean(user.organizationId) && user.organizationId === campaign.organizacionId;
}

export function scopeStateForUser(fullState, user) {
  if (!fullState || !user) return fullState;
  if (user.role === 'admin' || isGlobalModerator(user)) return fullState;
  const orgId = user.organizationId;
  if (!orgId) {
    return { ...fullState, campaigns: [], organizations: [], moneyDonations: [], inKindDonations: [], moneyDeliveries: [], inKindDeliveries: [] };
  }
  const campaigns = fullState.campaigns.filter((campaign) => campaign.organizacionId === orgId);
  const ids = new Set(campaigns.map((campaign) => campaign.id));
  const filter = (list) => list.filter((record) => ids.has(record.campaignId));
  return {
    ...fullState,
    organizations: fullState.organizations.filter((org) => org.id === orgId),
    campaigns,
    moneyDonations: filter(fullState.moneyDonations),
    inKindDonations: filter(fullState.inKindDonations),
    moneyDeliveries: filter(fullState.moneyDeliveries),
    inKindDeliveries: filter(fullState.inKindDeliveries)
  };
}
