# Contribuir a Cuenta Clara

Gracias por querer mejorar la transparencia de la ayuda solidaria. Este proyecto prioriza cambios pequeños, verificables y respetuosos con la privacidad de las personas.

## Antes de empezar

- Revisa los [issues](https://github.com/nelsonojeda78/cuenta-clara/issues) y la [hoja de ruta](docs/roadmap.md).
- Para cambios grandes, abre primero un issue que explique el problema y el enfoque propuesto.
- Si tu cambio toca autenticación, roles, moderación, campañas, WhatsApp, acta PDF u offline, revisa los permisos en `assets/js/auth.js`, `assets/js/store.js` y `assets/js/offline.js`, y añade pruebas unitarias o E2E para el flujo. No uses contraseñas, números de WhatsApp ni datos reales: las cuentas y contactos demo son ficticios.
- No publiques datos personales reales de donantes, personas afectadas o evidencias en issues, pull requests ni pruebas. Usa datos ficticios como los de `seed.js`.
- Si encuentras una vulnerabilidad, no la publiques en un issue abierto: usa el reporte privado de seguridad del repositorio.

## Entorno local

```bash
git clone https://github.com/nelsonojeda78/cuenta-clara.git
cd cuenta-clara
pnpm install
pnpm serve
```

No hay paso de build. Edita los archivos y recarga; el servidor local no guarda caché.

Para probar el service worker y la cola offline necesitas `localhost`/`127.0.0.1` o HTTPS. Si el navegador conserva una versión anterior de la app, cierra todas las pestañas del sitio o borra la caché del origen.

## Flujo de trabajo

1. Crea una rama desde `main` con un nombre descriptivo.
2. Haz cambios acotados. Si tocas cálculos, actualiza o añade pruebas unitarias.
3. Ejecuta:
   - `pnpm test` (obligatorio).
   - `pnpm test:e2e` si tu cambio afecta la interfaz o una interacción.
4. Si cambias el esquema de un issue, actualiza a la vez `validateRecord`, `normalizeIssueRecord`, `encodeIssueBody`, `docs/modelo-datos.md` y `docs/operacion.md`.
5. Abre un pull request describiendo el problema, la solución, cómo lo probaste y cualquier riesgo de privacidad o seguridad.

### Si añades o cambias assets de la PWA

1. Sube `VERSION` en `sw.js` y `SW_CACHE_VERSION` en `assets/js/offline.js` a la vez.
2. Añade los archivos nuevos a `PRECACHE` en `sw.js` y a las pruebas de coherencia de `tests/cuenta-clara.test.mjs` si corresponde.
3. Ejecuta `pnpm test`; la prueba de PWA falla si un recurso precacheado no existe o si las versiones no coinciden.
4. Prueba en el navegador: recarga, corta la red, registra una donación, recarga sin red y recupera la conexión.

## Estilo y criterios de aceptación

- **Accesibilidad:** navegación con teclado, foco visible, etiquetas asociadas, contraste suficiente y respeto a `prefers-reduced-motion`.
- **Privacidad:** no agregues rastreadores, analítica de terceros ni datos personales innecesarios. Todo dato dinámico se escapa antes de insertarse en HTML. El anonimato también aplica al acta PDF (sin nombre ni mensaje); no almacenes archivos en la cola offline ni publiques un canal de WhatsApp sin permiso de quien atiende.
- **Cifras:** no dupliques totales. Los cálculos van en `assets/js/data.js` y se prueban.
- **Contenido:** español claro, sin lenguaje estigmatizante ni promesas de ayuda que no se puedan sostener.
- **Tamaño:** evita dependencias nuevas en producción; la aplicación debe seguir siendo estática y servible desde GitHub Pages.
- **Dependencias vendorizadas:** si una dependencia es imprescindible (como jsPDF para las actas), incluye el archivo en `assets/vendor/`, su licencia y una prueba; no uses CDN en tiempo de ejecución.
- **Modo demo:** cualquier cambio de UI debe seguir funcionando sin conexión a GitHub.

## Convención de commits

Usa mensajes claros en español o inglés, por ejemplo `feat: filtro de entregas por campaña`, `fix: no permitir stock negativo`, `docs: checklist de privacidad`. No es obligatorio Conventional Commits, pero ayuda.

## Reportar problemas de datos

Si ves un issue publicado con información personal o evidencia no redactada, no lo copies ni lo reenvíes. Avisa por el canal privado de seguridad del repositorio o a la organización responsable e indica el número de issue. Se retirará la etiqueta `verificado` mientras se revisa.

Al contribuir aceptas que tu aporte se publique bajo la licencia MIT del proyecto.
