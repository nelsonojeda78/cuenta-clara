# Arquitectura de Cuenta Clara

## 1. Resumen ejecutivo

Cuenta Clara es una aplicación **estática, sin servidor propio**, que puede operar de dos maneras:

| Modo | Fuente de verdad | Escritura | Sincronización | Uso previsto |
| --- | --- | --- | --- | --- |
| **Demo local** (`demoMode: true`) | `localStorage` del navegador | Formularios del panel | `BroadcastChannel` + evento `storage` entre pestañas del mismo origen | Evaluación, desarrollo y presentaciones |
| **GitHub live** (`demoMode: false`) | Issues con etiqueta `verificado` del repositorio | Borrador de issue abierto desde el panel; revisión humana en GitHub | Sondeo cada 60 s a la API de GitHub + ETag + caché local | Operación real de bajo volumen |

Ambos modos comparten la misma capa de presentación y las mismas funciones puras de cálculo. El cambio de modo se hace en `assets/js/config.js`.

La decisión central es que **publicar no es automático**: la validación técnica verifica estructura y la revisión humana autoriza la publicación.

## 2. Principios de diseño

1. **Estático primero.** GitHub Pages entrega HTML, CSS y módulos ES sin build. No hay secretos ni credenciales en el cliente.
2. **Derivar, no duplicar.** Totales, saldos, inventario y vitrina se calculan desde los registros. No existen campos editables de “total recaudado” que puedan desincronizarse.
3. **Solo lo verificado suma.** Donaciones y entregas con `verified: false` se muestran al equipo en el panel, pero no en el portal público, la vitrina ni las cifras.
4. **Evidencia antes que afirmación.** Cada entrega enlaza una referencia y un resumen; en modo GitHub el issue es el respaldo público.
5. **Privacidad por defecto.** El alias y el consentimiento son explícitos; los aportes anónimos se agregan sin nombre. Los issues son públicos: la interfaz advierte no incluir datos sensibles.
6. **Trazabilidad barata.** GitHub aporta historial, autores, discusión y etiquetas sin infraestructura adicional.
7. **Migrar sin reescribir.** Las vistas dependen de un modelo normalizado; cambiar la persistencia a Supabase/Postgres no exige tocar la presentación.

## 3. Vista de componentes

```mermaid
flowchart LR
  U[Visitante] --> P[Portal público\nindex / transparencia / campaña]
  E[Equipo de campaña] --> A[Panel de gestión\npanel.html]
  P --> D[data.js\ncálculos derivados]
  A --> D
  P --> S[store.js]
  A --> S
  S -->|demoMode true| L[(localStorage\ncuenta-clara:demo:v1)]
  L -. BroadcastChannel / storage .-> S
  S -->|demoMode false| G[github.js\ncliente API + parser]
  G -->|GET issues?labels=verificado| API[GitHub REST API\npúblico, CORS]
  A -->|Borrador de issue| NEW[github.com/issues/new]
  NEW --> W[Actions: validar-registro.mjs]
  W -->|registro-valido / registro-invalido| I[Issue y comentario]
  I -->|persona añade verificado| API
  G --> C[(caché + ETag\nlocalStorage)]
  W --> FT[validate-record.yml]
  S --> PAGES[GitHub Pages\nactions/deploy-pages]
```

### Módulos

| Archivo | Responsabilidad |
| --- | --- |
| `assets/js/config.js` | Repositorio, modo demo, etiquetas, intervalo de actualización y URLs de ayuda. |
| `assets/js/seed.js` | Organizaciones, campañas y libros de ejemplo. Única fuente de datos base de la demo. |
| `assets/js/data.js` | Funciones puras: totales, inventario, movimientos unificados, vitrina, formatos locales. |
| `assets/js/github.js` | Esquema `cuenta-clara/v1`, validación, codificación/parseo del cuerpo del issue, normalización y lectura paginada con ETag/caché. |
| `assets/js/store.js` | Estado en memoria, suscripciones, persistencia demo, mutaciones, verificación, respaldo/importación, polling live. |
| `assets/js/ui.js` | Iconos SVG, diálogos nativos, toasts, descarga/copia, diálogo de evidencia. |
| `assets/js/layout.js` | Cabecera, pie, aviso de demostración, menú móvil y diálogo “qué significa esto”. |
| `assets/js/home.js` | Portada y filtros. |
| `assets/js/transparency.js` | Libro, filtros, dona, barras, vitrina y CSV. |
| `assets/js/campaign.js` | Detalle, evidencia, compartir y reporte. |
| `assets/js/panel.js` | Shell del panel, rutas por hash, vistas, formularios modales y verificación. |
| `scripts/validar-registro.mjs` | Bot de GitHub Actions que valida issues y gestiona etiquetas/comentario. |
| `scripts/serve.mjs` | Servidor estático local reutilizable por la prueba E2E. |

