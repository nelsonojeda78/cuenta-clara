# Arquitectura de Cuenta Clara

## 1. Resumen ejecutivo · v0.3.2

Cuenta Clara es una aplicación **estática, sin servidor propio**, publicada en **`https://cuentaclara.trazagrowth.com/`** sobre GitHub Pages. La v0.3 parte de la capa de **autenticación local, roles, alcance por organización, gestión de campañas y moderación con auditoría** de la v0.2 y añade **contacto por WhatsApp por campaña, actas PDF con insignias, PWA y una cola offline con sincronización automática**. El antiguo libro de lectura GitHub se mantiene como modo heredado. La v0.3.1 no cambia el modelo de datos ni el backend: añade la **capa móvil** (`assets/css/mobile.css`) que hace legible y operable la misma aplicación en teléfono. La v0.3.2 publica la demo en el subdominio con HTTPS forzado y actualiza `siteUrl`, `sitemap.xml` y la caché PWA; el modelo de datos y la arquitectura no cambian.

| Modo | Fuente de verdad | Escritura | Sincronización | Uso previsto |
| --- | --- | --- | --- | --- |
| **Demo local v0.3** (`demoMode: true`) | `localStorage` del navegador: `cuenta-clara:demo:v3` + `cuenta-clara:auth:v1` + `cuenta-clara:outbox:v1` | Panel autenticado con roles | `BroadcastChannel` + evento `storage` entre pestañas + cola offline con adaptador local | Evaluación, desarrollo y validación del producto |
| **GitHub de solo lectura** (`demoMode: false`, legado v0.1) | Issues con etiqueta `verificado` del repositorio | La mayoría de operaciones de gestión quedan bloqueadas; el portal lee el libro | Sondeo cada 60 s a la API de GitHub + ETag + caché local | Consulta pública de un libro ya verificado |

> **Límite de seguridad:** la autenticación v0.3 sigue viviendo en el navegador. PBKDF2 y la sesión local ordenan el flujo y permiten probar roles, pero una persona con acceso al navegador puede manipular su almacenamiento. La cola offline y el service worker son reales, aunque en la demo el adaptador confirma contra el mismo navegador. Para producción se requiere backend de identidad + base de datos con RLS (sección 11).

La decisión central se mantiene: **publicar no es automático**. La evidencia se revisa y solo entonces el registro suma en el libro público.

## 2. Principios de diseño

1. **Estático primero.** GitHub Pages entrega HTML, CSS y módulos ES sin build ni servidor. No hay secretos ni tokens de terceros en el cliente.
2. **Derivar, no duplicar.** Totales, saldos, inventario y vitrina se calculan desde los registros.
3. **Solo lo verificado suma.** Un registro `pendiente` o `rechazado` es visible para su organización en el panel, pero no en el portal público.
4. **Separación de funciones.** Quien crea un registro no puede verificarlo ni moderarlo. La regla vive en el store, no solo en la UI.
5. **Mínimo privilegio y alcance por organización.** Editor/a y moderación solo operan sobre su ámbito; administración y moderación global tienen alcance total.
6. **Trazabilidad.** Cada registro guarda autoría, cambios de estado, motivos y fechas en `audit[]`.
7. **Privacidad por defecto.** Alias y consentimiento explícitos; anonimato real; advertencias sobre datos sensibles.
8. **Migrar sin reescribir.** Las vistas consumen un modelo normalizado; cambiar a Supabase/Postgres no debería tocar la presentación.
9. **El campo no siempre tiene red.** La interfaz y los datos esenciales se cachean; las mutaciones se encolan y se reintentan al recuperar la señal. La cola no debe perder datos ni duplicar operaciones en el servidor.

## 3. Vista de componentes v0.3

