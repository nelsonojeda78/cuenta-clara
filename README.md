<div align="center">
  <img src="assets/img/favicon.svg" alt="Cuenta Clara" width="76" height="76">
  <h1>Cuenta Clara</h1>
  <p><strong>La ayuda se ve. La confianza se queda.</strong></p>
  <p>Transparencia en tiempo real para campañas de ayuda solidaria en Ecuador.</p>
  <p>
    <a href="https://nelsonojeda78.github.io/cuenta-clara/"><img alt="Sitio en GitHub Pages" src="https://img.shields.io/badge/sitio%20en%20vivo-GitHub%20Pages-0c6258?style=for-the-badge"></a>
    <a href="https://github.com/nelsonojeda78/cuenta-clara/actions/workflows/pages.yml"><img alt="Publicación" src="https://img.shields.io/github/actions/workflow/status/nelsonojeda78/cuenta-clara/pages.yml?branch=main&label=publicaci%C3%B3n&style=for-the-badge"></a>
    <a href="LICENSE"><img alt="Licencia MIT" src="https://img.shields.io/badge/licencia-MIT-f6c86a?style=for-the-badge"></a>
  </p>
</div>

> [!IMPORTANT]
> **Prototipo de demostración.** Las campañas, organizaciones, donantes, montos y evidencias publicadas en este repositorio son **ficticios**. El sitio no procesa pagos ni recibe donaciones reales. El objetivo es entregar una base funcional y verificable para que organizaciones y colectivos la adapten a sus campañas reales.

## ¿Qué es?

**Cuenta Clara** es una plataforma abierta para que organizaciones sociales y colectivos ciudadanos registren donaciones monetarias y en especie, controlen su inventario y publiquen, con evidencia y prueba social, lo recaudado y lo entregado a las personas afectadas por una emergencia.

El prototipo parte del escenario de la respuesta solidaria en la costa ecuatoriana (Manabí, Esmeraldas, Guayas y El Oro). Las cuatro campañas y sus cifras son datos de ejemplo creados para probar la experiencia completa; **no son cifras oficiales ni recaudaciones reales**.

| Portal público | Panel de gestión |
| --- | --- |
| ![Portada de Cuenta Clara](docs/capturas/inicio.png) | ![Panel de gestión](docs/capturas/panel.png) |
| ![Libro abierto](docs/capturas/transparencia.png) | ![Detalle de campaña](docs/capturas/campana.png) |

