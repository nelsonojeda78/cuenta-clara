# Operación, accesos, WhatsApp y trabajo offline · v0.3.2

Esta guía describe cómo se usa y mantiene Cuenta Clara v0.3.2. La versión publicada funciona en **modo local de demostración**: los datos, las cuentas, las sesiones y la cola offline viven en el navegador. Para operar con personas reales hace falta conectar un backend de identidad y datos (ver la sección 10 y la [guía de producción](produccion-cloudflare.md)).

## 1. Publicación del sitio

- `.github/workflows/pages.yml` se ejecuta en cada push a `main` o manualmente desde **Actions**.
- Hace checkout, configura Pages, instala Node 22, corre `node --test tests/cuenta-clara.test.mjs`, empaqueta la raíz con `actions/upload-pages-artifact@v3` y despliega con `actions/deploy-pages@v4`.
- En **Settings → Pages**, el origen debe ser **GitHub Actions**.
- URL pública: [https://cuentaclara.trazagrowth.com/](https://cuentaclara.trazagrowth.com/). El espejo [nelsonojeda78.github.io/cuenta-clara/](https://nelsonojeda78.github.io/cuenta-clara/) redirige al subdominio conservando ruta y parámetros.
- No hay compilación. Si una página se ve vieja tras el deploy, comprueba que el workflow esté verde y recarga sin caché.
- La PWA se sirve desde la raíz. Si cambias assets, sube `VERSION` en `sw.js` y `SW_CACHE_VERSION` en `assets/js/offline.js`; si no, los navegadores que ya instalaron la app pueden seguir usando la versión anterior hasta que el service worker se actualice.
- **Capa móvil:** `assets/css/mobile.css` se carga en las cinco páginas después de las hojas base y solo actúa por debajo de 900px. Si añades una columna a las tablas del panel o del libro, añade también su `data-label` a cada celda; sin él la tarjeta móvil no muestra la etiqueta. Para comprobar cambios en teléfono, usa 390×844 y revisa también el panel y un diálogo abierto (ver la E2E).
- **Subdominio `cuentaclara.trazagrowth.com`:** activo desde la v0.3.2. Cloudflare DNS tiene un `CNAME` `cuentaclara` → `nelsonojeda78.github.io` en **DNS only**; GitHub Pages tiene el dominio personalizado con certificado aprobado y **Enforce HTTPS** activo. El subdominio sirve la demo con `siteUrl` y `sitemap.xml` apuntando a él. No cambies los nameservers ni los registros del dominio raíz o del correo. Si en el futuro se monta Cloudflare Pages para producción, hay que reemplazar el origen o usar otro subdominio (ver la guía).
- El service worker requiere HTTPS o `localhost`. En GitHub Pages el sitio ya es HTTPS. En local, usa `http://127.0.0.1:8765`.
- Si cambia el repo, actualiza `assets/js/config.js` y las URLs de documentación.

## 2. Acceso y cuentas

La pantalla de acceso es `acceso.html`. Si visitas `panel.html` sin sesión, se redirige a `acceso.html?next=...`; el parámetro `next` solo acepta URLs del mismo origen.

### Roles

| Rol | Ámbito | Puede | No puede |
| --- | --- | --- | --- |
| **Administración** (`admin`) | Todas las organizaciones | Gestionar equipo y organizaciones, crear/editar campañas, registrar movimientos, moderar (salvo los propios), exportar/importar respaldo y restablecer la demo | Verificar o moderar un registro creado por su propia cuenta |
| **Moderación** (`moderator`) | Global (`organizationId: null`) o una organización | Revisar, verificar, rechazar y retirar verificación en su ámbito; editar campañas de su organización/globales; configurar su contacto por WhatsApp | Crear donaciones o entregas; verificar registros propios; gestionar equipo u organizaciones |
| **Editor/a** (`editor`) | Su organización obligatoria | Crear y editar campañas de su organización, registrar donaciones/entregas y corregir las propias pendientes o rechazadas | Verificar, rechazar, retirar publicaciones; gestionar equipo u organizaciones; configurar o borrar el WhatsApp de la campaña |

Un/a moderador/a global (`organizationId` vacío) ve todas las organizaciones. Un editor nunca puede quedar sin organización.

Moderación global puede editar campañas de cualquier organización y configurar su WhatsApp, pero **no eliminarlas**; la eliminación de una campaña sin movimientos queda reservada a administración o a editor/a o moderador/a con organización propia.

### Cuentas demo

| Perfil | Correo | Contraseña |
| --- | --- | --- |
| Administración | `admin@cuentaclara.ec` | `AdminDemo2026!` |
| Moderación global | `moderador@cuentaclara.ec` | `ModeradorDemo2026!` |
| Editor/a · Manabí | `editora@cuentaclara.ec` | `EditorDemo2026!` |
| Editor/a · Esmeraldas | `editor.esmeraldas@cuentaclara.ec` | `EditorDemo2026!` |

La pantalla de acceso ofrece botones de un clic. No escribas contraseñas reales: la autenticación es local y las cuentas semilla son ficticias.

### Sesión y contraseñas

- Las contraseñas se guardan con PBKDF2-SHA256 (120.000 iteraciones) y sal aleatoria; nunca en claro.
- La sesión vence a las 8 horas o al desactivar la cuenta. Cerrar sesión la elimina.
- Si se restablece la demo, las cuentas y sesiones vuelven a las cuatro semilla y se pide iniciar sesión otra vez.
- Los usuarios se almacenan en `localStorage['cuenta-clara:auth:v1']` y la sesión en `cuenta-clara:session:v1`.

## 3. Gestión de equipo y organizaciones

Solo administración ve **Equipo y organizaciones** en la barra lateral.

### Crear una cuenta

1. Entra en **Equipo y organizaciones → Nuevo usuario**.
2. Escribe nombre visible, correo, rol, organización y contraseña temporal (mínimo 8 caracteres, con letra y número).
3. Para editor/a, elige una organización. Para moderación, deja “Todas las organizaciones” si debe moderar globalmente.
4. La cuenta queda activa de inmediato. Comparte la contraseña por un canal privado; la persona puede cambiarla cuando administración edite la cuenta.
5. **Editar** permite cambiar nombre, correo, rol, ámbito, activar/desactivar o definir una nueva contraseña. La propia cuenta de administración no puede quitarse el rol ni desactivarse; siempre debe quedar al menos una persona administradora activa.

### Organizaciones

- **Nueva organización:** nombre, iniciales, tipo, base territorial y descripción. El ID se genera desde el nombre.
- **Editar organización:** cambia los datos visibles de sus campañas y el nombre que ve su equipo.
- No hay borrado de organizaciones en v0.3 para evitar dejar cuentas o campañas huérfanas.

## 4. Gestión de campañas

**Campañas → Nueva campaña** abre el formulario. Se puede crear como borrador y editar antes de publicar.

| Estado | Visible en el portal | Acepta movimientos nuevos | Uso |
| --- | --- | --- | --- |
| `borrador` | No | No | Trabajo interno antes de publicar |
| `activa` | Sí | Sí | Campaña en curso |
| `pausada` | Sí | No | Se detiene la recepción de registros; se conserva el historial |
| `finalizada` | Sí | No | Cierre histórico y rendición de cuentas |

Reglas:

- Solo una campaña `activa` permite registrar donaciones o entregas.
- No se puede volver a `borrador` una campaña con movimientos; usar `pausada` o `finalizada`.
- Solo se puede **eliminar** una campaña sin movimientos. La confirmación es destructiva.
- Administración puede elegir cualquier organización; editor/a o moderación solo la propia. Moderación global edita campañas de cualquier organización conservando la organización de la campaña.
- Los campos editables son título, provincia, zona, organización (solo admin), categoría, tema visual, estado, meta USD, inicio, resumen, historia (párrafos), prioridades (separadas por coma), contexto, centros de acopio y **contacto por WhatsApp** (solo administración o moderación).
- Centros de acopio: una línea por centro con formato `Nombre | Horario | Qué recibe`. Hasta 8 centros.
- Cada cambio guarda `actualizadoPor` y `actualizadoEn`.

### Contacto por WhatsApp de la campaña

El bloque **Contacto por WhatsApp** aparece en el formulario de campaña para administración y moderación. Un editor/a ve un aviso con el canal actual y no puede cambiarlo; si guarda otros cambios, el canal se conserva. Una campaña nueva creada por un editor/a queda sin canal.

1. Escribe el **número** con código de país y sin `+` (8–15 dígitos; por ejemplo `593 99 123 4567`). El store elimina espacios y guiones; rechaza números que empiecen por 0. Deja el número vacío para ocultar el botón: el canal se guarda como vacío aunque queden el contacto o el mensaje en el formulario.
2. Escribe el **contacto** que atiende (2–80 caracteres): persona, equipo u organización. Se muestra en la página pública.
3. Opcionalmente, un **mensaje prellenado** (máx. 300). Si lo dejas vacío se usará: “Hola, quisiera coordinar un donativo (monetario o en especie) para la campaña … que vi en Cuenta Clara. ¿Me indican cómo hacerlo?”.
4. Guarda. El botón **Contáctanos por WhatsApp** aparece en la página pública solo si la campaña está **activa**. Al pausarla o finalizarla desaparece, pero la configuración se conserva.
5. Abre el enlace y comprueba que el número y el mensaje sean los correctos antes de difundir la campaña.

**Buenas prácticas:** usa una línea institucional, no el número personal de una persona voluntaria; verifica que quien atiende aceptó ese canal; no prometas pagos, entregas ni exenciones tributarias en el mensaje. La conversación y cualquier coordinación de dinero ocurren en WhatsApp, fuera de Cuenta Clara. Los números de la semilla son ficticios (`593000000000`) y la interfaz lo advierte.

### Acta PDF de una donación

- Al registrar una donación monetaria o en especie, la casilla **Descargar acta PDF al guardar** viene marcada. Si la dejas marcada, el navegador descarga `acta-donacion-acta-cc-…pdf`; la donación se guarda igualmente aunque la descarga falle.
- También puedes abrir el registro con **Ver** (pendiente o con observaciones) o **Revisar** (moderación) y pulsar **Descargar acta PDF**. Las entregas no tienen acta.
- El acta suele tener dos páginas: recepción (folio, estado, datos, detalle, evidencia y enlace) y reconocimiento (tres insignias, sello y firmas). Si hay muchos insumos, la tabla puede ocupar páginas adicionales antes del reconocimiento. El folio se deriva del ID y de la fecha de creación del registro, así que no cambia si luego se edita la fecha, se mueve de campaña o se verifica.
- Si la donación es anónima, el acta muestra “Una mano solidaria” y omite el mensaje. La persona donante puede firmar el ejemplar impreso; la organización puede archivarlo como respaldo interno.
- **No es un comprobante tributario, factura ni certificado deducible.** Si la organización necesita un recibo fiscal, debe emitirlo por sus medios legales y contables. El acta lo indica en cada página.
- El PDF se genera en el dispositivo y no se envía ni se almacena en Cuenta Clara. Si trabajas en un equipo compartido, borra el archivo descargado al terminar.

## 5. Registro y moderación

### Ciclo de un movimiento

1. Una persona editora o administradora crea una donación o entrega desde **Donaciones** o **Entregas**. Queda `pendiente`, `verified: false`, con autoría y primera entrada en la bitácora.
2. La interfaz de editor/a no muestra botones de verificación; el store también rechaza cualquier intento de moderar sin rol.
3. Una persona moderadora (de otra cuenta) abre el registro con **Revisar** y verifica la evidencia.
4. Puede **Verificar y publicar** (si corresponde) o **Devolver con observaciones** (motivo de 5 a 300 caracteres).
5. Si se devuelve, la persona editora ve la etiqueta **Con observaciones**, abre el detalle, lee el motivo y usa **Corregir y reenviar**. El registro vuelve a `pendiente`, se conserva la bitácora y puede verificarse de nuevo.
6. Si un registro verificado necesita corrección, moderación usa **Retirar del libro público** con un motivo. El registro pasa a `rechazado`, deja de sumar y puede corregirse.

**Separación de funciones:** el store bloquea que quien creó un registro lo verifique o modere, incluso si es administración. El intento muestra un error.

### Lista de verificación humana

Antes de pulsar **Verificar y publicar**, confirma:

- [ ] La campaña y la organización responsable son correctas.
- [ ] El monto o los insumos coinciden con la evidencia declarada.
- [ ] La fecha es razonable.
- [ ] La referencia de evidencia es localizable y suficiente.
- [ ] El nombre público o alias tiene autorización; el anonimato se respetó.
- [ ] El texto no expone datos sensibles: cédulas, cuentas, direcciones, teléfonos, salud, menores, firmas o rostros.
- [ ] La entrega en especie no supera el inventario verificado y la de dinero no supera el saldo recaudado.
- [ ] No es un registro duplicado.

### Bitácora

Cada registro guarda `audit[]` con actor, fecha/hora, acción y detalle. Acciones: creado, editado, reenviado, verificado, rechazado, verificación retirada. La línea de tiempo se ve al final del detalle.

## 6. Inventario, saldo y validaciones

- **Stock:** `recibido verificado − entregado verificado` por insumo y unidad. Al crear, editar o verificar una entrega en especie se comprueba que la cantidad no supere lo disponible.
- **Dinero:** `saldo = recaudado verificado − entregado verificado`. Una entrega de dinero que supere el saldo se rechaza al crearla o verificarla.
- Un registro pendiente o rechazado **no** afecta stock, saldo ni totales públicos.
- Si se retira la verificación de un ingreso, los totales bajan; si se retira una entrega, el saldo sube. Las validaciones de stock/saldo se vuelven a evaluar al verificar cualquier movimiento pendiente.

## 7. Respaldo, importación y restablecimiento

- **Ajustes → Exportar respaldo JSON** (solo administración): incluye campañas (con su canal de WhatsApp), organizaciones y las cuatro colecciones con sus estados y auditoría. **No incluye usuarios, hashes de contraseña, sesión, cola offline ni archivos.**
- **Importar respaldo:** valida que sea **v3** y reemplaza los datos; las cuentas locales permanecen y la cola offline se vacía. Los respaldos v0.2 no se importan. Si el archivo referencia organizaciones que no existen, las cuentas pueden quedar sin ámbito válido. Importa solo respaldos propios y confiables.
- **Restablecer demo:** descarta datos, campañas y organizaciones editadas, **vacía la cola offline**, reinicia las cuentas demo y cierra la sesión. Redirige a `acceso.html?reset=1`.
- El almacenamiento local es por navegador y origen. Exporta antes de limpiar el navegador. La demo no sincroniza entre dispositivos.

## 8. Trabajo sin conexión y cola de salida

La app es una PWA: el service worker guarda el app shell y jsPDF, y el portal muestra un aviso cuando no hay red. El panel permite seguir registrando donaciones y entregas; cada cambio se guarda en el estado local y se añade a la cola.

### Cómo funciona en la práctica

1. Abre el panel con conexión al menos una vez y espera a que el service worker quede activo. En **Ajustes → Trabajo sin conexión** debe figurar “Aplicación offline: Activa”.
2. Si se corta la red, el banner del panel pasa a **Sin conexión** y el aviso público también aparece. No cierres la pestaña si puedes evitarlo; si se cierra, los datos y la cola siguen en este navegador.
3. Registra la donación o entrega. El formulario guarda en local, genera el acta (si está marcada) y muestra cuántos cambios quedan en cola. La operación se conserva aunque recargues sin conexión.
4. Al volver la señal, el evento `online` dispara el vaciado automático. El banner muestra **Sincronizando…** y luego **Cambios sincronizados**. También puedes pulsar **Sincronizar ahora** en Ajustes.
5. Si una operación falla con red, se conserva marcada como error y se reprograma un reintento con espera creciente (5 s, 10 s… hasta 60 s) mientras la pestaña siga abierta; también se reintenta al recuperar la señal, al recargar o con **Sincronizar ahora**. El resto del lote espera para no alterar el orden.

### Límites que debes conocer

- **En la demo la sincronización es local.** El adaptador confirma los cambios contra el mismo almacenamiento del navegador. No viajan a otro dispositivo ni a otra persona. Es una simulación fiel de la cola, no un backend.
- **En producción** hay que registrar un adaptador que llame a Supabase con el `id` de la operación como `client_mutation_id`. La [guía de producción](produccion-cloudflare.md) explica la RPC idempotente y el recibo de operaciones.
- La cola contiene nombres, montos y mensajes. No uses equipos compartidos con datos reales y limpia la cola al restablecer la demo.
- El service worker no cachea respuestas de Supabase porque aún no hay backend. Al conectarlo, no debe cachear sesiones, datos autenticados ni evidencias.
- La cola se vacía al **Restablecer demo** o **Importar respaldo**; si tenías cambios pendientes, sincronízalos o expórtalos antes.

## 9. Modo GitHub heredado (solo lectura)

El portal puede leer un libro publicado con issues verificados de GitHub cuando `demoMode: false`. En v0.3 ese modo es de **solo lectura** para el libro; la gestión de campañas, equipo, WhatsApp y moderación local no se escribe en GitHub y el store local bloquea esas operaciones.

Para el flujo heredado:

1. Se abre un issue con JSON `cuenta-clara/v1`; la acción `validate-record.yml` añade `registro-valido` / `registro-invalido`.
2. Una persona mantenedora revisa y añade `verificado`.
3. El portal consulta `issues?labels=verificado&state=all` cada 60 s, con ETag y caché.
4. Si un issue verificado se edita, la acción retira `verificado`.
5. Los issues son públicos: nunca incluyas datos sensibles. Las etiquetas `registro-valido`, `registro-invalido` y `verificado` deben existir en el repositorio.

No uses este modo como sustituto del backend real. La ruta de producción está en la sección 10.

## 10. Producción: qué falta y cómo seguir

Antes de operar con personas y organizaciones reales:

1. **Proveedor de identidad** (Supabase Auth u OIDC) con sesiones emitidas y verificadas en servidor, recuperación de cuenta y verificación de correo.
2. **Base de datos Postgres + RLS** con `organization_members(organization_id, user_id, role)`. Trasladar a políticas y RPC las reglas de `auth.js` y `store.js`.
3. **Separación de funciones en servidor:** constraint/trigger que impida verificar un registro propio y control de ediciones.
4. **Adjuntos de evidencia** en almacenamiento privado, con redacción y enlaces firmados. No guardar imágenes sensibles en JSON público.
5. **Auditoría append-only** y respaldo de base de datos.
6. **Realtime / WebSocket** para actualizaciones en vivo entre dispositivos.
7. **Política de privacidad**, retención, responsables y revisión legal (LOPDP).
8. **Pruebas con una organización real** antes del lanzamiento.

La **[guía de producción con Cloudflare y Supabase](produccion-cloudflare.md)** convierte esta lista en un plan paso a paso: subdominio `cuentaclara.trazagrowth.com`, Cloudflare Pages, Supabase Auth + Resend, SQL/RLS, RPC idempotentes, Storage privado, Realtime, backups, CSP/Turnstile, LOPDP, usabilidad y go/no-go, con precios de lista consultados el 28 de diciembre de 2026 y costos únicos referenciales. No sustituye la revisión legal ni la revisión de seguridad externa.

## 11. Diagnóstico rápido

| Síntoma | Qué revisar |
| --- | --- |
| No puedo entrar | ¿Correo y contraseña demo correctos? ¿Mayúsculas? ¿La cuenta está activa? Tras restablecer demo, usa una cuenta semilla. |
| El panel me devuelve al login | La sesión expiró (8 h) o se cerró en otra pestaña. Inicia sesión otra vez. |
| No veo campañas de otra organización | Es el comportamiento esperado de `scopeStateForUser`. Administración y moderación global ven todo. |
| No aparece el botón de verificar | Puede ser tu propio registro, tu rol es editor/a, el registro no está pendiente o ya está verificado. |
| Un registro con observaciones no es visible en el portal | Correcto: no está verificado. Corrige y reenvía; otra persona debe verificar. |
| No se puede guardar una campaña como borrador | Si ya tiene movimientos, usa `pausada` o `finalizada`. |
| No se puede publicar una campaña | ¿Tu rol tiene ámbito sobre esa organización? ¿El formulario tiene título, provincia, zona, categoría, resumen y meta? |
| Error de stock o saldo | La entrega supera el inventario verificado o el saldo recaudado. Corrige cantidad/monto o revisa primero los ingresos. |
| El sitio muestra datos viejos | ¿El workflow de Pages terminó en verde? ¿Ocultas una campaña en borrador? Recarga sin caché. |
| En el teléfono la interfaz se ve pequeña o los diálogos se salen | Comprueba que el service worker sirva `cuenta-clara-v0.3.2` (Ajustes → Trabajo sin conexión). Si el navegador conserva una versión anterior, cierra todas las pestañas y vuelve a abrir, o limpia la caché del sitio. Con la versión nueva, el ancho de layout debe ser igual al de la pantalla. |
| El subdominio no resuelve o el navegador da error de certificado | Revisa el `CNAME` `cuentaclara` → `nelsonojeda78.github.io` en Cloudflare DNS (DNS only) y que **Settings → Pages** muestre el dominio personalizado con **Enforce HTTPS**. El certificado puede tardar unos minutos tras crear el registro. |
| Las tablas del panel se ven como tarjetas apiladas | Es el comportamiento esperado en pantallas de hasta 900px desde la v0.3.1: cada tarjeta muestra la etiqueta de su columna. En escritorio siguen siendo tablas. |
| No aparece el botón de WhatsApp | ¿La campaña está activa? ¿El número tiene 8–15 dígitos con código de país y el contacto al menos 2 caracteres? ¿Quién guardó tiene rol de administración o moderación del ámbito? |
| Cambié el WhatsApp y no se ve | Comprueba que la campaña siga activa y recarga la página pública; el navegador puede conservar una pestaña anterior. Si es un editor/a, el cambio no se guarda por diseño. |
| No se descarga el acta | ¿La casilla “Descargar acta PDF al guardar” estaba marcada? ¿Es una donación y no una entrega? Revisa que el navegador no esté bloqueando descargas; puedes reintentar desde **Ver → Descargar acta PDF**. |
| El acta muestra “Una mano solidaria” | La donación está marcada como anónima; el nombre y el mensaje se omiten por privacidad. |
| La cola no se vacía | ¿Hay conexión? ¿El adaptador falló? Revisa el mensaje del banner o **Ajustes → Trabajo sin conexión**; pulsa **Sincronizar ahora**. En la demo la cola se confirma localmente. |
| No aparece el aviso offline o no carga sin red | El service worker requiere `localhost` o HTTPS, y la app debe haberse abierto al menos una vez con conexión. En desarrollo, sube la versión de caché y recarga. |
| Tras actualizar, sigo viendo la versión anterior | Cierra todas las pestañas del sitio y vuelve a abrirlo, o borra la caché del sitio en las herramientas del navegador. |
| Quiero empezar de cero | Cierra sesión y vuelve a entrar, o usa **Ajustes → Restablecer demo** como administración. |

## 12. No hacer

- No uses cuentas, contraseñas ni datos personales reales en esta demo local.
- No añadas `verificado` a un registro cuya evidencia o consentimiento no hayas revisado.
- No intentes operar v0.3 con `demoMode: false` como si el backend estuviera conectado.
- No configures un WhatsApp personal sin consentimiento de la persona; usa una línea institucional y verifica que el número sea correcto antes de publicarlo.
- No prometas que el acta sirve para deducir impuestos: no es un comprobante tributario.
- No uses la cola offline ni capturas de evidencias con datos reales en dispositivos compartidos.
- No presentes las cifras ficticias como datos oficiales de El Niño 2026 ni de una emergencia real.
- No compartas enlaces de campañas en borrador: no son públicos y devuelven “no encontrada”.
