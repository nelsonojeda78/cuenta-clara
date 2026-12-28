# Modelo de datos

## 1. Convenciones

- **Moneda:** dólares estadounidenses (USD), valores numéricos. Se formatean con `Intl.NumberFormat('es-EC')`.
- **Fechas:** cadenas ISO `AAAA-MM-DD` sin hora. Se interpretan como fechas calendario de Ecuador para mostrar; no se usan para cálculos de zona horaria.
- **Identificadores:** en la demo los registros usan prefijos `dm-`, `de-`, `md-`, `kd-`; los provenientes de GitHub usan `gh-<número de issue>`. El `campaignId` es estable y legible: `manabi-agua`, `esmeraldas-abrigo`, `guayas-kits`, `el-oro-salud`.
- **Verificación v0.2:** cada registro tiene `reviewStatus` (`pendiente`, `verificado`, `rechazado`) y el booleano heredado `verified`. **Solo los verificados participan en las vistas y totales públicos.**
- **Datos base:** `seed.js` contiene campañas y organizaciones de demostración (`SEED_VERSION = 3`). La v0.2 añadió usuarios, sesión y organizaciones editables; la v0.3 añade el canal de WhatsApp por campaña, las actas PDF derivadas y la cola offline.
- **Fechas con hora:** los metadatos de auditoría usan ISO 8601 completo; las fechas de negocio siguen siendo `AAAA-MM-DD`.

## 2. Entidades

### 2.1 Organización (`organization`)

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `id` | string | Identificador estable, p. ej. `raiz-costera`. |
| `nombre` | string | Nombre público de la organización o colectivo. |
| `initials` | string(2–3) | Monograma para la interfaz. |
| `tipo` | string | Red territorial, organización comunitaria, etc. |
| `base` | string | Provincia de base. |
| `descripcion` | string | Presentación breve. |

### 2.2 Campaña (`campaign`)

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `id` | string | Identificador usado en URLs e issues. |
| `titulo` | string | Título público. |
| `provincia` | string | Manabí, Esmeraldas, Guayas o El Oro en la demo. |
| `zona` | string | Cantones o comunidad de intervención. |
| `organizacionId` | string | FK lógica a Organización. |
| `categoria` | string | Agua y refugio, Alimentos y abrigo, etc. |
| `contexto` | string | Texto de contexto para la portada de la campaña. |
| `tema` | enum | `agua`, `hoja`, `hogar`, `salud`; controla el arte gráfico. |
| `resumen` | string | Descripción de una o dos líneas. |
| `historia` | string[] | Párrafos de contexto. |
| `metaUsd` | number | Meta de recaudación en USD. |
| `inicio` | date | Fecha de inicio de la campaña. |
| `estado` | enum | `borrador`, `activa`, `pausada`, `finalizada`. Solo `activa` admite movimientos nuevos; `borrador` no es público. |
| `prioridades` | string[] | Necesidades priorizadas (1–8). |
| `centros` | object[] | `{ nombre, horario, recibe }` (0–8). En la demo los nombres dicen “de ejemplo”. |
| `whatsapp` | object / null | `{ numero, contacto, mensaje }`; ver 2.10. `null` oculta el botón. |
| `creadoPor`, `actualizadoPor` | string | ID de usuario que creó / actualizó por última vez. |
| `creadoEn`, `actualizadoEn` | datetime | Marcas de creación y último cambio. |

**Regla v0.3:** la campaña se gestiona desde el panel (crear, editar, publicar, pausar, finalizar, eliminar si no tiene movimientos). No se puede volver a borrador una campaña con movimientos. El canal de WhatsApp solo lo fija administración o moderación del ámbito; un editor/a no puede modificarlo.

### 2.3 Donación monetaria (`moneyDonation`)

