# Operación, verificación y publicación

Esta guía describe cómo mantener Cuenta Clara: cómo se publica el sitio, cómo se valida un registro, cómo se activa el modo real sobre GitHub Issues y qué revisar antes de operar con una campaña verdadera.

## 1. Publicación del sitio

- El flujo [`.github/workflows/pages.yml`](../.github/workflows/pages.yml) se ejecuta en cada push a `main` y también a mano desde la pestaña **Actions**.
- Hace checkout, configura Pages, instala Node 22, corre `node --test tests/cuenta-clara.test.mjs`, empaqueta la raíz con `actions/upload-pages-artifact@v3` y despliega con `actions/deploy-pages@v4`.
- En **Settings → Pages**, el origen debe ser **GitHub Actions**. La primera ejecución del workflow configura Pages si el repositorio tiene los permisos necesarios.
- URL pública: [https://nelsonojeda78.github.io/cuenta-clara/](https://nelsonojeda78.github.io/cuenta-clara/).
- No hay paso de compilación: si una página se ve desactualizada, verifica que el workflow terminó en verde y recarga sin caché.
- Si el repositorio cambia de dueño o nombre, actualiza `assets/js/config.js` (`repo`), las URLs de `sitemap`/metadatos si las agregas y esta documentación.

## 2. Etiquetas del repositorio

Crea estas etiquetas en **Issues → Labels** (o deja que la acción cree las automáticas):

| Etiqueta | Color sugerido | Para qué sirve |
| --- | --- | --- |
| `registro-valido` | `#1c8678` | La estructura JSON es correcta. No significa que la evidencia sea verdadera. |
| `registro-invalido` | `#eb7758` | El registro tiene errores de estructura. Corregir el issue y volver a validar. |
| `verificado` | `#0c6258` | Una persona revisó la evidencia y autorizó su publicación. **Solo esta etiqueta alimenta el portal público.** |

> Solo las personas con permisos de escritura o triage pueden añadir etiquetas a un issue. No compartas esos permisos sin un acuerdo de confianza y un protocolo de revisión.

## 3. Ciclo de vida de un registro en modo real

1. En `assets/js/config.js` debe estar `demoMode: false`.
2. La organización abre el panel, entra a **Donaciones** o **Entregas**, completa el formulario y pulsa **Abrir borrador en GitHub**.
3. Se abre una pestaña de GitHub con el issue precargado. La persona debe revisar el texto, confirmar que no contiene datos sensibles y crear el issue.
4. La acción **Validar registro de Cuenta Clara** se dispara en `opened`, `edited` y `reopened`:
   - Si la forma no es de registro, no hace nada.
   - Valida el bloque JSON con `validateRecord`.
   - Añade o quita `registro-valido` / `registro-invalido`.
   - Actualiza un único comentario con el marcador `<!-- cuenta-clara:validacion -->`.
   - En `edited`, si el issue tenía `verificado`, lo retira antes de validar y lo avisa.
5. Una persona mantenedora revisa la evidencia (véase la lista de verificación) y, si corresponde, añade `verificado`.
6. El portal consulta `/repos/<owner>/<repo>/issues?labels=verificado&state=all` cada 60 s (solo pestañas visibles; también al volver a la pestaña o en el botón **Actualizar ahora** de Ajustes).
7. Cerrar un issue verificado **no lo saca** del libro público: la consulta usa `state=all`. Si debe dejar de publicarse, se quita `verificado`. Si se edita, la acción lo quita sola.

### Etiquetar como verificado

1. Abre el issue y lee el resumen y el JSON.
2. Verifica la referencia de evidencia (factura, acta, comprobante) y que coincida monto, fecha, insumos y destino.
3. Revisa que no haya datos sensibles ni nombres sin consentimiento.
4. Añade la etiqueta `verificado`. Si detectas un error que no puedes corregir con certeza, deja un comentario pidiendo corrección y no la añadas.
5. Si el issue se editó después, la etiqueta se habrá retirado; vuelve a revisar antes de añadirla.

## 4. Lista de verificación humana

Antes de añadir `verificado`, confirma:

- [ ] La campaña existe y la organización responsable es la correcta.
- [ ] El monto o los insumos coinciden con la evidencia.
- [ ] La fecha es razonable y no posterior al día de la revisión.
- [ ] La referencia de evidencia es localizable y fue revisada.
- [ ] El nombre público o alias cuenta con autorización; el anonimato se respetó.
- [ ] El texto evita datos sensibles: cédula, cuenta bancaria, dirección, teléfono, salud, nombres de menores, firmas o rostros.
- [ ] La entrega en especie no supera el inventario disponible. En modo real esta comprobación es humana porque el validador del issue no conoce el estado del libro.
- [ ] No es un issue duplicado.
- [ ] Si hay una imagen adjunta, está redactada y es pertinente.

## 5. Activación del modo real

> Antes de activar el modo real con datos de personas, reemplaza los datos de demostración y acuerda el protocolo de privacidad.

1. Reemplaza en `assets/js/seed.js` las organizaciones, campañas, metas, historias, prioridades y centros de acopio de ejemplo por información real autorizada. Cambia los identificadores de campaña si lo necesitas y actualiza las pruebas.
2. Revisa que los nombres de los centros no digan “ejemplo” y que las direcciones sean las oficiales que la organización quiera publicar.
3. Crea las etiquetas del repositorio (sección 2).
4. Cambia `demoMode: true` por `demoMode: false` en `assets/js/config.js`.
5. Haz commit/push a `main`; espera que Pages termine en verde.
6. Abre un issue de prueba con el panel, valida que la acción añada `registro-valido`, añade `verificado`, espera hasta 60 s y comprueba que aparezca en el portal público. Luego retíralo o elimínalo si era de prueba.
7. Verifica que el panel muestre la fuente GitHub y el botón **Actualizar ahora**.
8. Prueba la edición de un issue verificado y confirma que se retira la etiqueta.
9. Designa al menos dos mantenedores y documenta quién revisa; no uses cuentas personales para publicar donaciones anónimas.
10. Define canal de contacto y procedimiento de privacidad.

Para volver a la demo, cambia `demoMode` a `true` y publica.

## 6. Modo demostración y respaldo

- Los cambios viven en `localStorage['cuenta-clara:demo:v1']`, en el navegador actual. No se comparten entre dispositivos ni se envían a servidores.
- **Ajustes → Exportar respaldo JSON** descarga un archivo con campañas, organizaciones y las cuatro colecciones, incluidos los pendientes. **Importar respaldo** reemplaza todo el estado local.
- **Restablecer demo** descarta los cambios y vuelve a los datos de `seed.js`. No se puede deshacer.
- Si el navegador está en modo privado o bloquea almacenamiento, puede fallar el guardado. El panel muestra el error; exporta antes de cerrar.
- La sincronización en vivo de la demo usa `BroadcastChannel` y el evento `storage`. Ambas pestañas deben estar en el mismo origen y navegador.

## 7. Actualizar el contenido de ejemplo

Los textos, cifras y fechas de la demo están en `assets/js/seed.js`. Si cambias su estructura o el significado de las métricas:

- Actualiza `tests/cuenta-clara.test.mjs` (las cifras esperadas y los ejemplos).
- Ejecuta `pnpm test` y `pnpm test:e2e` antes de publicar.
- Si la página en vivo conserva datos viejos en tu navegador, pulsa **Restablecer demo** o borra la clave `cuenta-clara:demo:v1` en DevTools. Sube `SEED_VERSION` si quieres invalidar almacenamientos anteriores de forma automática; hoy la versión es 1 y no se fuerza el reinicio.
- Si cambias el esquema JSON, actualiza `validateRecord`, `normalizeIssueRecord`, `encodeIssueBody`, la documentación y las pruebas a la vez.

## 8. Diagnóstico rápido

| Síntoma | Qué revisar |
| --- | --- |
| El sitio muestra 404 | El workflow de Pages debe estar en verde y Pages con origen GitHub Actions. Prueba la URL con barra final. |
| “No se pudo consultar GitHub” | API caída o límite de tasa. El portal muestra la última copia si existe. En Ajustes pulsa **Actualizar ahora** más tarde. |
| Un issue verificado no aparece | Debe tener el JSON entre los marcadores exactos, pasar `validateRecord`, tener la etiqueta `verificado` y no ser un pull request. El sondeo puede tardar hasta 60 s. |
| El bot marcó inválido un registro | Lee el comentario automático, corrige los campos y guarda. Se volverá a validar. |
| El panel no recuerda cambios | Estás en demo con almacenamiento bloqueado, en otro navegador/perfil o con la demo restablecida. Exporta el respaldo. |
| Una entrega en especie no se puede verificar | La cantidad supera el stock verificado. Corrige la recepción o la salida antes de verificarla. |
| Los totales no lucen como esperaba | Revisa qué registros están verificados; los pendientes no suman. Usa el libro público y el CSV para conciliar. |

## 9. No hacer

- No publiques números de cuenta, cédulas, direcciones ni evidencia sin redactar en un issue.
- No añadas `verificado` sin revisar la evidencia y el consentimiento.
- No uses el modo demo para gestionar una recaudación real ni lo presentes como si tuviera autenticación.
- No presentes los datos de ejemplo como cifras reales de El Niño 2026 ni de ninguna emergencia.
- No des permisos de escritura a personas sin acuerdo de confidencialidad y responsabilidades claras.