```mermaid
flowchart LR
  V[Visitante] --> PUB[Portal público\nindex · transparencia · campaña]
  V --> ACC[Acceso\nacceso.html]
  ACC --> AUTH[auth.js\nPBKDF2 · sesión · roles]
  U[Equipo autenticado] --> AUTH
  AUTH --> P[Panel de gestión\npanel.html]
  P --> S[store.js\noperaciones autorizadas]
  P --> W[whatsapp.js\ncanal y enlace wa.me]
  P --> A[acta.js\nmodelo + jsPDF UMD]
  P --> O[offline.js\noutbox y sincronización]
  O --> SW[sw.js\nprecaché y respaldo offline]
  S --> D[data.js\ncálculos y estados]
  P --> D
  PUB --> D
  PUB --> W
  W --> WA[wa.me\nconversación externa]
  A --> PDF[Acta PDF\nrecepción + reconocimiento]
  S -->|demoMode true| L[(localStorage v3\ndemo · auth · sesión)]
  L -. BroadcastChannel / storage .-> S
  O -->|demo| L
  O -->|producción| RPC[Supabase RPC\nidempotente]
  S -->|demoMode false| G[github.js\nsolo lectura]
  G --> API[GitHub REST API\nissues verificados]
  D --> PAGES[GitHub Pages\nactions/deploy-pages]
  AUTH -. storage entre pestañas .-> AUTH
```

### Módulos

| Archivo | Responsabilidad |
| --- | --- |
| `assets/js/config.js` | Repositorio, modo demo, etiquetas, intervalo, URLs de ayuda y `siteUrl` para actas. |
| `assets/js/seed.js` | Organizaciones, campañas (con canal de WhatsApp de ejemplo) y libros de ejemplo. `SEED_VERSION = 3`. |
| `assets/js/auth.js` | Hash PBKDF2, cuentas, sesión de 8 h, roles, permisos y `scopeStateForUser`. |
| `assets/js/access.js` | Pantalla de login, cuentas demo, validación y redirección segura. |
| `assets/js/data.js` | Funciones puras: totales, inventario, movimientos, vitrina, estados de revisión y `publicState`. |
| `assets/js/store.js` | Estado, suscripciones, persistencia, campañas, WhatsApp, organizaciones, moderación, auditoría, respaldo y polling live legado. |
| `assets/js/whatsapp.js` | Normaliza y valida el canal, genera el mensaje de cortesía y construye la URL `wa.me`. |
| `assets/js/acta.js` | Modelo puro del acta (folio inmutable, datos, insignias) y render PDF con jsPDF: recepción y reconocimiento, con páginas extra si hay muchos insumos. |
| `assets/js/offline.js` | Registro del service worker, listeners de red, outbox persistente y adaptador de sincronización. |
| `sw.js` | Precaché del app shell, navegación network-first y recursos cache-first; limpia versiones anteriores. |
| `manifest.webmanifest` | Nombres, colores, iconos y atajos de la PWA. |
| `assets/js/github.js` | Esquema `cuenta-clara/v1`, validador, parser de issues y cliente GitHub con ETag/caché. |
| `assets/js/panel.js` | Shell autenticado, rutas, vistas, formularios, moderación y gestión. |
| `assets/js/ui.js` · `layout.js` | Iconos, diálogos, toasts, cabecera, pie y aviso de demo. |
| `assets/css/mobile.css` | Capa móvil v0.3.1: tipografía y controles táctiles, tablas como tarjetas y diálogos en hoja inferior, solo por debajo de 900px. |
| `scripts/validar-registro.mjs` | Validación automática de issues (modo GitHub legado). |
| `scripts/verificar-navegador.mjs` | E2E v0.3.2 con Playwright + axe-core; incluye WhatsApp, acta, offline y 16 estados móviles. |

## 4. Autenticación y autorización (v0.2, vigente en v0.3)

### 4.1 Cuentas y sesión

- Usuarios en `localStorage['cuenta-clara:auth:v1']`: `{ version, users[] }`.
- Cada usuario: `id`, `name`, `email`, `role`, `organizationId`, `active`, `passwordHash`, `passwordSalt`, `passwordIterations`, `createdAt`, `updatedAt`, `lastLoginAt`.
- Contraseña: PBKDF2-SHA256, 120.000 iteraciones, sal aleatoria de 16 bytes. Nunca se guarda en claro.
- Sesión: `localStorage['cuenta-clara:session:v1']` con `token`, `userId`, `issuedAt`, `expiresAt` (8 h). Se invalida si expira o si la cuenta se desactiva.
- El login recalcula PBKDF2 incluso si el correo no existe para no filtrar cuentas por tiempo.
- Al cerrar sesión se elimina la sesión local; `storage` sincroniza el estado entre pestañas.
- En modo demo, las cuentas semilla son cuatro perfiles ficticios (ver README).

