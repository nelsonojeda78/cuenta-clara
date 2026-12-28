export const CONFIG = Object.freeze({
  siteName: 'Cuenta Clara',
  repo: { owner: 'nelsonojeda78', name: 'cuenta-clara', branch: 'main' },
  // El prototipo publicado usa datos ficticios y almacenamiento local.
  // Para conectar el libro público a GitHub Issues, cambia a false y revisa docs/operacion.md.
  demoMode: true,
  refreshMs: 60000,
  labels: { verified: 'verificado', valid: 'registro-valido', invalid: 'registro-invalido' },
  docsBase: 'https://github.com/nelsonojeda78/cuenta-clara/blob/main/',
  // URL pública del sitio. Se usa para los enlaces de las actas PDF.
  // El manifiesto PWA usa rutas relativas y no depende de este valor.
  // Al publicar en un subdominio propio, cámbiala por la URL definitiva (con / final).
  siteUrl: 'https://nelsonojeda78.github.io/cuenta-clara/'
});

export const REPO_URL = `https://github.com/${CONFIG.repo.owner}/${CONFIG.repo.name}`;
export const ISSUES_URL = `${REPO_URL}/issues`;
export const NEW_ISSUE_URL = `${ISSUES_URL}/new`;

export function issueUrl(number) {
  return number ? `${ISSUES_URL}/${number}` : ISSUES_URL;
}

export function docsUrl(path = '') {
  return CONFIG.docsBase + path;
}
