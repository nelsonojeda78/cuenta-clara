# Decisiones de arquitectura

Registro breve de las decisiones que dan forma a Cuenta Clara. Formato inspirado en ADR.

## D-001 · Aplicación estática en GitHub Pages

**Estado:** aceptada.

**Contexto:** el proyecto nace como base para colectivos pequeños, sin presupuesto de servidor ni equipo técnico permanente. Se necesita publicar rápido y auditar el código.

**Decisión:** HTML, CSS y módulos ES nativos, sin build. GitHub Pages sirve el sitio y GitHub Actions despliega la raíz en cada push a `main`.

**Consecuencias:** despliegue sencillo, costo cero, código legible. No hay servidor para lógica sensible ni renderizado personalizado; el secreto de verificación no puede vivir en el cliente.

## D-002 · GitHub Issues como libro público en modo real

**Estado:** aceptada para v0.1; revisar en v0.3.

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

**Estado:** aceptada.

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

**Estado:** aceptada.

**Contexto:** el portal debe cargar rápido y ser fácil de mantener por voluntarios.

**Decisión:** solo se usan APIs web estándar. Las fuentes se cargan de Google Fonts; los iconos son SVG inline propios. `playwright-core` es únicamente una dependencia de desarrollo para la prueba E2E.

**Consecuencias:** no hay cadena de suministro de paquetes en producción; las fuentes externas pueden fallar y el sitio mantiene una tipografía de respaldo. La prueba E2E no se ejecuta en el job de Pages por requerir navegador.

## D-009 · Datos y metadatos de campañas estáticos en v0.1

**Estado:** aceptada temporalmente.

**Contexto:** crear campañas desde la interfaz requiere autenticación real, validación y persistencia que aún no existen.

**Decisión:** las cuatro campañas y organizaciones son configuración de `seed.js`. El panel las muestra y enlaza, pero no las edita ni crea.

**Consecuencias:** para una campaña real se edita el archivo y se publica; está documentado en la guía de operación. La gestión de campañas está en la hoja de ruta v0.2.

## D-010 · Reporte por campaña en JSON, libro en CSV

**Estado:** aceptada.

**Contexto:** la rendición de cuentas debe ser fácil de reutilizar.

**Decisión:** el libro público se exporta en CSV con BOM y comillas; el reporte de una campaña se descarga como JSON con cifras, inventario y movimientos verificados. Los campos que podrían interpretarse como fórmulas se neutralizan anteponiendo un apóstrofo.

**Consecuencias:** se puede abrir el CSV en una hoja de cálculo; el JSON es adecuado para desarrolladores y auditoría técnica. No hay exportación XLSX firmada ni sellado de tiempo.
