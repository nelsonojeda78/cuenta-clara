# Decisiones de arquitectura

Registro breve de las decisiones que dan forma a Cuenta Clara. Formato inspirado en ADR.

## D-001 · Aplicación estática en GitHub Pages

**Estado:** aceptada.

**Contexto:** el proyecto nace como base para colectivos pequeños, sin presupuesto de servidor ni equipo técnico permanente. Se necesita publicar rápido y auditar el código.

**Decisión:** HTML, CSS y módulos ES nativos, sin build. GitHub Pages sirve el sitio y GitHub Actions despliega la raíz en cada push a `main`.

**Consecuencias:** despliegue sencillo, costo cero, código legible. No hay servidor para lógica sensible ni renderizado personalizado; el secreto de verificación no puede vivir en el cliente.

## D-002 · GitHub Issues como libro público en modo real

**Estado:** aceptada para v0.1; en v0.2 queda como modo de solo lectura heredado.

**Contexto:** se requiere una fuente de verdad pública, gratuita y con historial sin administrar bases de datos.

**Decisión:** el panel abre borradores de issue; la API pública los lee cuando tienen la etiqueta `verificado`. El issue guarda el registro JSON estructurado y la discusión de revisión.

**Consecuencias:** auditoría y etiquetas nativas; cero infraestructura; límites de API (60/hora sin autenticación) y de escala; sindicación y edición pública difíciles de controlar. Para volumen o datos sensibles habrá que migrar a una base de datos con RLS.

## D-003 · Validación automática ≠ verificación

**Estado:** aceptada.

**Contexto:** una estructura válida no implica que la donación exista o que la entrega se haya hecho.

**Decisión:** la acción automática solo puede añadir `registro-valido` o `registro-invalido`. La etiqueta `verificado` es exclusivamente humana. El cliente vuelve a validar el JSON aunque el issue esté etiquetado.

**Consecuencias:** ninguna donación entra al libro público por un robot; se necesita una persona mantenedora con criterio y protocolo. Es el principal cuello de botella, y es intencional.

## D-004 · Retirar la verificación al editar

**Estado:** aceptada.

**Contexto:** un issue verificado podría editarse después para cambiar el monto, la evidencia o la identidad.

**Decisión:** ante `issues.edited`, la acción retira `verificado`; si el contenido sigue siendo válido, deja `registro-valido` y pide nueva revisión humana.

**Consecuencias:** protege la integridad; una edición legítima (corregir una tilde) requiere volver a etiquetar. El historial de GitHub documenta el cambio.

## D-005 · Demo local honesta, no una falsa autenticación

**Estado:** reemplazada parcialmente por D-011 en v0.2 (autenticación local de demostración).

**Contexto:** para mostrar el flujo completo sin backend se necesita permitir altas y verificaciones en el navegador.

**Decisión:** `demoMode: true` usa `localStorage` y `BroadcastChannel`. El aviso de demostración es visible en todas las páginas; el panel explica que no hay servidor y que los cambios solo viven en ese navegador. No se implementa una contraseña en el cliente porque daría una falsa sensación de seguridad.

**Consecuencias:** se puede evaluar todo el flujo sin infraestructura; los datos no se comparten entre dispositivos y no deben usarse para operar una campaña real. El modo real se activa en `config.js`.

## D-006 · Inventario y totales derivados

**Estado:** aceptada.

**Contexto:** los totales editables a mano se desincronizan de los registros.

**Decisión:** las cantidades y los saldos se calculan en funciones puras a partir de las colecciones. No se guardan totales. La verificación de entregas en especie comprueba stock disponible antes de mutar.

**Consecuencias:** una sola fuente de verdad; las vistas son reproducibles y testeables. Las colecciones crecen y se recalculan; aceptable para el volumen del prototipo.

## D-007 · Privacidad por diseño y anonimato real

**Estado:** aceptada.

**Contexto:** el nombre de un donante es una prueba social valiosa, pero puede exponerlo.

**Decisión:** el consentimiento se pide con una casilla independiente; el alias es la opción por defecto; el anonimato suprime nombre, iniciales y mensaje en todas las salidas, y el panel omite el dato antes de crear un issue. Los issues advierten que son públicos.

**Consecuencias:** la vitrina es menos rica en algunos casos, pero más segura. La privacidad de las evidencias depende de la revisión humana y de la redacción previa.