| Campo | Tipo | Obligatorio | Descripción |
| --- | --- | --- | --- |
| `id` | string | sí | Identificador único. |
| `campaignId` | string | sí | Campaña destino. |
| `donor` | string | sí | Nombre o alias; `"Anónimo"` si `anonymous`. |
| `amount` | number > 0 | sí | Monto en USD; hasta dos decimales. |
| `date` | date | sí | Fecha del aporte. |
| `method` | string | sí | Transferencia, Tarjeta, Efectivo u Otro. |
| `message` | string | no | Mensaje público (≤ 240 caracteres en la demo). |
| `anonymous` | boolean | sí | Si es `true`, no se muestra nombre, iniciales ni mensaje. |
| `verified` | boolean | sí | Si suma o no al libro público. |
| `nota` | string | no | Nota interna de revisión en demo. |
| `evidence` | object | no | Añadida al normalizar desde GitHub: `{ ref, tipo, resumen, url }`. |
| `issueUrl`, `issueNumber` | string / number | no | Referencia al issue original. |

### 2.4 Donación en especie (`inKindDonation`)

| Campo | Tipo | Obligatorio | Descripción |
| --- | --- | --- | --- |
| `id` | string | sí | Identificador único. |
| `campaignId` | string | sí | Campaña destino. |
| `donor` / `anonymous` | string / boolean | sí | Igual que en donación monetaria. |
| `date` | date | sí | Fecha de recepción. |
| `origin` | string | no | Ciudad o sector de procedencia. |
| `message` | string | no | Mensaje público (se oculta si es anónima). |
| `items` | Item[] | sí | Al menos un insumo con `name`, `qty`, `unit`. |
| `verified` | boolean | sí | Si ya ingresó al inventario público. |
| `evidence`, `issueUrl`, `issueNumber` | varios | no | Evidencia normalizada desde GitHub. |

#### Item

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `name` | string | Nombre normalizado del insumo: “Agua (1 L)”, “Kits de higiene”, “Arroz”, etc. |
| `qty` | number > 0 | Cantidad, hasta dos decimales. |
| `unit` | enum | `unidades`, `botellas`, `kits`, `kg`, `litros`, `paquetes`, `sobres`, `raciones`, `cajas`. |

El inventario agrupa por `name + unit`. Un mismo insumo con otra unidad es otra fila de inventario.

### 2.5 Entrega de dinero (`moneyDelivery`)

| Campo | Tipo | Obligatorio | Descripción |
| --- | --- | --- | --- |
| `id` | string | sí | Identificador único. |
| `campaignId` | string | sí | Campaña de la que sale el dinero. |
| `date` | date | sí | Fecha de la salida/entrega. |
| `title` | string | sí | Concepto breve (p. ej. “1.200 kits de agua segura”). |
| `description` | string | sí | Detalle de lo comprado/entregado. |
| `amount` | number > 0 | sí | Monto ejecutado en USD. |
| `destination` | string | sí | Lugar/ruta de la entrega. |
| `evidence` | object | sí | `{ ref, tipo, resumen, url? }`. |
| `verified` | boolean | sí | Solo los verificados alimentan “entregado”. |
| `nota` | string | no | Nota interna en demo. |
| `issueUrl`, `issueNumber` | varios | no | En modo GitHub, referencia al issue público. |

### 2.6 Entrega en especie (`inKindDelivery`)

| Campo | Tipo | Obligatorio | Descripción |
| --- | --- | --- | --- |
| `id` | string | sí | Identificador único. |
| `campaignId` | string | sí | Campaña. |
| `date` | date | sí | Fecha de entrega. |
| `title` | string | sí | Concepto. |
| `destination` | string | sí | Lugar de entrega. |
| `items` | Item[] | sí | Insumos entregados y cantidades. |
| `evidence` | object | sí | Referencia/acta/respaldo. |
| `verified` | boolean | sí | Solo los verificados descuentan inventario. |
| `issueUrl`, `issueNumber` | varios | no | Enlace al issue. |

### 2.7 Evidencia (`evidence`)

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `ref` | string | Referencia corta: EVI-001, FAC-001, GH-123… |
| `tipo` | string | “Factura + acta de entrega”, “Acta de entrega”, etc. |
| `resumen` | string | Descripción legible de la evidencia. Nunca debe incluir datos personales sensibles. |
| `url` | string | URL pública del respaldo original (en GitHub, el issue). Opcional en demo. |