### 4.2 Roles y matriz de permisos

| Acción | Administración | Moderación | Editor/a |
| --- | --- | --- | --- |
| Ver su ámbito / resumen | Todas las organizaciones | Global o su organización | Su organización |
| Crear campañas | Cualquiera | Solo con organización asignada (moderación global no crea) | Su organización |
| Editar campañas | Cualquiera | Su organización (moderación global: cualquiera) | Su organización |
| Eliminar campañas sin movimientos | Cualquiera | Solo con organización propia (moderación global: no) | Su organización |
| Configurar el contacto por WhatsApp | Cualquiera | Su ámbito (global: cualquiera) | No |
| Crear donaciones o entregas | Cualquier campaña activa | No | Solo campañas activas de su organización |
| Editar registro pendiente / rechazado | Sí (no verificado) | No | Sí, de su organización |
| Verificar / rechazar / retirar verificación | Sí, salvo registro propio | Su ámbito, salvo registro propio | No |
| Gestionar equipo y organizaciones | Sí | No | No |
| Exportar / importar respaldo completo | Sí | No | No |

Reglas adicionales:

- **Nadie verifica o modera un registro propio:** `canVerifyRecord` exige que `record.createdBy !== user.id`.
- Una campaña en `borrador` no admite movimientos nuevos. Solo `activa` permite crear registros.
- Un registro `verificado` no se edita directamente: moderación debe retirar la verificación.
- Editores y moderadores reciben un **estado filtrado** con `scopeStateForUser(fullState, user)`: solo sus organizaciones, campañas y registros.
- Los permisos se aplican dos veces: la interfaz oculta acciones y el store lanza error si se invoca sin permiso.

### 4.3 Gestión de campañas

Estados: `borrador` → `activa` → `pausada` / `finalizada`. Reglas:

- `borrador`: invisible para el portal público; no suma, no admite movimientos.
- `activa`: visible, admite nuevos movimientos.
- `pausada` / `finalizada`: visibles e incluidas en totales para rendir cuentas; no admiten movimientos nuevos.
- No se puede volver a `borrador` una campaña con movimientos.
- No se puede eliminar una campaña con movimientos.
- Cada campaña guarda `creadoPor`, `creadoEn`, `actualizadoPor`, `actualizadoEn`, además de prioridades, historia, centros de acopio y un objeto `whatsapp` (o `null`). El canal solo se publica cuando la campaña está `activa`.

El portal público usa `publicState(state)`: excluye campañas en borrador y los registros asociados. Los totales generales también ignoran borradores.

### 4.4 Moderación y auditoría

Estados de un registro: `pendiente`, `verificado`, `rechazado` (además del booleano `verified` heredado).

```mermaid
stateDiagram-v2
  [*] --> pendiente: editor/admin crea
  pendiente --> verificado: moderador verifica (no autor)
  pendiente --> rechazado: moderador devuelve + motivo
  rechazado --> pendiente: editor corrige y reenvía
  verificado --> rechazado: moderador retira verificación + motivo
  rechazado --> pendiente: editor corrige y reenvía
```

Cada registro tiene `audit[]` con `{ id, at, by, action, detail }`:

- `created`, `edited`, `resubmitted`, `verified`, `rejected`, `verification_withdrawn`.
- Se guarda `createdBy/createdAt`, `updatedBy/updatedAt`, `verifiedBy/verifiedAt`, `rejectedBy/rejectedAt`, `rejectionReason`.
- El detalle muestra la línea de tiempo en orden inverso.
- En la demo, los registros de ejemplo usan el actor `seed` (“Equipo de ejemplo”) para sus acciones iniciales.

Controles de integridad al verificar o crear:

- Entrega en especie: cantidad ≤ stock disponible verificado.
- Entrega de dinero: monto ≤ saldo recaudado verificado (recaudado − entregado).
- La comprobación de saldo se hace al crear/editar y al verificar.
- Una edición o corrección devuelve el registro a `pendiente`, limpia la verificación y deja rastro.

### 4.5 Contacto por WhatsApp

