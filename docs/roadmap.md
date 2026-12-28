# Hoja de ruta

Estado actual: **v0.2.0 · base local-first con autenticación, roles, gestión de campañas y moderación**, publicada en GitHub Pages. La v0.2 permite validar de punta a punta el producto antes de conectar la infraestructura multiusuario real.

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

- [ ] Sustituir la autenticación local por un proveedor real (Supabase Auth / OIDC) con sesiones emitidas y verificadas en servidor y recuperación de cuenta.
- [ ] Migrar la persistencia a PostgreSQL/Supabase con RLS por organización y roles en `organization_members`.
- [ ] Llevar al servidor las reglas de autorización: auto-verificación bloqueada, edición condicionada, stock y saldo comprobados en RPC/constraints.
- [ ] Evidencias con carga de archivos redactados, almacenamiento privado y enlaces firmados.
- [ ] Auditoría append-only en base de datos y respaldo automático.
- [ ] Realtime/WebSocket entre dispositivos; el sondeo GitHub legado queda como respaldo.
- [ ] Canal institucional de contacto, política de privacidad aprobada, retención y revisión legal (LOPDP).
- [ ] Prueba de usabilidad con al menos una organización y personas donantes reales.
- [ ] Revisión de seguridad externa antes de recibir datos personales.

## v0.3 · operación multi-organización real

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

- [ ] PWA offline para centros de acopio con conectividad intermitente y sincronización posterior.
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