En la versión demo no hay carga de archivos; en el flujo real los archivos pueden adjuntarse al issue, pero deben redactarse.

### 2.8 Metadatos comunes de un registro (v0.2)

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `reviewStatus` | enum | `pendiente`, `verificado` o `rechazado`. |
| `createdBy`, `createdAt` | string / datetime | Autor y fecha de creación. Los registros semilla usan `seed`. |
| `updatedBy`, `updatedAt` | string / datetime | Último cambio. |
| `verifiedBy`, `verifiedAt` | string / datetime / null | Persona y momento de la verificación vigente. |
| `rejectedBy`, `rejectedAt`, `rejectionReason` | string / datetime / string | Observación de moderación vigente. |
| `audit` | AuditEntry[] | Bitácora append-only de acciones del registro. |

**AuditEntry:** `{ id, at, by, action, detail }`. Acciones: `created`, `edited`, `resubmitted`, `verified`, `rejected`, `verification_withdrawn`.

### 2.9 Usuario (`user`, autenticación local v0.2)

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `id` | string | Identificador de la cuenta. |
| `name` | string | Nombre visible en el panel y la auditoría. |
| `email` | string | Correo normalizado, único, usado para iniciar sesión. |
| `role` | enum | `admin`, `moderator` o `editor`. |
| `organizationId` | string / null | Organización de la cuenta; `null` para admin o moderación global. |
| `active` | boolean | Si es `false`, no puede iniciar sesión. |
| `passwordHash`, `passwordSalt`, `passwordIterations` | string / string / number | PBKDF2-SHA256 (120.000 iteraciones), sal aleatoria; nunca contraseña en claro. |
| `createdAt`, `updatedAt`, `lastLoginAt` | datetime | Metadatos de cuenta. |

Los usuarios viven en `localStorage['cuenta-clara:auth:v1']`, no en el libro de datos. La sesión vive en `cuenta-clara:session:v1` con vencimiento de 8 horas. **Esta capa es de demostración y no es una frontera de seguridad de producción.**

### 2.10 Canal de WhatsApp (`campaign.whatsapp`, v0.3)

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `numero` | string | Solo dígitos, 8–15, con código de país y sin `+` ni cero inicial. Ejemplo de la semilla: `593000000000` (ficticio). |
| `contacto` | string(2–80) | Persona, equipo u organización que atiende. Se muestra junto al botón. |
| `mensaje` | string(0–300) | Texto prellenado de WhatsApp. Si queda vacío, el store guarda un mensaje de cortesía con el título de la campaña. |

Reglas:

- El canal se guarda como `null` cuando el número está vacío, aunque el formulario conserve contacto o mensaje; así basta vaciar el número para ocultar el botón. Si el número existe pero el contacto está vacío o es demasiado corto, o el número no tiene 8–15 dígitos, el guardado falla con un mensaje legible.
- `buildWhatsappUrl(campaign)` solo devuelve una URL `https://wa.me/<numero>?text=<mensaje codificado>` si la campaña está `activa` y el número es válido. En `borrador`, `pausada` o `finalizada` devuelve `null` y la interfaz no muestra botón.
- La URL se construye con `encodeURIComponent`; el contacto y el número son datos institucionales públicos cuando la campaña está activa, no datos personales de donantes.
- Los números de la semilla son de ejemplo y la interfaz lo advierte; no se debe escribir a un número de ejemplo.

### 2.11 Operación de cola offline (`outboxOperation`, v0.3)

La cola vive en `localStorage['cuenta-clara:outbox:v1']` como un arreglo FIFO. No forma parte del respaldo JSON ni del estado de demo.

