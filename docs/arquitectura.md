# Arquitectura de Cuenta Clara

## 1. Resumen ejecutivo · v0.2

Cuenta Clara es una aplicación **estática, sin servidor propio**, publicada en GitHub Pages. La v0.2 añade una capa de **autenticación local, roles, alcance por organización, gestión de campañas y moderación con auditoría**, manteniendo el portal público y el antiguo libro de lectura GitHub.

| Modo | Fuente de verdad | Escritura | Sincronización | Uso previsto |
| --- | --- | --- | --- | --- |
| **Demo local v0.2** (`demoMode: true`) | `localStorage` del navegador: `cuenta-clara:demo:v2` + `cuenta-clara:auth:v1` | Panel autenticado con roles | `BroadcastChannel` + evento `storage` entre pestañas del mismo origen | Evaluación, desarrollo y validación del producto |
| **GitHub de solo lectura** (`demoMode: false`, legado v0.1) | Issues con etiqueta `verificado` del repositorio | La mayoría de operaciones v0.2 quedan bloqueadas; el portal lee el libro | Sondeo cada 60 s a la API de GitHub + ETag + caché local | Consulta pública de un libro ya verificado |

> **Límite de seguridad:** la autenticación v0.2 vive en el navegador. PBKDF2 y la sesión local ordenan el flujo y permiten probar roles, pero una persona con acceso al navegador puede manipular su almacenamiento. Para producción se requiere backend de identidad + base de datos con RLS (sección 11).

La decisión central se mantiene: **publicar no es automático**. La evidencia se revisa y solo entonces el registro suma en el libro público.

## 2. Principios de diseño

1. **Estático primero.** GitHub Pages entrega HTML, CSS y módulos ES sin build ni servidor. No hay secretos ni tokens de terceros en el cliente.
2. **Derivar, no duplicar.** Totales, saldos, inventario y vitrina se calculan desde los registros.
3. **Solo lo verificado suma.** Un registro `pendiente` o `rechazado` es visible para su organización en el panel, pero no en el portal público.
4. **Separación de funciones.** Quien crea un registro no puede verificarlo ni moderarlo. La regla vive en el store, no solo en la UI.
5. **Mínimo privilegio y alcance por organización.** Editor/a y moderación solo operan sobre su ámbito; administración y moderación global tienen alcance total.
6. **Trazabilidad.** Cada registro guarda autoría, cambios de estado, motivos y fechas en `audit[]`.
7. **Privacidad por defecto.** Alias y consentimiento explícitos; anonimato real; advertencias sobre datos sensibles.
8. **Migrar sin reescribir.** Las vistas consumen un modelo normalizado; cambiar a Supabase/Postgres no debería tocar la presentación.

## 3. Vista de componentes v0.2

```mermaid
flowchart LR
  V[Visitante] --> PUB[Portal público\nindex · transparencia · campaña]
  V --> ACC[Acceso\nacceso.html]
  ACC --> AUTH[auth.js\nPBKDF2 · sesión · roles]
  U[Equipo autenticado] --> AUTH
  AUTH --> P[Panel de gestión\npanel.html]
  P --> S[store.js\noperaciones autorizadas]
  S --> D[data.js\ncálculos y estados]
  P --> D
  PUB --> D
  S -->|demoMode true| L[(localStorage v2\ndemo · auth · sesión)]
  L -. BroadcastChannel / storage .-> S
  S -->|demoMode false| G[github.js\nsolo lectura]
  G --> API[GitHub REST API\nissues verificados]
  D --> PAGES[GitHub Pages\nactions/deploy-pages]
  AUTH -. storage entre pestañas .-> AUTH
```

### Módulos

| Archivo | Responsabilidad |
| --- | --- |
| `assets/js/config.js` | Repositorio, modo demo, etiquetas, intervalo y URLs de ayuda. |
| `assets/js/seed.js` | Organizaciones, campañas y libros de ejemplo. `SEED_VERSION = 2`. |
| `assets/js/auth.js` | Hash PBKDF2, cuentas, sesión de 8 h, roles, permisos y `scopeStateForUser`. |
| `assets/js/access.js` | Pantalla de login, cuentas demo, validación y redirección segura. |
| `assets/js/data.js` | Funciones puras: totales, inventario, movimientos, vitrina, estados de revisión y `publicState`. |
| `assets/js/store.js` | Estado, suscripciones, persistencia, campañas, organizaciones, moderación, auditoría, respaldo y polling live legado. |
| `assets/js/github.js` | Esquema `cuenta-clara/v1`, validador, parser de issues y cliente GitHub con ETag/caché. |
| `assets/js/panel.js` | Shell autenticado, rutas, vistas, formularios, moderación y gestión. |
| `assets/js/ui.js` · `layout.js` | Iconos, diálogos, toasts, cabecera, pie y aviso de demo. |
| `scripts/validar-registro.mjs` | Validación automática de issues (modo GitHub legado). |
| `scripts/verificar-navegador.mjs` | E2E v0.2 con Playwright + axe-core. |

## 4. Autenticación y autorización v0.2

