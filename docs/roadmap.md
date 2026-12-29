# Hoja de ruta

Estado actual: **v0.3.2 · base local-first con autenticación, roles, gestión de campañas, moderación, contacto por WhatsApp, actas PDF, PWA offline y capa móvil optimizada**, publicada en **`https://cuentaclara.trazagrowth.com/`** con HTTPS forzado sobre GitHub Pages. La v0.3 permite validar de punta a punta el producto (incluido el trabajo en campo sin conexión) antes de conectar la infraestructura multiusuario real. La v0.3.2 mantiene la demo local-first: el subdominio es la puerta de entrada, no un backend compartido.

## v0.3.2 · entregado

- [x] **Subdominio activo:** `https://cuentaclara.trazagrowth.com/` con `CNAME` de Cloudflare (`cuentaclara` → `nelsonojeda78.github.io`, DNS only), dominio personalizado en GitHub Pages, certificado aprobado y **Enforce HTTPS** activo.
- [x] **Redirección del espejo:** `nelsonojeda78.github.io/cuenta-clara/` redirige al subdominio conservando ruta y parámetros.
- [x] **URLs canónicas:** `siteUrl` en `assets/js/config.js` y `sitemap.xml` actualizados al subdominio; las actas PDF enlazan la campaña en `cuentaclara.trazagrowth.com`.
- [x] **Caché PWA:** service worker `cuenta-clara-v0.3.2` para propagar el nuevo `config.js`; el subdominio es un origen nuevo y no hereda los datos locales de `github.io`.
- [x] Prueba de humo en el subdominio: HTTPS válido, redirección HTTP→HTTPS, service worker en la raíz, caché con `mobile.css`, móvil 390×844 sin desbordamiento, panel y diálogo en hoja inferior, escritorio 1440 px.
- [x] 23 pruebas unitarias y E2E de 12 grupos; documentación y ADR D-021 actualizados.

## v0.3.1 · entregado

- [x] **Tipografía legible en móvil:** base de 16px, etiquetas y microcopy de 12–13,5px, campos de 16px para evitar el zoom automático de iOS y controles táctiles de 44–48px.
- [x] **Tablas como tarjetas** por debajo de 900px en el panel (donaciones, entregas, equipo) y en el libro público, con etiqueta de columna visible.
- [x] **Diálogos como hoja inferior:** cabecera y pie fijos, cuerpo con desplazamiento interno, acciones a ancho completo y dos columnas en horizontal.
- [x] **Causa raíz corregida:** las tablas con `min-width` de 760–1040px expandían el viewport móvil y reducían toda la interfaz; ahora el ancho de layout coincide con el del teléfono en las cinco páginas y en todos los diálogos.
- [x] **Accesibilidad móvil:** navegación inferior como landmark `<nav>`, enlace del libro con nombre accesible, cuerpo de diálogo enfocable cuando se desplaza y axe-core sin violaciones en 16 estados móviles.
- [x] Service worker `cuenta-clara-v0.3.1` con `assets/css/mobile.css` en el precaché; 23 pruebas unitarias y E2E de 12 grupos actualizados.
- [x] Capturas móviles y documentación de la capa móvil (ADR D-020).
## v0.3.0 · entregado

- [x] Botón público **Contáctanos por WhatsApp** por campaña, con enlace `wa.me`, mensaje prellenado y contacto visible; solo en campañas activas.
- [x] Configuración del canal desde el panel reservada a administración o moderación del ámbito; editor/a en solo lectura; validación de número, contacto y mensaje.
- [x] **Acta PDF** de donación monetaria o en especie al registrar y desde el detalle: folio inmutable, datos, evidencia, enlace público, tres insignias de reconocimiento, sello y firmas (recepción + reconocimiento; páginas extra si hay muchos insumos).
- [x] Anonimato respetado en el acta y aviso explícito de que no es comprobante tributario ni certificado deducible.
- [x] **PWA:** manifiesto, iconos 192/512/maskable, Apple touch icon, service worker con precaché del app shell y aviso de desconexión en el portal.
- [x] **Cola offline** persistente para donaciones y entregas, con sincronización automática al recuperar señal, reintentos, estado visible y tarjeta en Ajustes. En demo el adaptador es local.
- [x] Descarga del acta sin conexión gracias al jsPDF vendorizado y precacheado.
- [x] Moderación global puede editar campañas y configurar WhatsApp, coherente con la matriz de roles.
- [x] Guía de producción y costos para `trazagrowth.com` en Cloudflare: [produccion-cloudflare.md](produccion-cloudflare.md), con SQL/RLS, RPC idempotentes, DNS, backups, LOPDP, usabilidad y presupuesto.
- [x] 23 pruebas unitarias y E2E de 12 grupos; axe-core sin violaciones en 11 vistas. La PWA verifica manifiesto, iconos y precaché en las pruebas.
- [x] Documentación actualizada de arquitectura, datos, operación, privacidad, decisiones, seguridad y guía de producción.

## v0.2.0 · entregado