## 4. Flujo de datos

### 4.1 Modo demo

1. `initStore()` lee `localStorage['cuenta-clara:demo:v1']`; si no existe, carga una copia profunda de `seedDb`.
2. Toda mutación se hace sobre una copia, se persiste y recién entonces se publica el nuevo estado.
3. `BroadcastChannel('cuenta-clara-sync')` avisa a las demás pestañas del mismo origen; el evento `storage` es la red de seguridad.
4. Las páginas se suscriben con `subscribe()` y se vuelven a pintar solas.
5. La verificación es un cambio local de `verified: false → true`. El registro desaparece de pendientes y entra en los cálculos públicos.

**Límite:** no viaja entre dispositivos. El respaldo JSON exportado es el mecanismo manual para mover datos.

### 4.2 Modo GitHub

```mermaid
sequenceDiagram
  actor Org as Organización
  participant Panel
  participant GH as GitHub
  participant Act as GitHub Actions
  actor Rev as Mantenedor/a
  participant Pages as Portal público
  Org->>Panel: Completa formulario
  Panel->>GH: Abre /issues/new con título y cuerpo JSON
  Org->>GH: Confirma la creación del issue
  GH->>Act: Evento issues.opened / edited / reopened
  Act->>Act: parseIssueBody() + validateRecord()
  Act->>GH: Etiqueta registro-valido o registro-invalido + comentario
  Rev->>GH: Revisa evidencia y añade etiqueta verificado
  Pages->>GH: GET /issues?labels=verificado&state=all (cada 60 s)
  GH-->>Pages: Issues + ETag / Link
  Pages->>Pages: Normaliza, agrupa y recalcula cifras
  Note over GH,Act: Si el issue se edita, la acción retira verificado
```

- El cuerpo del issue contiene un bloque entre `<!-- cuenta-clara:inicio -->` y `<!-- cuenta-clara:fin -->`, con JSON cercado por `~~~json`.
- La API se consulta sin token. Se envía `Accept: application/vnd.github+json` y `X-GitHub-Api-Version: 2022-11-28`.
- La consulta filtra por `labels=verificado`, `state=all`, `per_page=100`; se siguen los enlaces `rel="next"` hasta 10 páginas.
- Cada página siguiente se pide sin ETag condicional; la primera usa `If-None-Match` con el ETag guardado. Un `304` devuelve la caché sin gastar cuota.
- Si falla la red o GitHub responde 403/429, se devuelve la última copia local con marca `stale` y un aviso en el panel.
- Los issues inválidos etiquetados por error como `verificado` se descartan en el cliente (se vuelve a ejecutar `parseIssueBody`) y se cuentan en `invalidIssues`, no en las cifras.

## 5. Contrato y normalización

El esquema público está en `assets/js/github.js`:

- `esquema: "cuenta-clara/v1"`
- `tipo`: `donacion_monetaria`, `donacion_especie`, `entrega_dinero`, `entrega_especie`.
- Campos comunes: `campana`, `fecha` (AAAA-MM-DD, no futura), `mensaje` opcional.
- Los ítems usan `{ nombre, cantidad, unidad }`; las unidades permitidas son unidades, botellas, kits, kg, litros, paquetes, sobres, raciones y cajas.
- Para donaciones: `anonimo` booleano; `donante` obligatorio solo si no es anónimo; `monto` y `metodo` para dinero.
- Para entregas: `titulo`, `destino`, `evidencia` (texto), `referencia` opcional; `descripcion` y `monto` para dinero.

El cliente transforma los nombres en español del issue a los campos internos en inglés (`name`, `qty`, `unit`, `donorDisplayName`, etc.) y añade `id: gh-<número>`, `issueUrl`, `issueNumber` y `evidence.url`. El detalle está en [modelo-datos.md](modelo-datos.md).

## 6. Cálculo e invariantes

- `recaudado` = suma de `moneyDonations.amount` con `verified: true`.
- `entregado` = suma de `moneyDeliveries.amount` con `verified: true`.
- `saldoPorEjecutar` = recaudado − entregado.
- `aportes` = donaciones monetarias verificadas + donaciones en especie verificadas (cada registro cuenta uno).
- `inventario` por insumo = suma de cantidades recibidas verificadas − suma de cantidades entregadas verificadas. No se puede verificar una entrega en especie que supere el disponible.
- `vitrina` = donaciones verificadas ordenadas por fecha; los anónimos se muestran como “Una mano solidaria” sin iniciales ni mensaje.
- Los totales públicos excluyen pendientes. El panel usa a veces el estado completo y lo etiqueta (“por verificar”) para no confundir.

Las funciones responsables viven en `data.js` y tienen pruebas unitarias de consistencia con la semilla.

## 7. Verificación y ciclo de vida

