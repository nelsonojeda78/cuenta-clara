# Privacidad y consentimiento

Cuenta Clara publica información para rendir cuentas. Eso implica un riesgo: que la transparencia se convierta en exposición innecesaria de personas afectadas o donantes. Este documento fija criterios mínimos para evitarlo. **No es asesoría legal.**

## 1. Principios

- **Minimización:** publica solo lo que ayuda a entender el flujo de la ayuda. Si un dato no aporta a la rendición de cuentas, no se recoge ni se muestra.
- **Consentimiento explícito:** el nombre o alias de una persona donante solo aparece si autorizó su publicación. La opción **Publicar como anónima** está disponible en cada formulario.
- **Anonimato real:** en donaciones anónimas, la interfaz no muestra nombre, iniciales ni mensaje. En modo GitHub, el panel omite el campo `donante` antes de abrir el issue.
- **Finalidad:** los datos se usan para trazabilidad, rendición de cuentas y contacto operativo con la organización responsable. No para publicidad, perfilado ni venta.
- **Evidencia proporcional:** el respaldo debe demostrar la operación sin exponer información personal.
- **Canales externos:** el botón de WhatsApp abre una conversación en un servicio de terceros (Meta). Cuenta Clara no lee ni almacena esos mensajes; la organización debe informar y usar una línea institucional.
- **Datos en el dispositivo:** la demo, la sesión y la cola offline viven en el navegador. No uses dispositivos compartidos con datos reales; en producción se requiere aislamiento por cuenta y políticas de retención del dispositivo.

## 2. Qué se publica y qué no

| Se puede publicar (con cuidado) | No debe publicarse |
| --- | --- |
| Alias o nombre de quien consintió; nombre de una organización | Cédulas, pasaportes, números de cuenta, tarjetas, teléfonos, correos personales |
| Monto o lista de insumos donados | Direcciones exactas de personas o refugios |
| Mensaje breve autorizado | Datos de salud, situación migratoria, orientación sexual, religión, afiliación política |
| Fecha, provincia, cantón o comunidad | Nombres o fotografías de niñas, niños y adolescentes sin autorización de su representante |
| Resumen de factura o acta, referencia | Rostros de personas afectadas, documentos de identidad, firmas, firmas digitales o códigos QR de pago |
| Nombre de la organización responsable | Información de terceros que no dieron su consentimiento |

**Regla práctica:** si un dato no es imprescindible para que cualquier persona entienda de dónde salió y a dónde llegó la ayuda, no se pública.

## 3. Consentimiento para la vitrina pública

- El formulario debe usar un alias o nombre visible, nunca el nombre legal completo si la persona no lo pidió.
- La casilla de anonimato debe explicar que ocultará el nombre en la vitrina, el libro y los archivos descargables.
- En el acta PDF, una donación anónima se muestra como “Una mano solidaria” y no imprime el nombre ni el mensaje. El acta es un respaldo físico que la persona donante puede conservar; si se imprime, debe guardarse con el mismo cuidado que un comprobante.
- Un mensaje público puede contener datos personales por accidente. La organización revisora debe borrarlo o anonimizarlo antes de verificar.
- En modo GitHub, el issue es público desde que se crea (aunque todavía no esté verificado). Por eso el panel advierte que no se incluyan datos sensibles y no publica nada automáticamente.

## 4. Evidencias

Las evidencias pueden ser facturas, actas, recibos, registros fotográficos o comprobantes. Antes de subirlas o resumirlas:

1. Recorta o tapa cédulas, cuentas, teléfonos, direcciones, firmas y códigos personales.
2. Usa el resumen para explicar qué prueba el documento, sin copiar su contenido sensible.
3. Reemplaza rostros de personas afectadas o menores por descripciones o fotografías sin identificación.
4. Verifica que la publicación de la evidencia no viole un acuerdo de confidencialidad de la organización aliada.
5. Prefiere referencias verificables (número de factura, acta, fecha, monto) a adjuntos innecesariamente detallados.

## 5. Implicaciones de GitHub

- Los issues, comentarios, títulos, historial de edición y archivos adjuntos son **públicos y persistentes**; pueden ser indexados, copiados o archivados por terceros.
- Editar un issue no borra necesariamente su historial visible. Eliminar un issue o un archivo puede no borrar copias ya descargadas o cachés de terceros.
- La etiqueta `verificado` no cambia la visibilidad del issue: todos los issues de un repositorio público son visibles.
- Un repositorio público expone también el nombre de usuario de GitHub de quien crea el issue. Si un donante desea anonimato, no debe ser quien publique el issue con su cuenta. La organización debe centralizar la carga con una cuenta institucional.
- Los registros de auditoría del repositorio (ediciones, etiquetas, comentarios) son parte de la trazabilidad. No los borres sin una razón de privacidad justificada y documentada.

## 6. Retención, corrección y supresión