- [x] Pantalla de acceso `acceso.html`, guardia de sesión del panel y cierre de sesión.
- [x] Cuentas locales con contraseñas PBKDF2-SHA256 + sal aleatoria, sesión con vencimiento y cuentas semilla demo.
- [x] Roles `admin`, `moderator` y `editor`, con permisos comprobados en el store y no solo en la interfaz.
- [x] Alcance por organización mediante `scopeStateForUser`; moderación global y administración con visión total.
- [x] Gestión de organizaciones y equipo: alta, edición, roles, ámbito, activación y contraseñas.
- [x] Gestión de campañas desde el panel: crear, editar, borrador, activa, pausada, finalizada, centros, prioridades e historia.
- [x] Moderación: verificar y publicar, devolver con observaciones, corregir y reenviar, retirar verificación.
- [x] Separación de funciones: quien crea no puede moderar su propio registro.
- [x] Bitácora de auditoría por registro con actor, fecha, acción y motivo.
- [x] Validación de stock en especie y de saldo disponible para entregas de dinero.
- [x] 17 pruebas unitarias y E2E de 11 grupos; axe-core sin violaciones en 11 vistas.
- [x] Documentación actualizada de arquitectura, datos, operación, privacidad y seguridad.

## Producción · lo que falta antes de usar datos reales

- [x] Guía de producción y costos publicada; incluye decisión de alojamiento recomendada (Cloudflare Pages + Supabase Pro) y la ruta alternativa con GitHub Pages.
- [x] Publicar la demo en `cuentaclara.trazagrowth.com` (v0.3.2): `CNAME` en Cloudflare DNS, dominio personalizado en GitHub Pages, certificado y HTTPS forzado. El subdominio sirve la demo local-first; la producción multiusuario sigue pendiente de las Fases 0–10.
- [ ] Ejecutar las Fases 0–10 de la guía con cuentas reales de Cloudflare, Supabase, Resend y el dominio `trazagrowth.com` (no configurado desde este entorno).
- [ ] Sustituir la autenticación local por un proveedor real (Supabase Auth / OIDC) con sesiones emitidas y verificadas en servidor y recuperación de cuenta.
- [ ] Migrar la persistencia a PostgreSQL/Supabase con RLS por organización y roles en `organization_members`.
- [ ] Llevar al servidor las reglas de autorización: auto-verificación bloqueada, edición condicionada, stock y saldo comprobados en RPC/constraints.
- [ ] Evidencias con carga de archivos redactados, almacenamiento privado y enlaces firmados.
- [ ] Auditoría append-only en base de datos y respaldo automático.
- [ ] Realtime/WebSocket entre dispositivos; el sondeo GitHub legado queda como respaldo.
- [ ] Canal institucional de contacto, política de privacidad aprobada, retención y revisión legal (LOPDP).
- [ ] Prueba de usabilidad con al menos una organización y personas donantes reales.
- [ ] Revisión de seguridad externa antes de recibir datos personales.

## Próximo hito · operación multi-organización real

- [ ] Multi-tenant productivo con políticas RLS y administración de membresías desde la base.
- [ ] Flujo de invitaciones por correo con tokens de un solo uso y recuperación de contraseña.
- [ ] Evidencias y anexos con visor seguro y redacción previa.
- [ ] Inventario por lotes, caducidad y centros de acopio.
- [ ] Promesas de donación vs. donaciones confirmadas.
- [ ] Exportes contables y conciliación bancaria de solo lectura (sin custodiar fondos).
- [ ] Notificaciones con opt-in (correo/WhatsApp) para moderación y solicitudes de corrección.

## v0.4 · alcance y confianza

- [ ] API pública documentada de solo lectura y exportes JSON/CSV.
- [ ] Panel público de gastos por categoría y comparaciones entre campañas.
- [ ] Registro de donaciones con pasarela de pago solo si se cumplen requisitos PCI-DSS y tratamiento tributario aplicable (hoy fuera de alcance).
- [ ] Verificación de identidad de organizaciones y distintivo de aliado.
- [ ] Integridad verificable de la bitácora (encadenamiento/hash) y sellado de tiempo.
- [ ] Integración con fuentes oficiales de emergencia citando origen y fecha de consulta.

## v0.5 · campo, accesibilidad e inclusión

- [x] PWA offline y cola de salida en el cliente (v0.3). Falta conectar el adaptador multi-dispositivo en producción.
- [ ] Formularios de campo con listas de insumos y lectura de códigos.
- [ ] Auditoría de accesibilidad WCAG 2.2 AA con usuarios reales y corrección de brechas.
- [ ] Traducciones al kichwa y al inglés.
- [ ] Revisión con lectores de pantalla, navegación por teclado y movimiento reducido.
- [ ] Localización de fechas, formatos y textos.

## Mantenimiento de esta base

- [ ] Añadir integración continua de accesibilidad (axe) y enlaces internos.
- [ ] Añadir un editor visual de evidencias y borradores de campañas.
- [ ] Reforzar el validador de issues con un JSON Schema formal.
- [ ] Revisar los estados de error y la cobertura de caminos de sesión expirada.
- [ ] Internacionalizar la interfaz.

## Fuera de alcance por ahora

- Procesar pagos o custodiar dinero.
- Emitir certificados tributarios.
- Sustituir contabilidad oficial o auditoría externa.
- Publicar datos personales sensibles o listas de personas damnificadas.
- Presentarse como canal oficial del Estado o de una organización sin autorización.

Cada propuesta debe responder: ¿reduce el riesgo de que la ayuda se pierda o se desvíe?, ¿mejora la confianza de las personas afectadas?, ¿puede usarlo una organización pequeña sin equipo técnico? Abre un issue con la etiqueta `mejora` y describe el problema antes de la solución.