### 4.1 Cuentas y sesión

- Usuarios en `localStorage['cuenta-clara:auth:v1']`: `{ version, users[] }`.
- Cada usuario: `id`, `name`, `email`, `role`, `organizationId`, `active`, `passwordHash`, `passwordSalt`, `passwordIterations`, `createdAt`, `updatedAt`, `lastLoginAt`.
- Contraseña: PBKDF2-SHA256, 120.000 iteraciones, sal aleatoria de 16 bytes. Nunca se guarda en claro.
- Sesión: `localStorage['cuenta-clara:session:v1']` con `token`, `userId`, `issuedAt`, `expiresAt` (8 h). Se invalida si expira o si la cuenta se desactiva.
- El login recalcula PBKDF2 incluso si el correo no existe para no filtrar cuentas por tiempo.
- Al cerrar sesión se elimina la sesión local; `storage` sincroniza el estado entre pestañas.
- En modo demo, las cuentas semilla son cuatro perfiles ficticios (ver README).

### 4.2 Roles y matriz de permisos

| Acción | Administración | Moderación | Editor/a |
| --- | --- | --- | --- |
| Ver su ámbito / resumen | Todas las organizaciones | Global o su organización | Su organización |
| Crear / editar campañas | Cualquiera | Su organización (o cualquiera si es global) | Su organización |
| Crear donaciones o entregas | Cualquier campaña activa | No | Solo campañas activas de su organización |
| Editar registro pendiente / rechazado | Sí (no verificado) | No | Sí, de su organización |
| Verificar / rechazar / retirar verificación | Sí, salvo registro propio | Su ámbito, salvo registro propio | No |
| Gestionar equipo y organizaciones | Sí | No | No |
| Exportar / importar respaldo completo | Sí | No | No |

Reglas adicionales:

- **Nadie verifica o modera un registro propio:** `canVerifyRecord` exige que `record.createdBy !== user.id`.
- Una campaña en `borrador` no admite movimientos nuevos. Solo `activa` permite crear registros.
- Un registro `verificado` no se edita directamente: moderación debe retirar la verificación.
- Editores y moderadores reciben un **estado filtrado** con `scopeStateForUser(fullState, user)`: solo sus organizaciones, campañas y registros.
- Los permisos se aplican dos veces: la interfaz oculta acciones y el store lanza error si se invoca sin permiso.

### 4.3 Gestión de campañas

Estados: `borrador` → `activa` → `pausada` / `finalizada`. Reglas:

- `borrador`: invisible para el portal público; no suma, no admite movimientos.
- `activa`: visible, admite nuevos movimientos.
- `pausada` / `finalizada`: visibles e incluidas en totales para rendir cuentas; no admiten movimientos nuevos.
- No se puede volver a `borrador` una campaña con movimientos.
- No se puede eliminar una campaña con movimientos.
- Cada campaña guarda `creadoPor`, `creadoEn`, `actualizadoPor`, `actualizadoEn`, además de prioridades, historia y centros de acopio.

El portal público usa `publicState(state)`: excluye campañas en borrador y los registros asociados. Los totales generales también ignoran borradores.

### 4.4 Moderación y auditoría

Estados de un registro: `pendiente`, `verificado`, `rechazado` (además del booleano `verified` heredado).

```mermaid
stateDiagram-v2
  [*] --> pendiente: editor/admin crea
  pendiente --> verificado: moderador verifica (no autor)
  pendiente --> rechazado: moderador devuelve + motivo
  rechazado --> pendiente: editor corrige y reenvía
  verificado --> rechazado: moderador retira verificación + motivo
  rechazado --> pendiente: editor corrige y reenvía
```

Cada registro tiene `audit[]` con `{ id, at, by, action, detail }`:

- `created`, `edited`, `resubmitted`, `verified`, `rejected`, `verification_withdrawn`.
- Se guarda `createdBy/createdAt`, `updatedBy/updatedAt`, `verifiedBy/verifiedAt`, `rejectedBy/rejectedAt`, `rejectionReason`.
- El detalle muestra la línea de tiempo en orden inverso.
- En la demo, los registros de ejemplo usan el actor `seed` (“Equipo de ejemplo”) para sus acciones iniciales.

Controles de integridad al verificar o crear:

- Entrega en especie: cantidad ≤ stock disponible verificado.
- Entrega de dinero: monto ≤ saldo recaudado verificado (recaudado − entregado).
- La comprobación de saldo se hace al crear/editar y al verificar.
- Una edición o corrección devuelve el registro a `pendiente`, limpia la verificación y deja rastro.

## 5. Persistencia local y cálculo

- Estado de datos: `cuenta-clara:demo:v2` (`version: 2`). La v1 no se migra: al cargar v0.2 se reinicia con la semilla nueva.
- Usuarios: `cuenta-clara:auth:v1`. Sesión: `cuenta-clara:session:v1`. Caché GitHub: `cuenta-clara:github-cache:v1:...`.
- `overallStats` excluye campañas en borrador, cuenta `pendingCount` (pendientes) y `rejectedCount` (con observaciones) por separado.
- `pendingItems` devuelve solo `reviewStatus === 'pendiente'`.
- Totales públicos = registros `verificado` de campañas no borrador.
- Inventario = donaciones en especie verificadas − entregas en especie verificadas. `inventoryForCampaign` no cuenta pendientes ni rechazos.
- El cambio de estado de un registro también depende de que la campaña exista y el usuario tenga ámbito.

