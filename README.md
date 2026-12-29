<div align="center">
  <img src="assets/img/favicon.svg" alt="Cuenta Clara" width="76" height="76">
  <h1>Cuenta Clara</h1>
  <p><strong>La ayuda se ve. La confianza se queda.</strong></p>
  <p>Transparencia, contacto directo y rendición de cuentas para campañas de ayuda solidaria en Ecuador.</p>
  <p>
    <a href="https://cuentaclara.trazagrowth.com/"><img alt="Sitio en vivo" src="https://img.shields.io/badge/sitio%20en%20vivo-cuentaclara.trazagrowth.com-0c6258?style=for-the-badge"></a>
    <a href="https://github.com/nelsonojeda78/cuenta-clara/actions/workflows/pages.yml"><img alt="Publicación" src="https://img.shields.io/github/actions/workflow/status/nelsonojeda78/cuenta-clara/pages.yml?branch=main&label=publicaci%C3%B3n&style=for-the-badge"></a>
    <img alt="Versión" src="https://img.shields.io/badge/versi%C3%B3n-v0.3.2-f6c86a?style=for-the-badge">
    <a href="LICENSE"><img alt="Licencia MIT" src="https://img.shields.io/badge/licencia-MIT-0c6258?style=for-the-badge"></a>
  </p>
</div>

> [!IMPORTANT]
> **Prototipo de demostración.** Campañas, organizaciones, cuentas, donantes, montos, números de WhatsApp y evidencias de este repositorio son **ficticios**. El sitio no procesa pagos ni recibe donaciones reales. La autenticación y la cola offline de la v0.3 viven en el navegador: sirven para validar el producto, no son una frontera de seguridad de producción. El botón de WhatsApp abre una conversación externa y el acta PDF no es un comprobante tributario.

## Novedades v0.3.2 · dominio propio y HTTPS

- **Publicada en https://cuentaclara.trazagrowth.com/:** dominio personalizado de GitHub Pages con el registro `CNAME` `cuentaclara` → `nelsonojeda78.github.io` en Cloudflare (**DNS only**), certificado emitido y **Enforce HTTPS** activo. El enlace `nelsonojeda78.github.io/cuenta-clara/` redirige al subdominio conservando ruta y parámetros.
- **URLs canónicas:** `siteUrl` en `assets/js/config.js` (enlaces públicos de las actas PDF) y `sitemap.xml` apuntan ya al subdominio. El acta de una donación enlaza la campaña en `cuentaclara.trazagrowth.com`.
- **Caché PWA:** service worker `cuenta-clara-v0.3.2` para que los navegadores que ya visitaron el subdominio tomen el nuevo `config.js`. El subdominio es un origen nuevo: los datos locales de `github.io` no se migran.
- **Sigue siendo la demo local-first:** los datos viven en el navegador de cada persona; el subdominio no es una instancia multiusuario. Para producción real hay que completar las Fases 2–10 con Supabase (y reemplazar el origen por Cloudflare Pages o usar otro subdominio). Ver el ADR D-021 y la [guía](docs/produccion-cloudflare.md).

## Novedades v0.3.1 · móvil legible y diálogos que caben

La v0.3.1 se centra en que Cuenta Clara se pueda usar con una mano, sin zoom y sin desbordes, **sin cambiar la experiencia de escritorio**:

- **Tipografía legible en teléfono:** la base sube a 16px y las etiquetas, estados, ayudas y microcopy pasan a 12–13,5px (antes había textos de 8–11px). Los campos usan 16px para que iOS no haga zoom al enfocar.
- **Controles táctiles:** botones de 44–48px de alto, iconos de 44px, chips y pestañas más cómodos.
- **Tablas como tarjetas:** en pantallas de hasta 900px las tablas del panel (donaciones, entregas, equipo) y del libro público se apilan como tarjetas con la etiqueta de cada columna. Ya no hay que desplazarse en horizontal ni la tabla ensancha el viewport.
- **Diálogos como hoja inferior:** cabecera y acciones quedan fijas, el cuerpo se desplaza por dentro, los botones ocupan todo el ancho y en horizontal pasan a dos columnas. Se cierran con Escape, con la X o tocando fuera.
- **Se corrigió la causa raíz:** las tablas con `min-width` de 760–1040px expandían el viewport móvil y Chrome reducía toda la interfaz (texto y diálogos incluidos). Ahora el ancho de layout coincide con el del teléfono.
- **Accesibilidad móvil:** axe-core sin violaciones en 16 estados móviles (páginas y diálogos); navegación inferior como landmark `<nav>`, enlace del libro con nombre accesible y cuerpo de diálogo enfocable cuando se desplaza.
- **Caché:** service worker `cuenta-clara-v0.3.1`, con `assets/css/mobile.css` en el precaché.

