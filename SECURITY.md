# Política de seguridad

## Versiones cubiertas

La versión publicada en `main` (prototipo 0.1.x) recibe correcciones de seguridad. No hay versiones anteriores mantenidas.

## Cómo reportar una vulnerabilidad

No publiques detalles explotables en un issue abierto. Usa el reporte privado de vulnerabilidades de GitHub: en el repositorio, pestaña **Security → Advisories → Report a vulnerability**. Incluye:

- Descripción del problema y su impacto.
- Pasos mínimos para reproducirlo.
- Archivos o líneas afectadas, si las conoces.
- Una sugerencia de corrección, si la tienes.

No envíes datos personales reales, tokens ni capturas con información sensible. Recibirás acuse de recibo y una valoración cuando sea posible; este es un proyecto de voluntariado sin acuerdo de nivel de servicio.

## Alcance

Entran en el alcance el portal público, el panel de gestión, los flujos de GitHub Actions, el validador de issues y la ingesta de datos. Quedan fuera: la seguridad de los dispositivos de las personas usuarias, servicios de terceros (GitHub, Google Fonts) y datos de ejemplo falsos.

## Riesgos que ya son limitaciones conocidas

- En modo demostración el panel no tiene autenticación real: los cambios solo afectan al almacenamiento local del navegador. No se debe usar para campañas reales.
- En modo GitHub, solo los permisos del repositorio controlan quién puede asignar `verificado`. Un mantenedor malicioso o descuidado puede publicar datos incorrectos.
- Los issues públicos no deben contener datos sensibles; el sistema avisa, pero no puede impedir que una persona los escriba.

## Prácticas del proyecto

- No se incluyen tokens ni secretos en el código del cliente.
- Las acciones usan el `GITHUB_TOKEN` efímero que provee GitHub Actions.
- Toda entrada dinámica se escapa antes de insertarse en HTML.
- Antes de fusionar un cambio que toque la ingesta, se ejecutan las pruebas unitarias y, cuando aplique, la prueba E2E.