| Campo | Tipo | Descripción |
| --- | --- | --- |
| `id` | string | Identificador de la operación (`op-…`). En producción se mapea a `client_mutation_id` para idempotencia. |
| `type` | enum | `donation.create`, `donation.update`, `delivery.create`, `delivery.update`. |
| `collection` | string | `moneyDonations`, `inKindDonations`, `moneyDeliveries` o `inKindDeliveries`. |
| `recordId` | string | ID del registro local afectado. |
| `actorId` | string / null | Usuario que originó el cambio. |
| `payload` | object | Datos normalizados del formulario. En producción no debe incluir archivos ni datos innecesarios. |
| `createdAt` | datetime | Momento de encolado. |
| `attempts` | number | Intentos de envío; se incrementa al fallar. |
| `status` | enum | `pending` o `error`; las enviadas se eliminan de la cola. |

El adaptador local de la demo confirma la operación contra el mismo almacenamiento. Un adaptador de producción debe enviar el lote a una RPC idempotente y devolver el resultado por operación; si falla una, las siguientes se conservan para el próximo intento.



### 3.1 Movimiento unificado (`movement`)

`movements(state, { campaignId?, verifiedOnly? })` une las cuatro colecciones en una sola lista ordenada por fecha descendente. Campos principales: `id`, `recordId`, `direction` (`in`/`out`), `type` (`money`/`kind`), `title`, `description`, `amount`, `items`, `donorName`, `anonymous`, `destination`, `evidence`, `verified`, `issueUrl`.

Es la fuente del libro público, de los “últimos movimientos” del detalle de campaña y de la exportación CSV.

### 3.2 Ficha de donante (`donorEntry`)

`donorWall(state, { campaignId?, limit? })` devuelve `{ id, recordId, type, campaignId, date, displayName, anonymous, initials, tone, amount, items, message, provenance }` ordenado por fecha descendente. Los anónimos tienen `displayName: "Una mano solidaria"`, `initials: ""` y no exponen mensaje.

### 3.3 Estadísticas de campaña (`campaignStats`)

| Cálculo | Fórmula |
| --- | --- |
| `raised` | Σ `amount` de `moneyDonations` verificadas de la campaña |
| `delivered` | Σ `amount` de `moneyDeliveries` verificadas de la campaña |
| `balance` | `raised − delivered` |
| `goalPct` | `raised / metaUsd × 100` (puede superar 100; la barra se limita visualmente) |
| `executionPct` | `delivered / raised × 100` (0 si no hay recaudado) |
| `contributions` | # donaciones monetarias verificadas + # donaciones en especie verificadas |
| `donorCount` | # nombres/alias distintos no anónimos entre donaciones verificadas |
| `deliveries` | # entregas de dinero verificadas (el dato mostrado como “entregas verificadas” en la ficha incluye además las de especie) |
| `pendingMoney` | # movimientos de dinero o donaciones no verificadas de la campaña |

### 3.4 Inventario (`inventoryItem`)

`inventoryForCampaign(state, campaignId)` devuelve, por `name + unit`:

```
received  = Σ qty de inKindDonations verificadas
delivered = Σ qty de inKindDeliveries verificadas
available = max(0, received − delivered)
coverage  = min(100, delivered / received × 100)
tone/icon = categoría visual derivada del nombre
```

### 3.5 Totales generales (`overallStats`)

Suma las estadísticas de todas las campañas **no borrador** más `donorCount` global, número de campañas activas, número de entregas verificadas (dinero + especie). `pendingCount` cuenta solo `reviewStatus === 'pendiente'`; `rejectedCount` cuenta los devueltos con observaciones. `executionPct = delivered / raised × 100`. El portal público usa `publicState(state)`, que excluye campañas en borrador y sus registros.

## 4. Esquema público de un issue

El panel en modo GitHub envía exactamente este contrato (se valida con `validateRecord` antes de abrir `/issues/new`).

### 4.1 Campos por tipo

