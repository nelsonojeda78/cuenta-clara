#!/usr/bin/env node
/**
 * Valida un issue de registro de Cuenta Clara y actualiza sus etiquetas.
 * Lo ejecuta .github/workflows/validate-record.yml con el GITHUB_TOKEN del repositorio.
 * No publica nada: solo una persona mantenedora puede añadir la etiqueta "verificado".
 */
import { parseIssueBody, validateRecord } from '../assets/js/github.js';

const token = process.env.GITHUB_TOKEN;
const repository = process.env.GITHUB_REPOSITORY || '';
const issueNumber = Number(process.env.ISSUE_NUMBER || 0);
const action = process.env.EVENT_ACTION || '';
const API = 'https://api.github.com';
const LABEL_VALID = 'registro-valido';
const LABEL_INVALID = 'registro-invalido';
const LABEL_VERIFIED = 'verificado';
const COMMENT_MARKER = '<!-- cuenta-clara:validacion -->';

if (!token || !repository.includes('/') || !issueNumber) {
  console.error('Faltan GITHUB_TOKEN, GITHUB_REPOSITORY o ISSUE_NUMBER.');
  process.exit(1);
}

const [owner, repo] = repository.split('/');
const headers = {
  Authorization: 'Bearer ' + token,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'cuenta-clara-validator'
};

async function github(path, options = {}) {
  const response = await fetch(API + path, {
    method: options.method || 'GET',
    headers: { ...headers, ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  let data = null;
  const text = await response.text();
  if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  if (!response.ok && response.status !== 404 && response.status !== 422) {
    throw new Error('GitHub ' + response.status + ' en ' + (options.method || 'GET') + ' ' + path + ': ' + (typeof data === 'object' ? data.message : data));
  }
  return { status: response.status, ok: response.ok, data };
}

async function ensureLabel(name, color, description) {
  await github('/repos/' + owner + '/' + repo + '/labels', {
    method: 'POST',
    body: { name, color, description }
  });
}

async function addLabel(issue, name) {
  const existing = (issue.labels || []).map((label) => typeof label === 'string' ? label : label.name);
  if (existing.includes(name)) return;
  const response = await github('/repos/' + owner + '/' + repo + '/issues/' + issueNumber + '/labels', {
    method: 'POST',
    body: { labels: [name] }
  });
  if (!response.ok) throw new Error('No se pudo añadir la etiqueta ' + name + '.');
}

async function removeLabel(issue, name) {
  const existing = (issue.labels || []).map((label) => typeof label === 'string' ? label : label.name);
  if (!existing.includes(name)) return false;
  await github('/repos/' + owner + '/' + repo + '/issues/' + issueNumber + '/labels/' + encodeURIComponent(name), {
    method: 'DELETE'
  });
  return true;
}

async function upsertComment(body) {
  const list = await github('/repos/' + owner + '/' + repo + '/issues/' + issueNumber + '/comments?per_page=100');
  const previous = Array.isArray(list.data) ? list.data.find((comment) => typeof comment.body === 'string' && comment.body.includes(COMMENT_MARKER)) : null;
  if (previous) {
    await github('/repos/' + owner + '/' + repo + '/issues/comments/' + previous.id, { method: 'PATCH', body: { body } });
  } else {
    await github('/repos/' + owner + '/' + repo + '/issues/' + issueNumber + '/comments', { method: 'POST', body: { body } });
  }
}

function looksLikeRecord(issue) {
  const title = String(issue.title || '');
  const body = String(issue.body || '');
  return title.startsWith('Registro ·') || title.startsWith('[Registro]') || body.includes('cuenta-clara:inicio') || body.includes('cuenta-clara:fin');
}

function clean(text) {
  return String(text || '').replaceAll('@', '@\u200B').slice(0, 300);
}

async function main() {
  const issueResponse = await github('/repos/' + owner + '/' + repo + '/issues/' + issueNumber);
  if (!issueResponse.ok) throw new Error('No se pudo leer el issue #' + issueNumber + '.');
  const issue = issueResponse.data;
  if (!looksLikeRecord(issue)) {
    console.log('El issue #' + issueNumber + ' no tiene forma de registro de Cuenta Clara; se ignora.');
    return;
  }

  let removedVerification = false;
  if (action === 'edited') {
    // Una edición invalida la revisión humana: el contenido verificado ya no es el mismo.
    removedVerification = await removeLabel(issue, LABEL_VERIFIED);
  }

  const parsed = parseIssueBody(issue.body);
  if (parsed.ok) {
    await ensureLabel(LABEL_VALID, '1c8678', 'La estructura del registro fue validada automáticamente.');
    await ensureLabel(LABEL_INVALID, 'ee7757', 'El registro tiene errores de estructura que deben corregirse.');
    await addLabel(issue, LABEL_VALID);
    await removeLabel(issue, LABEL_INVALID);
    const lines = [
      COMMENT_MARKER,
      '### Validación automática superada',
      '',
      'La estructura del registro es válida según el esquema **cuenta-clara/v1**.',
      '',
      removedVerification
        ? '> Como el issue fue editado, se retiró la etiqueta **verificado**. El contenido debe revisarse de nuevo.'
        : 'Esto **no** publica el registro: solo confirma que el formato es correcto.',
      '',
      '**Siguiente paso:** una persona mantenedora debe revisar la evidencia y añadir la etiqueta **verificado**. Hasta entonces el registro no aparece en el libro público ni suma en los totales.',
      '',
      '_Comentario automático de Cuenta Clara._'
    ];
    await upsertComment(lines.join('\n'));
    console.log('Registro #' + issueNumber + ' válido. Etiqueta ' + LABEL_VALID + ' añadida.');
  } else {
    await ensureLabel(LABEL_INVALID, 'ee7757', 'El registro tiene errores de estructura que deben corregirse.');
    await addLabel(issue, LABEL_INVALID);
    await removeLabel(issue, LABEL_VALID);
    const lines = [
      COMMENT_MARKER,
      '### El registro necesita correcciones',
      '',
      'Encontramos estos problemas de estructura:',
      '',
      ...parsed.errors.map((error) => '- ' + clean(error)),
      '',
      removedVerification ? '> También se retiró la etiqueta **verificado** porque el issue fue editado.' : '',
      '',
      'Corrige el issue (puedes editarlo). La validación se ejecutará de nuevo automáticamente. No se publicará hasta que una persona mantenedora revise la evidencia y añada **verificado**.',
      '',
      '_Comentario automático de Cuenta Clara._'
    ];
    await upsertComment(lines.join('\n'));
    console.log('Registro #' + issueNumber + ' inválido: ' + parsed.errors.length + ' error(es).');
  }
}

main().catch((error) => {
  console.error(error.stack || error.message || error);
  process.exit(1);
});