## D-008 · Sin dependencias de ejecución

**Estado:** aceptada; matizada en v0.3 por D-017 (jsPDF vendorizado para actas).

**Contexto:** el portal debe cargar rápido y ser fácil de mantener por voluntarios.

**Decisión:** solo se usan APIs web estándar. Las fuentes se cargan de Google Fonts; los iconos son SVG inline propios. `playwright-core` es únicamente una dependencia de desarrollo para la prueba E2E.

**Consecuencias:** no hay bundler ni cadena de suministro npm en ejecución; en v0.3 se añade un único archivo vendorizado de jsPDF con su licencia, cargado solo al generar actas. Las fuentes externas pueden fallar y el sitio mantiene una tipografía de respaldo. La prueba E2E no se ejecuta en el job de Pages por requerir navegador.

## D-009 · Datos y metadatos de campañas estáticos en v0.1

**Estado:** reemplazada por la gestión de campañas de v0.2 (D-013).

**Contexto:** crear campañas desde la interfaz requiere autenticación real, validación y persistencia que aún no existen.

**Decisión:** las cuatro campañas y organizaciones son configuración de `seed.js`. El panel las muestra y enlaza, pero no las edita ni crea.

**Consecuencias:** para una campaña real se edita el archivo y se publica; está documentado en la guía de operación. La gestión de campañas está en la hoja de ruta v0.2.

## D-010 · Reporte por campaña en JSON, libro en CSV

**Estado:** aceptada.

**Contexto:** la rendición de cuentas debe ser fácil de reutilizar.

**Decisión:** el libro público se exporta en CSV con BOM y comillas; el reporte de una campaña se descarga como JSON con cifras, inventario y movimientos verificados. Los campos que podrían interpretarse como fórmulas se neutralizan anteponiendo un apóstrofo.

**Consecuencias:** se puede abrir el CSV en una hoja de cálculo; el JSON es adecuado para desarrolladores y auditoría técnica. No hay exportación XLSX firmada ni sellado de tiempo.


## D-011 · Autenticación local-first en v0.2

**Estado:** aceptada para la demo; no para producción.

**Contexto:** el entorno de publicación es GitHub Pages sin backend ni credenciales de un proveedor. El producto necesita probar roles, alcance por organización y flujos de moderación sin simular una seguridad inexistente.

**Decisión:** implementar cuentas y sesiones locales con PBKDF2-SHA256, sal por usuario y vencimiento de 8 h; declarar visiblemente que es una capa de demostración. Dejar la interfaz de auth y las reglas de permisos centralizadas para que el reemplazo por Supabase Auth/OIDC no obligue a reescribir las vistas.

**Consecuencias:** se puede validar el producto completo; no hay seguridad real frente a quien controle el navegador ni sincronización entre dispositivos. La ruta de producción exige autenticación y autorización del lado servidor.

## D-012 · Tres roles con alcance por organización

**Estado:** aceptada.

**Decisión:** `admin`, `moderator` y `editor`; cada usuario no administrador puede tener `organizationId`. Moderación sin organización es global. `scopeStateForUser` filtra los datos antes de pintar el panel; el store valida de nuevo las operaciones.

**Consecuencias:** separación clara entre crear, moderar y administrar; más simple de probar y explicar. La pertenencia a múltiples organizaciones queda para la versión con backend (tabla de membresías).

## D-013 · Ciclo de vida de campañas

**Estado:** aceptada.

**Decisión:** `borrador → activa → pausada/finalizada`, con borradores privados y sin movimientos; no se regresa a borrador si hay registros; no se eliminan campañas con movimientos.

**Consecuencias:** se protege la coherencia de los totales públicos; una campaña histórica sigue visible para rendir cuentas. La gestión de archivo queda como etiqueta de estado.

## D-014 · Separación de funciones y bitácora por registro

**Estado:** aceptada.

**Decisión:** quien crea no puede verificar ni moderar su propio registro. Se agregan `reviewStatus`, autoría, revisores, motivos y `audit[]`; las ediciones y correcciones vuelven el registro a `pendiente`; retirar verificación exige motivo.

**Consecuencias:** aumenta la confianza y la trazabilidad; agrega pasos al flujo. En producción la regla debe reforzarse en el servidor.