- **Corrección:** en demo, editar el respaldo o restablecer los datos; en GitHub, editar el issue y volver a revisar. Una edición retira automáticamente `verificado` hasta nueva revisión.
- **Supresión:** en GitHub, retirar la etiqueta `verificado` y cerrar; si corresponde, eliminar el issue o el archivo adjunto. Documenta internamente la solicitud.
- **Conservación:** conserva solo durante el tiempo necesario para la rendición de cuentas. Los datos de ejemplo pueden reemplazarse libremente.
- **Solicitudes:** habilita un canal definido por la organización responsable (por ejemplo, un correo institucional o un issue privado de seguridad) para pedidos de acceso, rectificación o supresión. No pidas datos sensibles por un issue público.

> En Ecuador, la Ley Orgánica de Protección de Datos Personales (LOPDP) y la normativa relacionada pueden aplicar según el caso. Antes de operar con datos reales, la organización responsable debe revisar sus obligaciones, designar responsables y, si corresponde, obtener asesoría legal.

## 7. Roles y responsabilidades

| Rol | Responsabilidad |
| --- | --- |
| Organización aliada | Obtener y documentar el consentimiento; revisar que los datos sean exactos y proporcionales. |
| Persona mantenedora del repositorio | Revisar evidencia, aplicar `verificado`, atender solicitudes de privacidad y retirar etiquetas cuando corresponda. |
| Colaborador/a técnico/a | Mantener el escapado, no introducir rastreadores, revisar dependencias y documentar cambios. |
| Persona donante | Usar un alias si lo prefiere; no incluir datos sensibles en mensajes o comprobantes. |

## 8. Lista de verificación antes de verificar

- [ ] El nombre público tiene consentimiento o es un alias.
- [ ] Si es anónimo, no hay nombre, iniciales, mensaje ni usuario de GitHub que lo identifiquen.
- [ ] La evidencia está redactada y no contiene datos de salud, identidad, cuentas o direcciones.
- [ ] No hay nombres de menores ni fotografías identificables sin autorización.
- [ ] El monto, los insumos y la fecha son coherentes con la evidencia.
- [ ] El texto público no acusa, estigmatiza ni expone a personas afectadas.
- [ ] El canal de WhatsApp es institucional, su número es correcto y la persona o equipo que atiende aceptó ese canal.
- [ ] El acta PDF no se comparte con terceros ni se presenta como comprobante tributario.

Si alguna casilla no se cumple, **no se añade `verificado`**. Es mejor corregir antes de publicar que intentar retirar después.


## 9. Cuentas, sesiones y auditoría en la v0.3 local

La v0.3 mantiene la capa de autenticación **local de demostración** de la v0.2 y añade la cola offline. Esto implica nuevos datos, todos guardados en el navegador:

- **Cuenta:** nombre visible, correo, rol, organización, estado activo, hash PBKDF2 de la contraseña con sal aleatoria, fechas de creación/actualización/último acceso.
- **Sesión:** identificador de usuario, token aleatorio y vencimiento (8 h). Se guarda en `localStorage`.
- **Auditoría de registros:** identificador y nombre de quien creó, editó, verificó, rechazó o retiró una verificación, con fecha y motivo.
- **Alcance:** un editor/a o moderador de organización solo ve los registros de su ámbito. Administración y moderación global ven todos.
- **Cola offline:** operaciones pendientes con tipo, colección, ID de registro, usuario que las originó, datos del formulario, fecha, intentos y estado (`cuenta-clara:outbox:v1`). Se confirma localmente en la demo; no se envía a un servidor.
- **Caché de la PWA:** el service worker guarda el app shell (HTML, CSS, JS, iconos, jsPDF) en la caché del navegador. No guarda respuestas de Supabase porque no hay backend; al conectarlo, debe excluir sesiones, datos autenticados y evidencias.

**Advertencias específicas:**