- Cada campaña puede guardar `whatsapp: { numero, contacto, mensaje }` o `null`. El número se normaliza a 8–15 dígitos con código de país (sin `+` ni ceros iniciales); el contacto admite 2–80 caracteres; el mensaje, hasta 300 y, si queda vacío, se rellena con uno de cortesía que incluye el título de la campaña.
- **Permiso:** solo `canModerateCampaign(user, campaign)` puede fijar o cambiar el canal. El formulario muestra los campos a administración y moderación del ámbito; a un editor/a le muestra un aviso de solo lectura. En el store, si quien guarda no tiene permiso de moderación, el `whatsapp` existente se conserva y una campaña nueva queda con `null`. Si el número queda vacío, el canal se guarda como `null` aunque el formulario conserve contacto o mensaje.
- **Publicación:** `buildWhatsappUrl(campaign)` devuelve `null` si la campaña no está `activa`, si no hay canal o si el número no es válido. La página pública usa la URL en el hero, la tarjeta de donación y la sección “Cómo sumarte”, con `target="_blank"` y `rel="noopener noreferrer"`.
- **Límites:** la conversación ocurre en WhatsApp (Meta), fuera de Cuenta Clara. No hay mensajes automáticos, lectura de chats ni pagos. La demo usa un número y un contacto ficticios y lo advierte en la interfaz.

### 4.6 Acta PDF y reconocimiento

- `acta.js` separa el modelo puro (`buildActaModel`, `getActaFolio`, `getRecognitions`) del render con jsPDF UMD vendorizado. El folio es determinista a partir de `id` y `createdAt` (inmutables); no cambia si se corrige la fecha, se mueve de campaña, se verifica o se rechaza.
- El acta se genera para donaciones monetarias y en especie, esté el registro `pendiente`, `verificado` o `rechazado`, y lleva el estado visible. Las entregas no generan acta.
- **Página de recepción:** encabezado, folio y estado, introducción, donante, organización, campaña, fecha, detalle del aporte (monto y método o tabla de insumos), y evidencia con enlace público. **Página de reconocimiento:** tres insignias, sello, agradecimiento y firmas de la organización y de la persona donante. Si hay muchos insumos, la tabla puede ocupar páginas adicionales antes del reconocimiento.
- **Privacidad:** si el registro es anónimo, el acta usa “Una mano solidaria” y omite el mensaje. El documento aclara en cada página que no es comprobante tributario, factura ni certificado deducible.
- **Integración:** `openDonationForm` captura el registro guardado, lo encola para sincronización y descarga el PDF si la casilla está marcada; `openRecordDetail` ofrece “Descargar acta PDF”. Un fallo del PDF no revierte el guardado y se informa con un aviso.
- **Offline:** jsPDF se carga con un `<script>` local bajo demanda; el service worker lo precachea, de modo que el acta puede generarse sin conexión una vez instalada la app.

### 4.7 PWA, service worker y cola offline

- **Registro:** `initOffline()` se llama en el portal, el acceso y el panel. Registra `sw.js` con ámbito relativo a la raíz, escucha `online`/`offline` y se puede invocar de forma idempotente. Requiere `localhost` o HTTPS.
- **Service worker:** precachea HTML, CSS (incluida `mobile.css`), JS, iconos, manifiesto y jsPDF bajo `cuenta-clara-v0.3.2` con `cache.addAll` atómico; si falta un recurso, la instalación falla y se conserva la versión anterior. Intercepta solo navegaciones de `APP_PAGES` (network-first con respaldo en caché ignorando query) y assets con extensión permitida (cache-first). Excluye otros orígenes, métodos distintos de GET, cabecera `Authorization`, JSON y rutas `/api/`, `/functions/`, `/auth/`, `/rest/`, `/storage/` y `/realtime/`. Al activarse borra cachés anteriores. En producción **no** debe cachear respuestas de Supabase, sesiones ni evidencias.
- **Outbox:** `localStorage['cuenta-clara:outbox:v1']` contiene operaciones FIFO con `id`, `type`, `collection`, `recordId`, `actorId`, `payload`, `createdAt`, `attempts` y `status`. Se encola cada alta/edición de donación o entrega; en donaciones anónimas el payload encolado elimina `donor` y `message`. Si hay red, `flushOutbox()` se ejecuta de inmediato; si no, espera al evento `online` o al siguiente arranque. Si una operación falla, se marca `error`, se conserva y se detiene el lote; al reintentar se incrementa `attempts`. Con red y la pestaña abierta, un fallo programa un reintento con espera creciente (5 s, 10 s… hasta 60 s); al volver la señal o recargar se intenta de nuevo.
- **Adaptador:** en demo, `localDemoAdapter` confirma contra el mismo navegador. `setSyncAdapter(fn)` permite inyectar el envío real a Supabase con el `id` de la operación como clave de idempotencia. `clearOutbox()` se llama al restablecer la demo o importar un respaldo.
- **Interfaz:** banner del panel (`#sync-banner`) con estados sin conexión, sincronizando, pendiente, error y sincronizado; tarjeta en Ajustes con cola, última sincronización, estado del service worker y botón manual; aviso en el portal público (`#connectivity-root`).