## D-015 · La verificación de stock y saldo vive en el store

**Estado:** aceptada.

**Decisión:** antes de crear, editar o verificar una entrega en especie se comprueba el inventario verificado; para dinero se comprueba el saldo recaudado menos entregado. Los rechazados y pendientes no afectan totales.

**Consecuencias:** evita dobles compromisos y hace reproducibles los cálculos; los datos importados manualmente o un backend mal implementado podrían saltarse la regla si no se replica del lado servidor.

## D-016 · Contacto por WhatsApp configurado por moderación

**Estado:** aceptada en v0.3.

**Contexto:** la ciudadanía necesita un canal directo para coordinar donativos, pero un enlace de contacto publicado por una organización puede exponer números personales o quedar activo cuando la campaña ya no recibe ayuda.

**Decisión:** cada campaña guarda un canal `whatsapp` (`numero`, `contacto`, `mensaje`). Solo administración o moderación del ámbito puede fijarlo; un editor/a lo ve en solo lectura y el store conserva el existente. La URL `wa.me` se publica únicamente si la campaña está `activa` y el número es válido. No se envían mensajes ni se procesan pagos: la conversación ocurre en WhatsApp.

**Consecuencias:** el contacto queda bajo control de quien modera y se apaga al pausar o finalizar la campaña. La interfaz debe explicar que el canal es externo; los números de ejemplo de la semilla son ficticios. En producción se recomienda una tabla separada con lectura pública solo para campañas activas (ver D-019).

## D-017 · Acta PDF generada en el cliente con jsPDF vendorizado

**Estado:** aceptada en v0.3.

**Contexto:** al registrar un donativo se necesita un comprobante de recepción con reconocimiento para la persona donante y respaldo para la organización, incluso en campo y sin conexión.

**Decisión:** generar en el navegador un acta con jsPDF UMD vendorizado: página de recepción con folio determinista, datos, evidencia y enlace público; y página de reconocimiento con tres insignias, sello y firmas. Con muchos insumos, la tabla puede añadir páginas de detalle antes del reconocimiento. Se descarga al guardar (opcional, marcada por defecto) y desde el detalle. El anonimato oculta nombre y mensaje. El documento aclara que no es comprobante tributario.

**Consecuencias:** no hay servidor que almacene el PDF; el archivo queda en el dispositivo y la organización debe custodiarlo. Se añade una dependencia MIT vendorizada y una prueba de descarga en navegador. El folio no es una validación criptográfica ni un certificado fiscal; en producción conviene añadir un identificador verificable si se requiere.

## D-018 · PWA offline con cola de salida y adaptador de sincronización

**Estado:** aceptada en v0.3; la sincronización entre dispositivos queda pendiente de backend.

**Contexto:** las entregas en sectores rurales suelen ocurrir sin cobertura; perder el registro o duplicarlo al reconectar son riesgos operativos y de rendición de cuentas.

**Decisión:** service worker con precaché del app shell, navegación network-first y recursos cache-first; manifiesto e iconos PWA; cola FIFO en `localStorage` para altas y ediciones de donaciones y entregas; vaciado automático en `online` y al arrancar; reintento ordenado; adaptador local en demo y punto de inyección `setSyncAdapter()` para Supabase. El acta se genera sin red con jsPDF precacheado.

**Consecuencias:** la experiencia offline es real y comprobable, pero en demo no hay sincronización remota ni resolución de conflictos. El backend debe usar el `id` de operación como clave de idempotencia, aplicar RLS y devolver recibos; la cola no debe contener archivos sensibles. El service worker nunca debe cachear respuestas autenticadas.

## D-019 · Cloudflare Pages y Supabase Pro como arquitectura recomendada de producción

**Estado:** aceptada como guía; no implementada en v0.3.

**Contexto:** el dominio `trazagrowth.com` ya está en Cloudflare y el roadmap exige identidad verificada, RLS, evidencias privadas, Realtime, auditoría y respaldo antes de usar datos reales.

**Decisión:** documentar y recomendar Cloudflare Pages para el frontend de producción, Supabase Pro (Auth, Postgres + RLS, Storage privado, Realtime y RPC) en `sa-east-1`, Workers Paid solo si se requiere API propia, R2 para respaldo/evidencia opcional y Resend para correo de Auth. Mantener GitHub Pages como demo. Incluir la ruta alternativa con GitHub Pages + DNS de Cloudflare y la guía completa de costos, seguridad, LOPDP, usabilidad y go/no-go.

