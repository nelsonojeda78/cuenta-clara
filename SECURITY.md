# Política de seguridad

## Versiones cubiertas

La versión publicada en `main` (prototipo 0.3.x) recibe correcciones de seguridad. No hay versiones anteriores mantenidas.

## Cómo reportar una vulnerabilidad

No publiques detalles explotables en un issue abierto. Usa el reporte privado de vulnerabilidades de GitHub: en el repositorio, pestaña **Security → Advisories → Report a vulnerability**. Incluye:

- Descripción del problema y su impacto.
- Pasos mínimos para reproducirlo.
- Archivos o líneas afectadas, si las conoces.
- Una sugerencia de corrección, si la tienes.

No envíes datos personales reales, tokens ni capturas con información sensible. Recibirás acuse de recibo y una valoración cuando sea posible; este es un proyecto de voluntariado sin acuerdo de nivel de servicio.

## Alcance

Entran en el alcance el portal público, el acceso, el panel de gestión, la autenticación local de demostración, la PWA y su service worker, la cola offline, el acta PDF y la configuración de WhatsApp, los flujos de GitHub Actions, el validador de issues y la ingesta de datos. Quedan fuera: la seguridad de los dispositivos de las personas usuarias, servicios de terceros (GitHub, Google Fonts, WhatsApp/Meta), los enlaces externos y los datos de ejemplo falsos.

## Riesgos que ya son limitaciones conocidas

- **La autenticación v0.3 es local de demostración.** Usa PBKDF2-SHA256 con sal aleatoria, sesión con vencimiento y permisos por rol en el store, pero todo vive en `localStorage`. No es una frontera de seguridad frente a quien controla el navegador ni sirve para operar campañas reales. No se debe reutilizar una contraseña real.
- **La cola offline contiene datos personales en claro.** `cuenta-clara:outbox:v1` guarda temporalmente nombres, montos, mensajes y referencias de donantes; el service worker cachea el app shell. No uses equipos compartidos con datos reales y, en producción, aísla la cola por usuario, minimiza el payload y no guardes archivos de evidencia en ella.
- **El canal de WhatsApp es un enlace externo.** Cuenta Clara no envía mensajes ni lee conversaciones. Un número mal configurado, personal o de campaña pausada puede exponer a una persona; solo administración o moderación puede fijarlo y la publicación exige campaña activa. Los números de la semilla son ficticios.
- **El acta PDF es un documento de reconocimiento.** Se genera en el cliente, incluye datos del donante si no pidió anonimato y aclara que no es comprobante tributario. La organización debe custodiar los PDF descargados; el archivo no se almacena en el servidor.
- En modo GitHub, solo los permisos del repositorio controlan quién puede asignar `verificado`. Un mantenedor malicioso o descuidado puede publicar datos incorrectos.
- Los issues públicos no deben contener datos sensibles; el sistema avisa, pero no puede impedir que una persona los escriba.

## Prácticas del proyecto

- No se incluyen tokens ni secretos en el código del cliente.
- Las acciones usan el `GITHUB_TOKEN` efímero que provee GitHub Actions.
- Toda entrada dinámica se escapa antes de insertarse en HTML.
- Antes de fusionar un cambio se ejecutan las pruebas unitarias (`pnpm test`) y, cuando aplique, la prueba E2E (`pnpm test:e2e`).
- Las contraseñas nunca se guardan ni se muestran en claro; los listados de usuarios devuelven solo campos públicos.
- Las reglas de autorización se comprueban en el store además de en la interfaz.
- El service worker solo cachea recursos estáticos del mismo origen y nunca debe cachear respuestas autenticadas, sesiones ni evidencias al conectar Supabase.
- jsPDF se mantiene vendorizado en `assets/vendor/` con su licencia MIT; no se carga desde un CDN. Cualquier actualización se revisa y se prueba sin conexión.
- Los enlaces de WhatsApp se generan con dígitos normalizados y `encodeURIComponent`; el contacto se escapa antes de insertarse en HTML.
- No se usan números de WhatsApp reales, nombres de donantes ni evidencias reales en la demo, las pruebas ni los issues.
- Las acciones de campaña, moderación y equipo no se consideran listas para producción hasta migrar a un backend con RLS.

La [guía de producción](docs/produccion-cloudflare.md) detalla los controles de seguridad, privacidad, respaldo y revisión externa necesarios antes de recibir datos personales.
