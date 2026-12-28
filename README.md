<div align="center">
  <img src="assets/img/favicon.svg" alt="Cuenta Clara" width="76" height="76">
  <h1>Cuenta Clara</h1>
  <p><strong>La ayuda se ve. La confianza se queda.</strong></p>
  <p>Transparencia y moderación para campañas de ayuda solidaria en Ecuador.</p>
  <p>
    <a href="https://nelsonojeda78.github.io/cuenta-clara/"><img alt="Sitio en GitHub Pages" src="https://img.shields.io/badge/sitio%20en%20vivo-GitHub%20Pages-0c6258?style=for-the-badge"></a>
    <a href="https://github.com/nelsonojeda78/cuenta-clara/actions/workflows/pages.yml"><img alt="Publicación" src="https://img.shields.io/github/actions/workflow/status/nelsonojeda78/cuenta-clara/pages.yml?branch=main&label=publicaci%C3%B3n&style=for-the-badge"></a>
    <img alt="Versión" src="https://img.shields.io/badge/versi%C3%B3n-v0.2.0-f6c86a?style=for-the-badge">
    <a href="LICENSE"><img alt="Licencia MIT" src="https://img.shields.io/badge/licencia-MIT-0c6258?style=for-the-badge"></a>
  </p>
</div>

> [!IMPORTANT]
> **Prototipo de demostración.** Las campañas, organizaciones, cuentas, donantes, montos y evidencias de este repositorio son **ficticios**. El sitio no procesa pagos ni recibe donaciones reales. La autenticación v0.2 es **local al navegador** (PBKDF2 + sesión): sirve para validar roles y flujos, no es todavía una frontera de seguridad de producción.

## Novedades v0.2 · acceso, campañas y moderación

La v0.2 convierte el panel en un espacio de trabajo con identidad y responsabilidades:

- **Acceso con cuentas y sesión:** pantalla de login en [`acceso.html`](acceso.html), contraseñas con PBKDF2-SHA256 y sal aleatoria, sesión de 8 horas y cierre de sesión. El panel redirige al login cuando no hay sesión.
- **Tres roles:** administración, moderación y editor/a. Cada acción del store también valida el rol, no solo la interfaz.
- **Alcance por organización:** editores y moderadores solo ven sus campañas, movimientos y equipo. Administración y moderación global acompañan a todas las organizaciones.
- **Gestión de campañas desde el panel:** crear, editar, previsualizar como borrador, publicar, pausar, finalizar y eliminar borradores sin movimientos. Se editan título, historia, prioridades, meta, tema visual, centros de acopio y estado.
- **Equipo y organizaciones:** administración crea cuentas, asigna roles y ámbito, activa/desactiva, cambia contraseñas y gestiona organizaciones.
- **Moderación real:** verificar y publicar, devolver con observaciones, corregir y reenviar, retirar una verificación. **Nadie puede verificar un registro que creó**.
- **Bitácora de auditoría:** cada registro guarda quién lo creó, quién lo revisó, cuándo y por qué; la línea de tiempo es visible desde el detalle.
- **Controles de integridad:** una entrega en especie no puede superar el stock verificado y una entrega de dinero no puede superar el saldo recaudado disponible.
- **Campañas con ciclo de vida:** `borrador` → `activa` → `pausada` / `finalizada`. Los borradores no aparecen en el portal ni admiten movimientos; pausadas y finalizadas siguen visibles para rendir cuentas.

### Cuentas de demostración

En la pantalla de acceso hay botones de un clic para cada perfil. También puedes escribir las credenciales:

| Perfil | Correo | Contraseña | Alcance |
| --- | --- | --- | --- |
| Administración | `admin@cuentaclara.ec` | `AdminDemo2026!` | Todo: equipo, organizaciones, campañas y moderación |
| Moderación global | `moderador@cuentaclara.ec` | `ModeradorDemo2026!` | Revisa y publica registros de todas las organizaciones |
| Editor/a · Manabí | `editora@cuentaclara.ec` | `EditorDemo2026!` | Solo campañas y registros de Red Raíz Costera |
| Editor/a · Esmeraldas | `editor.esmeraldas@cuentaclara.ec` | `EditorDemo2026!` | Solo campañas y registros de Juntanza Esmeraldas |