> Solo se añade la capa móvil (`assets/css/mobile.css`, cargada después de las hojas base y activa por debajo de 900px). En escritorio se mantienen los estilos y el diseño de la v0.3.

## Novedades v0.3 · contacto, acta y campo

La v0.3 lleva la demo al terreno de la operación real:

- **Contáctanos por WhatsApp en cada campaña:** botón profesional en el hero, la tarjeta de donación y la sección “Cómo sumarte”, con enlace `wa.me` y mensaje prellenado. Solo lo configura **administración o moderación** desde el formulario de campaña; un editor/a lo ve en solo lectura. El botón se publica únicamente cuando la campaña está **activa** y el número es válido.
- **Acta PDF de donativo:** se genera en el dispositivo al registrar una donación (casilla marcada por defecto) y se puede volver a descargar desde el detalle del registro. Incluye folio determinista, datos del aporte, donante o “Una mano solidaria”, organización, campaña, evidencia, enlace público y **tres insignias de reconocimiento** (Corazón solidario, Grano de arena y una temática de la campaña). Habitualmente son dos páginas —acta de recepción y diploma de reconocimiento con firmas—; si hay muchos insumos, la tabla puede añadir páginas.
- **PWA y trabajo sin conexión:** manifiesto, iconos, service worker con precaché del app shell y aviso de desconexión en el portal. El panel guarda las donaciones y entregas en una **cola de salida** (`cuenta-clara:outbox:v1`) cuando no hay red; al volver la señal se vacía automáticamente y de forma idempotente. En la demo el adaptador confirma contra el almacenamiento local; en producción se conecta a Supabase.
- **Mejor moderación:** moderación global ahora puede editar campañas y configurar su contacto, en línea con la matriz de roles documentada. La regla de auto-verificación y la bitácora se mantienen.
- **Guía de producción y costos:** [Cuenta Clara en producción con Cloudflare y Supabase](docs/produccion-cloudflare.md), un recorrido de Fases 0 a 10 con DNS, Auth, SQL/RLS, evidencias, Realtime, backups, LOPDP, usabilidad y presupuesto para `cuentaclara.trazagrowth.com`.

> La clave de datos de la demo pasó de `v2` a `v3`; los respaldos v0.2 no se importan en v0.3. Si abres la demo con datos anteriores, restablécela desde **Ajustes**. El libro de ejemplo mantiene sus cifras: 42.160 USD recaudados, 27.430 entregados, 62 aportes verificados y 83 movimientos.

### Cuentas de demostración

En [`acceso.html`](acceso.html) hay botones de un clic para cada perfil. También puedes escribir las credenciales:

| Perfil | Correo | Contraseña | Alcance |
| --- | --- | --- | --- |
| Administración | `admin@cuentaclara.ec` | `AdminDemo2026!` | Todo: equipo, organizaciones, campañas, WhatsApp y moderación |
| Moderación global | `moderador@cuentaclara.ec` | `ModeradorDemo2026!` | Modera registros y edita campañas y WhatsApp de todas las organizaciones |
| Editor/a · Manabí | `editora@cuentaclara.ec` | `EditorDemo2026!` | Solo campañas y registros de Red Raíz Costera; no cambia el WhatsApp |
| Editor/a · Esmeraldas | `editor.esmeraldas@cuentaclara.ec` | `EditorDemo2026!` | Solo campañas y registros de Juntanza Esmeraldas; no cambia el WhatsApp |

> Estas cuentas son datos de demostración. No uses contraseñas reales ni reutilices estas credenciales fuera de la demo. En producción se debe conectar un proveedor de identidad y una base de datos con permisos por organización (ver [guía de producción](docs/produccion-cloudflare.md)).

### Capturas

| Acceso y roles | Panel de administración |
| --- | --- |
| ![Acceso](docs/capturas/acceso.png) | ![Panel](docs/capturas/panel.png) |
| **Campañas con canal de WhatsApp** | **Equipo y organizaciones** |
| ![Campañas](docs/capturas/campanas.png) | ![Equipo](docs/capturas/equipo.png) |
| **Detalle público con WhatsApp** | **Acta PDF · datos del aporte** |
| ![Campaña](docs/capturas/campana.png) | ![Acta de recepción](docs/capturas/acta-datos.png) |
| **Acta PDF · reconocimiento y firmas** | **Ajustes y trabajo sin conexión** |
| ![Reconocimiento](docs/capturas/acta-reconocimiento.png) | ![Sincronización offline](docs/capturas/ajustes.png) |
| **Libro abierto** | **Inicio** |
| ![Transparencia](docs/capturas/transparencia.png) | ![Inicio](docs/capturas/inicio.png) |