| Campo | `donacion_monetaria` | `donacion_especie` | `entrega_dinero` | `entrega_especie` |
| --- | --- | --- | --- | --- |
| `esquema` | obligatorio | obligatorio | obligatorio | obligatorio |
| `tipo` | obligatorio | obligatorio | obligatorio | obligatorio |
| `campana` | obligatorio | obligatorio | obligatorio | obligatorio |
| `fecha` | obligatorio | obligatorio | obligatorio | obligatorio |
| `anonimo` | booleano | booleano | — | — |
| `donante` | si no es anónimo | si no es anónimo | — | — |
| `monto` | > 0 | — | > 0 | — |
| `metodo` | obligatorio | — | — | — |
| `origen` | — | opcional | — | — |
| `mensaje` | opcional | opcional | — | — |
| `items` | — | 1–30 | — | 1–30 |
| `titulo` | — | — | 3–120 | 3–120 |
| `descripcion` | — | — | 5–800 | — |
| `destino` | — | — | 2–140 | 2–140 |
| `evidencia` | opcional (texto) | opcional | 5–500 | 5–500 |
| `referencia` | — | — | opcional ≤ 60 | opcional ≤ 60 |

Los textos tienen límites de longitud; `monto` admite como máximo dos decimales; las fechas no pueden ser futuras (se permite hasta un día de margen por zona horaria). `donante` debe tener 2–80 caracteres cuando no es anónimo. La lista de campañas válidas se toma de las campañas base.

### 4.2 Ejemplo de donación monetaria

```json
{
  "esquema": "cuenta-clara/v1",
  "tipo": "donacion_monetaria",
  "campana": "manabi-agua",
  "fecha": "2026-12-20",
  "anonimo": false,
  "donante": "Vecinas y vecinos del barrio",
  "monto": 125.5,
  "metodo": "transferencia",
  "mensaje": "Con cariño para nuestra gente."
}
```

### 4.3 Ejemplo de entrega en especie

```json
{
  "esquema": "cuenta-clara/v1",
  "tipo": "entrega_especie",
  "campana": "esmeraldas-abrigo",
  "fecha": "2026-12-22",
  "titulo": "Kits de abrigo para Río Verde",
  "destino": "Río Verde · Cañaveral",
  "evidencia": "Acta de entrega firmada por la directiva comunitaria. Registro fotográfico sin rostros.",
  "referencia": "ACTA-022",
  "items": [
    { "nombre": "Kits de abrigo", "cantidad": 20, "unidad": "kits" }
  ]
}
```

El cuerpo completo del issue generado por el panel incluye un encabezado legible, la advertencia de no publicar datos sensibles y el bloque JSON entre marcadores. No se aceptan campos adicionales inesperados como fuente de datos: el validador solo lee los campos definidos.

## 5. Reglas e invariantes

1. **No hay montos negativos, cero, NaN o con más de dos decimales.**
2. **Toda referencia a campaña debe existir** en `state.campaigns`. Las campañas son editables desde v0.2; el borrador no admite movimientos.
3. **No se puede verificar una entrega en especie si alguna cantidad supera el stock disponible** (calculado solo con registros verificados). La comprobación se hace en `store.js` antes de mutar.
4. **No se puede donar “en especie” sin al menos un insumo válido** ni usar unidades fuera de la lista.
5. **Los registros pendientes no alteran inventario ni totales públicos.**
6. **Un nombre anónimo nunca se publica** en la vitrina, el libro ni el CSV. En GitHub, el panel directamente omite el campo `donante` cuando `anonimo: true`; además `normalizeIssueRecord` fuerza `"Anónimo"` y borra el mensaje.
7. **Las entregas de dinero no pueden superar el saldo disponible verificado** (`recaudado − entregado`). Se comprueba al crear, editar y verificar. Si un registro verificado se retira, los totales y el saldo se recalculan.
8. **La evidencia es texto con referencia en la demo v0.3**; no hay carga de archivos. En GitHub puede adjuntarse al issue, siempre que esté redactada.
9. **Quien crea no modera:** el store rechaza verificar/rechazar un registro si `createdBy === currentUser.id`.
10. **Un registro verificado no se edita directamente:** debe retirarse la verificación, corregirse y volver a moderación.
11. **Editar o corregir devuelve el registro a `pendiente`**, limpia verificación/observación vigente y agrega `edited` o `resubmitted` a `audit`.
12. **Retirar una verificación** cambia a `rechazado`, conserva el motivo, deja `verified: false` y agrega `verification_withdrawn`.
13. **Un registro `rechazado` no suma ni aparece en el libro público.** El autor ve el motivo y puede corregirlo.
14. **Los borradores no son públicos** y no cuentan en totales ni estadísticas; las campañas pausadas o finalizadas sí, para rendir cuentas.
15. **El canal de WhatsApp solo lo cambia administración o moderación.** El editor/a puede editar otros campos y el canal anterior se conserva; al crear una campaña como editor/a, `whatsapp` queda en `null`.
16. **El botón de WhatsApp solo se publica en campañas activas** con número válido. Pausar o finalizar la campaña lo oculta sin borrar la configuración.
17. **El folio del acta es determinista** a partir del `id` y del `createdAt` inmutables del registro; no cambia si se corrige la fecha, se mueve de campaña, se verifica o se rechaza. El acta no se guarda en `state`; se genera bajo demanda. El acta de un registro anónimo no revela nombre ni mensaje.
18. **La cola offline no se mezcla con el respaldo** y se vacía al restablecer la demo o importar un respaldo. Cada operación debe aplicarse una sola vez en el backend mediante su identificador de idempotencia. **El payload encolado de una donación anónima elimina `donor` y `message`**; nunca se persiste el nombre real en la cola. Si hay red y una operación falla, se reintenta con espera creciente (5 s, 10 s… hasta 60 s) mientras la pestaña siga abierta; al recuperar la señal o recargar se intenta de nuevo.