- No escribas contraseñas reales ni correos personales en la demo. Los hashes reducen la exposición casual, pero no convierten el navegador en un almacén seguro.
- El personal de administración y moderación puede ver los nombres, correos y motivos de moderación de su ámbito. Define un protocolo interno para esos accesos.
- Los motivos de devolución son visibles para quien creó el registro y quedan en su bitácora. Redáctalos con respeto y sin datos de terceros.
- Al restablecer la demo se reinician las cuentas semilla y se borran las cuentas creadas localmente.
- El respaldo JSON exportado **no incluye** usuarios, hashes ni sesiones.
- Para producción, la autenticación, los roles y la auditoría deben migrarse a un proveedor con sesiones verificadas y RLS (ver [arquitectura](arquitectura.md#11-evolución-a-producción)).
- Al restablecer la demo o importar un respaldo se vacía la cola offline; cierra sesión y usa **Restablecer demo** en un equipo compartido. En producción, la cola debe aislarse por cuenta y no reutilizarse tras un cierre de sesión.

Los derechos de acceso, rectificación y supresión de datos de cuentas deben gestionarse con el proveedor de identidad real una vez conectado. En la demo local, la persona puede borrar los datos desde su navegador o usar **Restablecer demo**.

## 10. WhatsApp, actas PDF y cola offline (v0.3)

### 10.1 Canal de WhatsApp de una campaña

- **Qué se publica:** el número institucional, el nombre del contacto o equipo y un mensaje prellenado. Son datos de la organización, no de la persona donante, y se muestran solo cuando la campaña está activa.
- **Qué ocurre al pulsar:** el navegador abre `wa.me` con el mensaje prellenado. La conversación ocurre en WhatsApp (Meta), fuera de Cuenta Clara. Cuenta Clara no envía mensajes, no lee respuestas, no recibe el número de quien escribe ni almacena la conversación.
- **Consentimiento institucional:** antes de publicar un número, confirma que la persona o equipo que atiende aceptó ser el contacto y que la línea es de la organización. No publiques números personales de voluntarias o voluntarios sin consentimiento; al rotar el voluntariado, actualiza el canal.
- **Mensaje prellenado:** puede incluir el nombre de la campaña y una frase de cortesía. No incluyas datos personales de terceros ni promesas de pagos o exenciones tributarias. La persona puede editarlo antes de enviarlo.
- **Demo:** el número `593000000000` y los contactos “de ejemplo” son ficticios; no escribas a ese número. La interfaz lo advierte.
- **Producción:** la guía recomienda almacenar el canal en `campaign_whatsapp` con lectura pública solo en campañas activas y escritura reservada a administración o moderación. El número será público: no uses una línea que no quieras exponer.

### 10.2 Acta PDF

- **Datos que contiene:** folio, estado, fechas, nombre o alias de la persona donante (o “Una mano solidaria”), organización, campaña, tipo de donativo, monto y método o insumos, referencia y resumen de evidencia, procedencia y mensaje solo si no es anónimo, e insignias.
- **Dónde se genera:** en el navegador, con jsPDF vendorizado. **No se sube ni se guarda en el servidor.** El archivo descargado queda en la carpeta de descargas del dispositivo y la organización puede imprimirlo o archivarlo.
- **Privacidad del donante:** si marcó anonimato, el acta no muestra su nombre ni su mensaje. Si no lo marcó, el nombre o alias aparece en el acta aunque el documento no se publique en el portal; entrega el acta solo a la persona donante y a la organización responsable.
- **Evidencia:** el resumen y la referencia pueden contener información sensible; redáctalos antes de registrarlos y evita incluir nombres de terceros. Aunque la donación sea anónima y el acta oculte nombre y mensaje, la referencia o el resumen de evidencia se imprimen si la organización los escribió allí. El acta no adjunta comprobantes.
- **Naturaleza:** es un documento de reconocimiento y respaldo interno con folio. **No es comprobante tributario, factura ni certificado de donación deducible**; no sustituye la contabilidad de la organización.
- **Dispositivos compartidos:** el PDF puede quedar en la carpeta de descargas y en la caché del lector. Bórralo al terminar en equipos compartidos.

### 10.3 Service worker, datos locales y cola offline

- **Alcance de la caché:** el service worker guarda solo el app shell (páginas de `APP_PAGES`) y assets con extensión permitida del mismo origen (CSS, JS, iconos, manifiesto y jsPDF). Quedan fuera otros orígenes, peticiones con `Authorization`, JSON, métodos distintos de GET y rutas `/api/`, `/functions/`, `/auth/`, `/rest/`, `/storage/` y `/realtime/`. No guarda respuestas de Supabase, sesiones ni archivos de evidencia. Las fuentes de Google Fonts son externas y no se cachean.
- **Outbox:** contiene datos del formulario (nombre o alias, monto o insumos, mensaje, referencia), el usuario que originó el cambio y el ID del registro. En donaciones anónimas el payload elimina el nombre y el mensaje antes de encolarse; aun así conserva monto, fecha, campaña, origen o insumos. Persiste al recargar y no debe incluir archivos ni evidencia sensible.
- **Riesgo:** `localStorage` no está cifrado y cualquier persona con acceso al navegador o al perfil puede leerlo. La cola se vacía al restablecer la demo o importar un respaldo, pero un cierre de sesión no la borra para no perder cambios pendientes. En producción, aísla la cola por cuenta, limita el payload al mínimo, exige sesión válida y considera su borrado seguro tras sincronizar; no uses equipos compartidos con datos reales.
- **Mínimo en producción:** RLS por organización, RPC idempotentes, cifrado en tránsito, retención definida y políticas de acceso a los dispositivos. La [guía de producción](produccion-cloudflare.md) incluye el detalle de LOPDP, encargados y transferencias internacionales.

Para el marco legal, la retención, los derechos ARCO y los encargados, consulta la [guía de producción](produccion-cloudflare.md#10-fase-8-privacidad-lopdp-y-gobernanza) y revisa el caso con asesoría legal. Este documento no es asesoría legal.