### 4.8 Capa móvil y accesibilidad (v0.3.1)

- **Hoja separada:** `assets/css/mobile.css` se carga después de `styles.css`, `admin.css` y `access.css` en las cinco páginas. Todo su contenido vive bajo `@media (max-width: 900px)`, con bloques adicionales para ≤480px y para pantallas de ≤560px de alto, de modo que el escritorio conserve los estilos de la v0.3.
- **Causa raíz del problema móvil:** las tablas del panel tenían `min-width` de 760–1040px y el libro público de 760px, dentro de contenedores con desplazamiento horizontal. En un teléfono eso ensanchaba el viewport lógico y el navegador aplicaba *shrink-to-fit*: reducía toda la interfaz, incluida la tipografía y los diálogos. La v0.3.1 elimina ese ancho mínimo en móvil y convierte las tablas en tarjetas apiladas; las celdas llevan `data-label` y lo muestran con `::before`. La E2E comprueba que `innerWidth`, `clientWidth` y `scrollWidth` coinciden con el ancho del teléfono, no solo que no haya barra horizontal.
- **Tablas como tarjetas:** donaciones, entregas y equipo (`assets/js/panel.js`) y el libro público (`assets/js/transparency.js`) renderizan `data-label` en cada celda. El `thead` queda oculto visualmente pero sigue en el DOM para lectores de pantalla; la acción principal se convierte en un botón de ancho completo. Toda columna nueva debe añadir su `data-label`.
- **Diálogos en hoja inferior:** `assets/css/mobile.css` ancla `.dialog` al borde inferior, fija `.dialog-head` y `.dialog-footer` y da desplazamiento interno a `.dialog-body`. En pantallas bajas el pie pasa a dos columnas. `ui.js` marca `.dialog-body` con `tabIndex = 0` cuando su contenido no cabe, para que la zona desplazable sea enfocable por teclado.
- **Tipografía y controles:** base de 16px, microcopy de 12–13,5px, campos de 16px (evita el zoom automático de iOS), botones de 44–48px e iconos de 44px. La escala se aplica con selectores que respetan la especificidad de las hojas base.
- **Accesibilidad:** la navegación inferior del panel es un `<nav aria-label>`; el enlace «Ver libro público» conserva nombre accesible con `aria-label` aunque en móvil se muestre solo el icono. La E2E ejecuta axe-core en 16 estados móviles (páginas, menú abierto y diálogos de donación, detalle, campaña y usuario), además de las 11 vistas de escritorio.

## 5. Persistencia local y cálculo

- Estado de datos: `cuenta-clara:demo:v3` (`version: 3`, `SEED_VERSION = 3`). Las versiones v1/v2 no se migran: al cargar v0.3 se reinicia con la semilla nueva.
- Usuarios: `cuenta-clara:auth:v1`. Sesión: `cuenta-clara:session:v1`. Caché GitHub: `cuenta-clara:github-cache:v1:...`.
- Outbox: `cuenta-clara:outbox:v1`. Caché PWA: `cuenta-clara-v0.3.2` (nombre de caché del service worker).
- `overallStats` excluye campañas en borrador, cuenta `pendingCount` (pendientes) y `rejectedCount` (con observaciones) por separado.
- `pendingItems` devuelve solo `reviewStatus === 'pendiente'`.
- Totales públicos = registros `verificado` de campañas no borrador.
- Inventario = donaciones en especie verificadas − entregas en especie verificadas. `inventoryForCampaign` no cuenta pendientes ni rechazos.
- El cambio de estado de un registro también depende de que la campaña exista y el usuario tenga ámbito.