## 6. Respaldo e importación

`exportBackup()` (solo administración) produce un JSON con `version: 3`, campañas (incluido `whatsapp`), organizaciones y las cuatro colecciones, incluidos pendientes/rechazados y su auditoría. **No incluye usuarios, hashes, sesiones, cola offline ni archivos.** `importBackup(text)` (solo administración) valida forma y versión 3, completa metadatos faltantes con `prepareDemoState` y reemplaza el estado local de datos; la cola offline se vacía para no reenviar operaciones obsoletas. Las cuentas locales permanecen. Los respaldos v0.2 no se importan en v0.3. No usar con datos de producción en la demo compartida.

## 7. Ejemplo de consulta

```js
import { seedDb } from './assets/js/seed.js';
import { overallStats, inventoryForCampaign } from './assets/js/data.js';

overallStats(seedDb);
// { raised: 42160, delivered: 27430, balance: 14730, contributions: 62, … }

inventoryForCampaign(seedDb, 'manabi-agua')
// [{ name: 'Agua (1 L)', unit: 'botellas', received: 3600, delivered: 2400, available: 1200, … }, …]
```

Estas funciones son puras y se prueban en `tests/cuenta-clara.test.mjs`.


## 8. Reglas de autorización aplicadas en el store

- `canCreateRecord(user, campaign)`: admin, o editor con organización coincidente, solo si la campaña está `activa`.
- `canVerifyRecord(user, record, campaign)`: admin o moderador del ámbito, y `record.createdBy !== user.id`.
- `canEditRecord(user, record, campaign)`: admin o editor del ámbito, solo si el registro no está verificado.
- `canEditCampaign(user, campaign)`: admin, o editor/moderador de la organización (moderador global: cualquiera).
- `canDeleteCampaign(user, campaign)`: admin, o editor/moderador **con organización propia** que coincida. Moderación global puede editar, pero no eliminar campañas.
- **WhatsApp:** solo `canModerateCampaign(user, campaign)` puede fijar el canal; `saveCampaign` ignora el `whatsapp` entrante si quien guarda no tiene ese permiso y conserva el existente. La lectura pública del canal requiere `estado === 'activa'`.
- `canManageOrganizations` / `canManageTeam`: solo admin.
- `scopeStateForUser(state, user)`: devuelve solo organizaciones, campañas y registros del ámbito cuando el rol no es admin ni moderador global.

Estas reglas están cubiertas por pruebas unitarias y E2E; en producción deben replicarse en el servidor (RLS, RPC y constraints).