> Estas cuentas son datos de demostración. No uses contraseñas reales ni reutilices estas credenciales fuera de la demo. En producción se debe conectar un proveedor de identidad y una base de datos con permisos por organización (ver [estado de producción](#estado-de-producción-y-qué-falta-para-operar)).

### Capturas

| Acceso y roles | Panel de administración |
| --- | --- |
| ![Acceso](docs/capturas/acceso.png) | ![Panel](docs/capturas/panel.png) |
| **Gestión de campañas** | **Equipo y organizaciones** |
| ![Campañas](docs/capturas/campanas.png) | ![Equipo](docs/capturas/equipo.png) |
| **Libro abierto** | **Detalle de campaña** |
| ![Transparencia](docs/capturas/transparencia.png) | ![Campaña](docs/capturas/campana.png) |

**Sitio publicado:** [nelsonojeda78.github.io/cuenta-clara](https://nelsonojeda78.github.io/cuenta-clara/)

**Acceso al panel:** [nelsonojeda78.github.io/cuenta-clara/acceso.html](https://nelsonojeda78.github.io/cuenta-clara/acceso.html)

## Qué incluye

### Portal público

- **Inicio:** cifras verificadas, campañas publicadas con filtro por provincia, flujo de ayuda, radiografía del libro, vitrina de donantes y llamado a organizaciones.
- **Libro abierto:** movimientos verificados de la demo con filtros por tipo, campaña y texto; evidencia en diálogo; donantes anónimos protegidos; exportación CSV; carga incremental.
- **Detalle de campaña:** historia, prioridades, meta, saldo por ejecutar, últimos movimientos, entregas con evidencia, inventario y centros de acopio. Refleja si una campaña está activa, pausada o finalizada.
- **Prueba social:** nombres o alias solo con consentimiento; donantes anónimos como “Una mano solidaria”.
- **Diseño responsive y accesible:** HTML semántico, foco visible, modales nativos, etiquetas ARIA, movimiento reducido y contraste verificado con axe-core.

### Panel de gestión

- **Resumen:** KPI de recaudado, entregado, saldo y comunidad; avance por campaña; bandeja de pendientes; alertas de registros con observaciones; actividad reciente; rotación de insumos.
- **Donaciones y entregas:** alta, edición mientras están pendientes o con observaciones, verificación, rechazo y retiro de publicación. Filtros, búsqueda, paginación y detalle con bitácora.
- **Inventario:** calculado con donaciones y entregas en especie verificadas; bloquea sobrestock.
- **Campañas:** CRUD desde la interfaz con borradores privados, estados y centros de acopio.
- **Equipo y organizaciones:** administración de cuentas, roles, ámbito, contraseñas y organizaciones.
- **Ajustes:** respaldo/importación JSON (solo administración), restablecimiento de la demo, salud de datos y documentación.

### Flujo de moderación (demo local)

1. Una persona **editora** crea un movimiento para su organización. Queda `pendiente` y no suma en el portal.
2. Una persona **moderadora** de otra cuenta lo abre, revisa la evidencia y puede **verificar y publicar** o **devolver con observaciones**.
3. Si lo devuelve, el editor ve el motivo, pulsa **Corregir y reenviar** y el registro vuelve a `pendiente`. El cambio conserva la bitácora.
4. Al verificar, el registro pasa a `verificado`, se actualizan totales y vitrina, y el portal público se sincroniza.
5. Moderación también puede **retirar la verificación** de un registro ya publicado, indicando el motivo.

**Regla de separación:** el store rechaza que una persona verifique o modere un registro que ella misma creó.

## Probar en local

Requisitos: Node.js 22 o superior y un navegador moderno. No hay paso de compilación ni dependencias de ejecución.

```bash
pnpm install          # instala playwright-core y axe-core para las pruebas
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
- [http://127.0.0.1:8765/acceso.html](http://127.0.0.1:8765/acceso.html) — inicio de sesión.
- [http://127.0.0.1:8765/panel.html#resumen](http://127.0.0.1:8765/panel.html#resumen) — panel (redirige al acceso si no hay sesión).

### Recorrido sugerido

1. Entra con **Administración** desde la pantalla de acceso.
2. En **Equipo y organizaciones**, crea una persona editora para una organización.
3. Crea una campaña en **Campañas**: se guarda como borrador privado, no aparece en el portal y no admite movimientos. Edítala y cámbiala a **Activa** para publicarla.
4. Cierra sesión y entra con la nueva cuenta editora: solo verás su organización. Registra una donación; quedará **Por verificar**.
5. Cierra sesión y entra con **Moderación**. Rechaza el registro con una observación; luego vuelve a la cuenta editora, corrige y reenvía. Finalmente, verifica desde moderación y comprueba cómo se actualiza el portal público en otra pestaña.
6. Prueba una salida de inventario mayor al stock disponible: el sistema la impide. Con una cantidad válida y verificada, el stock baja.
7. En **Ajustes**, exporta el respaldo JSON o restablece la demo (esto también reinicia las cuentas locales).

## Pruebas

```bash
pnpm test             # 17 pruebas unitarias con node:test
pnpm test:e2e         # prueba de navegador con Edge/Chrome
```

La prueba E2E usa `playwright-core` y `axe-core`; busca Microsoft Edge o Google Chrome instalado. Si tu navegador está en otra ruta:

```bash
BROWSER_PATH="/ruta/al/chrome" pnpm test:e2e
```

Cubre **11 grupos**: portada y filtros públicos, libro/CSV, detalle de campaña, guardia de sesión y login, equipo/organizaciones/campañas, alcance editor y circuito de moderación (crear → rechazar → corregir → verificar), inventario con control de stock, respaldo, **axe-core en 11 vistas**, restablecimiento de demo y móvil sin desbordamiento.

## Arquitectura en 30 segundos

```text
                    ┌─────────────────────────────────────────────┐
                    │              GitHub Pages (estático)        │
                    │ index · transparencia · campana · acceso    │
                    │ panel · assets/js/*.js                      │
                    └─────────────────────┬───────────────────────┘
                                          │
          ┌───────────────────────────────┴──────────────────────────────┐
          │ v0.2 · modo local (demoMode: true)                          │ v0.1 · modo GitHub
          ▼                                                             ▼
  auth.js (PBKDF2, sesión, roles)                             GitHub Issues con etiqueta
  store.js (localStorage v2) + BroadcastChannel               verificado · solo lectura
  data.js (totales, inventario, alcance y auditoría)          ETag + caché local
          │
          ├─ Editor/a: campañas y registros de su organización → pendiente
          ├─ Moderación: verifica, rechaza o retira verificación (no propia)
          └─ Administración: organizaciones, equipo, campañas y moderación global
```

- **Frontend:** HTML, CSS y ES Modules nativos. Sin bundler ni framework.
- **Autenticación local:** `assets/js/auth.js`, clave `cuenta-clara:auth:v1`; sesión en `cuenta-clara:session:v1`; contraseñas con PBKDF2-SHA256 (120.000 iteraciones) y sal aleatoria por cuenta.
- **Datos demo v0.2:** `assets/js/store.js`, clave `cuenta-clara:demo:v2`; sincronización entre pestañas con `BroadcastChannel` y `storage`. La versión 1 de la demo no se migra: se reinicia con los datos de ejemplo.
- **Publicación:** GitHub Actions + GitHub Pages (`.github/workflows/pages.yml`).
- **Validación de issues (modo GitHub de solo lectura):** acción por issue abierto/editado/reabierto.
- **Diseño de datos:** funciones puras en `assets/js/data.js`; el inventario y los totales son vistas derivadas.

Más detalle en [Arquitectura](docs/arquitectura.md), [Modelo de datos](docs/modelo-datos.md), [Operación](docs/operacion.md), [Privacidad](docs/privacidad.md) y [Decisiones de diseño](docs/decisiones.md).

## Estructura del repositorio

```text
.
├── index.html                    # portada pública
├── transparencia.html            # libro abierto + CSV + vitrina
├── campana.html                  # detalle de campaña (?id=...)
├── acceso.html                   # login y cuentas demo
├── panel.html                    # panel de gestión (#resumen, #equipo, ...)
├── assets/
│   ├── css/styles.css            # sistema visual público
│   ├── css/access.css            # pantalla de acceso
│   ├── css/admin.css             # panel, equipo, moderación y responsive
│   ├── img/favicon.svg
│   └── js/
│       ├── config.js             # repo, demoMode, etiquetas
│       ├── seed.js               # campañas y datos ficticios (SEED_VERSION 2)
│       ├── auth.js               # PBKDF2, sesión, roles, permisos y alcance
│       ├── access.js             # lógica de login
│       ├── data.js               # cálculos, formatos, estados y vistas derivadas
│       ├── store.js              # demo local, moderación, campañas y auditoría
│       ├── github.js             # esquema, validador, parser y cliente API
│       ├── ui.js                 # iconos, diálogos, toasts, evidencia
│       ├── layout.js             # cabecera, pie y aviso de demo
│       ├── home.js / transparency.js / campaign.js
│       └── panel.js
├── scripts/
│   ├── serve.mjs                 # servidor estático local
│   ├── validar-registro.mjs      # validador para GitHub Actions
│   └── verificar-navegador.mjs   # prueba E2E v0.2 (incluye axe)
├── tests/cuenta-clara.test.mjs   # 17 pruebas unitarias
├── .github/workflows/{pages,validate-record}.yml
├── docs/                         # arquitectura, datos, privacidad, operación...
├── package.json
└── LICENSE
```

## Estado de producción y qué falta para operar

La v0.2 demuestra el producto completo en **modo local**. Para operar con organizaciones reales, varias personas y varios dispositivos falta la pieza que un sitio estático no puede dar por sí solo: **un backend de identidad y datos**.

No actives `demoMode: false` esperando la v0.2 completa: el modo GitHub existente es de **solo lectura** para el libro público. La gestión de campañas, el equipo y la moderación v0.2 requieren la persistencia local y, en producción, deben migrarse a un backend.

### Ruta recomendada para producción

1. **Identidad:** Supabase Auth (correo/contraseña o enlace mágico) u OIDC equivalente. Sustituir `auth.js` por el cliente del proveedor y emitir sesiones verificables.
2. **Base de datos:** tablas `organizations`, `organization_members`, `campaigns`, `donations`, `deliveries`, `inventory_movements` y `audit_log`, con RLS por organización.
3. **Autorización en servidor:** trasladar las reglas de `auth.js`/`store.js` a políticas RLS y RPC; nunca confiar solo en la UI.
4. **Separación de funciones:** aplicar la regla “quien crea no verifica” también en la base (p. ej. trigger/constraint) y en las policies.
5. **Evidencias:** almacenamiento de objetos privado con enlaces firmados y redacción previa; no guardar imágenes sensibles en un JSON público.
6. **Tiempo real:** suscripciones Realtime del proveedor o WebSockets; el sondeo de GitHub queda como respaldo de lectura.
7. **Privacidad y gobernanza:** política aprobada, responsables, retención, canal de solicitudes y revisión legal según la LOPDP.

La [hoja de ruta](docs/roadmap.md) detalla prioridades y la [guía de operación](docs/operacion.md) explica el flujo actual de moderación y las limitaciones de seguridad.

## Alcance y limitaciones actuales

- **Datos ficticios:** todas las campañas, cuentas y cifras de la demo son inventadas. No constituyen información oficial sobre El Niño 2026 ni sobre una emergencia real.
- **Autenticación local, no producción:** los hashes PBKDF2 evitan guardar contraseñas en claro, pero todo el almacenamiento está en el navegador y puede ser manipulado por su usuario. No hay verificación de correo, recuperación de cuenta ni sesiones del servidor.
- **No hay sincronización entre dispositivos:** la demo funciona entre pestañas del mismo navegador.
- **No procesa pagos:** no hay pasarela, cuentas bancarias, comprobantes tributarios ni devoluciones.
- **La evidencia es texto de ejemplo:** no hay carga de archivos en v0.2; en el flujo real deben redactarse y almacenarse de forma segura.
- **GitHub Issues:** el portal puede leer issues verificados con el flujo v0.1, pero en v0.2 el panel de campañas y moderación local no escribe en GitHub.
- **No sustituye auditoría contable ni asesoría legal.**

Consulta [Privacidad y consentimiento](docs/privacidad.md) antes de operar con datos reales.

## Seguridad

- **Contraseñas:** PBKDF2-SHA256 con sal aleatoria de 128 bits y 120.000 iteraciones (`crypto.subtle`).
- **Sesión:** token aleatorio en `localStorage`, vencimiento de 8 horas; el guard del panel valida sesión y cuenta activa.
- **Permisos:** las funciones del store comprueban rol, organización y autoría; no se confía solo en ocultar botones.
- **XSS:** todo dato dinámico se escapa antes de insertarse en HTML.
- **CSV:** las celdas que podrían interpretarse como fórmulas se neutralizan con apóstrofo.
- **Integridad:** no se puede verificar el propio registro; no se puede editar un registro verificado sin retirarlo antes; sobrestock y sobregiro de fondos se bloquean; las ediciones devuelven el registro a moderación.
- **Auditoría:** cada acción deja actor, fecha y motivo en la bitácora del registro.
- Para reportar una vulnerabilidad, usa el aviso privado de seguridad del repositorio; no publiques datos sensibles en un issue.

## Contribuir y licencia

Las ideas, correcciones, traducciones y mejoras de accesibilidad son bienvenidas. Sigue [CONTRIBUTING.md](CONTRIBUTING.md). El código está bajo [MIT](LICENSE).