## 6. Acceso y navegación

- `panel.html` ejecuta `initAuth()`; si no hay sesión válida, redirige a `acceso.html?next=...`.
- `acceso.html` valida que `next` sea del mismo origen y redirige al panel. Muestra cuentas demo de un clic.
- El panel se monta después de autenticar; la tarjeta de usuario y el botón de cierre de sesión viven en la barra lateral.
- Si el rol no es administración, la entrada `Equipo y organizaciones` se oculta y una visita directa a `#equipo` muestra acceso reservado.
- Un cambio de rol o desactivación se refleja al instante en las pestañas abiertas por eventos `storage`.

## 7. Integración GitHub (modo heredado de solo lectura)

- `loadVerifiedLedger` consulta `issues?labels=verificado&state=all` (100 por página, hasta 10 páginas), con `If-None-Match` y caché local.
- Si falla la red o GitHub limita las solicitudes, se devuelve la última copia con marca `stale`.
- El cliente revalida el JSON de cada issue y descarta los inválidos.
- El validador de Actions solo añade `registro-valido` / `registro-invalido`; la etiqueta `verificado` es humana. Al editar un issue verificado, la acción la retira.
- **La v0.3 no escribe campañas, usuarios, WhatsApp ni moderación en GitHub.** Las operaciones de gestión local llaman a `assertDemo()` y se bloquean si `demoMode` es falso. La integración con un backend real es trabajo de producción pendiente.

## 8. Despliegue

- `.github/workflows/pages.yml`: en push a `main` corre tests, empaqueta la raíz y despliega con `actions/deploy-pages`.
- No hay build ni secretos añadidos. `GITHUB_TOKEN` solo se usa en la acción de validación de issues.
- URL pública: `https://cuentaclara.trazagrowth.com/` (dominio personalizado de GitHub Pages, certificado aprobado y **Enforce HTTPS**). El espejo `https://nelsonojeda78.github.io/cuenta-clara/` redirige al subdominio conservando ruta y parámetros; el CNAME de Cloudflare (`cuentaclara` → `nelsonojeda78.github.io`) está en DNS only.
- **URLs canónicas:** `siteUrl` en `assets/js/config.js` (enlaces de las actas PDF) y `sitemap.xml` usan el subdominio. El sitio no tiene etiquetas canónicas propias en el HTML; si se añaden, deben apuntar al subdominio.
- **Origen nuevo:** al servir la app en `cuentaclara.trazagrowth.com` en lugar de `nelsonojeda78.github.io`, `localStorage`, la cola offline y el service worker anteriores no se heredan. Quien haya probado la demo en `github.io` empieza con datos limpios en el subdominio.
- El cambio de modelo de datos se refleja en `SEED_VERSION`; al subirla se invalidan almacenamientos anteriores de demo.
- La PWA se actualiza subiendo a la vez `VERSION` en `sw.js` y `SW_CACHE_VERSION` en `assets/js/offline.js`; la prueba unitaria de PWA comprueba que todos los recursos listados estén precacheados y que la versión coincida.
- Cada usuario recibe el service worker nuevo en la siguiente carga (`skipWaiting` + `clients.claim`); las pestañas abiertas pueden seguir con la versión anterior hasta recargar. Para producción, Cloudflare Pages puede servir cabeceras de seguridad desde `_headers`.

## 9. Seguridad: qué cubre y qué no