**Consecuencias:** la demo actual no se rompe y se separa del sitio con datos reales. La estimación es de ~$30–35/mes más consumo y costos únicos de revisión legal y de seguridad no incluidos; los precios son de lista al 28 de diciembre de 2026 y deben confirmarse. La implementación exige trabajo de backend y no se completa con cambios de frontend.

## D-020 · Capa móvil separada: tipografía legible, tablas como tarjetas y diálogos en hoja inferior

**Estado:** aceptada en v0.3.1; pendiente de evaluar su integración en las hojas base cuando el resto de estilos se revise.

**Contexto:** el diseño de la v0.3 estaba pensado para escritorio: etiquetas de 8–11px, controles por debajo de 44px y tablas con anchos mínimos de 760–1040px. En un teléfono de 390px, las tablas expandían el viewport (Chrome móvil reducía toda la página con *shrink-to-fit*) y los diálogos, con ancho de escritorio, quedaban más anchos que la pantalla. Subir tamaños dentro de `styles.css` y `admin.css` habría cambiado también el escritorio y habría hecho la revisión más difícil.

**Decisión:** añadir `assets/css/mobile.css`, cargada al final en las cinco páginas y contenida en `@media (max-width: 900px)` (más ajustes para ≤480px y para pantallas bajas). Allí se sube la base a 16px, se fijan campos de 16px y objetivos táctiles de 44–48px, se convierten las tablas en tarjetas con `data-label` en cada celda, y los diálogos pasan a hoja inferior con cabecera y pie fijos y cuerpo con desplazamiento interno. `ui.js` marca el cuerpo del diálogo como enfocable cuando su contenido no cabe; la navegación inferior del panel es un `<nav>` y el enlace del libro conserva nombre accesible con `aria-label`. El escritorio no se modifica.

**Consecuencias:** la capa móvil debe mantenerse en sintonía con las tablas: toda columna nueva necesita `data-label` y la tabla debe seguir siendo un `<table>` con `thead`. Se añade una hoja y una prueba E2E más extensa (16 estados móviles con axe-core). El service worker sube a `cuenta-clara-v0.3.1` y precachea `mobile.css`. Si en el futuro se rediseñan las hojas base, conviene integrar estos criterios y retirar la capa separada.

## D-021 · Publicar la demo en `cuentaclara.trazagrowth.com` con GitHub Pages y HTTPS forzado

**Estado:** aceptada y ejecutada en v0.3.2; la ruta de producción con Cloudflare Pages + Supabase (D-019) sigue vigente para datos reales.

**Contexto:** para enseñar el producto a una persona concreta se pidió una URL en el subdominio propio. El dominio `trazagrowth.com` ya está en Cloudflare y su DNS lo administra el usuario; el entorno de desarrollo no tiene credenciales de Cloudflare ni de Supabase. La vía más rápida y verificable era apuntar el subdominio a GitHub Pages con un `CNAME` y dejar que GitHub emita el certificado.

**Decisión:** crear en Cloudflare el `CNAME` `cuentaclara` → `nelsonojeda78.github.io` en DNS only; configurar `cuentaclara.trazagrowth.com` como dominio personalizado en GitHub Pages; esperar el certificado y activar Enforce HTTPS. Actualizar `siteUrl` (enlaces de actas PDF) y `sitemap.xml` al subdominio, subir la caché PWA a `cuenta-clara-v0.3.2` y documentar que el subdominio sirve la demo local-first. No se toca la zona raíz, el correo ni los nameservers.

**Consecuencias:** el subdominio queda operativo con HTTPS válido y el espejo `nelsonojeda78.github.io/cuenta-clara/` redirige conservando ruta y parámetros. El subdominio es un origen nuevo: no hereda `localStorage`, cola offline ni service worker de `github.io`. La demo y el futuro origen de producción no pueden convivir en el mismo hostname: antes de montar Cloudflare Pages + Supabase habrá que reemplazar el origen (devolviendo la demo a GitHub Pages u otro subdominio) o dedicar otro subdominio a producción. Si se activa el proxy naranja, debe hacerse con SSL/TLS Full (strict) y solo después de comprobar que Enforce HTTPS funciona.
