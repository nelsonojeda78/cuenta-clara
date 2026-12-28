# Operación, accesos y moderación · v0.2

Esta guía describe cómo se usa y mantiene Cuenta Clara v0.2. La versión publicada funciona en **modo local de demostración**: los datos, las cuentas y las sesiones viven en el navegador. Para operar con personas reales hace falta conectar un backend de identidad y datos (ver la sección 9).

## 1. Publicación del sitio

- `.github/workflows/pages.yml` se ejecuta en cada push a `main` o manualmente desde **Actions**.
- Hace checkout, configura Pages, instala Node 22, corre `node --test tests/cuenta-clara.test.mjs`, empaqueta la raíz con `actions/upload-pages-artifact@v3` y despliega con `actions/deploy-pages@v4`.
- En **Settings → Pages**, el origen debe ser **GitHub Actions**.
- URL pública: [https://nelsonojeda78.github.io/cuenta-clara/](https://nelsonojeda78.github.io/cuenta-clara/).
- No hay compilación. Si una página se ve vieja tras el deploy, comprueba que el workflow esté verde y recarga sin caché.
- Si cambia el repo, actualiza `assets/js/config.js` y las URLs de documentación.

## 2. Acceso y cuentas

La pantalla de acceso es `acceso.html`. Si visitas `panel.html` sin sesión, se redirige a `acceso.html?next=...`; el parámetro `next` solo acepta URLs del mismo origen.

### Roles

| Rol | Ámbito | Puede | No puede |
| --- | --- | --- | --- |
| **Administración** (`admin`) | Todas las organizaciones | Gestionar equipo y organizaciones, crear/editar campañas, registrar movimientos, moderar (salvo los propios), exportar/importar respaldo y restablecer la demo | Verificar o moderar un registro creado por su propia cuenta |
| **Moderación** (`moderator`) | Global (`organizationId: null`) o una organización | Revisar, verificar, rechazar y retirar verificación en su ámbito; editar campañas de su organización/globales | Crear donaciones o entregas; verificar registros propios; gestionar equipo u organizaciones |
| **Editor/a** (`editor`) | Su organización obligatoria | Crear y editar campañas de su organización, registrar donaciones/entregas y corregir las propias pendientes o rechazadas | Verificar, rechazar, retirar publicaciones; gestionar equipo u organizaciones |

Un/a moderador/a global (`organizationId` vacío) ve todas las organizaciones. Un editor nunca puede quedar sin organización.

### Cuentas demo

| Perfil | Correo | Contraseña |
| --- | --- | --- |
| Administración | `admin@cuentaclara.ec` | `AdminDemo2026!` |
| Moderación global | `moderador@cuentaclara.ec` | `ModeradorDemo2026!` |
| Editor/a · Manabí | `editora@cuentaclara.ec` | `EditorDemo2026!` |
| Editor/a · Esmeraldas | `editor.esmeraldas@cuentaclara.ec` | `EditorDemo2026!` |

La pantalla de acceso ofrece botones de un clic. No escribas contraseñas reales: la autenticación es local y las cuentas semilla son ficticias.

### Sesión y contraseñas

- Las contraseñas se guardan con PBKDF2-SHA256 (120.000 iteraciones) y sal aleatoria; nunca en claro.
- La sesión vence a las 8 horas o al desactivar la cuenta. Cerrar sesión la elimina.
- Si se restablece la demo, las cuentas y sesiones vuelven a las cuatro semilla y se pide iniciar sesión otra vez.
- Los usuarios se almacenan en `localStorage['cuenta-clara:auth:v1']` y la sesión en `cuenta-clara:session:v1`.

## 3. Gestión de equipo y organizaciones

Solo administración ve **Equipo y organizaciones** en la barra lateral.

### Crear una cuenta

1. Entra en **Equipo y organizaciones → Nuevo usuario**.
2. Escribe nombre visible, correo, rol, organización y contraseña temporal (mínimo 8 caracteres, con letra y número).
3. Para editor/a, elige una organización. Para moderación, deja “Todas las organizaciones” si debe moderar globalmente.
4. La cuenta queda activa de inmediato. Comparte la contraseña por un canal privado; la persona puede cambiarla cuando administración edite la cuenta.
5. **Editar** permite cambiar nombre, correo, rol, ámbito, activar/desactivar o definir una nueva contraseña. La propia cuenta de administración no puede quitarse el rol ni desactivarse; siempre debe quedar al menos una persona administradora activa.

### Organizaciones

- **Nueva organización:** nombre, iniciales, tipo, base territorial y descripción. El ID se genera desde el nombre.
- **Editar organización:** cambia los datos visibles de sus campañas y el nombre que ve su equipo.
- No hay borrado de organizaciones en v0.2 para evitar dejar cuentas o campañas huérfanas.

## 4. Gestión de campañas

**Campañas → Nueva campaña** abre el formulario. Se puede crear como borrador y editar antes de publicar.

| Estado | Visible en el portal | Acepta movimientos nuevos | Uso |
| --- | --- | --- | --- |
| `borrador` | No | No | Trabajo interno antes de publicar |
| `activa` | Sí | Sí | Campaña en curso |
| `pausada` | Sí | No | Se detiene la recepción de registros; se conserva el historial |
| `finalizada` | Sí | No | Cierre histórico y rendición de cuentas |

Reglas:

- Solo una campaña `activa` permite registrar donaciones o entregas.
- No se puede volver a `borrador` una campaña con movimientos; usar `pausada` o `finalizada`.
- Solo se puede **eliminar** una campaña sin movimientos. La confirmación es destructiva.
- Administración puede elegir cualquier organización; editor/a o moderación solo la propia.
- Los campos editables son título, provincia, zona, organización (solo admin), categoría, tema visual, estado, meta USD, inicio, resumen, historia (párrafos), prioridades (separadas por coma), contexto y centros de acopio.
- Centros de acopio: una línea por centro con formato `Nombre | Horario | Qué recibe`. Hasta 8 centros.
- Cada cambio guarda `actualizadoPor` y `actualizadoEn`.

## 5. Registro y moderación

### Ciclo de un movimiento

1. Una persona editora o administradora crea una donación o entrega desde **Donaciones** o **Entregas**. Queda `pendiente`, `verified: false`, con autoría y primera entrada en la bitácora.
2. La interfaz de editor/a no muestra botones de verificación; el store también rechaza cualquier intento de moderar sin rol.
3. Una persona moderadora (de otra cuenta) abre el registro con **Revisar** y verifica la evidencia.
4. Puede **Verificar y publicar** (si corresponde) o **Devolver con observaciones** (motivo de 5 a 300 caracteres).
5. Si se devuelve, la persona editora ve la etiqueta **Con observaciones**, abre el detalle, lee el motivo y usa **Corregir y reenviar**. El registro vuelve a `pendiente`, se conserva la bitácora y puede verificarse de nuevo.
6. Si un registro verificado necesita corrección, moderación usa **Retirar del libro público** con un motivo. El registro pasa a `rechazado`, deja de sumar y puede corregirse.

**Separación de funciones:** el store bloquea que quien creó un registro lo verifique o modere, incluso si es administración. El intento muestra un error.

### Lista de verificación humana

Antes de pulsar **Verificar y publicar**, confirma:

- [ ] La campaña y la organización responsable son correctas.
- [ ] El monto o los insumos coinciden con la evidencia declarada.
- [ ] La fecha es razonable.
- [ ] La referencia de evidencia es localizable y suficiente.
- [ ] El nombre público o alias tiene autorización; el anonimato se respetó.
- [ ] El texto no expone datos sensibles: cédulas, cuentas, direcciones, teléfonos, salud, menores, firmas o rostros.
- [ ] La entrega en especie no supera el inventario verificado y la de dinero no supera el saldo recaudado.
- [ ] No es un registro duplicado.

### Bitácora

Cada registro guarda `audit[]` con actor, fecha/hora, acción y detalle. Acciones: creado, editado, reenviado, verificado, rechazado, verificación retirada. La línea de tiempo se ve al final del detalle.

## 6. Inventario, saldo y validaciones

- **Stock:** `recibido verificado − entregado verificado` por insumo y unidad. Al crear, editar o verificar una entrega en especie se comprueba que la cantidad no supere lo disponible.
- **Dinero:** `saldo = recaudado verificado − entregado verificado`. Una entrega de dinero que supere el saldo se rechaza al crearla o verificarla.
- Un registro pendiente o rechazado **no** afecta stock, saldo ni totales públicos.
- Si se retira la verificación de un ingreso, los totales bajan; si se retira una entrega, el saldo sube. Las validaciones de stock/saldo se vuelven a evaluar al verificar cualquier movimiento pendiente.

## 7. Respaldo, importación y restablecimiento

- **Ajustes → Exportar respaldo JSON** (solo administración): incluye campañas, organizaciones y las cuatro colecciones con sus estados y auditoría. **No incluye usuarios, hashes de contraseña ni sesión.**
- **Importar respaldo:** valida que sea v2 y reemplaza los datos; las cuentas locales permanecen. Si el archivo referencia organizaciones que no existen, las cuentas pueden quedar sin ámbito válido. Importa solo respaldos propios y confiables.
- **Restablecer demo:** descarta datos, campañas y organizaciones editadas, reinicia las cuentas demo y cierra la sesión. Redirige a `acceso.html?reset=1`.
- El almacenamiento local es por navegador y origen. Exporta antes de limpiar el navegador. La demo no sincroniza entre dispositivos.

## 8. Modo GitHub heredado (solo lectura)

El portal puede leer un libro publicado con issues verificados de GitHub cuando `demoMode: false`. En v0.2 ese modo es de **solo lectura** para el libro; la gestión de campañas, equipo y moderación v0.2 no se escribe en GitHub y el store local bloquea esas operaciones.

Para el flujo heredado:

1. Se abre un issue con JSON `cuenta-clara/v1`; la acción `validate-record.yml` añade `registro-valido` / `registro-invalido`.
2. Una persona mantenedora revisa y añade `verificado`.
3. El portal consulta `issues?labels=verificado&state=all` cada 60 s, con ETag y caché.
4. Si un issue verificado se edita, la acción retira `verificado`.
5. Los issues son públicos: nunca incluyas datos sensibles. Las etiquetas `registro-valido`, `registro-invalido` y `verificado` deben existir en el repositorio.

No uses este modo como sustituto del backend v0.2 real. La ruta de producción está en la sección 9.

## 9. Producción: qué falta y cómo seguir

Antes de operar con personas y organizaciones reales:

1. **Proveedor de identidad** (Supabase Auth u OIDC) con sesiones emitidas y verificadas en servidor, recuperación de cuenta y verificación de correo.
2. **Base de datos Postgres + RLS** con `organization_members(organization_id, user_id, role)`. Trasladar a políticas y RPC las reglas de `auth.js` y `store.js`.
3. **Separación de funciones en servidor:** constraint/trigger que impida verificar un registro propio y control de ediciones.
4. **Adjuntos de evidencia** en almacenamiento privado, con redacción y enlaces firmados. No guardar imágenes sensibles en JSON público.
5. **Auditoría append-only** y respaldo de base de datos.
6. **Realtime / WebSocket** para actualizaciones en vivo entre dispositivos.
7. **Política de privacidad**, retención, responsables y revisión legal (LOPDP).
8. **Pruebas con una organización real** antes del lanzamiento.

## 10. Diagnóstico rápido

| Síntoma | Qué revisar |
| --- | --- |
| No puedo entrar | ¿Correo y contraseña demo correctos? ¿Mayúsculas? ¿La cuenta está activa? Tras restablecer demo, usa una cuenta semilla. |
| El panel me devuelve al login | La sesión expiró (8 h) o se cerró en otra pestaña. Inicia sesión otra vez. |
| No veo campañas de otra organización | Es el comportamiento esperado de `scopeStateForUser`. Administración y moderación global ven todo. |
| No aparece el botón de verificar | Puede ser tu propio registro, tu rol es editor/a, el registro no está pendiente o ya está verificado. |
| Un registro con observaciones no es visible en el portal | Correcto: no está verificado. Corrige y reenvía; otra persona debe verificar. |
| No se puede guardar una campaña como borrador | Si ya tiene movimientos, usa `pausada` o `finalizada`. |
| No se puede publicar una campaña | ¿Tu rol tiene ámbito sobre esa organización? ¿El formulario tiene título, provincia, zona, categoría, resumen y meta? |
| Error de stock o saldo | La entrega supera el inventario verificado o el saldo recaudado. Corrige cantidad/monto o revisa primero los ingresos. |
| El sitio muestra datos viejos | ¿El workflow de Pages terminó en verde? ¿Ocultas una campaña en borrador? Recarga sin caché. |
| Quiero empezar de cero | Cierra sesión y vuelve a entrar, o usa **Ajustes → Restablecer demo** como administración. |

## 11. No hacer

- No uses cuentas, contraseñas ni datos personales reales en esta demo local.
- No añadas `verificado` a un registro cuya evidencia o consentimiento no hayas revisado.
- No intentes operar v0.2 con `demoMode: false` como si el backend estuviera conectado.
- No presentes las cifras ficticias como datos oficiales de El Niño 2026 ni de una emergencia real.
- No compartas enlaces de campañas en borrador: no son públicos y devuelven “no encontrada”.