| Riesgo | Cobertura actual | Límite / siguiente paso |
| --- | --- | --- |
| Contraseñas en claro | PBKDF2-SHA256 + sal aleatoria | El almacenamiento local puede ser leído o manipulado por quien controla el navegador. |
| Escalada de rol | Comprobaciones en auth/store; cambios de usuario solo admin | No hay servidor que impida alterar `localStorage`; en producción usar RLS y claims firmados. |
| Auto-verificación | `canVerifyRecord` + comprobación de autor en store | La demo no protege contra edición manual del almacenamiento. |
| Edición de un registro publicado | No se permite editar verificados; retirar verificación deja auditoría | Requiere disciplina de moderación. |
| XSS | Todo dato dinámico pasa por `escapeHtml` | Mantener revisión en nuevos renders. |
| Fórmulas en CSV | Neutralización de celdas que inician con `=`, `+`, `−`, `@`, tab o CR | No sustituye controles de la hoja de cálculo. |
| Fuga entre organizaciones | `scopeStateForUser` + verificaciones de store | Frontera local; en producción RLS obligatoria. |
| Datos sensibles en evidencia | Advertencia visible y guía | No hay carga de archivos; el proceso humano debe redactar. |
| Fuga de datos en la cola offline | La cola se guarda solo en el dispositivo y se limpia al restablecer/importar | Contiene nombres, montos y mensajes en `localStorage`; en producción limitar el payload, aislar por usuario y no usarla en dispositivos compartidos. |
| Caché del service worker | Solo recursos estáticos del mismo origen; no intercepta externos ni POST | Debe revisarse al conectar Supabase para no cachear sesiones, respuestas autenticadas ni archivos de evidencia. |
| Enlaces de WhatsApp | Número normalizado, `encodeURIComponent`, `rel="noopener noreferrer"`, solo campañas activas | El destino es externo (Meta); la organización debe usar una línea institucional y verificar el número. |
| Datos personales en actas PDF | Anonimato respetado; el PDF se genera en el cliente y no se sube | El archivo descargado queda en el dispositivo; no incluye datos de terceros; no es comprobante fiscal. |
| Cadena de suministro del PDF | jsPDF 4.2.1 UMD vendorizado con licencia MIT, sin CDN | Revisar actualizaciones y el aviso de seguridad de jsPDF antes de cambiarlo. |

## 10. Pruebas

- `tests/cuenta-clara.test.mjs`: 23 pruebas unitarias; incluyen auth PBKDF2, login, roles, scoping, store de campañas, auditoría, moderación, stock, saldo y respaldo; además, WhatsApp y enlaces `wa.me`, folio/insignias/anónimo del acta, permiso de canal para administración/moderación, cola offline con adaptador exitoso y fallido, y coherencia del manifiesto/iconos/precaché.
- `scripts/verificar-navegador.mjs`: E2E en Chromium/Edge con 12 grupos; incluye WhatsApp configurado por administración y moderación, solo lectura del editor, descarga de acta al guardar y desde el detalle, offline con recarga y sincronización automática, axe-core en 11 vistas de escritorio y 16 estados móviles, comprobaciones de tipografía/tarjetas/hojas inferiores en 390×844 y en horizontal, y ausencia de errores de consola en el flujo principal.
- El flujo E2E crea su propia cuenta editora, una organización y una campaña; el grupo offline usa un contexto de navegador aparte para no alterar las cifras del respaldo. No toca datos fuera de su contexto de navegador.

## 11. Evolución a producción

La v0.3 es una base funcional local-first con PWA y cola offline, no un sistema multiusuario listo para operar con datos reales. Los siguientes pasos son obligatorios antes de usar información sensible o varias organizaciones:

1. **Supabase Auth / OIDC** con sesiones verificadas por servidor y recuperación de cuenta.
2. **PostgreSQL + RLS** por `organization_id`, con member roles (`admin`, `moderator`, `editor`).
3. **RPC/constraints** para separación de funciones, bloqueo de auto-verificación y límites de stock/saldo en el servidor.
4. **Almacenamiento de evidencias** con redacción, control de acceso y enlaces firmados.
5. **Realtime** del proveedor (o WebSocket/SSE) y auditoría append-only.
6. **Gobernanza:** privacidad, retención, canal de solicitudes, revisión legal y roles institucionales.

La **[guía de producción con Cloudflare y Supabase](produccion-cloudflare.md)** desarrolla estos pasos en Fases 0–10: subdominio en `trazagrowth.com`, Auth con Resend, SQL/RLS, RPC con idempotencia, Storage privado, Realtime, backups, CSP/Turnstile, LOPDP, usabilidad y go/no-go. La recomendación de alojamiento es Cloudflare Pages para producción y GitHub Pages como demo.

Ver también [modelo-datos.md](modelo-datos.md), [operacion.md](operacion.md), [privacidad.md](privacidad.md), [roadmap.md](roadmap.md) y [decisiones.md](decisiones.md).