### Móvil (v0.3.1)

| Inicio en teléfono | Panel de administración |
| --- | --- |
| ![Inicio móvil](docs/capturas/movil-inicio.png) | ![Panel móvil](docs/capturas/movil-panel.png) |
| **Libro público como tarjetas** | **Diálogo en hoja inferior** |
| ![Libro móvil](docs/capturas/movil-libro.png) | ![Diálogo móvil](docs/capturas/movil-dialogo-donacion.png) |

**Sitio publicado (demo):** [cuentaclara.trazagrowth.com](https://cuentaclara.trazagrowth.com/)

**Acceso al panel:** [cuentaclara.trazagrowth.com/acceso.html](https://cuentaclara.trazagrowth.com/acceso.html)

> El espejo de GitHub Pages (`nelsonojeda78.github.io/cuenta-clara/`) redirige al subdominio.

## Qué incluye

### Portal público

- **Inicio:** cifras verificadas, campañas publicadas con filtro por provincia, flujo de ayuda, radiografía del libro, vitrina de donantes y llamado a organizaciones.
- **Libro abierto:** movimientos verificados de la demo con filtros por tipo, campaña y texto; evidencia en diálogo; donantes anónimos protegidos; exportación CSV; carga incremental.
- **Detalle de campaña:** historia, prioridades, meta, saldo por ejecutar, últimos movimientos, entregas con evidencia, inventario, centros de acopio y **contacto por WhatsApp** cuando la campaña está activa.
- **Prueba social:** nombres o alias solo con consentimiento; donantes anónimos como “Una mano solidaria”.
- **Experiencia offline:** el portal y las campañas cargan desde la caché del service worker y muestran un aviso cuando no hay conexión.
- **Diseño responsive y accesible:** HTML semántico, foco visible, modales nativos, etiquetas ARIA, movimiento reducido y contraste verificado con axe-core. La capa móvil v0.3.1 ajusta tipografía, controles táctiles, tablas en tarjetas y diálogos en hoja inferior; axe-core también se ejecuta sobre 16 estados móviles.

### Panel de gestión

- **Resumen:** KPI de recaudado, entregado, saldo y comunidad; avance por campaña; bandeja de pendientes; alertas de registros con observaciones; actividad reciente; rotación de insumos.
- **Donaciones y entregas:** alta, edición mientras están pendientes o con observaciones, verificación, rechazo y retiro de publicación. Filtros, búsqueda, paginación y detalle con bitácora.
- **Acta PDF:** descarga automática al guardar (opcional) o desde el detalle del registro, con folio, detalle, insignias y firmas.
- **Inventario:** calculado con donaciones y entregas en especie verificadas; bloquea sobrestock.
- **Campañas:** CRUD desde la interfaz con borradores privados, estados, centros de acopio y **canal de WhatsApp configurable por administración o moderación**.
- **Equipo y organizaciones:** administración de cuentas, roles, ámbito, contraseñas y organizaciones.
- **Ajustes:** respaldo/importación JSON (solo administración), restablecimiento de la demo, salud de datos, **estado de la cola offline, service worker y sincronización manual**, y documentación.

### Contacto por WhatsApp

1. **Quién lo configura:** administración o moderación del ámbito (una persona moderadora global puede editar cualquier campaña, pero no eliminarla). Un editor/a ve el canal actual en solo lectura y no puede cambiarlo ni borrarlo, aunque edite otros campos.
2. **Dónde:** en **Campañas → Editar campaña**, bloque “Contacto por WhatsApp”. Se guardan número con código de país (8–15 dígitos, sin `+`), nombre de la persona, equipo u organización que atiende (2–80 caracteres) y mensaje prellenado opcional (máx. 300). Si dejas el número vacío, el canal se guarda como vacío y el botón se oculta aunque queden contacto o mensaje en el formulario.
3. **Qué se publica:** el botón **Contáctanos por WhatsApp** aparece solo si la campaña está `activa` y el número es válido. El enlace es `https://wa.me/<número>?text=<mensaje>`; si no hay mensaje propio se usa uno de cortesía con el título de la campaña.
4. **Límites:** la conversación ocurre en WhatsApp, fuera de Cuenta Clara. No se envían mensajes automáticamente, no se leen conversaciones y no se procesan pagos. Los números de ejemplo de la semilla son ficticios; la interfaz lo advierte.
5. **Validación:** el store normaliza el número, rechaza longitudes imposibles, números que empiezan por 0, contactos demasiado cortos y mensajes largos. La campaña pausada o finalizada deja de mostrar el botón.

### Acta PDF de donativo

- **Cuándo:** al registrar una donación monetaria o en especie se descarga automáticamente si la casilla “Descargar acta PDF al guardar” está marcada (por defecto). También se puede descargar desde **Ver / Revisar → Descargar acta PDF**, esté pendiente, verificada o con observaciones. Las entregas no generan acta.
- **Contenido:** folio determinista `ACTA-CC-AAAAMMDD-XXXXXX`; estado del registro; fecha de emisión; donante (o “Una mano solidaria” con identidad reservada); organización; campaña; fecha del aporte; tipo; monto y método o tabla de insumos; referencia, tipo y resumen de la evidencia; procedencia y mensaje si corresponde; enlace público de la campaña; insignias; firmas de la organización y de la persona donante.
- **Insignias:** Corazón solidario y Grano de arena para todo aporte, más una temática según la campaña (`agua` → Guardián del agua; `hoja` → Aliado de la mesa; `hogar` → Gesto que abriga; `salud` → Manos que cuidan).
- **Privacidad:** si la donación es anónima, el acta no muestra el nombre ni el mensaje; usa “Una mano solidaria”. La referencia y el resumen de evidencia sí se imprimen, así que redáctalos sin nombres de terceros. El acta es un documento de reconocimiento y respaldo interno, **no** un comprobante tributario, factura ni certificado deducible; así se indica en cada página.
- **Funciona sin conexión:** jsPDF está vendorizado en `assets/vendor/jspdf.umd.min.js` (UMD, licencia MIT) y se carga bajo demanda; el service worker lo precachea. El PDF se arma y se guarda en el dispositivo sin backend.
- **Ejemplo:** puedes abrir el [acta de ejemplo con datos ficticios](docs/ejemplos/acta-ejemplo.pdf) generada con esta versión.

### Trabajo offline y cola de sincronización

- **Service worker (`sw.js`):** precachea HTML, CSS (incluida `mobile.css`), JS, iconos, manifiesto y jsPDF con la versión `cuenta-clara-v0.3.2`; si falta un recurso, la instalación falla y se conserva la versión anterior. Solo intercepta las páginas de la app (`APP_PAGES`) con network-first y assets con extensión permitida con cache-first. Quedan fuera otros orígenes, `Authorization`, JSON, métodos distintos de GET y rutas `/api/`, `/functions/`, `/auth/`, `/rest/`, `/storage/` o `/realtime/`. Al activarse limpia cachés anteriores y toma control de las pestañas.
- **PWA:** `manifest.webmanifest` con nombre, colores, inicio, iconos de 192/512, icono maskable, Apple touch icon y atajos a Panel y Libro abierto. El registro se hace desde `assets/js/offline.js` en el portal, el acceso y el panel.
- **Cola de salida:** cada alta o edición de donación o entrega se registra como operación `{ id, type, collection, recordId, actorId, payload, createdAt, attempts, status }` en `localStorage` bajo la clave `cuenta-clara:outbox:v1`. **En donaciones anónimas el payload elimina `donor` y `message` antes de encolarse.** Si hay conexión se envía de inmediato; si no, queda pendiente. Al volver la señal (`online`) o al recargar la app, se vacía en orden; si una operación falla con red, se reintenta con espera creciente (5 s, 10 s… hasta 60 s) mientras la pestaña siga abierta.
- **Qué se ve:** banner persistente en el panel (“Sin conexión · N cambios en cola”, “Sincronizando…”, “Cambios sincronizados”), aviso en el portal público y tarjeta **Trabajo sin conexión** en Ajustes con cola, última sincronización, estado del service worker y botón **Sincronizar ahora**.
- **Honestidad sobre el alcance:** en la demo el adaptador `localDemoAdapter` confirma contra el mismo almacenamiento local; **no sincroniza entre dispositivos**. En producción hay que registrar un `setSyncAdapter()` que llame a una RPC idempotente de Supabase usando el `id` de la operación como `client_mutation_id`. La [guía de producción](docs/produccion-cloudflare.md) incluye el esquema de recibos y `rpc_sync_outbox`.
- **Respaldo y reinicio:** al restablecer la demo o importar un respaldo se vacía la cola para no reenviar operaciones de datos que ya no existen. El respaldo JSON no incluye la cola ni usuarios.

### Flujo de moderación (demo local)

1. Una persona **editora** crea un movimiento para su organización. Queda `pendiente` y no suma en el portal.
2. Una persona **moderadora** de otra cuenta lo abre, revisa la evidencia y puede **verificar y publicar** o **devolver con observaciones**.
3. Si lo devuelve, el editor ve el motivo, pulsa **Corregir y reenviar** y el registro vuelve a `pendiente`. El cambio conserva la bitácora.
4. Al verificar, el registro pasa a `verificado`, se actualizan totales y vitrina, y el portal público se sincroniza.
5. Moderación también puede **retirar la verificación** de un registro ya publicado, indicando el motivo.

**Regla de separación:** el store rechaza que una persona verifique o modere un registro que ella misma creó.

## Probar en local

Requisitos: Node.js 22 o superior y un navegador moderno. No hay paso de compilación; el runtime del navegador no depende de paquetes npm (jsPDF está vendorizado).

```bash
pnpm install          # instala playwright-core, axe-core y jspdf para desarrollo/pruebas
pnpm serve            # http://127.0.0.1:8765
```

Sin pnpm también sirve:

```bash
python -m http.server 8765
# o
node scripts/serve.mjs
```

**El service worker y la cola offline requieren `localhost`/`127.0.0.1` o HTTPS.** Abre:

- [http://127.0.0.1:8765/index.html](http://127.0.0.1:8765/index.html) — portal público.
- [http://127.0.0.1:8765/campana.html?id=manabi-agua](http://127.0.0.1:8765/campana.html?id=manabi-agua) — campaña con WhatsApp de ejemplo.
- [http://127.0.0.1:8765/acceso.html](http://127.0.0.1:8765/acceso.html) — inicio de sesión.
- [http://127.0.0.1:8765/panel.html#resumen](http://127.0.0.1:8765/panel.html#resumen) — panel (redirige al acceso si no hay sesión).

### Recorrido sugerido

1. Entra con **Administración** desde la pantalla de acceso.
2. En **Campañas**, edita “Agua limpia para Manabí”: prueba un número inválido, luego escribe un número institucional, un contacto y un mensaje; guarda y abre la página pública para ver el botón verde **Contáctanos por WhatsApp**. Pausa la campaña y comprueba que el botón desaparece.
3. Cierra sesión y entra como **Editor/a · Manabí**: el formulario muestra el canal en solo lectura y no permite cambiarlo.
4. Registra una donación con la casilla de acta marcada: se descarga el PDF (recepción + reconocimiento). Vuelve a abrirlo desde **Ver → Descargar acta PDF**. Prueba una donación anónima: el acta dice “Una mano solidaria” y no muestra el mensaje; si la haces sin conexión, comprueba que la cola tampoco guarda el nombre real ni el mensaje.
5. Cierra sesión y entra con **Moderación**. Rechaza el registro con una observación; vuelve a la cuenta editora, corrige y reenvía; finalmente verifica desde moderación y observa cómo se actualiza el portal público en otra pestaña.
6. Prueba una salida de inventario mayor al stock disponible: el sistema la impide. Con una cantidad válida y verificada, el stock baja.
7. Para probar offline: con el panel abierto y el service worker activo, activa **Sin conexión** en las herramientas del navegador (o corta la red). El banner del panel cambia a “Sin conexión”; registra una donación (el acta se genera igualmente); recarga sin red: el panel carga desde la caché y la cola sigue ahí. Al recuperar la conexión, la cola se vacía sola y aparece “Cambios sincronizados”.
8. En **Ajustes**, revisa la tarjeta **Trabajo sin conexión**, exporta el respaldo JSON o restablece la demo (también reinicia cuentas, cola y datos locales).

## Pruebas

```bash
pnpm test             # 23 pruebas unitarias con node:test
pnpm test:e2e         # 12 grupos de navegador con Edge/Chrome
```

La prueba E2E usa `playwright-core` y `axe-core`; busca Microsoft Edge o Google Chrome instalado. Si tu navegador está en otra ruta:

```bash
BROWSER_PATH="/ruta/al/chrome" pnpm test:e2e
```

Cubre **12 grupos**: portada y filtros, libro/CSV, detalle de campaña, acceso y login, equipo/organizaciones/campañas, **configuración de WhatsApp por administración y moderación**, alcance editor/solo lectura, circuito de moderación, **descarga de acta desde el alta y desde el detalle**, inventario con control de stock, respaldo, **offline con recarga, acta local, cola persistente y sincronización automática**, **axe-core en 11 vistas de escritorio**, restablecimiento y **móvil**: sin desbordamiento ni zoom, tipografía base de 16px, campos de 16px, tablas como tarjetas, hojas inferiores con cabecera/acciones visibles, diálogos de donación, detalle, campaña y usuario, teléfono en horizontal y **axe-core en 16 estados móviles**. Las pruebas unitarias cubren además folio inmutable e insignias del acta, permisos del canal, payload anónimo saneado, cola con adaptador que falla y reintento automático, y coherencia del manifiesto/iconos/precaché (incluida `mobile.css`).

> El service worker puede conservar la versión anterior durante una sesión de desarrollo. Si cambias assets, sube `VERSION` en `sw.js` y `SW_CACHE_VERSION` en `assets/js/offline.js`; la prueba unitaria de PWA exige que ambos coincidan con los archivos precacheados.

## Arquitectura en 30 segundos

```text
                    ┌─────────────────────────────────────────────┐
                    │        GitHub Pages · PWA estática          │
                    │ index · transparencia · campana · acceso    │
                    │ panel · sw.js · manifest.webmanifest        │
                    └─────────────────────┬───────────────────────┘
                                          │
       ┌──────────────────────────────────┴──────────────────────────────┐
       │ v0.3 · modo local (demoMode: true)                             │ v0.1 · modo GitHub
       ▼                                                                ▼
 auth.js (PBKDF2, sesión, roles)                          GitHub Issues con etiqueta
 store.js (localStorage v3) + BroadcastChannel           verificado · solo lectura
 data.js · whatsapp.js · acta.js + jsPDF vendor          ETag + caché local
 offline.js: service worker + outbox v1                   (legado)
       │
       ├─ Editor/a: campañas y registros de su organización → pendiente
       ├─ Moderación: verifica, rechaza o retira; edita campañas y WhatsApp de su ámbito
       ├─ Administración: organizaciones, equipo, campañas, WhatsApp y moderación global
       └─ Sin conexión: operaciones en outbox → sincronización automática al volver la señal
```

- **Frontend:** HTML, CSS y ES Modules nativos. Sin bundler ni framework. Service worker y manifiesto PWA en la raíz.
- **Autenticación local:** `assets/js/auth.js`, clave `cuenta-clara:auth:v1`; sesión en `cuenta-clara:session:v1`; contraseñas con PBKDF2-SHA256 (120.000 iteraciones) y sal aleatoria por cuenta.
- **Datos demo v0.3:** `assets/js/store.js`, clave `cuenta-clara:demo:v3`, `SEED_VERSION = 3`; sincronización entre pestañas con `BroadcastChannel` y `storage`. La v1/v2 no se migran: se reinicia con los datos de ejemplo.
- **Cola offline:** `assets/js/offline.js`, clave `cuenta-clara:outbox:v1`; adaptador local en demo, sustituible con `setSyncAdapter()` para Supabase.
- **WhatsApp:** `assets/js/whatsapp.js` (normalización, validación, URL `wa.me`), campo `campaign.whatsapp`; se publica solo en campañas activas.
- **Acta PDF:** `assets/js/acta.js` (modelo puro + render jsPDF UMD); folio determinista, capa de reconocimiento y firmas; no se persiste como archivo.
- **Publicación:** GitHub Actions + GitHub Pages (`.github/workflows/pages.yml`). La guía de producción recomienda Cloudflare Pages + Supabase para el subdominio propio.
- **Validación de issues (modo GitHub legado):** acción por issue abierto/editado/reabierto.
- **Diseño de datos:** funciones puras en `assets/js/data.js`; el inventario y los totales son vistas derivadas.

Más detalle en [Arquitectura](docs/arquitectura.md), [Modelo de datos](docs/modelo-datos.md), [Operación](docs/operacion.md), [Privacidad](docs/privacidad.md), [Decisiones de diseño](docs/decisiones.md) y [Guía de producción](docs/produccion-cloudflare.md).

## Estructura del repositorio

```text
.
├── index.html                    # portada pública
├── transparencia.html            # libro abierto + CSV + vitrina
├── campana.html                  # detalle de campaña (?id=...) + WhatsApp
├── acceso.html                   # login y cuentas demo
├── panel.html                    # panel de gestión (#resumen, #equipo, ...)
├── manifest.webmanifest          # manifiesto PWA
├── sw.js                         # service worker: precaché y estrategia offline
├── assets/
│   ├── css/{styles,admin,access,mobile}.css
│   ├── img/                      # favicon, iconos PWA 192/512/maskable y Apple
│   ├── vendor/jspdf.umd.min.js   # jsPDF 4.2.1 UMD (MIT) + licencia
│   └── js/
│       ├── config.js             # repo, demoMode, siteUrl, etiquetas
│       ├── seed.js               # campañas y datos ficticios (SEED_VERSION 3)
│       ├── auth.js               # PBKDF2, sesión, roles, permisos y alcance
│       ├── access.js             # lógica de login
│       ├── data.js               # cálculos, formatos, estados y vistas derivadas
│       ├── store.js              # demo local, moderación, campañas y auditoría
│       ├── whatsapp.js           # canal, validación y enlaces wa.me
│       ├── acta.js               # modelo y render PDF con insignias
│       ├── offline.js            # service worker, outbox y sincronización
│       ├── github.js             # esquema, validador, parser y cliente API legado
│       ├── ui.js                 # iconos, diálogos, toasts, evidencia
│       ├── layout.js             # cabecera, pie, aviso de demo y estado offline
│       ├── home.js / transparency.js / campaign.js
│       └── panel.js
├── scripts/
│   ├── serve.mjs                 # servidor estático local
│   ├── validar-registro.mjs      # validador para GitHub Actions
│   └── verificar-navegador.mjs   # E2E v0.3.2 (incluye acta, offline, móvil y axe)
├── tests/cuenta-clara.test.mjs   # 23 pruebas unitarias
├── .github/workflows/{pages,validate-record}.yml
├── docs/                         # arquitectura, datos, privacidad, operación, producción...
├── package.json
└── LICENSE
```

## Producción en `trazagrowth.com`

La v0.3 sigue siendo una demo local-first. Para recibir datos reales hace falta backend, identidad de servidor, evidencias privadas, backups, Realtime y gobernanza. La guía completa —paso a paso, con SQL/RLS, DNS y presupuesto— está en **[docs/produccion-cloudflare.md](docs/produccion-cloudflare.md)**.

> **Estado del subdominio (29 de diciembre de 2026):** `cuentaclara.trazagrowth.com` **ya está activo** sirviendo la demo v0.3.2 con GitHub Pages y **HTTPS forzado** (CNAME de Cloudflare en DNS only). `nelsonojeda78.github.io/cuenta-clara/` redirige al subdominio conservando ruta y parámetros. Es la **demo local-first**: los datos quedan en el navegador de cada visitante y no hay backend compartido. Para una producción real con datos compartidos hay que completar las Fases 2–10 (Supabase Auth/Postgres/Storage, backups, LOPDP) y reemplazar el origen por Cloudflare Pages o usar otro subdominio; el paso a paso está en la [guía](docs/produccion-cloudflare.md).

### Ruta recomendada (resumen)

1. **Frontend de producción en Cloudflare Pages** (gratis) conectado a una rama de producción. La demo actual ya vive en `cuentaclara.trazagrowth.com` con GitHub Pages; la guía explica cómo reemplazar ese origen por Cloudflare Pages o usar otro subdominio para producción (p. ej. `app.trazagrowth.com`). Alternativa: GitHub Pages con dominio personalizado y proxy de Cloudflare; la guía incluye ambas rutas.
2. **DNS y HTTPS:** el subdominio ya tiene su `CNAME` a GitHub Pages y el certificado emitido. Para la ruta con Cloudflare Pages, añade el dominio personalizado al proyecto (o usa otro subdominio) y deja que Cloudflare emita el certificado; si algún día activas el proxy naranja sobre GitHub Pages, hazlo solo después de que **Enforce HTTPS** funcione y con SSL/TLS **Full (strict)**.
3. **Supabase** en `sa-east-1` (São Paulo) con plan Pro para producción. Aplicar el esquema y las políticas de la guía (organizaciones, membresías, campañas, movimientos, evidencias, inventario derivado, auditoría append-only) y las RPC de moderación, stock/saldo, auto-verificación bloqueada y sincronización idempotente del outbox.
4. **Auth de Supabase** con correo y SMTP de Resend, PKCE, invitaciones, recuperación, MFA para administración/moderación y redirects al subdominio. El frontend usa solo la clave publicable; la clave secreta nunca sale del servidor.
5. **Evidencias** en un bucket privado de Supabase Storage (o R2) con redacción previa, límites de MIME/tamaño, análisis de malware y URLs firmadas de corta duración.
6. **Realtime y respaldo:** publicar tablas y canales por organización bajo RLS; activar Realtime con reconexión y fallback de sondeo; backups diarios de Pro, prueba de restauración y export programado a R2.
7. **Producción del frontend:** `demoMode: false`, sin semillas; adaptador de outbox real; CSP/HSTS/Turnstile; nunca cachear datos autenticados en el service worker.
8. **Gobernanza:** política de privacidad aprobada, retención, canal institucional y revisión legal LOPDP; prueba de usabilidad con una organización y personas donantes reales; revisión de seguridad externa antes de recibir datos personales.

### Costos de referencia

Precios de lista consultados el **28 de diciembre de 2026**; no son cotizaciones e incluyen impuestos aparte.

| Componente | Piloto | Producción recomendada |
| --- | --- | --- |
| Frontend | $0 | Cloudflare Pages Free $0 |
| DNS, TLS y CDN | $0 | Cloudflare Free $0 (el subdominio no cuesta extra) |
| Supabase | Free $0 | Pro $25/mes (8 GB DB, 100 GB storage, backups diarios 7 días, 100.000 MAU) |
| Workers (API propia opcional) | $0 | Paid $5/mes si se usa; 10 millones de solicitudes incluidas |
| R2 (respaldo/evidencias) | $0 dentro del free tier | $0–2/mes estimados; egress gratis |
| Correo (Resend SMTP) | Free $0 | Free $0 (3.000/mes, 100/día) |
| Turnstile y Email Routing | $0 | $0 |
| **Total mensual** | **$0/mes** | **~$30–35/mes** + consumo extra (sin Worker: ~$25–27/mes) |

Costos únicos referenciales, **no cotizados**: revisión legal/LOPDP ~$500–$1.500; revisión de seguridad externa ~$1.500–$5.000 según alcance; incentivos de usabilidad opcionales. No incluyen horas de desarrollo. La guía detalla supuestos, PITR opcional (~$100/mes), cambios de tarifa de R2 desde 2027 y enlaces oficiales.

## Alcance y limitaciones actuales

- **Datos ficticios:** todas las campañas, cuentas, cifras y números de WhatsApp de la demo son inventados. No constituyen información oficial sobre El Niño 2026 ni sobre una emergencia real.
- **Autenticación local, no producción:** los hashes PBKDF2 evitan guardar contraseñas en claro, pero todo el almacenamiento está en el navegador y puede ser manipulado por su usuario. No hay verificación de correo, recuperación de cuenta ni sesiones del servidor.
- **Sincronización offline simulada:** la cola local y el service worker son reales, pero en la demo el adaptador confirma contra el mismo navegador. No hay sincronización entre dispositivos hasta conectar Supabase y el adaptador de producción.
- **No procesa pagos:** no hay pasarela, cuentas bancarias, comprobantes tributarios ni devoluciones. WhatsApp solo coordina fuera de la plataforma.
- **El acta PDF no es un comprobante fiscal:** es un reconocimiento y respaldo del registro; no sustituye factura, certificado de donación deducible ni contabilidad oficial. Se genera en el cliente y no se almacena en el servidor.
- **La evidencia es texto de ejemplo:** no hay carga de archivos en v0.3; en producción deben redactarse y almacenarse de forma privada con enlaces firmados.
- **GitHub Issues:** el portal puede leer issues verificados con el flujo v0.1, pero en v0.3 el panel de campañas y moderación local no escribe en GitHub.
- **No sustituye auditoría contable ni asesoría legal.**

Consulta [Privacidad y consentimiento](docs/privacidad.md) antes de operar con datos reales.

## Seguridad

- **Contraseñas:** PBKDF2-SHA256 con sal aleatoria de 128 bits y 120.000 iteraciones (`crypto.subtle`).
- **Sesión:** token aleatorio en `localStorage`, vencimiento de 8 horas; el guard del panel valida sesión y cuenta activa.
- **Permisos:** las funciones del store comprueban rol, organización, autoría y —para WhatsApp— permiso de moderación del ámbito; no se confía solo en ocultar botones.
- **XSS:** todo dato dinámico se escapa antes de insertarse en HTML, incluidos contacto, mensaje y URL de WhatsApp.
- **Enlaces externos:** el botón de WhatsApp usa `target="_blank"` y `rel="noopener noreferrer"`; la URL se construye con dígitos normalizados y `encodeURIComponent`.
- **CSV:** las celdas que podrían interpretarse como fórmulas se neutralizan con apóstrofo.
- **Integridad:** no se puede verificar el propio registro; no se puede editar un registro verificado sin retirarlo antes; sobrestock y sobregiro de fondos se bloquean; las ediciones devuelven el registro a moderación.
- **Auditoría:** cada acción deja actor, fecha y motivo en la bitácora del registro.
- **Service worker:** cachea solo páginas de la app y assets estáticos con extensión permitida del mismo origen; no intercepta peticiones externas, `Authorization`, JSON, métodos distintos de GET ni rutas de API. No guarda respuestas de Supabase (no hay backend aún). La cola offline y las cuentas demo sí viven en `localStorage`, así que no uses dispositivos compartidos con datos reales en la demo.
- **Dependencia vendorizada:** jsPDF 4.2.1 UMD (MIT) en `assets/vendor/`, con su licencia; se carga solo al generar un acta y se precachea. No hay CDN de terceros para el PDF.
- Para reportar una vulnerabilidad, usa el aviso privado de seguridad del repositorio; no publiques datos sensibles en un issue.

## Contribuir y licencia

Las ideas, correcciones, traducciones y mejoras de accesibilidad son bienvenidas. Sigue [CONTRIBUTING.md](CONTRIBUTING.md). El código está bajo [MIT](LICENSE).