## 6. Acceso y navegación

- `panel.html` ejecuta `initAuth()`; si no hay sesión válida, redirige a `acceso.html?next=...`.
- `acceso.html` valida que `next` sea del mismo origen y redirige al panel. Muestra cuentas demo de un clic.
- El panel se monta después de autenticar; la tarjeta de usuario y el botón de cierre de sesión viven en la barra lateral.
- Si el rol no es administración, la entrada `Equipo y organizaciones` se oculta y una visita directa a `#equipo` muestra acceso reservado.
- Un cambio de rol o desactivación se refleja al instante en las pestañas abiertas por eventos `storage`.

## 7. Integración GitHub (modo heredado de solo lectura)

- `loadVerifiedLedger` consulta `issues?labels=verificado&state=all` (100 por página, hasta 10 páginas), con `If-None-Match` y caché local.
- Si falla la red o GitHub limita las solicitudes, se devuelve la última copia con marca `stale`.
- El cliente revalida el JSON de cada issue y descarta los inválidos.
- El validador de Actions solo añade `registro-valido` / `registro-invalido`; la etiqueta `verificado` es humana. Al editar un issue verificado, la acción la retira.
- **v0.2 no escribe campañas, usuarios ni moderación en GitHub.** Las operaciones de gestión local llaman a `assertDemo()` y se bloquean si `demoMode` es falso. La integración con un backend real es trabajo de producción pendiente.

## 8. Despliegue

- `.github/workflows/pages.yml`: en push a `main` corre tests, empaqueta la raíz y despliega con `actions/deploy-pages`.
- No hay build ni secretos añadidos. `GITHUB_TOKEN` solo se usa en la acción de validación de issues.
- URL: `https://nelsonojeda78.github.io/cuenta-clara/`.
- El cambio de modelo de datos se refleja en `SEED_VERSION`; al subirla se invalidan almacenamientos anteriores de demo.

## 9. Seguridad: qué cubre y qué no

| Riesgo | Cobertura actual | Límite / siguiente paso |
| --- | --- | --- |
| Contraseñas en claro | PBKDF2-SHA256 + sal aleatoria | El almacenamiento local puede ser leído o manipulado por quien controla el navegador. |
| Escalada de rol | Comprobaciones en auth/store; cambios de usuario solo admin | No hay servidor que impida alterar `localStorage`; en producción usar RLS y claims firmados. |
| Auto-verificación | `canVerifyRecord` + comprobación de autor en store | La demo no protege contra edición manual del almacenamiento. |
| Edición de un registro publicado | No se permite editar verificados; retirar verificación deja auditoría | Requiere disciplina de moderación. |
| XSS | Todo dato dinámico pasa por `escapeHtml` | Mantener revisión en nuevos renders. |
| Fórmulas en CSV | Neutralización de celdas que inician con `=`, `+`, `−`, `@`, tab o CR | No sustituye controles de la hoja de cálculo. |
| Fuga entre organizaciones | `scopeStateForUser` + verificaciones de store | Frontera local; en producción RLS obligatoria. |
| Datos sensibles en evidencia | Advertencia visible y guía | No hay carga de archivos; el proceso humano debe redactar. |

## 10. Pruebas

- `tests/cuenta-clara.test.mjs`: 17 pruebas unitarias; incluyen auth PBKDF2, login, roles, scoping, store de campañas, auditoría, moderación, stock, saldo y respaldo.
- `scripts/verificar-navegador.mjs`: E2E en Chromium/Edge con 11 grupos; incluye axe-core en 11 vistas, móvil y ausencia de errores de consola.
- El flujo E2E crea su propia cuenta editora, una organización y una campaña; no toca datos fuera de su contexto de navegador.

## 11. Evolución a producción

La v0.2 es una base funcional local-first, no un sistema multiusuario listo para operar con datos reales. Los siguientes pasos son obligatorios antes de usar información sensible o varias organizaciones:

1. **Supabase Auth / OIDC** con sesiones verificadas por servidor y recuperación de cuenta.
2. **PostgreSQL + RLS** por `organization_id`, con member roles (`admin`, `moderator`, `editor`).
3. **RPC/constraints** para separación de funciones, bloqueo de auto-verificación y límites de stock/saldo en el servidor.
4. **Almacenamiento de evidencias** con redacción, control de acceso y enlaces firmados.
5. **Realtime** del proveedor (o WebSocket/SSE) y auditoría append-only.
6. **Gobernanza:** privacidad, retención, canal de solicitudes, revisión legal y roles institucionales.

Ver [modelo-datos.md](modelo-datos.md), [operacion.md](operacion.md), [privacidad.md](privacidad.md), [roadmap.md](roadmap.md) y [decisiones.md](decisiones.md).