**Sitio publicado:** [nelsonojeda78.github.io/cuenta-clara](https://nelsonojeda78.github.io/cuenta-clara/)

## Lo que ya funciona

### Portal público

- **Inicio:** narrativa de transparencia, cifras verificadas, campañas activas con filtro por provincia, flujo de ayuda, radiografía del libro, vitrina de donantes y llamado a organizaciones.
- **Libro abierto:** los 83 movimientos verificados de la demo, con filtros por tipo, campaña y texto; evidencia consultable en un diálogo; donantes anónimos protegidos; exportación CSV; carga incremental.
- **Detalle de campaña:** historia, prioridades, avance de meta, saldo por ejecutar, últimos movimientos, entregas con evidencia, inventario disponible y puntos de acopio (marcados como ejemplo).
- **Compartir y descargar:** enlace copiable en escritorio, Web Share en dispositivos táctiles y reporte JSON por campaña.
- **Diseño responsive, accesible y sin framework:** HTML semántico, foco visible, modales nativos, etiquetas ARIA, movimiento reducido y contraste cuidado.

### Panel de gestión

- **Resumen:** KPI de recaudado, entregado, saldo y comunidad; avance por campaña; bandeja de pendientes; actividad reciente; rotación de insumos.
- **Donaciones:** registro de aportes monetarios y en especie; alias o anonimato; pestañas, búsqueda, filtro por campaña, detalle y verificación humana.
- **Entregas:** salidas de dinero y de insumos; concepto, destino, evidencia y referencia; el sistema impide entregar más insumos de los disponibles.
- **Inventario:** existencias calculadas automáticamente desde donaciones y entregas en especie verificadas, con semáforos de disponibilidad.
- **Campañas:** avance por campaña, enlace público y copia del enlace.
- **Ajustes:** exportar/importar respaldo JSON, restablecer la demo, estado de los datos, enlaces a documentación y conexión con GitHub.

### Libro real sobre GitHub (modo producción)

El mismo portal puede leer un libro real sin servidor propio:

1. El panel arma un **issue** con un registro JSON estructurado y lo abre en GitHub para confirmación.
2. Una acción de GitHub valida la estructura (no la veracidad) y agrega `registro-valido` o `registro-invalido`.
3. Una persona mantenedora revisa la evidencia y solo entonces agrega la etiqueta `verificado`.
4. El portal consulta cada 60 segundos esos issues (con ETag y caché local) y recalcula todo.
5. Si un issue verificado se edita, la acción **retira `verificado`** automáticamente para forzar una nueva revisión.

> En el modo GitHub la publicación es **casi en tiempo real**: la verificación humana es deliberada y la actualización ocurre por sondeo. El modo demo sincroniza al instante entre pestañas del mismo navegador con `BroadcastChannel` y `storage`.

## Probar en local

Requisitos: Node.js 22 o superior y un navegador moderno. No hay paso de compilación ni dependencias de ejecución.

```bash
pnpm install          # solo instala playwright-core para la prueba E2E
pnpm serve            # http://127.0.0.1:8765
```

Sin pnpm también sirve:

```bash
python -m http.server 8765
# o
node scripts/serve.mjs
```

Abre:

- [http://127.0.0.1:8765/index.html](http://127.0.0.1:8765/index.html) — portal público.
- [http://127.0.0.1:8765/panel.html#resumen](http://127.0.0.1:8765/panel.html#resumen) — panel de gestión.

### Recorrido sugerido para evaluar la demo

1. Entra al panel con **Registrar donación**. Guarda un aporte de prueba: verás que queda **Por verificar** y que las cifras públicas no cambian.
2. Abre el portal público en otra pestaña. Pulsa **Revisar** en la bandeja de pendientes y luego **Verificar y publicar**. La otra pestaña se actualiza sin recargar.
3. Registra una donación en especie desde **Inventario → Registrar entrada** y verifica el aumento de stock.
4. Intenta una salida mayor al stock disponible: el sistema muestra el error y no la guarda. Con una cantidad válida y verificada, el stock baja.
5. En **Ajustes**, exporta el respaldo JSON. Prueba **Restablecer demo** para volver a las cifras iniciales.

## Pruebas

```bash
pnpm test             # 14 pruebas unitarias con node:test
pnpm test:e2e         # prueba de navegador con Edge/Chrome
```

La prueba E2E usa `playwright-core` y busca Microsoft Edge o Google Chrome instalado. Si tu navegador está en otra ruta:

```bash
BROWSER_PATH="/ruta/al/chrome" pnpm test:e2e
```

Cubre: portada y filtros, libro y CSV, campaña y evidencia, alta/verificación de una donación monetaria, sincronización en vivo, inventario, error de sobrestock, entrega en especie, respaldo, secciones del panel, navegación móvil y ausencia de desbordamiento horizontal. Además ejecuta **axe-core** en las 9 vistas principales y exige cero violaciones automatizadas de accesibilidad.

## Arquitectura en 30 segundos

```text
                 ┌─────────────────────────────────────────────┐
                 │              GitHub Pages (estático)        │
                 │  index.html · transparencia.html · campana  │
                 │  panel.html · assets/js/...                 │
                 └───────────────┬─────────────────────────────┘
                                 │
          ┌──────────────────────┴───────────────────────┐
          │ modo demo (por defecto)                     │ modo real
          ▼                                              ▼
 localStorage + BroadcastChannel              GitHub Issues (label verificado)
 una pestaña / mismo navegador                API pública + ETag + caché local
                                                        ▲
                                                        │ revisión humana
                               Issue → Acción valida estructura → persona agrega verificado
```

- **Frontend:** HTML, CSS y ES Modules nativos. Sin bundler ni framework.
- **Persistencia demo:** `localStorage` (clave `cuenta-clara:demo:v1`) + `BroadcastChannel` para pestañas abiertas.
- **Persistencia real:** issues públicos de GitHub; el repositorio es la fuente de verdad y su historial es la auditoría.
- **Publicación:** GitHub Actions + GitHub Pages (`.github/workflows/pages.yml`).
- **Validación:** acción por cada issue abierto/editado/reabierto (`.github/workflows/validate-record.yml`).
- **Diseño de datos:** funciones puras en `assets/js/data.js`; el inventario y los totales son vistas derivadas, no valores editables a mano.

Más detalle en [Arquitectura](docs/arquitectura.md), [Modelo de datos](docs/modelo-datos.md), [Operación](docs/operacion.md) y [Decisiones de diseño](docs/decisiones.md).

## Estructura del repositorio

```text
.
├── index.html                    # portada pública
├── transparencia.html            # libro abierto + CSV + vitrina
├── campana.html                  # detalle de campaña (?id=...)
├── panel.html                    # panel de gestión (#resumen, #donaciones, ...)
├── assets/
│   ├── css/styles.css            # sistema visual público
│   ├── css/admin.css             # panel y responsive
│   ├── img/favicon.svg
│   └── js/
│       ├── config.js             # repo, demoMode, etiquetas
│       ├── seed.js               # campañas y datos ficticios
│       ├── data.js               # cálculos, formatos, vistas derivadas
│       ├── store.js              # demo local + sincronización + caché live
│       ├── github.js             # esquema, validador, parser y cliente API
│       ├── ui.js                 # iconos, diálogos, toasts, evidencia
│       ├── layout.js             # cabecera, pie y aviso de demo
│       ├── home.js
│       ├── transparency.js
│       ├── campaign.js
│       └── panel.js
├── scripts/
│   ├── serve.mjs                 # servidor estático local
│   ├── validar-registro.mjs      # validador para GitHub Actions
│   └── verificar-navegador.mjs   # prueba E2E
├── tests/cuenta-clara.test.mjs   # pruebas unitarias
├── .github/
│   ├── workflows/pages.yml
│   ├── workflows/validate-record.yml
│   └── ISSUE_TEMPLATE/...
├── docs/                         # arquitectura, datos, privacidad, operación...
├── package.json
└── LICENSE
```

## Pasar a un libro real

1. Reemplaza las campañas, organizaciones y centros de acopio de `assets/js/seed.js` por los datos reales (con autorización de cada organización).
2. Revisa las etiquetas del repositorio: `verificado`, `registro-valido`, `registro-invalido`.
3. En `assets/js/config.js`, cambia `demoMode: true` a `false`. El panel dejará de guardar localmente y preparará issues de GitHub.
4. Prueba un issue de extremo a extremo y sigue la [lista de verificación humana](docs/operacion.md#lista-de-verificación-humana).
5. Define quién mantiene el repositorio y quién puede añadir `verificado`. Esa es la frontera de confianza del sistema.
6. Para un uso con varias organizaciones, datos personales o volumen alto, migra la persistencia a una base de datos con autenticación y RLS. La hoja de ruta está en [docs/roadmap.md](docs/roadmap.md).

> Las etiquetas de verificación solo las puede aplicar una persona con permisos de escritura/triage en el repositorio. No publiques el panel bajo la idea de que el modo demo tiene autenticación: **no la tiene**.

## Alcance y limitaciones (léelo antes de usarlo con datos reales)

- **Los datos publicados son ficticios.** Cualquier parecido con campañas o personas reales es coincidencia.
- **No procesa pagos.** No hay pasarela, cuentas bancarias, comprobantes tributarios ni devoluciones. Los canales de donación deberán definirlos las organizaciones por fuera y verificarse antes de publicarse.
- **El panel demo no tiene autenticación real.** Cualquiera con acceso al navegador puede modificar su almacenamiento local. La seguridad real está en los permisos de GitHub del modo live.
- **La sincronización demo es local.** Funciona entre pestañas del mismo navegador; no entre dispositivos.
- **El modo GitHub no es una base de datos transaccional.** Sirve para trazabilidad y bajo volumen; la API pública tiene límites, la verificación es humana y la edición de issues exige revalidación. Para escala se recomienda Postgres/Supabase y almacenamiento de evidencias.
- **Las campañas son configuración estática.** Crear campañas nuevas desde la interfaz requiere editar la configuración o implementar la siguiente fase.
- **La evidencia es referencial y resumida.** En la demo es texto de ejemplo. En un despliegue real deben subirse comprobantes redactados y sin datos personales sensibles.
- **No sustituye auditoría, contabilidad oficial ni obligaciones legales.** Es una herramienta de transparencia y organización.
- **No es un sitio del gobierno ni de una organización real.** No debe presentarse como canal oficial.

Consulta [Privacidad y consentimiento](docs/privacidad.md) antes de cargar información de personas.

## Seguridad

- Escapado de todo contenido dinámico antes de insertarlo en HTML; no se usa `innerHTML` con texto sin escapar.
- El CSV neutraliza celdas que podrían interpretarse como fórmulas.
- Los issues son públicos por diseño: la interfaz advierte que no se incluyan cédulas, cuentas, teléfonos, direcciones ni datos de salud.
- La acción automática nunca agrega `verificado`; solo una persona mantenedora puede hacerlo.
- El token de GitHub no se expone en el navegador. La lectura pública usa la API sin credenciales y el flujo de escritura usa issues redactados por la persona.
- Para reportar una vulnerabilidad, usa el aviso privado de seguridad del repositorio en GitHub; no publiques datos sensibles en un issue.

## Contribuir

Las ideas, correcciones, traducciones y mejoras de accesibilidad son bienvenidas. Abre un issue o un pull request siguiendo [CONTRIBUTING.md](CONTRIBUTING.md). Para cambios de datos reales, recuerda que la revisión humana de evidencia es obligatoria.

## Hoja de ruta y decisiones

- [Hoja de ruta](docs/roadmap.md): qué sigue para pasar de prototipo a operación real.
- [Decisiones de arquitectura](docs/decisiones.md): por qué estático, por qué GitHub Issues y cuándo migrar.
- [Modelo de datos](docs/modelo-datos.md): entidades, esquema JSON e invariantes.
- [Operación](docs/operacion.md): verificación, etiquetas, despliegue y checklist.

## Licencia

Código bajo [MIT](LICENSE). Los datos de ejemplo se publican como parte del prototipo y pueden reemplazarse libremente. Las fuentes Fraunces y Manrope se cargan desde Google Fonts bajo sus respectivas licencias; los iconos son SVG propios inspirados en trazos de línea comunes.
