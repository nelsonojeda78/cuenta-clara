# Hoja de ruta

Estado actual: **v0.1 · base funcional y demostración publicada**. Las prioridades siguientes convierten el prototipo en una herramienta operativa para organizaciones reales.

## v0.2 · Listo para una campaña real

- [ ] Configuración de campañas, organizaciones y centros desde un archivo validado o desde el panel.
- [ ] Autenticación real de administradores (OIDC/Proveedor de identidad) y separación de roles: editor, revisor, administrador.
- [ ] Evidencias con carga de archivos redactados (recortes, almacenamiento con acceso controlado y enlaces firmados).
- [ ] Flujo de revisión con dos personas (quien registra no puede verificar su propio registro) y comentario de auditoría.
- [ ] Trazabilidad de cambios en una base de datos; historial visible por registro.
- [ ] Validación de que el total de entregas de dinero no supere lo recaudado disponible.
- [ ] Canal de contacto institucional y política de privacidad aprobada por la organización.
- [ ] Prueba de usabilidad con al menos una organización y personas donantes reales.

## v0.3 · Operación multi-organización

- [ ] Migrar la persistencia a PostgreSQL/Supabase con Row Level Security.
- [ ] Multi-tenant: una organización no ve ni edita los registros de otra; el portal público agrega campañas verificadas.
- [ ] Webhooks o suscripciones (SSE/WebSocket) para actualizaciones sin sondeo; el sondeo queda como respaldo.
- [ ] Carga masiva (CSV) con validación y conciliación por lotes.
- [ ] Inventario con lotes, caducidad y centros de acopio.
- [ ] Registro de promesas de donación vs. donaciones confirmadas.
- [ ] Verificación de identidad de organizaciones y distintivo de aliado.

## v0.4 · Más alcance y confianza

- [ ] API pública documentada de solo lectura y exportes contables (CSV/JSON).
- [ ] Panel público de gastos por categoría y comparación entre campañas.
- [ ] Registro de donaciones con pasarela de pago (solo si se cumple PCI-DSS y se define el tratamiento tributario; hoy fuera de alcance).
- [ ] Notificaciones a la organización (correo/WhatsApp) con opt-in.
- [ ] Libro de auditoría firmado/versionado y verificación de integridad.
- [ ] Integración con datos oficiales de emergencia, siempre citando la fuente y sin prometer cifras que no se puedan contrastar.

## v0.5 · Campo, accesibilidad e inclusión

- [ ] PWA con modo offline para centros de acopio con conectividad intermitente y sincronización posterior.
- [ ] Formularios de campo con lectura de códigos o listas de insumos predefinidas.
- [ ] Auditoría de accesibilidad WCAG 2.2 AA con usuarios reales y corrección de brechas.
- [ ] Traducciones al kichwa y al inglés; lectores de pantalla y navegación por teclado exhaustivamente probados.
- [ ] Formatos de evidencia y alertas para población con discapacidad.
- [ ] Localización de fechas, formatos y textos.

## Mejoras concretas de esta base (mantenimiento)

- [ ] Añadir un editor visual de campañas con validación antes de publicar.
- [ ] Añadir adjuntos de evidencia en la demo y enlace firmado a copias públicas redactadas.
- [ ] Reforzar el validador del issue con pruebas de contrato y un documento de esquema JSON formal.
- [ ] Revisar la cobertura de pruebas de los estados vacíos y de error de la API de GitHub.
- [ ] Añadir CI de accesibilidad (axe) y de enlaces roto.
- [ ] Internacionalizar la interfaz.

## Fuera de alcance por ahora

- Procesar pagos o custodiar dinero.
- Emitir certificados tributarios.
- Sustituir a la contabilidad oficial o a una auditoría externa.
- Publicar datos personales sensibles o listas de personas damnificadas.
- Presentarse como canal oficial del Estado o de una organización sin su autorización.

## Cómo priorizar

Cada propuesta debe responder: ¿reduce el riesgo de que la ayuda se pierda o se desvíe?, ¿mejora la confianza de las personas afectadas?, ¿puede usarlo una organización pequeña sin equipo técnico? Si la respuesta es sí en las tres, entra primero. Abre un issue con la etiqueta `mejora` y describe el problema antes de la solución.

Ver [CONTRIBUTING.md](../CONTRIBUTING.md) para el proceso.