```mermaid
stateDiagram-v2
  [*] --> Borrador: panel / issues/new
  Borrador --> Invalido: acción automática (estructura)
  Borrador --> Valido: acción automática (estructura)
  Invalido --> Valido: edición corregida
  Valido --> Verificado: revisión humana + etiqueta
  Verificado --> Valido: edición → se retira verificado
  Verificado --> [*]: cerrado (sigue siendo público)
  Valido --> [*]: cerrado sin publicar (no cuenta)
```

- La acción automática nunca asigna `verificado`. Solo una persona con permisos de escritura/triage puede hacerlo.
- En demo, la verificación es un botón del panel y queda guardada en el navegador; es una simulación honesta del flujo.
- Las etiquetas `registro-valido` y `registro-invalido` son informativas para la revisión; el portal público **solo** consulta `verificado` y además revalida la estructura.

## 8. Despliegue

- El flujo `.github/workflows/pages.yml` se dispara con cada push a `main` o manualmente.
- Jobs: `build` (checkout, configure-pages, setup-node 22, pruebas unitarias, upload-pages-artifact con la raíz) y `deploy` (deploy-pages en el environment `github-pages`, con permisos `pages: write` e `id-token: write`).
- El artefacto incluye el sitio estático tal como está en la raíz; no hay paso de compilación.
- URL esperada: `https://nelsonojeda78.github.io/cuenta-clara/`. Si el repositorio cambia de nombre u owner, actualizar las URLs de `config.js` y de este documento.
- No se requiere almacenar ningún secreto adicional. El `GITHUB_TOKEN` que usa la acción de validación es efímero y lo provee GitHub Actions.
- Para el modo GitHub hay que habilitar Pages con “GitHub Actions” como origen (el workflow de Pages lo configura) y crear/verificar las etiquetas.

## 9. Seguridad y modelo de amenazas

| Riesgo | Mitigación actual | Límite / siguiente paso |
| --- | --- | --- |
| Suplantar un aporte | Revisión humana de evidencia; la acción no verifica personas | En modo real, un issue verificado sigue dependiendo del criterio del mantenedor. Definir un protocolo de evidencia por organización. |
| Editar un registro ya verificado | La acción retira `verificado` en `issues.edited`; el cliente revalida el JSON | Si se agrega `verificado` de nuevo sin revisar, el sistema no puede detectarlo. Auditoría en el historial de etiquetas. |
| Inyección de HTML/JS | Todo dato dinámico pasa por `escapeHtml` antes de interpolarse; no se evalúa código | Mantener revisión en nuevos puntos de render. |
| Fórmulas maliciosas en CSV | `csvCell` antepone apóstrofo a celdas que empiezan con =, +, −, @, tab, CR | No sustituye controles del lado de la hoja de cálculo. |
| Fuga de datos en evidencia | Advertencia visible + guía de privacidad | No hay subida de archivos en la demo; en GitHub las imágenes adjuntas son públicas. Definir proceso de redacción. |
| Abuso de API / rate limit | ETag, caché local, consulta cada 60 s, sin token en cliente | Un fork con mucho tráfico debería usar backend o autenticación. |
| Acceso al panel | En demo no hay autenticación real; es local al navegador | En real, los permisos de escritura los controla GitHub. No usar el panel demo con datos reales. |
| Etiquetado erróneo | El cliente revalida y descarta issues inválidos | No evita un error humano con evidencia falsa o incompleta. |

No hay backend propio que comprometer, pero tampoco hay aislamiento por organización. La simplicidad es deliberada para una base; la siguiente fase debe incorporar identidad y autorización si se opera con varias organizaciones.

## 10. Rendimiento, observabilidad y límites

- La lectura pública usa la API no autenticada: 60 solicitudes por hora por IP aproximadamente. Con ETag el costo baja; un clon con mucho tráfico puede recibir 403. El modo live muestra el aviso y la copia local.
- La caché local guarda hasta 100 issues por página (10 páginas) y se reemplaza completa en cada cambio. Para cientos de registros conviene una base de datos.
- La fecha de última lectura/último cambio se muestra en el panel y en transparencia. No hay telemetría externa ni cookies de rastreo; solo `localStorage` para datos y caché.
- El sitio funciona sin JS para el contenido estático base; las cifras y listas requieren JS.

## 11. Evolución recomendada

1. **v0.2:** gestión de campañas desde el panel, carga de evidencias redactadas, autenticación robusta y administración de usuarios.
2. **v0.3:** Postgres/Supabase con RLS, auditoría de cambios y almacenamiento de imágenes; GitHub Issues queda como espejo público opcional.
3. **v0.4:** API pública de lectura, webhooks/SSE, notificaciones a organizaciones y exportes contables.
4. **v0.5:** PWA offline de campo, accesibilidad auditada con usuarios, traducciones y modo multi-organización.

Ver [roadmap.md](roadmap.md) y [decisiones.md](decisiones.md).
