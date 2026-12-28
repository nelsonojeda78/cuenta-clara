# Privacidad y consentimiento

Cuenta Clara publica información para rendir cuentas. Eso implica un riesgo: que la transparencia se convierta en exposición innecesaria de personas afectadas o donantes. Este documento fija criterios mínimos para evitarlo. **No es asesoría legal.**

## 1. Principios

- **Minimización:** publica solo lo que ayuda a entender el flujo de la ayuda. Si un dato no aporta a la rendición de cuentas, no se recoge ni se muestra.
- **Consentimiento explícito:** el nombre o alias de una persona donante solo aparece si autorizó su publicación. La opción **Publicar como anónima** está disponible en cada formulario.
- **Anonimato real:** en donaciones anónimas, la interfaz no muestra nombre, iniciales ni mensaje. En modo GitHub, el panel omite el campo `donante` antes de abrir el issue.
- **Finalidad:** los datos se usan para trazabilidad, rendición de cuentas y contacto operativo con la organización responsable. No para publicidad, perfilado ni venta.
- **Evidencia proporcional:** el respaldo debe demostrar la operación sin exponer información personal.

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

Si alguna casilla no se cumple, **no se añade `verificado`**. Es mejor corregir antes de publicar que intentar retirar después.


## 9. Cuentas, sesiones y auditoría en la v0.2 local

La v0.2 incorpora una capa de autenticación **local de demostración**. Esto implica nuevos datos, todos guardados en el navegador:

- **Cuenta:** nombre visible, correo, rol, organización, estado activo, hash PBKDF2 de la contraseña con sal aleatoria, fechas de creación/actualización/último acceso.
- **Sesión:** identificador de usuario, token aleatorio y vencimiento (8 h). Se guarda en `localStorage`.
- **Auditoría de registros:** identificador y nombre de quien creó, editó, verificó, rechazó o retiró una verificación, con fecha y motivo.
- **Alcance:** un editor/a o moderador de organización solo ve los registros de su ámbito. Administración y moderación global ven todos.

**Advertencias específicas:**

- No escribas contraseñas reales ni correos personales en la demo. Los hashes reducen la exposición casual, pero no convierten el navegador en un almacén seguro.
- El personal de administración y moderación puede ver los nombres, correos y motivos de moderación de su ámbito. Define un protocolo interno para esos accesos.
- Los motivos de devolución son visibles para quien creó el registro y quedan en su bitácora. Redáctalos con respeto y sin datos de terceros.
- Al restablecer la demo se reinician las cuentas semilla y se borran las cuentas creadas localmente.
- El respaldo JSON exportado **no incluye** usuarios, hashes ni sesiones.
- Para producción, la autenticación, los roles y la auditoría deben migrarse a un proveedor con sesiones verificadas y RLS (ver [arquitectura](arquitectura.md#11-evolución-a-producción)).

Los derechos de acceso, rectificación y supresión de datos de cuentas deben gestionarse con el proveedor de identidad real una vez conectado. En la demo local, la persona puede borrar los datos desde su navegador o usar **Restablecer demo**.