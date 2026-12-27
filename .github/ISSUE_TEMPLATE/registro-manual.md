---
name: Registro manual de Cuenta Clara
about: Pega un único objeto JSON con esquema cuenta-clara/v1. Para uso normal abre el borrador desde el panel.
title: "Registro · "
---

<!-- Lee docs/modelo-datos.md antes de continuar. No incluyas datos sensibles: este issue será público. -->

Reemplaza el ejemplo por tu registro. Debe haber un solo bloque JSON entre los marcadores. La validación automática comprobará la estructura; una persona revisará la evidencia antes de añadir `verificado`.

<!-- cuenta-clara:inicio -->
~~~json
{
  "esquema": "cuenta-clara/v1",
  "tipo": "donacion_monetaria",
  "campana": "manabi-agua",
  "fecha": "2026-12-20",
  "anonimo": true,
  "monto": 10,
  "metodo": "transferencia",
  "mensaje": ""
}
~~~
<!-- cuenta-clara:fin -->
