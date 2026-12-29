# Cuenta Clara en producción con Cloudflare y Supabase

**Guía práctica para publicar la PWA en `cuentaclara.trazagrowth.com`**

| Dato | Valor |
| --- | --- |
| Versión de la guía | 1.0 · diciembre de 2026 |
| Producto de partida | Cuenta Clara v0.3.2: PWA estática, panel local, outbox simulado, capa móvil y demo publicada en el subdominio |
| Repositorio | [nelsonojeda78/cuenta-clara](https://github.com/nelsonojeda78/cuenta-clara) |
| Demo publicada | [cuentaclara.trazagrowth.com](https://cuentaclara.trazagrowth.com/) (GitHub Pages con dominio personalizado; `nelsonojeda78.github.io/cuenta-clara/` redirige) |
| Dominio | `trazagrowth.com`, ya propiedad del usuario y con DNS en Cloudflare |
| Subdominio de producción | `cuentaclara.trazagrowth.com`: activo con la demo v0.3.2 en GitHub Pages y HTTPS forzado. Para producción hay que reemplazar el origen por Cloudflare Pages o usar otro subdominio (ver Fase 1) |
| Precios de lista consultados | 28 de diciembre de 2026 (hora de Ecuador) |
| Moneda | Dólares de EE. UU. (USD) |

> **Aviso de precios.** Los importes son precios de lista públicos consultados en las páginas oficiales citadas; **no son cotizaciones**, pueden cambiar y no incluyen impuestos, comisiones bancarias ni horas de desarrollo. Antes de contratar, revisa el precio vigente en el panel del proveedor.

> **Aviso legal.** Esta guía no es asesoría legal. La sección de privacidad y LOPDP es una lista de trabajo para que abogacía revise el caso concreto de la organización responsable, los encargados y las transferencias internacionales.

> **Alcance real.** La v0.3 sigue siendo una demostración local: la autenticación, los datos y la cola offline viven en el navegador. No existe todavía un backend Supabase conectado. Esta guía **no configura nada por ti**: describe la infraestructura, el esquema SQL base (probado en PostgreSQL), el trabajo de integración que hay que hacer y los criterios para recibir datos reales. Las cuentas, credenciales y registros DNS se crean desde los paneles de cada proveedor.

**Cómo leer las afirmaciones:** lo marcado como *hecho verificado* proviene de documentación o precios oficiales enlazados; lo marcado como *estimación* o *recomendación* es una propuesta de este documento. Cuando una cifra es un rango sin cotización, se indica expresamente.

---

## Contenido

1. [Resumen ejecutivo](#1-resumen-ejecutivo): arquitectura, demo frente a producción, decisión de hosting y costos.
2. [Fase 0: preparación y decisiones](#2-fase-0-preparación-y-decisiones): subdominios, región, entornos, cuentas y secretos.
3. [Fase 1: DNS, subdominio y HTTPS](#3-fase-1-dns-subdominio-y-https): GitHub Pages paso a paso y alternativa Cloudflare Pages.
4. [Fase 2: proyecto Supabase, Auth y correo](#4-fase-2-proyecto-supabase-auth-y-correo): claves, PKCE, invitaciones, recuperación, MFA, Resend y Turnstile.
5. [Fase 3: PostgreSQL, RLS y reglas en servidor](#5-fase-3-postgresql-rls-y-reglas-en-servidor): esquema, políticas, stock/saldo, auto-verificación, outbox y adaptación del store.
6. [Fase 4: evidencias, bucket privado y enlaces firmados](#6-fase-4-evidencias-bucket-privado-y-enlaces-firmados): ruta, MIME, redacción, antivirus y URLs firmadas.
7. [Fase 5: tiempo real, reconexión y cola offline](#7-fase-5-tiempo-real-reconexión-y-cola-offline): Realtime, RLS, respaldo por sondeo y outbox.
8. [Fase 6: respaldos, continuidad y monitoreo](#8-fase-6-respaldos-continuidad-y-monitoreo): backups, PITR, export a R2, simulacro y alertas.
9. [Fase 7: seguridad, cabeceras y revisión externa](#9-fase-7-seguridad-cabeceras-y-revisión-externa): CSP/HSTS, Turnstile, límites, secretos, ASVS y pentest.
10. [Fase 8: privacidad, LOPDP y gobernanza](#10-fase-8-privacidad-lopdp-y-gobernanza): responsable, consentimiento, WhatsApp, actas, retención, ARCO y transferencias.
11. [Fase 9: prueba de usabilidad](#11-fase-9-prueba-de-usabilidad): participantes, consentimiento, guion de tareas, métricas y salida.
12. [Fase 10: publicación, verificación y go/no-go](#12-fase-10-publicación-verificación-y-gono-go): demoMode al backend real, PWA, lista go/no-go y lanzamiento.
13. [Cronograma y responsabilidades](#13-cronograma-y-responsabilidades).
14. [Riesgos y recomendaciones](#14-riesgos-y-recomendaciones).
15. [Enlaces oficiales y notas de precios](#15-enlaces-oficiales-y-notas-de-precios).

---

## 1. Resumen ejecutivo

### 1.1 Qué se va a construir

Cuenta Clara deja de ser una demo de un solo navegador y pasa a ser una aplicación multiusuario, con identidad verificada en servidor, datos compartidos entre dispositivos y rendición de cuentas trazable. La arquitectura recomendada es:

```text
                         ┌───────────────────────────────────────────┐
                         │      Navegador / PWA Cuenta Clara v0.3+   │
                         │  HTML + CSS + ES Modules + Service Worker │
                         └─────────────────────┬─────────────────────┘
                                               │ HTTPS
                         ┌─────────────────────▼─────────────────────┐
                         │  Cloudflare DNS · CDN · TLS · Turnstile   │
                         │  cuentaclara.trazagrowth.com              │
                         └───────┬──────────────────────────┬────────┘
                                 │                          │
              ┌──────────────────▼─────────┐   ┌────────────▼────────────────┐
              │ Frontend estático          │   │ Worker opcional             │
              │ Cloudflare Pages           │   │ api-cuentaclara.            │
              │ (o GitHub Pages + proxy)   │   │ trazagrowth.com             │
              └────────────────────────────┘   └────────────┬────────────────┘
                                                            │
              ┌─────────────────────────────────────────────▼────────────────┐
              │  Supabase · región sa-east-1 (São Paulo)                     │
              │  Auth (JWT, PKCE, MFA) · Postgres + RLS · RPC security definer│
              │  Storage privado · Realtime · Edge Functions                 │
              └───────────┬──────────────────────────────────┬───────────────┘
                          │                                  │
             ┌────────────▼─────────────┐        ┌───────────▼───────────────┐
             │ Resend (SMTP)            │        │ Cloudflare R2             │
             │ correo de Auth:          │        │ respaldo de base y de     │
             │ invitaciones, recuperación│       │ evidencias (opcional)     │
             └──────────────────────────┘        └───────────────────────────┘
```

Fuera de la plataforma: el botón de **WhatsApp** de una campaña es un enlace `wa.me`; la conversación ocurre en WhatsApp y la organización coordina allí la donación. Cuenta Clara **no procesa pagos, no custodia dinero y no emite comprobantes tributarios**. El **acta PDF** se genera en el navegador a partir de los registros y es un documento de rendición de cuentas con folio, no un recibo fiscal.

### 1.2 Qué es demo en la v0.3 y qué se sustituye

| Pieza actual de la v0.3 | Dónde vive | Qué debe pasar en producción |
| --- | --- | --- |
| Autenticación local con PBKDF2, sesión de 8 h y cuentas semilla | `assets/js/auth.js`, `localStorage` | Sustituir por **Supabase Auth** con PKCE, sesiones JWT verificadas por PostgREST/RLS, invitación por correo, recuperación y MFA para administración y moderación. |
| Datos y reglas en el navegador | `assets/js/store.js`, `localStorage['cuenta-clara:demo:v3']` | Migrar a **PostgreSQL con RLS** y RPC `security definer`. Las funciones `can*` de `auth.js` quedan solo como ayuda visual; la autorización real vive en la base. |
| Outbox offline con adaptador simulado | `assets/js/offline.js`, clave `cuenta-clara:outbox:v1`, `localDemoAdapter()` | Registrar un `setSyncAdapter()` real que llame a `rpc_sync_outbox`/RPC idempotentes. Los `id` de operación (`op-…`) deben convertirse en UUID estables (`client_mutation_id`). |
| Evidencia como texto; sin carga de archivos | `evidence` embebida en el JSON | Archivos redactados en un **bucket privado** con enlaces firmados; metadatos en `evidence`; escaneo antes de publicar. El resumen textual se conserva. |
| WhatsApp y acta PDF | `assets/js/whatsapp.js`, `assets/js/acta.js` (jsPDF vendorizado en UMD, licencia MIT) | Se mantienen. El canal de WhatsApp se guarda en una tabla cuya lectura pública exige campaña `activa` y solo lo edita administración o moderación; el acta se genera con los datos del registro, esté pendiente o verificado. |
| GitHub Issues como libro legado | `assets/js/github.js` | Deja de ser fuente de verdad; se conserva como archivo de solo lectura o se retira. |
| PWA y service worker | `sw.js`, `manifest.webmanifest` | Se mantienen y se revisan: **nunca** cachear Supabase, sesiones, evidencias ni respuestas autenticadas. |

### 1.3 Decisión de alojamiento: GitHub Pages frente a Cloudflare Pages

| Criterio | GitHub Pages | Cloudflare Pages |
| --- | --- | --- |
| Costo | Gratis en repositorio público | Gratis (Pages Free) |
| Límites relevantes | Sitio publicado ≤ 1 GB, tráfico de uso razonable ~100 GB/mes, builds con Actions sin el límite de 10/hora | 500 builds/mes, 100 dominios personalizados por proyecto, 20.000 archivos, 25 MiB por archivo; proyecto estático con solicitudes gratuitas ilimitadas y ancho de banda ilimitado según Cloudflare |
| Cabeceras de seguridad (CSP/HSTS) | No permite cabeceras personalizadas; haría falta proxy de Cloudflare + Transform Rules | Sí, con archivo `_headers` versionado en el repositorio |
| TLS y dominio | Certificado gestionado por GitHub; primero DNS only y luego, opcionalmente, proxy | Certificado y proxy gestionados por Cloudflare; integración directa con una zona del mismo panel |
| Relación con la demo | Si se configura dominio personalizado, el sitio de `github.io` redirige al subdominio: demo y producción ya no conviven en el mismo sitio | Permite dejar GitHub Pages como demo y publicar producción en el subdominio |
| Mantenimiento | Ya está funcionando; cero migración | Requiere conectar el repositorio y separar la configuración de producción |

**Recomendación:** usar **Cloudflare Pages para el sitio de producción** y conservar **GitHub Pages como demo**, con orígenes separados. Es la opción que permite tener cabeceras de seguridad versionadas, TLS gestionado por Cloudflare y una demo aislada. La demo actual ya está publicada en `cuentaclara.trazagrowth.com` con GitHub Pages (v0.3.2); para producción hay que decidir si se reemplaza ese origen por Cloudflare Pages (devolviendo la demo a GitHub Pages u otro subdominio) o si se dedica otro subdominio a producción. La ruta con GitHub Pages es perfectamente válida si prefieres no migrar: el subdominio se configura en GitHub y las cabeceras se añaden con el proxy naranja de Cloudflare y Transform Rules, aceptando que el sitio de `github.io` pasará a redirigir al subdominio. Los pasos de ambas rutas están en la Fase 1.

> **Estado del subdominio al 29 de diciembre de 2026.** `cuentaclara.trazagrowth.com` **ya está activo** con la demo v0.3.2 en GitHub Pages: el `CNAME` de Cloudflare (`cuentaclara` → `nelsonojeda78.github.io`, DNS only) está creado, el dominio personalizado está configurado en GitHub Pages, el certificado fue aprobado y **Enforce HTTPS** está activo. La Ruta A de la Fase 1 ya se ejecutó para la demo. Para una instancia de producción con datos compartidos hay que completar las Fases 2–10 con Supabase, Auth, evidencias y respaldos, y decidir si se reemplaza el origen de ese subdominio por Cloudflare Pages (moviendo la demo a GitHub Pages u otro subdominio) o se dedica otro subdominio a producción.

### 1.4 Costos por escenario

Los importes son **precios de lista** a la fecha de consulta, sin impuestos ni consumo extra. El detalle de fuentes está en la sección 15.

| Componente | Piloto cerrado (sin datos reales) | Producción recomendada | Notas verificadas |
| --- | --- | --- | --- |
| Frontend | GitHub Pages $0 | Cloudflare Pages $0 | También puede ser GitHub Pages en producción; ver decisión 1.3 |
| DNS, CDN, TLS, WAF básico | Cloudflare Free $0 | Cloudflare Free $0 | El dominio ya es tuyo; el subdominio no cuesta extra |
| Supabase | Free $0 | Pro $25/mes | Free: 500 MB DB, 1 GB storage, 50.000 MAU, 2 proyectos activos y pausa tras una semana de inactividad. Pro: 8 GB DB, 100 GB storage, 250 GB egress, 250 GB cached egress, 100.000 MAU, backups diarios 7 días y $10/mes de crédito de cómputo (cubre un Micro) |
| Workers (API propia, opcional) | $0 si no se usa | Workers Paid $5/mes | Mínimo $5/mes por cuenta; incluye 10 millones de solicitudes/mes y luego $0,30/millón. No es obligatorio si solo usas Supabase |
| Cloudflare R2 (respaldo de base y evidencias) | $0 (dentro del nivel gratuito) | $0–2/mes estimados | Incluye 10 GB-mes, 1 millón de operaciones Clase A, 10 millones Clase B; egress gratuito. Ver aviso de cambio de tarifa en 1.5 |
| Correo transaccional (Resend SMTP) | Free $0 | Free $0 | 3.000 correos/mes y 100/día; 3 dominios. Si el volumen crece, se pasa a un plan pago |
| Turnstile | Free $0 | Free $0 | Hasta 20 widgets, desafíos ilimitados y 10 hostnames por widget |
| Canal institucional | Email Routing $0 | Email Routing $0 | Reenvío gratuito; entrega a buzón verificado |
| **Total mensual** | **$0/mes** (sin Workers) | **~$30–35/mes + consumo extra** | $25 Supabase Pro + $5 Workers + $0–2 R2 + $0 Resend + $0 frontend. Sin Workers, ~$25–27/mes |

**Por qué el piloto es $0 y por qué no debe usarse así con datos reales.** El nivel gratuito de Supabase se pausa tras una semana de inactividad y no incluye backups diarios automáticos. Para una prueba de usabilidad con datos ficticios o con personas que aceptan un ejercicio controlado es suficiente; para recibir nombres, montos o evidencias de donantes reales, el mínimo razonable es Supabase Pro. Si tu presupuesto no permite Pro, no publiques datos reales: reconsidera el alcance del piloto.

**Costos únicos de referencia (no cotizados).** Son rangos orientativos para presupuestar; hay que pedir al menos tres cotizaciones y definir el alcance por escrito.

| Concepto | Rango referencial | Qué debe incluir |
| --- | --- | --- |
| Revisión legal y LOPDP | ~$500–$1.500 | Revisión de la política de privacidad, bases legales, retención, encargados, transferencias internacionales y procedimiento de derechos; emitir memorando de aprobación |
| Revisión de seguridad externa | ~$1.500–$5.000 según alcance | Pruebas de autenticación, RLS multiorganización, RPC, Storage, XSS/CSP, dependencias y, si aplica, prueba de penetración; incluye retest de hallazgos críticos y altos |
| Incentivos de usabilidad | Opcional | Transporte, refrigerios o compensación por tiempo a participantes; no es obligatorio |
| Horas de desarrollo | No incluidas | Integración Supabase, adaptador offline, pantallas de invitación/recuperación, evidencias, Realtime, backups y cabeceras |

### 1.5 Supuestos de la estimación y avisos de precio

- La estimación de producción asume **una organización piloto**, menos de 10 GB de base y evidencias, menos de 250 GB de tráfico al mes y un equipo de menos de 20 personas. Con ese volumen, el consumo cabe en las cuotas de Pro y R2; no se esperan cargos por exceso.
- **Supabase Pro:** los excesos verificados son $0,125/GB de base, $0,0213/GB de almacenamiento de archivos, $0,09/GB de egress y $0,03/GB de cached egress, además de $0,00325 por MAU sobre 100.000. Ojo: el egreso normal y el *cached egress* son conceptos distintos; el precio de $0,03/GB corresponde al segundo.
- **PITR (recuperación a un punto en el tiempo)** es un complemento opcional de pago: ~$0,137/hora, aproximadamente $100/mes con retención de 7 días; 14 días ~$200/mes y 28 días ~$400/mes. No está cubierto por el límite de gasto (*Spend Cap*). No se incluye en los $30–35/mes.
- **R2:** el almacenamiento estándar figura a $0,015/GB-mes, pero la página oficial (actualizada el 15 de diciembre de 2026) anuncia un cambio a **$0,0185/GB-mes** para suscripciones *pay-as-you-go* nuevas o renovadas desde el **1 de enero de 2027**; las existentes conservan $0,015 hasta el 15 de marzo de 2027. Las operaciones Clase A ($4,50/millón) y Clase B ($0,36/millón) no cambian y el egress sigue siendo gratuito.
- **No incluye:** impuestos, tarifas de pasarela (no hay pagos), buzón de correo profesional, servicios de antivirus gestionado, herramientas de monitoreo de pago, ni dominio (ya es tuyo). Los precios de los proveedores pueden cambiar; este documento no es una oferta.

---

## 2. Fase 0: preparación y decisiones

**Objetivo:** dejar por escrito nombres, entornos, cuentas y secretos antes de tocar DNS o crear proyectos. La mayoría de los incidentes de puesta en marcha son de configuración, no de código.

### 2.1 Decisiones propuestas

| Tema | Propuesta | Motivo |
| --- | --- | --- |
| URL de producción | `https://cuentaclara.trazagrowth.com/` | Subdominio de primer nivel, cubierto por Universal SSL de Cloudflare y con certificado gratuito |
| Demo pública | Hoy `https://cuentaclara.trazagrowth.com/` sirve la demo v0.3.2 con GitHub Pages y HTTPS forzado (`github.io/cuenta-clara/` redirige). Para producción hay que separar orígenes: devolver la demo a GitHub Pages u otro subdominio, o dedicar otro subdominio a producción | La demo sirve para enseñar el producto sin datos reales; no debe compartir origen con producción |
| Staging (opcional) | `https://cuentaclara-staging.trazagrowth.com/` y un proyecto Supabase aparte | Probar migraciones, RLS y flujos con datos ficticios sin tocar producción |
| API propia (opcional) | Si hace falta un Worker, usar `api-cuentaclara.trazagrowth.com` | Universal SSL solo cubre el dominio raíz y subdominios de **primer nivel**; `api.cuentaclara.trazagrowth.com` es de segundo nivel y exigiría Total TLS o Advanced Certificate Manager (pago) |
| Correo saliente | Dominio `notificaciones.trazagrowth.com` verificado en Resend | Separa la reputación de envío del correo institucional y del dominio raíz |
| Canal institucional | `cuentaclara@trazagrowth.com` y `privacidad@trazagrowth.com` con Cloudflare Email Routing | Reenvío gratuito a un buzón monitoreado; nunca usar el WhatsApp o correo personal de una voluntaria como canal oficial |
| Región de Supabase | `sa-east-1` (São Paulo) | Menor latencia desde Ecuador que `us-east-1`; la región se elige al crear el proyecto y **no se puede cambiar** |
| Planes | Producción en Supabase Pro; staging en Free; Workers Paid solo si se usa un Worker; R2 al nivel gratuito mientras alcance | Equilibrio entre costo y continuidad; ver sección 1.4 |
| Hosting de producción | Cloudflare Pages; GitHub Pages queda como demo | Cabeceras versionadas, TLS y dominio en el mismo panel; ver decisión 1.3 |

**Sobre la región y la LOPDP.** Elegir `sa-east-1` guarda los datos primarios en Brasil (AWS São Paulo). Eso no exime de analizar la transferencia internacional: Supabase, Cloudflare y Resend son proveedores con sede o operaciones en otros países y pueden acceder a datos para soporte. La región es un control de ubicación, no una prueba de cumplimiento; documéntalo con tu asesoría legal y revisa los términos y acuerdos de encargado de cada proveedor (Fase 8).

### 2.2 Repositorio, entornos y configuración

Hoy `assets/js/config.js` tiene `demoMode: true` y `siteUrl` apuntando a `https://cuentaclara.trazagrowth.com/`; `sitemap.xml` usa también el subdominio. En la v0.3 no existe un build que separe entornos, así que hay que definirlo:

- **Rama `main`:** demo pública. Hoy se sirve en `https://cuentaclara.trazagrowth.com/` con GitHub Pages; `demoMode: true`, datos semilla, backend desactivado.
- **Rama `produccion` (o un build con variables de entorno):** sitio real con `demoMode: false`, sin semillas, con URL y clave publicable de Supabase. Conectar Cloudflare Pages a esa rama. Si prefieres una sola rama, añade un paso de build que genere `config.js` desde variables de entorno; no dejes ambas configuraciones en el mismo archivo a mano.
- **Nunca** publiques la configuración de producción en la demo ni la demo en el dominio de producción. Un `demoMode` equivocado en producción es un incidente de datos, no un error cosmético. Al 29 de diciembre de 2026 la demo ocupa el subdominio previsto para producción: antes de abrir datos reales, retira la demo de ese origen (GitHub Pages u otro subdominio) y despliega producción con Cloudflare Pages.
- **Cambio de origen:** cada cambio de origen invalida el almacenamiento del navegador (por ejemplo, de `nelsonojeda78.github.io` a `cuentaclara.trazagrowth.com`, o de la demo a producción). `localStorage`, la cola offline y el service worker anteriores **no se migran**. El respaldo JSON de la demo solo se puede importar en una instancia con `demoMode: true`, almacenamiento local y sesión de administración (por ejemplo, una demo v0.3 en el nuevo origen); en producción (`demoMode: false`, sin store local) no hay importación de respaldo: los datos reales se crean desde cero o se migran con un script autorizado a Supabase. Las cuentas y la outbox no se migran. Los usuarios deben volver a instalar la PWA.
- **URLs a actualizar:** `siteUrl` en `config.js` (enlaces de las actas PDF), canónicas de las páginas, `sitemap.xml`, `robots.txt`, enlaces a documentación, plantillas de correo de Supabase, `redirectTo` de Auth, `Access-Control-Allow-Origin` de Edge Functions y la lista de orígenes permitidos. El manifiesto PWA y el service worker usan rutas relativas, así que no necesitan cambiar al mudar de dominio; al servir el sitio en la raíz del subdominio el ámbito del service worker pasa a ser `/`.

### 2.3 Cuentas, accesos y continuidad de personas

1. Usa cuentas institucionales (no personales) para Cloudflare, GitHub, Supabase y Resend; activa MFA en las cuatro.
2. Deja **al menos dos personas** con rol propietario/administrador en Cloudflare, GitHub y Supabase. Una sola persona con acceso es un punto único de fallo.
3. Guarda códigos de recuperación y contraseñas en un gestor de contraseñas de la organización; no en mensajes ni documentos compartidos.
4. Define quién puede: cambiar DNS, invitar miembros, ver claves secretas, ejecutar migraciones y moderar. La auditoría de la plataforma no sustituye este control de accesos.
5. Para el WhatsApp institucional usa una línea de la organización, con responsable identificable. Si el número es de una persona voluntaria, al rotar el voluntariado se pierde el canal.

### 2.4 Inventario de secretos

| Secreto | Dónde se guarda | ¿Puede estar en el navegador? |
| --- | --- | --- |
| URL de Supabase y clave publicable (`sb_publishable_…` o `anon` heredada) | Configuración del frontend | **Sí.** Es pública; RLS es la frontera de seguridad |
| Clave secreta de Supabase (`sb_secret_…` o `service_role` heredada) | Secrets de Edge Functions y tareas de servidor | **No.** Omite RLS y da acceso total |
| Clave API de Resend | Ajustes SMTP de Supabase y, si se usa, secrets de Edge Functions | **No** |
| Secreto de Turnstile | Ajustes de CAPTCHA de Supabase Auth | **No** (la *sitekey* sí es pública) |
| Token de API de Cloudflare para despliegues/R2 | GitHub Actions Secrets o gestor de contraseñas; permisos mínimos y por recurso | **No** |
| Claves S3 de R2 para respaldos | Secrets del flujo de respaldo | **No** |
| DSN de Sentry | Configuración del frontend | Puede ser público, pero limita su alcance y no envíes datos personales |

Reglas: nada de secretos en el repositorio, en capturas, en issues ni en mensajes; `.env` y archivos locales fuera de Git; rota cualquier clave que se exponga; no reutilices la contraseña de la base de datos en otros servicios. Supabase está deprecando las claves `anon` y `service_role` a principios de 2027: para un proyecto nuevo usa **publishable** en el navegador y **secret** solo en servidor (los nombres de las variables inyectadas en Edge Functions incluyen `SUPABASE_PUBLISHABLE_KEYS` y `SUPABASE_SECRET_KEYS`).

**Checklist de salida de la Fase 0**

- [ ] URLs, subdominios y correo institucional decididos y sin colisión con registros DNS existentes.
- [ ] Región, planes y presupuesto aprobados (incluida la revisión legal y de seguridad).
- [ ] Cuentas institucionales con MFA y dos administradores por proveedor.
- [ ] Forma de separar demo y producción definida (rama o build) y responsable de claves asignado.
- [ ] Inventario de secretos y de URLs a cambiar revisado por el equipo.

---

## 3. Fase 1: DNS, subdominio y HTTPS

El DNS de `trazagrowth.com` está en Cloudflare. **No cambies los nameservers** ni toques los registros existentes del dominio raíz o del correo. Solo se añade un registro para el subdominio nuevo. Hay dos rutas; elige una:

- **Ruta A · GitHub Pages con dominio personalizado:** más rápida si no quieres migrar el hosting. El sitio se sirve desde el repositorio actual.
- **Ruta B · Cloudflare Pages (recomendada para producción):** el subdominio de producción se sirve desde Cloudflare y GitHub Pages queda como demo.

### 3.1 Ruta A · GitHub Pages con dominio personalizado

> **Ya ejecutada para la demo en la v0.3.2.** El dominio `cuentaclara.trazagrowth.com` está configurado en GitHub Pages, el CNAME de Cloudflare existe en DNS only, el certificado está aprobado y **Enforce HTTPS** está activo. Esta sección queda como referencia y para reinstalar la configuración si hiciera falta.

El despliegue actual usa un flujo de trabajo de GitHub Actions (`.github/workflows/pages.yml`), no una rama. Esto importa: con publicación por Actions, GitHub **no crea** un archivo `CNAME` y cualquier `CNAME` existente se ignora; el dominio se guarda en la configuración del repositorio.

1. **(Recomendado) Verifica el dominio en tu cuenta de GitHub** antes de asociarlo, para reducir el riesgo de apropiación por terceros. Está en la configuración de la cuenta u organización, sección Pages, dominios verificados. Es opcional, pero es una buena práctica.
2. **Añade el dominio en GitHub:** repositorio → **Settings → Pages → Custom domain**, escribe `cuentaclara.trazagrowth.com` y pulsa **Save**. La comprobación de DNS puede quedar pendiente hasta el paso siguiente; es normal.
3. **Crea el registro en Cloudflare:** panel de `trazagrowth.com` → **DNS → Records → Add record**:

| Campo | Valor |
| --- | --- |
| Type | `CNAME` |
| Name | `cuentaclara` (Cloudflare añade `.trazagrowth.com`) |
| Target | `nelsonojeda78.github.io` |
| Proxy status | **DNS only** (nube gris) |
| TTL | Auto |

   El destino es `nelsonojeda78.github.io` **sin** el nombre del repositorio y sin ruta. Si ya existe un registro A, AAAA o CNAME con el nombre `cuentaclara`, elimínalo o corrígelo. No uses los registros A de la raíz de GitHub Pages para un subdominio.
4. **Comprueba el DNS** desde Windows (o con `dig` en macOS/Linux):

```powershell
Resolve-DnsName cuentaclara.trazagrowth.com -Type CNAME
curl.exe -sSI http://cuentaclara.trazagrowth.com/ | Select-String -Pattern 'HTTP/|location'
```

   En Bash: `dig +short CNAME cuentaclara.trazagrowth.com` y `curl -sSI https://cuentaclara.trazagrowth.com/`. Debe resolver a `nelsonojeda78.github.io` y, cuando el certificado esté listo, redirigir HTTP a HTTPS. Los cambios de DNS pueden tardar hasta 24 horas en propagarse.
5. **Espera la verificación y el certificado.** En **Settings → Pages** debe aparecer la comprobación de DNS como exitosa. GitHub solicita un certificado TLS (Let's Encrypt) y lo instala automáticamente; la opción **Enforce HTTPS** puede tardar hasta 24 horas en estar disponible. Si tienes un registro CAA en el dominio, debe permitir la autoridad que use GitHub; no bloquees Let's Encrypt.
6. **Activa Enforce HTTPS** cuando la opción esté disponible y verifica que `http://` redirige a `https://` y que el candado aparece en el navegador.
7. **Opcional: activa el proxy naranja de Cloudflare, solo después de que el certificado de GitHub esté emitido y Enforce HTTPS funcione.** Antes de cambiar el registro: **SSL/TLS → Overview → Full (strict)**. Luego edita el CNAME y cambia Proxy status a **Proxied**. Comprueba de nuevo el sitio y el certificado. No uses los modos *Flexible* ni *Full* (no estricto): con GitHub Pages y HTTPS forzado provocan bucles de redirección o conexiones inseguras. Si algo falla, vuelve a **DNS only** y revisa.

**Importante sobre demo y producción.** Al configurar un dominio personalizado, el sitio de GitHub Pages pasa a servirse en ese dominio y la URL `nelsonojeda78.github.io/cuenta-clara/` redirige al dominio personalizado (compruébalo con `curl -I` antes de anunciarlo). Es decir: **si usas la Ruta A, la demo y la producción no pueden convivir en el mismo sitio de Pages**. Lo recomendable es configurar el dominio cuando el build de producción esté listo, o mantener la demo en otro sitio (por ejemplo, un proyecto de Cloudflare Pages o un repositorio demo).

### 3.2 Ruta B · Cloudflare Pages (recomendada para producción)

1. En Cloudflare: **Workers & Pages → Create → Pages → Connect to Git** y autoriza el repositorio `nelsonojeda78/cuenta-clara`.
2. Configura el proyecto: nombre `cuenta-clara`; rama de producción `produccion` (o `main` mientras haces pruebas); framework preset **None**; comando de build vacío; directorio de salida la raíz del repositorio. El sitio es estático: no necesita build. Si más adelante generas `config.js` desde variables de entorno, ese paso va en el comando de build.
3. Despliega y prueba primero la URL `https://<proyecto>.pages.dev`. Un proyecto puramente estático de Pages tiene solicitudes gratuitas ilimitadas; los límites de builds (500/mes en Free) y de archivos (20.000) están documentados.
4. **Custom domains → Set up a custom domain**, escribe `cuentaclara.trazagrowth.com`. Antes, retira el dominio personalizado de GitHub Pages (Settings → Pages) para que dos proyectos no reclamen el mismo hostname, y mueve la demo a GitHub Pages u otro subdominio. Al estar la zona en la misma cuenta de Cloudflare, Pages crea el registro DNS y el certificado automáticamente; el registro queda proxied (nube naranja). Si lo haces manualmente, crea un CNAME `cuentaclara` → `<proyecto>.pages.dev` con proxy naranja.
5. Verifica con `curl.exe -sSI https://cuentaclara.trazagrowth.com/`, `curl.exe -sS https://cuentaclara.trazagrowth.com/ | Select-String 'Cuenta Clara'` y en el navegador. El certificado y el proxy los gestiona Cloudflare; no hay que configurar SSL/TLS entre Cloudflare y Pages.
6. Añade `_headers` al repositorio (Fase 7) y decide si desactivas las URLs de vista previa para buscadores. En Cloudflare Pages cada push a la rama conectada genera un despliegue; los despliegues de vista previa sirven para revisar antes de publicar.
7. Mantén la demo en GitHub Pages (rama `main`) o en otro subdominio, separada de producción. Si quieres que el buscador no indexe la demo, añade `noindex` o un `robots.txt` adecuado; si comparten dominio, configura canónicas para evitar canibalización de contenido.

### 3.3 Problemas comunes en DNS y HTTPS

| Síntoma | Causa probable | Qué hacer |
| --- | --- | --- |
| GitHub dice *DNS check unsuccessful* | CNAME apunta a `nelsonojeda78.github.io/cuenta-clara`, hay otro registro con el mismo nombre o el DNS aún no propagó | Deja el target en `nelsonojeda78.github.io`; borra registros en conflicto; espera la propagación; usa `Resolve-DnsName` |
| El certificado no aparece o *Enforce HTTPS* no está disponible | Pasó menos de 24 horas, el registro está proxied antes de tiempo o hay CAA que bloquea | Espera; mantén **DNS only** hasta que el certificado esté emitido; revisa CAA; si sigue fallando, retira y vuelve a añadir el dominio en GitHub |
| Error 525/526 con proxy naranja | SSL/TLS no está en Full (strict) o el certificado de origen aún no existe | Vuelve a DNS only; espera el certificado de GitHub; configura Full (strict) antes de reactivar el proxy |
| Bucle de redirecciones | Cloudflare en Flexible y GitHub con Enforce HTTPS | Cambia a **Full (strict)**; si persiste, DNS only |
| El sitio carga pero se ve una versión vieja | Caché de Cloudflare, del navegador o del service worker | Purga la caché del sitio en Cloudflare; recarga forzada; sube `VERSION` y `SW_CACHE_VERSION` en `sw.js`/`offline.js`; verifica que el flujo de Pages esté en verde |
| 404 en el subdominio | Dominio mal escrito, Pages no está publicando o las rutas absolutas conservan `/cuenta-clara/` | Revisa Settings → Pages; usa rutas relativas; con dominio propio el sitio se sirve en la raíz, no en `/cuenta-clara/` |
| El sitio anterior de `github.io` no muestra la demo | GitHub lo redirige al dominio personalizado | Es el comportamiento esperado; usa otra URL/proyecto para la demo |

**No cambies los nameservers ni reactives el proxy antes de tener HTTPS funcionando en el origen.** Si algo falla, el orden seguro es siempre: DNS only → certificado emitido → HTTPS forzado → proxy → cabeceras.

---

## 4. Fase 2: proyecto Supabase, Auth y correo

**Objetivo:** sustituir las cuentas PBKDF2 y la sesión local por identidad verificada en servidor, con invitaciones, recuperación de contraseña, correo propio y segundo factor para quienes moderan.

### 4.1 Crear el proyecto y las claves

1. Crea una organización en Supabase con dos propietarios y activa MFA en sus cuentas. Crea el proyecto **cuenta-clara-prod** en la región **South America (São Paulo), `sa-east-1`**. La región no se puede cambiar después.
2. Guarda la contraseña de la base de datos en el gestor de contraseñas. No la reutilices. Activa el plan Pro antes de recibir datos reales.
3. Crea un segundo proyecto para staging (puede estar en Free) y no mezcles datos reales entre ambos. Las pruebas destructivas y las migraciones se hacen primero en staging.
4. En **Settings → API Keys**, usa la **clave publicable** (`sb_publishable_…`) en el frontend. La **clave secreta** (`sb_secret_…`; la antigua `service_role`) omite RLS y solo puede vivir en Edge Functions o tareas de servidor. Supabase está deprecando `anon` y `service_role` a principios de 2027; si tu proyecto aún las muestra, funciona igual, pero planifica la migración. La clave publicable no es un secreto: la seguridad depende de RLS y de las RPC, no de ocultarla.

### 4.2 Configurar Supabase Auth

| Ajuste | Valor para el piloto | Por qué |
| --- | --- | --- |
| Site URL | `https://cuentaclara.trazagrowth.com/` | El dominio de producción va primero; no dejes la URL de GitHub Pages como Site URL |
| Redirect URLs | `https://cuentaclara.trazagrowth.com/auth-callback.html` (y las rutas exactas que uses para recuperación o invitación) | Solo URLs exactas y del dominio propio; nada de `**` ni `*` amplios; retira las URLs de desarrollo en producción |
| Proveedor Email | Activado, con **Confirm email** | Verificación de correo real |
| Allow new users to sign up | **Desactivado** en el piloto | Solo se entra por invitación de una persona administradora; si luego abres registro, activa confirmación, CAPTCHA y aprobación previa |
| Anonymous sign-ins | Desactivado | No hay acceso anónimo a datos privados |
| Secure email change / secure password change | Activados | Evita cambios de cuenta o contraseña sin confirmación |
| CAPTCHA | Cloudflare Turnstile (gratuito) | Protege inicio de sesión, registro y recuperación; Supabase lo soporta de forma nativa |
| MFA | TOTP opcional para todas las cuentas; **obligatorio** para administración, moderación y personal de plataforma | Un robo de contraseña de moderación permite publicar o retirar registros; el segundo factor es proporcional al riesgo |
| Rate limits de Auth | Revisa los límites por defecto y ajústalos; el envío de correo con SMTP propio queda en 30/hora por defecto y se puede configurar | Debe ser coherente con el límite diario de Resend (100/día en Free) |
| Sesiones | Expiración de access token por defecto (1 h), rotación de refresh tokens | No aumentes la duración sin necesidad; el cierre de sesión global invalida los refresh tokens |

El registro público desactivado no impide que `inviteUserByEmail` cree cuentas invitadas. Antes de abrir el registro, define un flujo de aprobación (por ejemplo, un campo `approved` en un perfil o una invitación manual) y prueba el abuso con Turnstile y límites.

### 4.3 Correo con Resend y SMTP propio

El servidor SMTP integrado de Supabase solo sirve para pruebas (restringe destinatarios y limita el envío). Para producción configura un SMTP propio; Resend encaja con la arquitectura y tiene nivel gratuito.

1. Crea la cuenta de Resend con el correo institucional. Añade el dominio **`notificaciones.trazagrowth.com`** (no el dominio raíz) y crea en Cloudflare los registros SPF, DKIM y DMARC que muestre Resend. Espera a que el dominio figure como verificado. Los CNAME de DKIM deben ir en **DNS only**; no los proxifiques.
2. Crea una clave API de Resend con permiso de envío y guárdala en el gestor de contraseñas o en los secretos de Supabase.
3. En Supabase: **Authentication → Notifications → Email → SMTP Settings** (o *Emails → SMTP* según la versión del panel), activa **Custom SMTP** y usa: host `smtp.resend.com`, puerto `465` (SSL/TLS; también admite 587 con STARTTLS), usuario `resend`, contraseña = clave API de Resend, remitente `no-reply@notificaciones.trazagrowth.com` y nombre `Cuenta Clara`.
4. Ajusta el límite de correo de Auth a un valor compatible con Resend Free. Al activar el SMTP propio desde el panel, el límite pasa a 30 mensajes/hora; con 100 correos/día y 3.000/mes, vigila el consumo y activa alertas. Si el volumen crece (por ejemplo, muchos recordatorios o notificaciones), contrata Resend Pro.
5. Envía pruebas reales: una invitación a tu propio buzón, una recuperación de contraseña y un cambio de correo. Revisa la consola de Resend (entregado, rebotado, spam), que SPF/DKIM/DMARC pasen y que los enlaces apunten al dominio de producción.

**Plantillas de correo.** Traduce y revisa en Supabase las plantillas de *Confirm signup*, *Invite user*, *Reset password*, *Change email* y *Reauthentication* (y *Magic link* solo si lo usas). Incluye el nombre Cuenta Clara, el dominio de producción y el canal institucional de contacto; no incluyas montos, nombres de donantes ni datos de la campaña en el correo. Verifica que la plantilla use el enlace de confirmación que Supabase genera (`{{ .ConfirmationURL }}`) y prueba cada flujo con un buzón real, incluida la carpeta de spam.

### 4.4 Flujos de identidad

**Invitación (solo por invitación en el piloto).** El panel de administración no puede llamar a la API de administración de Auth con la clave pública. Crea una Edge Function `invite-member` que:

1. lea el JWT del encabezado `Authorization` y lo valide con `auth.getUser()` (no confíes en `getSession()` del cliente);
2. compruebe con la sesión de quien llama —y por tanto con RLS— que es administrador de la organización o personal de plataforma, y valide el rol solicitado;
3. use la clave secreta solo en el servidor para llamar a `auth.admin.inviteUserByEmail(email, { redirectTo, data: { display_name } })`;
4. cree la membresía en `organization_members` para el usuario devuelto y registre la acción en `audit_log`;
5. responda con CORS limitado a `https://cuentaclara.trazagrowth.com`, gestione `OPTIONS`, límite de intentos y errores sin filtrar detalles internos.

```ts
// supabase/functions/invite-member/index.ts · esquema, no copiar sin revisar y probar
import { createClient } from 'npm:@supabase/supabase-js@2';
const URL = Deno.env.get('SUPABASE_URL')!;
const PUB = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}').default
  ?? Deno.env.get('SUPABASE_ANON_KEY')!;
const SECRET = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default
  ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const caller = createClient(URL, PUB, { global: { headers: { Authorization: 'Bearer ' + token } } });
  const { data: { user } } = await caller.auth.getUser(token);
  if (!user) return json({ error: 'AUTH_REQUIRED' }, 401);
  const { organizationId, email, role, displayName } = await req.json();
  const { data: membership } = await caller.from('organization_members')
    .select('role, active').eq('organization_id', organizationId).eq('user_id', user.id).maybeSingle();
  if (!membership?.active || membership.role !== 'admin') return json({ error: 'FORBIDDEN' }, 403);
  if (!['admin', 'moderator', 'editor'].includes(role)) return json({ error: 'INVALID_ROLE' }, 400);
  const admin = createClient(URL, SECRET, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: 'https://cuentaclara.trazagrowth.com/auth-callback.html',
    data: { display_name: displayName },
  });
  if (error || !data.user) return json({ error: 'INVITE_FAILED' }, 400);
  // Inserta la membresía y una entrada de auditoría (sin devolver datos internos).
  // ...
  return json({ ok: true, userId: data.user.id });
});
```

**Recuperación de contraseña.** En la pantalla de acceso, un enlace «¿Olvidaste tu contraseña?» llama a `supabase.auth.resetPasswordForEmail(email, { redirectTo: 'https://cuentaclara.trazagrowth.com/auth-callback.html' })`. Supabase no revela si el correo existe. El enlace llega con un código de un solo uso y caducidad corta; la página de callback lo canjea, muestra el formulario de nueva contraseña y llama a `supabase.auth.updateUser({ password })`. Después conviene cerrar las demás sesiones (`signOut({ scope: 'global' })`) y avisar por correo del cambio. Si la persona abre el enlace en otro navegador o dispositivo, el canje puede fallar porque el verificador PKCE vive en el navegador donde se inició el flujo: pídele que reinicie el proceso en el mismo navegador.

**PKCE en el cliente.** Crea un único cliente de Supabase con `flowType: 'pkce'` y `detectSessionInUrl: false`; la página `/auth-callback.html` canjea el código explícitamente. Así controlas el flujo y evitas condiciones de carrera entre páginas.

```js
// assets/js/supabase.js (producción) · dependencia fijada y vendorizada, no CDN sin fijar
import { createClient } from '@supabase/supabase-js';
export const supabase = createClient(CONFIG.supabaseUrl, CONFIG.supabasePublishableKey, {
  auth: { flowType: 'pkce', detectSessionInUrl: false, persistSession: true, autoRefreshToken: true }
});

// auth-callback.html: canjear el código una sola vez y redirigir a una ruta interna permitida
const code = new URLSearchParams(location.search).get('code');
const { error } = code ? await supabase.auth.exchangeCodeForSession(code) : { error: new Error('Falta el código') };
const next = error ? '/acceso.html?error=enlace' : '/restablecer.html'; // o /aceptar-invitacion.html según el flujo
location.replace(next);
```

La librería `@supabase/supabase-js` debe fijarse a una versión y servirse desde el propio dominio (vendorizada) o desde un CDN con Subresource Integrity; si usas un CDN, añade su origen a `script-src` y `connect-src` en la CSP. No uses `service_role` ni la clave secreta en ninguna página.

**MFA opcional pero recomendado.** Activa TOTP para administración y moderación desde el perfil. Para exigir segundo factor en las RPC de moderación, añade al inicio de `rpc_verify_movement` y `rpc_reject_movement`:

```sql
if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
  raise exception 'MFA_REQUIRED' using errcode = '42501';
end if;
```

En la base, `aal2` solo aparece tras completar el desafío TOTP. Prueba el flujo completo y define qué hacer si alguien pierde el dispositivo (procedimiento de recuperación con verificación de identidad, no un simple correo).

### 4.5 Checklist de pruebas de Auth antes de seguir

- [ ] Invitación a un correo nuevo: llega, el enlace funciona una sola vez, la cuenta queda creada y la membresía aparece con el rol correcto.
- [ ] Invitación con rol no válido, persona no administradora o sin sesión: la Edge Function responde 4xx y no crea nada.
- [ ] Recuperación: el enlace caduca, el formulario cambia la contraseña y las sesiones anteriores se invalidan.
- [ ] `redirectTo` no permitido: Supabase no redirige a dominios externos.
- [ ] Con la clave publicable, una persona de otra organización no ve borradores, pendientes, evidencias ni auditoría (se prueba de nuevo en la Fase 3).
- [ ] Personal de plataforma con MFA: la RPC de moderación rechaza `aal1`.
- [ ] Registro público desactivado; no hay cuentas anónimas.

---

## 5. Fase 3: PostgreSQL, RLS y reglas en servidor

**Objetivo:** que la base de datos —y no el navegador— decida quién puede ver, crear, editar, verificar o retirar cada registro. Las funciones `can*` de `assets/js/auth.js` y las validaciones de `assets/js/store.js` pasan a ser pistas de interfaz; la autoridad es RLS + RPC + constraints.

### 5.1 Decisiones de modelo

**Unificación de movimientos.** El roadmap habla de `money_donations`, `in_kind_donations` y `deliveries`. Esta base las unifica en `movements` (con `kind`) + `movement_items`, porque las cuatro comparten ciclo de revisión, evidencia, auditoría e idempotencia. Si prefieres tablas separadas, tendrás que duplicar RPC y políticas por tipo; la unificación reduce el riesgo de que una regla quede distinta en una tabla. El mapeo con las colecciones actuales es directo:

| En la app (v0.3) | En la base |
| --- | --- |
| `organizations` / `organization` | `organizations` |
| `users` + `auth.js` | `auth.users` + `profiles` + `organization_members` (o `platform_staff`) |
| `campaigns` (incluido `whatsapp`) | `campaigns` + tabla `campaign_whatsapp` |
| `moneyDonations` | `movements` con `kind = 'money_donation'` |
| `inKindDonations` | `movements` con `kind = 'in_kind_donation'` + `movement_items` |
| `moneyDeliveries` | `movements` con `kind = 'money_delivery'` |
| `inKindDeliveries` | `movements` con `kind = 'in_kind_delivery'` + `movement_items` |
| `evidence` (objeto) | `evidence_ref`/`evidence_summary` en el movimiento + filas de `evidence` para archivos |
| `audit[]` | `audit_log` (append-only) |
| `id` local (`dm-…`, `de-…`) | `uuid` generado por el servidor; el id local se mapea al sincronizar |
| `localStorage` | PostgreSQL + vistas derivadas |

Si el equipo prefiere los nombres del roadmap (`money_donations`, `in_kind_donations`, `deliveries`), pueden crearse vistas de compatibilidad con `security_invoker = true` sobre `movements`; no dupliques datos en tablas separadas. El inventario y los totales son vistas derivadas, no tablas que alguien pueda editar.

**Roles.** `organization_members` guarda rol por organización (`admin`, `moderator`, `editor`) y permite pertenecer a varias. Los roles globales viven aparte en `platform_staff` (`platform_admin`, `platform_moderator`), no como una membresía con `organization_id` nulo. Así un moderador global es una concesión explícita, auditable y con MFA, no un efecto colateral de no tener organización. En la práctica: la administración de cada organización gestiona su equipo y sus campañas; plataforma crea organizaciones, invita a la primera persona administradora y puede moderar o reactivar campañas finalizadas. El personal de plataforma **no** crea movimientos ni edita contenido por defecto. El dueño del piloto puede tener los dos sombreros (plataforma + administración de la organización piloto), pero seguirá sin poder verificar sus propios registros.

**Por qué `inventory` es una vista y no una tabla.** Los totales, el saldo y el stock se derivan de movimientos verificados; almacenarlos abre la puerta a que se desincronicen. `inventory` y `campaign_totals` son vistas con `security_invoker = true`, de modo que aplican las RLS de las tablas base. Las comprobaciones de stock y saldo sí se hacen en la RPC, con la fila de la campaña bloqueada, para que dos verificaciones simultáneas no puedan sobregirar. Un saldo negativo puede ocurrir si se retira la verificación de un ingreso ya gastado: es una señal para revisar, no un error que haya que ocultar; la interfaz debe mostrarlo y bloquear nuevas entregas.

### 5.2 Esquema base

El bloque siguiente es el núcleo del esquema. Los nombres de tablas y columnas están en inglés para seguir la convención de PostgREST y separar claramente la base del modelo de la interfaz; el mapeo se hace en un único módulo adaptador. **No es una migración lista para producción:** divídelo en migraciones versionadas, pruébalo en staging y añade las piezas que se indican después de cada bloque.

```sql
-- ============================================================
-- Cuenta Clara · núcleo de esquema para Supabase (PostgreSQL 15+)
-- Extracto ilustrativo y coherente. No es una migración lista para producción:
-- pruébalo en staging, divídelo en migraciones y añade las pruebas de la Fase 3.8.
-- ============================================================

create schema if not exists private;
revoke all on schema private from public;

create type public.member_role as enum ('admin', 'moderator', 'editor');
create type public.staff_role as enum ('platform_admin', 'platform_moderator');
create type public.campaign_status as enum ('borrador', 'activa', 'pausada', 'finalizada');
create type public.movement_kind as enum ('money_donation', 'in_kind_donation', 'money_delivery', 'in_kind_delivery');
create type public.review_status as enum ('pendiente', 'verificado', 'rechazado');

-- ---------- Identidad y organizaciones ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 120),
  initials text not null check (char_length(initials) between 2 and 3),
  org_type text, base_province text, description text,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Una persona puede tener un rol distinto en cada organización.
create table public.organization_members (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index organization_members_user_idx on public.organization_members (user_id) where active;

-- Roles globales de plataforma. Solo se gestionan desde SQL/servidor, nunca desde el cliente.
create table public.platform_staff (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  staff_role public.staff_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Campañas ----------
create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  title text not null check (char_length(title) between 3 and 140),
  province text not null, zone text not null, category text not null,
  theme text not null default 'agua' check (theme in ('agua', 'hoja', 'hogar', 'salud')),
  summary text not null, story text[] not null default '{}',
  goal_usd numeric(12,2) not null check (goal_usd > 0 and goal_usd = round(goal_usd, 2)),
  start_date date not null,
  status public.campaign_status not null default 'borrador',
  priorities text[] not null default '{}',
  collection_centers jsonb not null default '[]'::jsonb check (jsonb_typeof(collection_centers) = 'array'),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create index campaigns_org_idx on public.campaigns (organization_id);

-- ---------- Movimientos: donaciones y entregas en una sola tabla ----------
-- moneyDonations -> kind = money_donation | inKindDonations -> in_kind_donation
-- moneyDeliveries -> money_delivery | inKindDeliveries -> in_kind_delivery
create table public.movements (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete restrict,
  kind public.movement_kind not null,
  review_status public.review_status not null default 'pendiente',
  amount numeric(12,2),
  donor_name text, anonymous boolean not null default false, message text, origin text, method text,
  title text, description text, destination text,
  evidence_ref text, evidence_summary text,
  occurred_on date not null,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz,
  rejected_by uuid references public.profiles (id) on delete set null,
  rejected_at timestamptz,
  rejection_reason text,
  version integer not null default 1 check (version > 0),
  client_mutation_id uuid not null,
  constraint movements_client_mutation_unique unique (created_by, client_mutation_id),
  constraint movements_amount_shape check (
    (kind in ('money_donation', 'money_delivery') and amount is not null and amount > 0 and amount = round(amount, 2))
    or (kind in ('in_kind_donation', 'in_kind_delivery') and amount is null)
  ),
  constraint movements_donor_shape check (
    case
      when kind in ('money_donation', 'in_kind_donation') then
        (anonymous and donor_name is null and message is null and origin is null)
        or (not anonymous and donor_name is not null and char_length(donor_name) between 2 and 80
            and (kind = 'in_kind_donation' or origin is null))
      else donor_name is null and not anonymous and message is null and origin is null
    end
  ),
  constraint movements_method_shape check (
    kind <> 'money_donation' or method in ('Transferencia', 'Tarjeta', 'Efectivo', 'Otro')
  ),
  constraint movements_delivery_shape check (
    case when kind in ('money_delivery', 'in_kind_delivery') then
      title is not null and char_length(title) between 3 and 120
      and destination is not null and char_length(destination) between 2 and 140
      and (kind <> 'money_delivery' or (description is not null and char_length(description) between 5 and 800))
    else true end
  ),
  constraint movements_text_limits check (
    (message is null or char_length(message) <= 240)
    and (evidence_ref is null or char_length(evidence_ref) <= 60)
    and (evidence_summary is null or char_length(evidence_summary) between 5 and 500)
    and (rejection_reason is null or char_length(rejection_reason) between 5 and 300)
  ),
  constraint movements_rejected_reason check (
    review_status <> 'rechazado' or rejection_reason is not null
  )
);
create index movements_campaign_status_idx on public.movements (campaign_id, review_status);
create index movements_public_idx on public.movements (campaign_id, occurred_on desc) where review_status = 'verificado';

-- Insumos solo para movimientos en especie; el stock se deriva de aquí.
create table public.movement_items (
  id uuid primary key default gen_random_uuid(),
  movement_id uuid not null references public.movements (id) on delete cascade,
  item_name text not null check (char_length(item_name) between 2 and 80),
  unit text not null check (unit in ('unidades', 'botellas', 'kits', 'kg', 'litros', 'paquetes', 'sobres', 'raciones', 'cajas')),
  qty numeric(12,2) not null check (qty > 0 and qty = round(qty, 2))
);
create index movement_items_movement_idx on public.movement_items (movement_id);
create unique index movement_items_unique_idx on public.movement_items (movement_id, lower(item_name), unit);

-- ---------- Evidencias, auditoría e idempotencia ----------
create table public.evidence (
  id uuid primary key default gen_random_uuid(),
  movement_id uuid not null references public.movements (id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  summary text, scan_status text not null default 'pendiente' check (scan_status in ('pendiente', 'limpio', 'infectado', 'error')),
  scan_checked_at timestamptz,
  redaction_confirmed_by uuid references public.profiles (id) on delete set null,
  redaction_confirmed_at timestamptz,
  uploaded_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint evidence_path_shape check (
    storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}[.](pdf|jpg|jpeg|png|webp)$'
  )
);

-- audit_log es append-only. campaign_id NO lleva FK: la auditoría sobrevive al borrado de la campaña.
create table public.audit_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations (id) on delete restrict,
  campaign_id uuid,
  actor_id uuid references public.profiles (id) on delete set null,
  actor_role text not null,
  action text not null,
  entity_type text not null check (entity_type in ('movement', 'campaign', 'organization', 'membership', 'evidence')),
  entity_id uuid not null,
  detail text check (detail is null or char_length(detail) <= 500),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_org_time_idx on public.audit_log (organization_id, created_at desc);
create index audit_log_entity_idx on public.audit_log (entity_type, entity_id);

-- Recibos de mutaciones para que los reintentos del outbox sean idempotentes.
create table public.mutation_receipts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  client_mutation_id uuid not null,
  operation text not null,
  entity_id uuid,
  result jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, client_mutation_id)
);
```

Piezas que completan este bloque y que conviene tener en la primera migración: un trigger `after insert on auth.users` que cree el perfil con el nombre visible; un trigger `after insert or update or delete on campaigns` que llame a `private.write_audit` para registrar altas, cambios de estado y borrados; y la tabla `campaign_whatsapp` (`campaign_id` PK, `number`, `contact_name`, `message`), con lectura pública solo cuando la campaña está `activa`, lectura para el equipo y escritura reservada a administración o moderación del ámbito (nunca a editor/a). El canal de WhatsApp nunca se guarda en `campaigns` con permisos de lectura pública, porque una campaña pausada no debe seguir exponiendo el número. Añade también un trigger de `updated_at` en `profiles` y `organizations`.

### 5.3 Funciones auxiliares, integridad y auditoría

Los helpers `has_org_role`, `is_platform_*` son `security definer` para que las políticas puedan consultar membresías sin recursionar sobre RLS. Las funciones de stock y saldo solo suman movimientos `verificado`. `audit_log` no tiene FK hacia `campaigns`: así el borrado de una campaña no intenta un `UPDATE` sobre una tabla append-only; la auditoría conserva el UUID histórico de la campaña. Los actores con historial no se borran: se desactivan sus membresías (borrar un perfil con auditoría fallará por el trigger de inmutabilidad).

```sql
-- ============================================================
-- Funciones auxiliares, stock/saldo derivados y triggers
-- ============================================================
create or replace function public.has_org_role(p_org uuid, p_roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = p_org and m.user_id = (select auth.uid())
      and m.active and m.role = any (p_roles)
  );
$$;

create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_staff s
                 where s.user_id = (select auth.uid()) and s.active and s.staff_role = 'platform_admin');
$$;

create or replace function public.is_platform_moderator() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_staff s
                 where s.user_id = (select auth.uid()) and s.active and s.staff_role = 'platform_moderator');
$$;

create or replace function public.is_platform_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_staff s
                 where s.user_id = (select auth.uid()) and s.active);
$$;

create or replace function private.normalize_label(p_value text) returns text
language sql immutable set search_path = '' as $$
  select pg_catalog.regexp_replace(pg_catalog.btrim(coalesce(p_value, '')), '\s+', ' ', 'g');
$$;

create or replace function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := pg_catalog.now(); return new; end;
$$;

-- Stock y saldo: SIEMPRE derivados de movimientos verificados (nunca una columna editable).
create or replace function private.available_qty(p_campaign uuid, p_item text, p_unit text) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(case when m.kind = 'in_kind_donation' then i.qty
                           when m.kind = 'in_kind_delivery' then -i.qty else 0 end), 0)
  from public.movements m join public.movement_items i on i.movement_id = m.id
  where m.campaign_id = p_campaign and m.review_status = 'verificado'
    and i.unit = p_unit and lower(i.item_name) = lower(btrim(p_item));
$$;

create or replace function private.money_balance(p_campaign uuid) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(case when m.kind = 'money_donation' then m.amount
                           when m.kind = 'money_delivery' then -m.amount else 0 end), 0)
  from public.movements m
  where m.campaign_id = p_campaign and m.review_status = 'verificado';
$$;

-- Único punto de escritura de auditoría; el rol se resuelve en el servidor.
create or replace function private.write_audit(
  p_org uuid, p_campaign uuid, p_actor uuid, p_action text,
  p_entity_type text, p_entity_id uuid, p_detail text default null, p_metadata jsonb default '{}'::jsonb
) returns void language sql security definer set search_path = '' as $$
  insert into public.audit_log (organization_id, campaign_id, actor_id, actor_role, action, entity_type, entity_id, detail, metadata)
  values (
    p_org, p_campaign, p_actor,
    coalesce(
      (select m.role::text from public.organization_members m
        where m.user_id = p_actor and m.organization_id = p_org and m.active limit 1),
      (select s.staff_role::text from public.platform_staff s where s.user_id = p_actor and s.active limit 1),
      case when p_actor is null then 'system' else 'authenticated' end
    ),
    p_action, p_entity_type, p_entity_id, p_detail, coalesce(p_metadata, '{}'::jsonb)
  );
$$;

-- La organización de una campaña no cambia; con movimientos no se vuelve a borrador;
-- solo personal de plataforma reactiva una campaña finalizada.
create or replace function private.guard_campaign_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.organization_id <> old.organization_id then
    raise exception 'CAMPAIGN_ORG_IMMUTABLE' using errcode = '22023';
  end if;
  if new.status = 'borrador' and old.status <> 'borrador'
     and exists (select 1 from public.movements m where m.campaign_id = old.id) then
    raise exception 'CAMPAIGN_HAS_MOVEMENTS' using errcode = '55000';
  end if;
  if old.status = 'finalizada' and new.status <> 'finalizada' and not public.is_platform_admin() then
    raise exception 'CAMPAIGN_FINALIZED' using errcode = '55000';
  end if;
  new.updated_by := coalesce((select auth.uid()), new.updated_by);
  return new;
end;
$$;

-- audit_log no admite UPDATE, DELETE ni TRUNCATE, ni siquiera desde service_role.
create or replace function private.forbid_audit_mutation() returns trigger
language plpgsql set search_path = '' as $$
begin raise exception 'AUDIT_LOG_APPEND_ONLY' using errcode = '42501'; end;
$$;

-- Debe quedar al menos una persona administradora activa por organización.
create or replace function private.guard_last_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_remaining integer;
begin
  if (tg_op = 'DELETE' and old.role = 'admin' and old.active)
     or (tg_op = 'UPDATE' and old.role = 'admin' and old.active and (new.role <> 'admin' or not new.active)) then
    select count(*) into v_remaining from public.organization_members m
    where m.organization_id = old.organization_id and m.role = 'admin' and m.active and m.user_id <> old.user_id;
    if v_remaining = 0 then raise exception 'LAST_ORG_ADMIN' using errcode = '55000'; end if;
  end if;
  return coalesce(new, old);
end;
$$;

-- Triggers de actualización y de integridad
create trigger organization_members_touch before update on public.organization_members
  for each row execute function private.set_updated_at();
create trigger campaigns_guard before update on public.campaigns
  for each row execute function private.guard_campaign_update();
create trigger campaigns_touch before update on public.campaigns
  for each row execute function private.set_updated_at();
create trigger audit_log_append_only before update or delete on public.audit_log
  for each row execute function private.forbid_audit_mutation();
create trigger audit_log_no_truncate before truncate on public.audit_log
  for each statement execute function private.forbid_audit_mutation();
create trigger organization_members_guard_last_admin before update or delete on public.organization_members
  for each row execute function private.guard_last_admin();

revoke all on function public.has_org_role(uuid, public.member_role[]) from public;
revoke all on function public.is_platform_admin() from public;
revoke all on function public.is_platform_moderator() from public;
revoke all on function public.is_platform_staff() from public;
grant execute on function public.has_org_role(uuid, public.member_role[]) to authenticated;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_platform_moderator() to authenticated;
grant execute on function public.is_platform_staff() to authenticated;
```

### 5.4 RLS por membresía y privilegios

Todas las tablas tienen RLS habilitada. Las políticas de lectura pública son deliberadamente estrechas: la organización solo es pública si tiene una campaña no borrador; la campaña solo si no es borrador; el movimiento solo si está verificado; los insumos heredan la visibilidad del movimiento; la evidencia y la auditoría nunca son públicas. Las escrituras de `movements`, `movement_items`, `evidence`, `audit_log` y `mutation_receipts` no tienen políticas ni permisos para clientes: solo entran por RPC `security definer` o triggers. Los privilegios por defecto de Supabase son amplios: revócalos y concede solo lo necesario, como se muestra al final del bloque.

```sql
-- ============================================================
-- RLS por membresía y vistas derivadas
-- ============================================================
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.platform_staff enable row level security;
alter table public.campaigns enable row level security;
alter table public.movements enable row level security;
alter table public.movement_items enable row level security;
alter table public.evidence enable row level security;
alter table public.audit_log enable row level security;
alter table public.mutation_receipts enable row level security;

-- Perfiles: nombres visibles para el equipo; cada persona edita solo el suyo.
create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Organizaciones: públicas si tienen al menos una campaña no borrador.
create policy organizations_select_public on public.organizations for select to anon, authenticated
  using (exists (select 1 from public.campaigns c where c.organization_id = organizations.id and c.status <> 'borrador'));
create policy organizations_select_scope on public.organizations for select to authenticated
  using (public.is_platform_staff() or public.has_org_role(id, array['admin','moderator','editor']::public.member_role[]));
create policy organizations_update_admins on public.organizations for update to authenticated
  using (public.is_platform_admin() or public.has_org_role(id, array['admin']::public.member_role[]))
  with check (public.is_platform_admin() or public.has_org_role(id, array['admin']::public.member_role[]));

-- Membresías: cada persona ve su equipo; solo administración cambia roles (sin INSERT directo).
create policy members_select_scope on public.organization_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_platform_staff()
         or public.has_org_role(organization_id, array['admin','moderator','editor']::public.member_role[]));
create policy members_update_admins on public.organization_members for update to authenticated
  using (public.is_platform_admin() or public.has_org_role(organization_id, array['admin']::public.member_role[]))
  with check (public.is_platform_admin() or public.has_org_role(organization_id, array['admin']::public.member_role[]));
create policy members_delete_admins on public.organization_members for delete to authenticated
  using (public.is_platform_admin() or public.has_org_role(organization_id, array['admin']::public.member_role[]));
create policy platform_staff_select on public.platform_staff for select to authenticated
  using (user_id = (select auth.uid()) or public.is_platform_admin());

-- Campañas: lectura pública de no borradores; el equipo ve y edita su ámbito.
create policy campaigns_select_public on public.campaigns for select to anon, authenticated using (status <> 'borrador');
create policy campaigns_select_scope on public.campaigns for select to authenticated
  using (public.is_platform_staff()
         or public.has_org_role(organization_id, array['admin','moderator','editor']::public.member_role[]));
create policy campaigns_insert_scope on public.campaigns for insert to authenticated
  with check (created_by = (select auth.uid()) and status in ('borrador','activa')
              and public.has_org_role(organization_id, array['admin','editor','moderator']::public.member_role[]));
create policy campaigns_update_scope on public.campaigns for update to authenticated
  using (public.is_platform_admin()
         or public.has_org_role(organization_id, array['admin','editor','moderator']::public.member_role[]))
  with check (public.is_platform_admin()
              or public.has_org_role(organization_id, array['admin','editor','moderator']::public.member_role[]));
create policy campaigns_delete_scope on public.campaigns for delete to authenticated
  using (public.is_platform_admin()
         or public.has_org_role(organization_id, array['admin','editor','moderator']::public.member_role[]));

-- Movimientos: lectura pública solo de verificados en campañas visibles; escritura solo por RPC.
create policy movements_select_public on public.movements for select to anon, authenticated
  using (review_status = 'verificado'
         and exists (select 1 from public.campaigns c where c.id = campaign_id and c.status <> 'borrador'));
create policy movements_select_scope on public.movements for select to authenticated
  using (public.is_platform_staff()
         or exists (select 1 from public.campaigns c where c.id = campaign_id
                    and public.has_org_role(c.organization_id, array['admin','moderator','editor']::public.member_role[])));

-- Insumos y evidencias heredan la visibilidad del movimiento; la evidencia nunca es pública directa.
create policy movement_items_select on public.movement_items for select to anon, authenticated
  using (exists (select 1 from public.movements m where m.id = movement_id));
create policy evidence_select_scope on public.evidence for select to authenticated
  using (public.is_platform_staff()
         or exists (select 1 from public.movements m join public.campaigns c on c.id = m.campaign_id
                    where m.id = movement_id
                      and public.has_org_role(c.organization_id, array['admin','moderator','editor']::public.member_role[])));

-- Auditoría: lectura por ámbito; sin políticas de escritura (solo funciones y triggers).
create policy audit_log_select_scope on public.audit_log for select to authenticated
  using (public.is_platform_staff()
         or public.has_org_role(organization_id, array['admin','moderator','editor']::public.member_role[]));

-- Vistas derivadas: no almacenan totales. security_invoker hace que apliquen las RLS de las tablas base.
create view public.inventory with (security_invoker = true) as
select x.campaign_id, min(x.item_name) as item_name, x.unit,
  sum(case when x.kind = 'in_kind_donation' then x.qty else 0 end)::numeric(14,2) as received,
  sum(case when x.kind = 'in_kind_delivery' then x.qty else 0 end)::numeric(14,2) as delivered,
  (sum(case when x.kind = 'in_kind_donation' then x.qty else 0 end)
   - sum(case when x.kind = 'in_kind_delivery' then x.qty else 0 end))::numeric(14,2) as available
from (select m.campaign_id, m.kind, i.item_name, i.unit, i.qty
      from public.movements m join public.movement_items i on i.movement_id = m.id
      where m.review_status = 'verificado' and m.kind in ('in_kind_donation','in_kind_delivery')) x
group by x.campaign_id, lower(x.item_name), x.unit;

create view public.campaign_totals with (security_invoker = true) as
select c.id as campaign_id,
  coalesce(sum(m.amount) filter (where m.kind = 'money_donation' and m.review_status = 'verificado'), 0)::numeric(14,2) as raised,
  coalesce(sum(m.amount) filter (where m.kind = 'money_delivery' and m.review_status = 'verificado'), 0)::numeric(14,2) as delivered,
  (coalesce(sum(m.amount) filter (where m.kind = 'money_donation' and m.review_status = 'verificado'), 0)
   - coalesce(sum(m.amount) filter (where m.kind = 'money_delivery' and m.review_status = 'verificado'), 0))::numeric(14,2) as balance,
  count(*) filter (where m.review_status = 'pendiente') as pending_count,
  count(*) filter (where m.review_status = 'rechazado') as rejected_count
from public.campaigns c left join public.movements m on m.campaign_id = c.id
group by c.id;
-- ============================================================
-- Privilegios: Supabase concede amplios por defecto. Revoca y concede solo lo necesario.
-- (Ajusta si tu proyecto usa las claves nuevas publishable/secret; RLS sigue siendo la frontera).
-- ============================================================
revoke all on public.profiles, public.organizations, public.organization_members, public.platform_staff,
  public.campaigns, public.movements, public.movement_items, public.evidence, public.audit_log,
  public.mutation_receipts from anon, authenticated, service_role;

grant select (id, display_name) on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

grant select on public.organizations to authenticated;
grant select (id, slug, name, initials, org_type, base_province, description) on public.organizations to anon;
grant update (name, initials, org_type, base_province, description) on public.organizations to authenticated;

grant select on public.organization_members to authenticated;
grant update (role, active) on public.organization_members to authenticated;
grant delete on public.organization_members to authenticated;
grant select on public.platform_staff to authenticated;

grant select on public.campaigns to authenticated;
grant insert on public.campaigns to authenticated;
grant update (title, province, zone, category, theme, summary, story, goal_usd, start_date, status, priorities, collection_centers)
  on public.campaigns to authenticated;
grant delete on public.campaigns to authenticated;
grant select (id, organization_id, title, province, zone, category, theme, summary, story, goal_usd, start_date, status, priorities, collection_centers, created_at, updated_at)
  on public.campaigns to anon;

grant select on public.movements to authenticated;
grant select (id, campaign_id, kind, review_status, amount, donor_name, anonymous, message, origin, method, title, description, destination, evidence_ref, evidence_summary, occurred_on, created_at, verified_at)
  on public.movements to anon;
grant select on public.movement_items to anon, authenticated;
grant select on public.evidence to authenticated;
grant select on public.audit_log to authenticated;

grant select on public.inventory, public.campaign_totals to anon, authenticated;

-- service_role: solo tareas de servidor. No es una clave de cliente.
grant select on public.profiles, public.organizations, public.organization_members, public.platform_staff,
  public.campaigns, public.movements, public.movement_items, public.evidence, public.audit_log to service_role;
grant insert, update, delete on public.organization_members to service_role;
grant insert on public.audit_log to service_role;
grant update (scan_status, scan_checked_at) on public.evidence to service_role;
```

**Sobre los privilegios.** `anon` solo recibe columnas públicas; el portal debe pedir columnas explícitas, no `select=*` sobre tablas con columnas internas. `authenticated` recibe `SELECT` sobre las tablas con RLS y permisos de escritura por columna solo donde hay políticas (organizaciones, membresías, campañas). `service_role` se reserva para Edge Functions: invitaciones, URLs firmadas y escaneo; nunca es una clave de navegador. Si añades `campaign_whatsapp`, replica el patrón de `campaigns` con una condición extra de estado `activa` para la lectura pública.

### 5.5 RPC de escritura y reglas de negocio

| RPC | Quién | Reglas clave |
| --- | --- | --- |
| `rpc_create_movement(client_mutation_id, payload)` | `admin` o `editor` de la organización | Campaña `activa`; campos y unidades válidos; si es entrega, saldo/stock suficiente; anónimo borra nombre, mensaje y origen; auditoría y recibo de idempotencia |
| `rpc_edit_movement(id, base_version, client_mutation_id, payload)` | `admin` o `editor` de la organización | Solo `pendiente` o `rechazado`; nunca `verificado`; `version` coincide; no cambia de campaña; vuelve a `pendiente`, limpia verificación/rechazo; audita `edited` o `resubmitted`; guarda `updated_by` |
| `rpc_verify_movement(id, expected_version, client_mutation_id)` | `admin`/`moderator` de la organización o personal de plataforma | Estado `pendiente`; quien creó o editó por última vez no verifica; stock/saldo con bloqueo; versión; auditoría; recibo |
| `rpc_reject_movement(id, reason, expected_version, client_mutation_id)` | Igual que verificar | Motivo de 5 a 300 caracteres; quien creó no se automodera; `pendiente → rechazado` o `verificado → rechazado` (retiro); auditoría; recibo |
| `rpc_register_evidence(...)` / `rpc_sync_outbox(items)` | Quien crea el movimiento / outbox | Extensión, MIME, tamaño y SHA-256; ruta generada en servidor; lote máximo de 50; aislamiento por elemento |

El extracto siguiente muestra las RPC de moderación y el procesador del outbox. La creación y la edición siguen el mismo patrón (autorización, bloqueo de campaña, validación, auditoría, recibo); la creación se apoya en `unique (created_by, client_mutation_id)` más el recibo para que un reintento devuelva el movimiento existente sin duplicarlo. **Implementa `rpc_edit_movement` antes de aceptar `donation.update`/`delivery.update` sin conexión**: en el piloto, las ediciones y la moderación se hacen en línea.

```sql
-- ============================================================
-- RPC de moderación y sincronización del outbox (security definer)
-- Todas vuelven a comprobar la autorización: RLS no basta en escrituras complejas.
-- ============================================================

-- Verifica y publica un movimiento pendiente.
-- Reglas: rol admin/moderator del ámbito o personal de plataforma; quien creó o
-- editó por última vez no verifica; el estado debe ser pendiente; stock/saldo se
-- comprueban con la campaña bloqueada; versión esperada evita pisar ediciones.
create or replace function public.rpc_verify_movement(
  p_movement_id uuid,
  p_expected_version integer,
  p_client_mutation_id uuid
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_existing jsonb;
  v_m public.movements;
  v_org uuid;
  v_item record;
  v_result jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '28000'; end if;
  if p_client_mutation_id is null or p_expected_version is null then
    raise exception 'INVALID_PAYLOAD' using errcode = '22023';
  end if;

  -- Idempotencia: mismos reintentos del outbox no repiten la acción.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_client_mutation_id::text, 0));
  select r.result into v_existing from public.mutation_receipts r
  where r.user_id = v_uid and r.client_mutation_id = p_client_mutation_id;
  if found then return v_existing || jsonb_build_object('status', 'duplicate'); end if;

  select * into v_m from public.movements where id = p_movement_id;
  if not found then raise exception 'MOVEMENT_NOT_FOUND' using errcode = 'P0002'; end if;

  -- Orden de bloqueo único: campaña primero, movimiento después.
  perform 1 from public.campaigns c where c.id = v_m.campaign_id for update;
  select c.organization_id into v_org from public.campaigns c where c.id = v_m.campaign_id;
  select * into v_m from public.movements where id = p_movement_id for update;

  -- Recomendado: exige segundo factor a moderación y administración.
  -- if coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
  --   raise exception 'MFA_REQUIRED' using errcode = '42501';
  -- end if;

  if not (public.has_org_role(v_org, array['admin','moderator']::public.member_role[])
          or public.is_platform_moderator() or public.is_platform_admin()) then
    raise exception 'FORBIDDEN_MODERATION' using errcode = '42501';
  end if;

  -- Separación de funciones: ni quien creó ni quien editó por última vez verifican.
  if v_uid = v_m.created_by or v_uid = v_m.updated_by then
    raise exception 'SELF_VERIFICATION_FORBIDDEN' using errcode = '42501';
  end if;

  if v_m.review_status = 'verificado' then
    return jsonb_build_object('status', 'already_verified', 'movement_id', p_movement_id, 'review_status', 'verificado');
  end if;
  if v_m.review_status = 'rechazado' then
    raise exception 'MOVEMENT_NOT_PENDING' using errcode = '55000';
  end if;
  if v_m.version <> p_expected_version then
    raise exception 'VERSION_CONFLICT' using errcode = '55000';
  end if;

  -- Integridad con la campaña bloqueada: sin carreras entre dos verificaciones.
  if v_m.kind = 'in_kind_delivery' then
    for v_item in
      select i.item_name, i.unit, sum(i.qty) as qty from public.movement_items i
      where i.movement_id = p_movement_id group by i.item_name, i.unit
    loop
      if v_item.qty > private.available_qty(v_m.campaign_id, v_item.item_name, v_item.unit) then
        raise exception 'INSUFFICIENT_STOCK' using errcode = '55000', detail = v_item.item_name;
      end if;
    end loop;
  elsif v_m.kind = 'money_delivery' then
    if v_m.amount > private.money_balance(v_m.campaign_id) then
      raise exception 'INSUFFICIENT_BALANCE' using errcode = '55000';
    end if;
  end if;

  -- Recomendado cuando las evidencias estén operativas:
  -- if v_m.kind in ('money_delivery','in_kind_delivery') and not exists (
  --   select 1 from public.evidence e where e.movement_id = p_movement_id and e.scan_status = 'limpio'
  -- ) then raise exception 'EVIDENCE_REQUIRED' using errcode = '55000'; end if;

  update public.movements
  set review_status = 'verificado', verified_by = v_uid, verified_at = now(),
      rejected_by = null, rejected_at = null, rejection_reason = null,
      version = version + 1, updated_at = now()
  where id = p_movement_id;

  perform private.write_audit(v_org, v_m.campaign_id, v_uid, 'movement_verified', 'movement',
    p_movement_id, 'Evidencia revisada. Registro publicado.',
    jsonb_build_object('kind', v_m.kind, 'previous_status', v_m.review_status));

  v_result := jsonb_build_object('status', 'applied', 'movement_id', p_movement_id, 'review_status', 'verificado');
  insert into public.mutation_receipts (user_id, client_mutation_id, operation, entity_id, result)
  values (v_uid, p_client_mutation_id, 'verify_movement', p_movement_id, v_result);
  return v_result;
end;
$$;

-- Rechaza un pendiente o retira la verificación de un registro publicado.
create or replace function public.rpc_reject_movement(
  p_movement_id uuid, p_reason text, p_expected_version integer, p_client_mutation_id uuid
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_existing jsonb;
  v_reason text := private.normalize_label(p_reason);
  v_m public.movements;
  v_org uuid;
  v_action text;
  v_result jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '28000'; end if;
  if p_client_mutation_id is null or p_expected_version is null then
    raise exception 'INVALID_PAYLOAD' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_client_mutation_id::text, 0));
  select r.result into v_existing from public.mutation_receipts r
  where r.user_id = v_uid and r.client_mutation_id = p_client_mutation_id;
  if found then return v_existing || jsonb_build_object('status', 'duplicate'); end if;

  if v_reason is null or char_length(v_reason) not between 5 and 300 then
    raise exception 'REASON_REQUIRED' using errcode = '22023';
  end if;

  select * into v_m from public.movements where id = p_movement_id;
  if not found then raise exception 'MOVEMENT_NOT_FOUND' using errcode = 'P0002'; end if;
  perform 1 from public.campaigns c where c.id = v_m.campaign_id for update;
  select c.organization_id into v_org from public.campaigns c where c.id = v_m.campaign_id;
  select * into v_m from public.movements where id = p_movement_id for update;

  if not (public.has_org_role(v_org, array['admin','moderator']::public.member_role[])
          or public.is_platform_moderator() or public.is_platform_admin()) then
    raise exception 'FORBIDDEN_MODERATION' using errcode = '42501';
  end if;
  -- Quien creó no se automodera; un moderador sí puede retirar su propia verificación.
  if v_uid = v_m.created_by then
    raise exception 'SELF_MODERATION_FORBIDDEN' using errcode = '42501';
  end if;
  if v_m.review_status = 'rechazado' then
    raise exception 'ALREADY_REJECTED' using errcode = '55000';
  end if;
  if v_m.version <> p_expected_version then
    raise exception 'VERSION_CONFLICT' using errcode = '55000';
  end if;

  v_action := case when v_m.review_status = 'verificado'
                   then 'movement_verification_withdrawn' else 'movement_rejected' end;

  update public.movements
  set review_status = 'rechazado', verified_by = null, verified_at = null,
      rejected_by = v_uid, rejected_at = now(), rejection_reason = v_reason,
      version = version + 1, updated_at = now()
  where id = p_movement_id;

  perform private.write_audit(v_org, v_m.campaign_id, v_uid, v_action, 'movement', p_movement_id,
    v_reason, jsonb_build_object('kind', v_m.kind, 'previous_status', v_m.review_status));

  v_result := jsonb_build_object('status', 'applied', 'movement_id', p_movement_id,
    'review_status', 'rechazado', 'action', v_action);
  insert into public.mutation_receipts (user_id, client_mutation_id, operation, entity_id, result)
  values (v_uid, p_client_mutation_id, 'reject_movement', p_movement_id, v_result);
  return v_result;
end;
$$;

-- Procesa un lote del outbox local: [{ client_mutation_id, op, payload }].
-- Aísla errores por elemento (subtransacciones) y devuelve un resultado por cada uno.
-- Presupone public.rpc_create_movement(uuid, jsonb), que aplica las reglas de la tabla 5.5.
create or replace function public.rpc_sync_outbox(p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_item jsonb; v_result jsonb; v_results jsonb := '[]'::jsonb;
  v_op text; v_mutation text;
begin
  if (select auth.uid()) is null then raise exception 'AUTH_REQUIRED' using errcode = '28000'; end if;
  if jsonb_typeof(p_items) <> 'array' then raise exception 'INVALID_OUTBOX' using errcode = '22023'; end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'OUTBOX_TOO_LARGE' using errcode = '22023'; end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_op := v_item ->> 'op';
    v_mutation := v_item ->> 'client_mutation_id';
    begin
      if v_op = 'create_movement' then
        v_result := public.rpc_create_movement(v_mutation::uuid, v_item -> 'payload');
      -- Añade aquí 'edit_movement' cuando implementes rpc_edit_movement.
      else
        v_result := jsonb_build_object('status', 'rejected', 'code', 'UNSUPPORTED_OP',
          'message', 'Operación no soportada por el outbox.');
      end if;
    exception when others then
      v_result := jsonb_build_object('status', 'rejected', 'code', sqlstate, 'message', sqlerrm);
    end;
    v_results := v_results || jsonb_build_array(
      jsonb_build_object('client_mutation_id', v_mutation) || v_result
    );
  end loop;
  return v_results;
end;
$$;

revoke all on function public.rpc_verify_movement(uuid, integer, uuid) from public;
revoke all on function public.rpc_reject_movement(uuid, text, integer, uuid) from public;
revoke all on function public.rpc_sync_outbox(jsonb) from public;
grant execute on function public.rpc_verify_movement(uuid, integer, uuid) to authenticated;
grant execute on function public.rpc_reject_movement(uuid, text, integer, uuid) to authenticated;
grant execute on function public.rpc_sync_outbox(jsonb) to authenticated;
```

**Estado de edición y auto-verificación.** `updated_by` significa «última persona que editó el contenido», no «última persona que tocó el registro»: las acciones de moderación no lo pisan. En `rpc_verify_movement` se bloquea a quien creó **y** a quien editó por última vez; en `rpc_reject_movement` se bloquea a quien creó, pero se permite retirar la propia verificación. Esta es una regla más estricta que la v0.2 y es la recomendada para producción. Un registro `rechazado` no pasa directamente a verificado: primero se corrige y reenvía (vuelve a `pendiente`), como en la demo.

**Cómo adaptar `store.js` y `offline.js`.**

1. **Sustituye la persistencia.** `commitDemo`, `assertDemo` y el estado en `localStorage` se reemplazan por consultas a Supabase y llamadas a RPC. `data.js` puede conservarse para formateo, etiquetas y cálculos de presentación, pero los totales públicos deben venir de `campaign_totals`/`inventory` o recalcularse sobre datos ya filtrados por RLS; nunca envíes un total calculado en el cliente como si fuera una verdad de negocio.

2. **Reemplaza el alcance local.** `scopeStateForUser` ya no es una frontera: RLS filtra. Puedes mantener un filtro de interfaz por organización seleccionada, pero las consultas no deben depender de él para la seguridad. Las vistas del panel que iteran sobre `state.moneyDonations`, etc., pasan a consultar `movements` con `kind` y `status`, o vistas de compatibilidad.

3. **Mapea los identificadores.** Los registros locales usan ids como `dm-…`; la base usa UUID. En el adaptador, un `donation.create` recibe el UUID del servidor y actualiza el id local; las ediciones posteriores a un `create` aún no sincronizado deben **actualizar el payload del create en cola** en lugar de encolar un update, o esperar a que el create se confirme. Un `donation.update`/`delivery.update` encolado se envía a `rpc_edit_movement`; si no está implementada, el adaptador debe rechazarlo con un mensaje claro y pedir conexión.

4. **Convierte la operación en mutación idempotente.** `offline.js` genera `id: 'op-…'`; para el backend necesita un UUID que no cambie entre reintentos. Genera `client_mutation_id = crypto.randomUUID()` al encolar (o un UUID v4 con `crypto.getRandomValues` si el contexto no es seguro) y guárdalo en la operación. No lo regeneres en cada intento. El servidor devuelve `applied`, `duplicate` o `rejected`; `duplicate` es éxito y se elimina de la cola.

5. **Mapea el payload.** `campaignId → campaign_id`, `date → occurred_on`, `donor → donor_name`, `anonymous → anonymous`, `amount → amount`, `method → method`, `message → message`, `items[].name/qty/unit → items[].name/qty/unit`, `title → title`, `destination → destination`, `description → description`, y el tipo de colección a `kind`. `actorId` y `createdAt` del cliente son informativos: la identidad y las fechas de negocio se validan en el servidor.

6. **Maneja los errores.** Los códigos de error (`INSUFFICIENT_STOCK`, `INSUFFICIENT_BALANCE`, `CAMPAIGN_NOT_ACTIVE`, `VERSION_CONFLICT`, `SELF_VERIFICATION_FORBIDDEN`, `MOVEMENT_VERIFIED`, etc.) deben mostrarse en español y con una acción posible. Un error permanente de validación no debe reintentarse en bucle: saca el elemento de la cola activa a una bandeja de «requiere revisión» y conserva el motivo. `flushOutbox()` hoy se detiene en el primer error y reintenta en el siguiente evento de red; añade cuenta de intentos y una acción manual de descarte para los rechazos permanentes.

7. **Minimiza los datos en la cola.** El outbox vive en `localStorage` y puede contener nombres, montos y mensajes de donantes. En producción, no guardes archivos de evidencia en la cola; sanea el payload antes de encolarlo (no incluyas notas internas), limita la retención de elementos fallidos y borra la cola al cerrar sesión si no hay pendientes. Si necesitas más capacidad o blobs, migra a IndexedDB con una política de retención explícita. Al cambiar de origen (demo → dominio propio) la cola anterior no se migra.


### 5.6 Pruebas de aceptación del backend

El núcleo de este esquema se probó en un PostgreSQL local (PGlite) con **124 aserciones** sobre RLS, RPC, triggers, vistas y Storage; entre ellas:

- Un usuario `anon` o de otra organización no lee borradores, pendientes, membresías ajenas, auditoría ni evidencias; tampoco puede llamar a las RPC de escritura.
- Una campaña `borrador`, `pausada` o `finalizada` no admite movimientos nuevos; una `finalizada` solo la reactiva personal de plataforma, y una campaña con movimientos no vuelve a borrador.
- Quien crea un registro no puede verificarlo ni rechazarlo; quien editó por última vez tampoco puede verificarlo; un rechazado no se verifica sin corregirse y reenviarse.
- Dos entregas pendientes pueden crearse con el mismo saldo, pero solo la primera se verifica: la segunda falla por saldo insuficiente. Lo mismo ocurre con stock en especie y con líneas duplicadas del mismo insumo.
- Reintentar una creación con el mismo `client_mutation_id` devuelve `duplicate`; un lote de outbox con un elemento inválido no revierte los válidos; reintentar el lote no duplica lo ya aplicado.
- `audit_log` rechaza `UPDATE`, `DELETE` y `TRUNCATE`, incluso con `service_role`; el borrado de una campaña sin movimientos deja su evento de auditoría; el borrado de una campaña con movimientos falla por la FK.
- Retirar la verificación de un ingreso recalcula los totales y puede dejar saldo negativo; el sistema bloquea nuevas entregas de dinero hasta corregirlo.
- El bucket privado solo permite subir al uploader de la evidencia y leer al equipo de la organización; `anon` no obtiene el objeto; el cliente no puede marcarse el escaneo como `limpio` (solo `service_role`).

Estas pruebas son una verificación de diseño. Antes de producción, replica los casos como pruebas SQL/pgTAP o integración contra un proyecto de staging y añade: dos organizaciones simultáneas, usuarios desactivados, cambios de rol en caliente, intentos de IDOR con UUID de otra organización y concurrencia real con dos sesiones. Las migraciones deben vivir en `supabase/migrations/` y aplicarse con la CLI (`supabase migration new`, `supabase db reset` en local, `supabase db push` en staging/producción); no edites el esquema de producción a mano desde el editor SQL.

---

## 6. Fase 4: evidencias, bucket privado y enlaces firmados

**Objetivo:** que una factura, acta, recibo o fotografía que respalda un movimiento se pueda revisar sin exponer datos personales y sin que el archivo quede accesible para cualquiera. El bucket es **privado**, sin URL pública; el portal solo ve enlaces firmados de corta duración cuando el movimiento ya está verificado.

### 6.1 Convención, límites y redacción

| Aspecto | Regla propuesta |
| --- | --- |
| Bucket | `evidencias`, `public = false`; un solo bucket para todo el piloto |
| Ruta | `{organization_id}/{campaign_id}/{movement_id}/{evidence_id}.{ext}`; la construye el servidor a partir de UUID, nunca el nombre original del archivo |
| Tipos permitidos | `application/pdf`, `image/jpeg`, `image/png`, `image/webp`; sin SVG, HTML, ZIP, ejecutables, vídeo ni documentos de Office con macros |
| Tamaño | Máximo 10 MiB por archivo (el bucket y la tabla lo imponen); 1 a 5 archivos por movimiento en el piloto |
| Integridad | SHA-256 calculado en el cliente y registrado; el servidor debe verificar tamaño/MIME reales antes de marcar `limpio` |
| Nombre del archivo | No se guarda el nombre original ni metadatos EXIF; se re-codifica la imagen o se aplana el PDF cuando sea posible |
| Acceso | Panel: miembro de la organización con JWT + RLS de Storage; portal público: solo verificado y `scan_status = 'limpio'`, vía Edge Function que firma |

**Redacción antes de subir.** La responsabilidad principal es humana: recorta o tapa cédulas, pasaportes, cuentas bancarias, tarjetas, teléfonos, correos, direcciones, firmas, códigos QR, datos de salud y rostros de personas afectadas o menores. No subas el reverso de una transferencia si no es necesario; usa el resumen (`evidence_summary`) para explicar qué prueba el documento. Si una evidencia no se puede redactar sin perder su valor probatorio, no se publica: se conserva bajo acceso restringido o se describe. Define un protocolo de doble revisión (quien sube y quien modera) y un registro de la confirmación (`redaction_confirmed_by`). No prometas anonimización automática: el piloto no la tiene.

**Flujo de carga (en línea; la evidencia no se encola sin conexión en el piloto):**

1. La persona editora crea el movimiento (RPC) y obtiene su UUID, o usa uno pendiente existente que no esté verificado;
2. llama a `rpc_register_evidence(movement_id, evidence_id, ext, mime, size, sha256, summary)`: valida membresía, extensión ↔ MIME, tamaño, SHA-256 y que el movimiento no esté verificado; genera la ruta y crea la fila con `scan_status = 'pendiente'`;
3. sube el objeto con su JWT a esa ruta exacta: la política de `storage.objects` solo permite `INSERT` si existe una fila de `evidence` con esa ruta y `uploaded_by = auth.uid()`;
4. un worker o Edge Function verifica el objeto (tamaño, MIME real, hash), lo escanea y actualiza `scan_status` con `service_role`;
5. moderación revisa la evidencia redactada y verifica el movimiento. La RPC de verificación puede exigir que exista al menos una evidencia `limpio` (línea comentada en el extracto SQL de la Fase 3); actívala cuando el flujo esté completo;
6. el portal público pide a una Edge Function `public-evidence-url` las URLs firmadas de un movimiento verificado y público; la función comprueba el estado y firma con la clave de servicio (60–120 segundos). En el panel, las URLs firmadas se generan con la sesión de la persona y las políticas RLS de Storage. Las URLs no se guardan en caché, ni en logs, ni en el historial de auditoría.

```sql
-- Bucket privado y políticas de Storage (ejecutar como migración, no desde el cliente).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidencias', 'evidencias', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Subir: solo el uploader de la evidencia y a la ruta exacta registrada por la RPC.
create policy evidencias_insert_uploader on storage.objects for insert to authenticated
with check (bucket_id = 'evidencias' and exists (
  select 1 from public.evidence e
  where e.storage_path = storage.objects.name and e.uploaded_by = (select auth.uid())
));

-- Leer desde el panel: solo el equipo que ya puede ver la fila de evidence (RLS de evidence).
create policy evidencias_select_scope on storage.objects for select to authenticated
using (bucket_id = 'evidencias' and exists (
  select 1 from public.evidence e where e.storage_path = storage.objects.name
));
-- Sin políticas de UPDATE ni DELETE para clientes: la limpieza se hace desde servidor.
```

**Antivirus.** El bucket no escanea por sí solo. Opciones realistas: (a) **ClamAV** en un worker/contenedor propio que descarga el objeto con credenciales de servicio, lo analiza y actualiza `scan_status`; añade costo de cómputo y mantenimiento; (b) **VirusTotal** u otro servicio gestionado, con cuidado: no envíes evidencias con datos personales a la API pública; necesitas un plan/contrato que permita el tratamiento como encargado y revisar la transferencia internacional; (c) mientras no haya escaneo, no marques `limpio` a mano y limita la publicación de archivos a los casos revisados; el resumen textual sigue siendo útil. `scan_status = 'limpio'` debe significar que el archivo pasó el control, no que «se ve bien». Un PDF o una imagen pueden contener enlaces, JavaScript o metadatos: aplanar/re-codificar y servir con `Content-Disposition: attachment` o desde un visor controlado reduce el riesgo.

**R2 como alternativa o archivo.** Para el piloto, Supabase Storage (100 GB incluidos en Pro) es suficiente y simplifica las URLs firmadas. Si las evidencias crecen o quieres archivo a largo plazo, replica los objetos a un bucket R2 privado (egress gratuito, 10 GB gratis). Si R2 pasa a ser el almacenamiento primario, las URLs firmadas las genera un Worker; es más trabajo y no es necesario para empezar. Nunca hagas público el bucket de R2 ni el de Supabase para «simplificar».

---

## 7. Fase 5: tiempo real, reconexión y cola offline

**Objetivo:** que dos dispositivos vean los cambios sin recargar, sin convertir Realtime en una fuente de verdad ni en un bypass de RLS. Realtime es una notificación; la verdad se vuelve a consultar.

1. **Publica solo lo necesario:** añade `public.movements` y `public.campaigns` a la publicación `supabase_realtime` (por ejemplo, `alter publication supabase_realtime add table public.movements, public.campaigns;`). No publiques `evidence`, `audit_log`, `mutation_receipts` ni perfiles. Las políticas RLS se aplican a los eventos `INSERT`/`UPDATE`: cada persona recibe solo lo que puede leer. Los `DELETE` no se filtran por RLS; por eso el diseño evita borrar movimientos y usa cambios de estado.
2. **Un canal por organización en el panel:** `supabase.channel('org:' + organizationId)` con `postgres_changes` sobre `movements` y `campaigns`; el nombre del canal no autoriza nada, RLS sí. Para el portal público, suscribe con la clave publicable o mantén el sondeo de 60 s; con RLS, un visitante anónimo solo recibirá movimientos verificados. No envíes el JWT por el nombre del canal ni confíes en el payload del evento: vuelve a consultar los datos y los totales.
3. **Reconexión y respaldo:** maneja los estados `SUBSCRIBED`, `CHANNEL_ERROR`, `TIMED_OUT` y `CLOSED`. Si el canal no está suscrito o tras un error, activa un sondeo cada 30–60 s y reintenta con retroceso exponencial. Al reconectar, refresca la instantánea completa; no apliques solo los eventos perdidos. Pausa el sondeo cuando la pestaña está oculta y limpia el canal al cerrar sesión. Evita canales duplicados por pestaña: comparte la suscripción o usa `BroadcastChannel` para coordinar pestañas.
4. **Outbox y Realtime juntos:** la cola local sigue siendo la fuente de las escrituras pendientes. Al volver la red, `flushOutbox()` envía las operaciones en orden; Realtime notificará el cambio a los demás dispositivos cuando el servidor confirme. Tras un `applied`, actualiza el registro local con el UUID del servidor; si llega un evento del mismo movimiento antes de la confirmación, deduplica por `id`/`client_mutation_id`. Un `VERSION_CONFLICT` no se reintenta a ciegas: descarga la versión vigente, muestra el conflicto y pide a la persona que decida. En el piloto, **no se encolan verificaciones, rechazos, evidencias ni cambios de equipo**: esas acciones requieren conexión y revisión en pantalla.
5. **GitHub legado:** conserva el sondeo de issues solo como archivo de lectura o retíralo del panel de producción. No mezcles dos fuentes de verdad ni permitas que un issue modifique datos.

```js
// Esquema mínimo de suscripción en el panel
const channel = supabase.channel('org:' + organizationId)
  .on('postgres_changes', { event: '*', schema: 'public', table: 'movements' }, () => scheduleRefetch())
  .on('postgres_changes', { event: '*', schema: 'public', table: 'campaigns' }, () => scheduleRefetch())
  .subscribe((status) => {
    realtimeReady = status === 'SUBSCRIBED';
    if (!realtimeReady) startPolling(); else stopPolling();
  });
```

**Pruebas mínimas:** dos navegadores con cuentas distintas y la misma organización; crear un movimiento en uno y verlo aparecer en el otro; cortar la red, crear otro, recuperar la red y comprobar que se sincroniza una sola vez; simular un conflicto editando en ambos; verificar que un usuario de otra organización no recibe eventos; verificar que Realtime caído no impide operar gracias al sondeo.

---

## 8. Fase 6: respaldos, continuidad y monitoreo

**Lo que hay que saber y no es opcional:** Supabase Pro incluye backups diarios con retención de 7 días; los backups de base **no incluyen los objetos de Storage**, y al borrar un proyecto se eliminan también sus backups. El nivel Free no trae backups diarios automáticos. Por tanto, el respaldo de evidencias y el archivo fuera de Supabase son responsabilidad nuestra.

| Elemento | Estrategia propuesta | RPO / RTO objetivo (piloto) |
| --- | --- | --- |
| Base de datos | Backups diarios de Pro + export lógico periódico a R2 (por ejemplo, diario) | RPO ≤ 24 h; con PITR opcional, minutos |
| Evidencias | Copia diaria del bucket privado a R2 (S3 compatible) con versionado; nunca público | RPO ≤ 24 h |
| Auditoría | Incluida en el backup de base; exportación periódica a R2/WORM o almacenamiento inmutable para retención larga | RPO ≤ 24 h |
| Configuración y código | Repositorio Git, migraciones, documentación de secretos (sin secretos) y plantillas de correo | RPO inmediato |
| Recuperación | Simulacro trimestral en un proyecto de staging; documentar tiempos y pasos | RTO ≤ 1 día laborable |

**PITR opcional.** La recuperación a un punto en el tiempo se contrata como complemento: ~$0,137/hora (~$100/mes) por 7 días de retención; 14 días ~$200/mes y 28 días ~$400/mes. No está cubierta por el *Spend Cap*. Para un piloto con pocos movimientos, el backup diario más un export a R2 es razonable; si se manejan fondos o el volumen crece, PITR es la mejor inversión de continuidad después de Supabase Pro.

**Flujo de respaldo a R2 (esquema):**

1. Crea un bucket R2 privado (por ejemplo, `cuenta-clara-backups`) y un token de API con permisos solo sobre ese bucket. Guárdalo en los secretos de GitHub Actions o del programador de tareas.
2. Programa un flujo diario (GitHub Actions con `schedule` o un cron externo) que ejecute `supabase db dump` con un access token de Supabase de alcance mínimo, comprima y cifre el archivo (por ejemplo, con `age` o GPG) y lo suba a R2. No guardes el volcado en el repositorio ni en artefactos públicos.
3. Sincroniza el bucket `evidencias` a R2 con `rclone` o el cliente S3, usando credenciales de servicio de Supabase Storage y credenciales R2; conserva versiones y aplica una política de ciclo de vida acorde con la retención legal.
4. Configura alertas si el trabajo falla o si el tamaño del último respaldo cae bruscamente. Registra cada ejecución (fecha, duración, hash) sin datos personales.

**Simulacro de restauración (obligatorio antes del go-live y luego trimestral):**

1. Crea un proyecto Supabase de staging en la misma región; no restaures encima de producción.
2. Restaura el backup diario o el punto PITR en el proyecto de staging; si usas export lógico, impórtalo con la CLI.
3. Copia las evidencias desde R2 a un bucket privado de staging y comprueba que las rutas de `evidence` coinciden.
4. Ejecuta las pruebas de RLS y RPC de la Fase 3, compara conteos por tabla y totales de `campaign_totals`/`inventory`, y verifica que la auditoría sigue siendo legible y coherente.
5. Mide el tiempo total, anota los pasos que fallaron y corrige el runbook. Rota las credenciales usadas y destruye el staging si contenía datos reales.

**Monitoreo y alertas mínimas.** Supabase: salud del proyecto, disco, CPU, egress, conexiones y errores de backup; Cloudflare: fallos de despliegue, picos de tráfico/WAF y consumo de R2; Resend: rebotes, quejas y cuota; disponibilidad del sitio y de Supabase Auth (`/auth/v1/health`); errores de frontend con Sentry (sin datos personales; configura *scrubbing* y no envíes valores de formularios) y/o monitoreo de uptime con Better Stack o equivalente. Define un canal de alertas que alguien lea (correo institucional + WhatsApp interno del equipo técnico), umbrales y responsable. Revisa semanalmente: saldos negativos, stock negativo, intentos de auto-verificación rechazados, accesos fallidos repetidos, cambios de rol y consumo de correo. Las alertas de presupuesto de Cloudflare y Supabase deben avisar antes de fin de mes.

---

## 9. Fase 7: seguridad, cabeceras y revisión externa

**Objetivo:** reducir la superficie de ataque antes de recibir datos personales y someter el sistema a una revisión independiente. Esta fase se apoya en las anteriores; no es un sustituto de ellas.

### 9.1 Cabeceras de seguridad (CSP, HSTS y compañía)

GitHub Pages no permite configurar cabeceras de respuesta personalizadas. Por eso, para producción se recomienda Cloudflare Pages con un archivo `_headers` versionado, o bien GitHub Pages detrás del proxy naranja de Cloudflare con **Rules → Transform Rules → Modify response header**. En ambos casos se añaden, como mínimo:

| Cabecera | Valor inicial sugerido |
| --- | --- |
| `Strict-Transport-Security` | `max-age=86400` al empezar; luego `max-age=31536000` cuando HTTPS esté verificado en todos los subdominios. No uses `preload` al inicio |
| `Content-Security-Policy` | Ver plantilla; despliega primero en `Content-Security-Policy-Report-Only` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), payment=()` |
| `X-Frame-Options` / `frame-ancestors` | `DENY` / `'none'` |
| `Cross-Origin-Opener-Policy` | `same-origin` |

```text
# _headers de Cloudflare Pages · ajusta <PROJECT_REF> y los orígenes reales
/*
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Content-Security-Policy: default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://<PROJECT_REF>.supabase.co; connect-src 'self' https://<PROJECT_REF>.supabase.co wss://<PROJECT_REF>.supabase.co https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; worker-src 'self'; manifest-src 'self'; upgrade-insecure-requests

/sw.js
  Cache-Control: no-cache
```

La plantilla parte de lo que usa la v0.3: scripts externos propios (no hay handlers `onclick` en el HTML), estilos con algunos atributos `style`, Google Fonts y Turnstile. Si vendorizas `@supabase/supabase-js` y autoalojas las fuentes, puedes eliminar orígenes externos y acercarte a `script-src 'self'`. Si añades Sentry u otra herramienta, permite su dominio en `connect-src` y documenta el tratamiento de datos. **No uses `'unsafe-inline'` ni `'unsafe-eval'` en `script-src`.** Prueba la CSP en modo informe una semana, corrige lo que bloquee y luego aplícala. Verifica con `curl.exe -sSI https://cuentaclara.trazagrowth.com/ | Select-String 'content-security-policy|strict-transport-security'` y con un escáner de cabeceras. La CSP no arregla XSS: el escapado de todo dato dinámico sigue siendo obligatorio.

**HSTS solo cuando todo funcione por HTTPS.** Empieza con una duración corta; si activas `includeSubDomains`, asegúrate de que no haya subdominios solo HTTP (correo, staging, APIs).

### 9.2 Turnstile y límites de tasa

- **Turnstile** es gratuito (hasta 20 widgets, desafíos ilimitados, 10 hostnames por widget). Configura la *sitekey* en el frontend y el secreto en Supabase Auth (CAPTCHA). Actívalo en inicio de sesión, registro y recuperación. Añade `challenges.cloudflare.com` a `script-src` y `frame-src`. Prueba que un fallo de Turnstile no deje a la persona atrapada sin mensaje claro.
- **Límites de Auth:** Supabase aplica límites por IP y por proyecto (correo, tokens, inicio de sesión). Con SMTP propio, el envío queda en 30/hora por defecto; ajústalo a la cuota de Resend (100/día en Free) y vigila el consumo. No pongas un Worker delante de Supabase Auth salvo necesidad: perderías la IP real del cliente y complicarías los límites.
- **Límites propios:** si expones Edge Functions o Workers (invitaciones, URLs de evidencias), limita por usuario y por IP, valida el JWT cuando corresponda y usa Turnstile en formularios públicos. Un endpoint que firma URLs de evidencias debe comprobar la visibilidad del movimiento en cada llamada y no aceptar rutas arbitrarias.
- **Abuso de cuentas:** registro público desactivado; invitaciones con caducidad y un solo uso; revisa periódicamente miembros inactivos y sesiones; bloquea cuentas desactivadas en `organization_members` (las RPC comprueban `active`).

### 9.3 Secretos, dependencias y revisión del código

- Antes de cada despliegue, busca secretos en el artefacto: `sb_secret_`, `service_role`, `re_` (claves de Resend), tokens de Cloudflare. Debe haber cero coincidencias en el frontend. Activa el escaneo de secretos de GitHub y la protección contra *push* si tu plan lo permite.
- Fija versiones de dependencias y vendoriza `@supabase/supabase-js` y jsPDF; revisa avisos de seguridad. La v0.3 ya carga jsPDF desde `assets/vendor/`. No añadas analítica ni píxeles de terceros sin pasar por privacidad.
- Revisa que las plantillas de correo no reflejen datos del usuario sin escapar; que los motivos de moderación no se publiquen; que los rendimientos de evidencias solo generen URLs firmadas para movimientos verificados y `limpio`.

### 9.4 Revisión de seguridad externa

Contrata una revisión independiente **antes de recibir datos personales reales**. Pide alcance escrito y referencia **OWASP ASVS** (nivel 2 como base) y, si el presupuesto lo permite, prueba de penetración. Alcance mínimo:

| Área | Qué debe probar |
| --- | --- |
| Autenticación y sesiones | Invitaciones, recuperación, PKCE, fijación de sesión, MFA/AAL2, cierre de sesión, cuentas desactivadas, fuerza bruta y Turnstile |
| Autorización multiorganización | RLS con dos organizaciones, usuarios con varios roles, acceso directo a Supabase con la clave publicable, IDOR por UUID, `service_role` fuera del cliente |
| Lógica de negocio | Stock/saldo con concurrencia, auto-verificación, edición de verificados, estados de campaña, versión optimista, idempotencia del outbox |
| Archivos | Subida, MIME/tamaño, bucket privado, URLs firmadas, IDOR de objetos, XSS en PDF/imágenes, escaneo, retención |
| Frontend y cabeceras | XSS en todos los renders, CSP, HSTS, dependencias, service worker y caché, manipulación de la cola offline |
| Auditoría y continuidad | Integridad append-only, restauración de backup, accesos de administración, registro de incidentes |

**Criterio de salida:** cero hallazgos críticos o altos abiertos; los medios aceptados por escrito con responsable, mitigación y fecha; retest de los corregidos. Guarda el informe y la carta de cierre. Los rangos referenciales de costo están en la sección 1.4; pide propuestas con alcance y horas.

### 9.5 Gestión de incidentes

Define un runbook corto con: (1) quién recibe y clasifica el aviso (seguridad, privacidad, responsable del proyecto); (2) contención: revocar claves y sesiones, desactivar cuentas, pausar campañas, retirar enlaces firmados, aislar el bucket; (3) preservación de evidencia y registro de horas; (4) evaluación con abogacía de si hay que notificar a la autoridad de protección de datos y a las personas afectadas, y en qué plazo; (5) comunicación pública aprobada; (6) corrección, retest y postmortem sin culpabilizar; (7) seguimiento de acciones. Los incidentes de seguridad no se discuten en issues públicos; usa el canal institucional y el reporte privado de GitHub para vulnerabilidades.

**Checklist de salida de la Fase 7**

- [ ] CSP en modo informe revisada y luego aplicada; HSTS y resto de cabeceras verificadas con `curl` y escáner.
- [ ] Turnstile activo; límites de Auth y de Edge Functions revisados; alertas de correo configuradas.
- [ ] Cero secretos en el frontend y en el repositorio; claves con permisos mínimos y plan de rotación.
- [ ] Revisión externa contratada, hallazgos críticos/altos cerrados y retest realizado.
- [ ] Runbook de incidentes y contactos actualizados; MFA obligatorio para administración y moderación.

---

## 10. Fase 8: privacidad, LOPDP y gobernanza

**Objetivo:** operar con datos personales de donantes y organizaciones con base legal, información clara, retención definida y un canal para ejercer derechos. Esta sección es una lista de trabajo; **no es asesoría legal**. La revisión de abogacía es un requisito de salida y está presupuestada como costo único en la sección 1.4.

### 10.1 Marco aplicable y responsable

En Ecuador aplican la **Ley Orgánica de Protección de Datos Personales (LOPDP)**, publicada en el Registro Oficial Suplemento 459 del 26 de mayo de 2021, y su **Reglamento General** (Decreto Ejecutivo 904, publicado el 13 de noviembre de 2023), bajo la vigilancia de la **Superintendencia de Protección de Datos Personales (SPDP)**. La SPDP ha emitido además una Norma General de Transferencias o Comunicaciones Nacionales e Internacionales con un proceso de regularización; tu asesoría debe verificar si aplica y los plazos. La ley se aplica al tratamiento realizado en Ecuador y a los titulares que residen en el país, con independencia de dónde esté el proveedor.

**Quién es responsable.** Hay que decidirlo y documentarlo antes de publicar la política. Propuesta para el piloto: la **organización aliada** es responsable de los datos de sus campañas, donantes y evidencias; el **operador de Cuenta Clara** (titular de `trazagrowth.com`) actúa como encargado de ese tratamiento y como responsable de sus propios datos de cuenta, seguridad y auditoría de plataforma. Si el operador también capta donantes o decide finalidades, puede haber responsabilidad conjunta o propia: que lo califique abogacía y se refleje en un acuerdo de tratamiento entre las partes. Designa una persona responsable de privacidad y, si la ley lo exige por volumen o sensibilidad, un delegado de protección de datos; el canal debe estar publicado.

### 10.2 Inventario de datos, finalidades y base legal

| Categoría | Ejemplos | Finalidad | Base legal a validar | ¿Se publica? |
| --- | --- | --- | --- | --- |
| Cuenta y acceso | Nombre, correo, rol, organización, MFA, sesiones | Gestionar identidad, permisos y seguridad | Ejecución de la relación / interés legítimo | No (nombre visible en el panel y en la auditoría para el equipo) |
| Organización y campaña | Nombre, tipo, provincia, historia, centros, WhatsApp institucional | Rendición de cuentas y coordinación | Ejecución / consentimiento de la organización | Sí, datos institucionales; WhatsApp solo en campañas activas |
| Donantes | Nombre o alias, monto o insumos, fecha, método, mensaje, origen, consentimiento | Registrar y publicar el libro de ayuda | Ejecución de la relación; consentimiento para el nombre/alias y el mensaje | Solo si hay consentimiento; anónimos sin nombre, mensaje ni origen |
| Evidencias | Facturas, actas, recibos, fotos redactadas; resumen y referencia | Probar la operación y permitir la moderación | Interés legítimo / obligación de rendición de cuentas | Archivo: solo verificado y limpio, con URL firmada; nunca acceso público al bucket |
| Moderación y auditoría | Actor, rol, acción, motivo, fecha, IP en registros del proveedor | Trazabilidad, seguridad y defensa | Interés legítimo / obligación legal | No pública; acceso por ámbito y retención definida |
| Canal WhatsApp | Número institucional y mensajes que las personas envían voluntariamente | Coordinar la ayuda | Fuera de la plataforma; lo gestiona la organización en WhatsApp/Meta | No se almacena en Cuenta Clara |
| Correo | Dirección, plantilla, estado de entrega | Invitaciones, recuperación, avisos | Ejecución / consentimiento | No |
| Cola offline | Payload del movimiento con nombre/monto/mensaje en el dispositivo | Registrar sin conexión y sincronizar | Ejecución | No; se borra al sincronizar |

**No recojas lo que no necesitas.** El piloto no necesita cédulas, pasaportes, cuentas bancarias, tarjetas, teléfonos personales ni correos de donantes para publicar una donación; si un comprobante los trae, se redacta. No se recogen datos de salud, biometría, filiación política, religión, orientación sexual ni datos de niñas, niños y adolescentes. La evidencia debe ser proporcional: describe lo que prueba, no lo que expone.

### 10.3 Consentimiento y transparencia en la donación

La v0.3 tiene la casilla de anonimato, pero **no registra un consentimiento explícito de publicación ni la versión del aviso de privacidad**. Añádelo antes de producción: un campo `public_consent` (booleano, obligatorio y separado del tratamiento necesario), `consent_version`, `consented_at` y la constancia de que la persona vio el aviso; sin consentimiento, el nombre/alias no se publica y se trata como anónimo. El consentimiento debe ser informado, previo, expreso e inequívoco; no se deduce de enviar el formulario. El aviso debe explicar qué se publica, durante cuánto tiempo, quién lo ve y cómo retirar el consentimiento. Para retirar la publicación de un nombre ya verificado, moderación retira la verificación y se anonimiza el registro conservando la trazabilidad en auditoría (sin el nombre en el detalle).

Los textos públicos no deben acusar, estigmatizar ni exponer a personas afectadas. Los mensajes de donantes son revisados antes de publicarse; si contienen datos personales por accidente, se borran o anonimizan. El anonimato es real: no solo se oculta el nombre en la interfaz, sino que el servidor borra nombre, mensaje y origen al crear el registro anónimo.

### 10.4 WhatsApp, actas PDF y límites de la plataforma

- **WhatsApp:** el botón es un enlace `wa.me`; Cuenta Clara no envía mensajes automáticamente, no lee conversaciones y no las almacena. La conversación ocurre en WhatsApp (servicio de Meta, con sus propias condiciones). Usa una línea institucional, publica solo canales de campañas `activa` y no pidas por WhatsApp datos sensibles, contraseñas ni pagos con tarjeta. La organización coordina la donación (por ejemplo, datos de una cuenta institucional o punto de acopio) y emite su propio comprobante; Cuenta Clara no procesa el pago, no custodia fondos y no cobra comisiones.
- **Actas PDF:** se generan en el navegador con jsPDF a partir de registros; llevan folio, campaña, organización, tipo de movimiento, monto o insumos, fecha, evidencia y verificación. Incluye en el pie y en la página de ayuda la leyenda: «Documento de rendición de cuentas. No constituye comprobante tributario, factura, recibo ni título ejecutivo; no sustituye la contabilidad ni la auditoría de la organización». No incluyas cédulas, cuentas, firmas ni nombres de donantes anónimos. La organización sigue siendo responsable de su contabilidad y de emitir los comprobantes que correspondan.
- **Límites de alcance:** no se procesan pagos, no se emiten certificados tributarios y no se publican listas de personas damnificadas. El portal no debe presentarse como canal oficial del Estado ni de una organización sin autorización.

### 10.5 Retención propuesta (validar con abogacía)

| Datos | Retención operativa sugerida | Al vencer |
| --- | --- | --- |
| Campaña pública y movimientos verificados | Mientras la campaña esté publicada y hasta 24 meses después del cierre, salvo obligación legal mayor | Archivo restringido o anonimización; conservar solo lo contable necesario |
| Evidencias con datos personales | Hasta 12 meses después de la verificación, o el plazo contable/tributario aplicable bajo acceso restringido | Borrar objeto y metadatos; conservar referencia y resumen no sensibles |
| Movimientos pendientes o rechazados | 6 a 12 meses | Borrar o anonimizar |
| Cuentas, perfiles y membresías | Mientras la cuenta esté activa + 90 días | Desactivar y anonimizar; el historial de auditoría se conserva con identificadores |
| Auditoría | 5 años como mínimo propuesto, sin datos de donantes en el detalle | Archivo inmutable; revisar con abogacía |
| Outbox local en el dispositivo | Hasta sincronizar; máximo 7 días si falla | Borrar; nunca debe quedar tras cerrar sesión sin pendientes |
| Logs de acceso y errores | 30 a 90 días según proveedor y plan | Rotación automática |
| Respaldos de base | 7 días (Pro) o la retención de PITR contratada; copias en R2 según política | Borrado seguro y verificable |
| Correos transaccionales | Según la retención configurada en Resend y la necesidad del servicio | Borrar o solicitar supresión al proveedor |

La retención debe ser compatible con los derechos de supresión y con las obligaciones contables de la organización. Los backups pueden conservar datos hasta su expiración; documenta ese plazo y no prometas borrado inmediato en copias. Para solicitudes de eliminación, borra o anonimiza en la base y en Storage, revoca enlaces firmados (caducan solos), y programa la desaparición de copias; deja constancia mínima de la solicitud.

### 10.6 Derechos de las personas y canal institucional

Habilita un canal visible (por ejemplo, `privacidad@trazagrowth.com`, con reenvío por Email Routing a un buzón monitoreado) para **acceso, rectificación y actualización, eliminación, oposición, portabilidad** y retiro del consentimiento. Publica el procedimiento, el formulario o los datos mínimos para solicitarlo y el plazo legal de respuesta. Verifica la identidad con información proporcional (no pidas cédula si no es necesaria), responde por escrito, documenta la solicitud y su resultado en un registro separado de la auditoría general, y explica cómo reclamar ante la SPDP. No atiendas solicitudes por WhatsApp ni por redes sociales; redirige al canal institucional. Designa a una persona responsable de responder y una suplente. Los derechos no son absolutos: hay excepciones legales (por ejemplo, conservación obligatoria), que debe valorar abogacía.

### 10.7 Encargados y transferencias internacionales

| Proveedor | Tratamiento | Ubicación / transferencia | Documento a obtener |
| --- | --- | --- | --- |
| Supabase (AWS) | Auth, base de datos, Storage, Edge Functions, Realtime | Producción en `sa-east-1` (Brasil); operaciones y soporte en EE. UU. y otros países | Acuerdo de tratamiento (DPA) y lista de subencargados |
| Cloudflare | DNS, CDN, Pages, Workers, R2 | Red global, sede en EE. UU. | DPA y configuración de privacidad |
| Resend | Envío de correo transaccional | EE. UU. y proveedores de entrega | DPA y retención de metadatos/contenido |
| Sentry / Better Stack (si se usan) | Errores y monitoreo | Según proveedor | DPA, configuración de *scrubbing* y retención |
| Meta / WhatsApp | Coordinación de donaciones fuera de la plataforma | Global | No es encargado de Cuenta Clara; la organización debe informar su uso |

La región `sa-east-1` es un control de ubicación, no una autorización de transferencia. Revisa con abogacía la base legal de las transferencias a Brasil y EE. UU., los acuerdos contractuales, y si corresponde la regularización o notificación ante la SPDP conforme a la Norma General de Transferencias. El principio de minimización reduce el riesgo: no envíes a proveedores más datos de los necesarios y desactiva el contenido de formularios en herramientas de monitoreo.

### 10.8 Política de privacidad y aprobación legal

Publica una política de privacidad enlazada desde el pie de página, los formularios de acceso y de donación y las plantillas de correo. Debe incluir: identidad y contacto del responsable; datos recogidos y su origen; finalidades y bases legales; carácter obligatorio u opcional y consecuencias de no aportarlos; destinatarios, encargados y transferencias internacionales; plazo de conservación; derechos y canal para ejercerlos; uso de WhatsApp/Meta y de enlaces externos; consentimiento para publicar nombre/alias y mensajes; tratamiento de evidencias y actas; uso de almacenamiento local, PWA y cookies (no hay rastreadores publicitarios por defecto); medidas de seguridad; procedimiento ante incidentes; menores y datos sensibles; versión y fecha de vigencia; autoridad de control (SPDP).

**Checklist de salida de la Fase 8 (con abogacía)**

- [ ] Responsable, encargado y responsabilidad conjunta definidos y documentados; DPO evaluado.
- [ ] Política de privacidad redactada, aprobada y publicada con versión y fecha; enlazada desde formularios y correos.
- [ ] Consentimiento explícito de publicación implementado y probado; anonimato real verificado.
- [ ] Inventario de tratamientos, retención aprobada, DPIA/registro si aplica.
- [ ] DPAs y evaluación de transferencias internacionales; SPDP/regularización revisada.
- [ ] Canal ARCO publicado, con responsable y procedimiento probado (incluida una solicitud de prueba).
- [ ] Reglas de WhatsApp, actas y evidencias comunicadas a la organización piloto y a su equipo.

---

## 11. Fase 9: prueba de usabilidad

**Objetivo:** comprobar con una organización y personas donantes reales que las tareas críticas se entienden y se completan, antes de abrir producción. La prueba se hace en **staging**, con una campaña de prueba y datos ficticios; si se usan datos personales reales, la revisión de seguridad y la aprobación legal deben estar completas. Participar en una prueba no es donar: no se piden pagos ni se procesan donativos reales.

### 11.1 Participantes, consentimiento y logística

- **Organización piloto:** entre 2 y 4 personas con roles distintos (administración, editor/a, moderación). Idealmente una persona ajena al equipo técnico. **Personas donantes:** entre 3 y 5, reclutadas por la organización, mayores de edad y sin relación de dependencia con el equipo; no se incluyen menores ni personas en situación de vulnerabilidad.
- **Consentimiento de participación:** documento breve y separado del aviso de privacidad: qué se observa, grabación opcional de pantalla/voz, uso de alias, derecho a retirarse, cómo se guardan y borran las notas, contacto. No grabes sin permiso. Si se graba, guarda el archivo en un lugar restringido y bórralo al terminar el análisis.
- **Datos:** usa una campaña «Campaña de prueba · no es una emergencia real», donantes «Persona de prueba A/B», montos simbólicos y evidencias ficticias redactadas. No pidas cédulas, teléfonos ni datos reales de donantes. Para el canal de WhatsApp, usa un número de prueba o muestra el enlace sin enviar mensajes a la línea real.
- **Logística:** sesiones de 30–45 minutos, moderador/a que observa sin guiar, una persona que toma notas. Presencial o videollamada con pantalla compartida. Confirma que la persona entiende que no hay respuestas incorrectas y que puede detenerse en cualquier momento.

### 11.2 Guion de tareas

| # | Tarea | Rol | Criterio de éxito | Qué observar |
| --- | --- | --- | --- | --- |
| 1 | Entrar por invitación, crear una campaña y publicarla (borrador → activa) | Administración | La campaña aparece en el portal con su objetivo | Claridad del correo de invitación, del flujo de contraseña y del estado borrador |
| 2 | Configurar el canal de WhatsApp de la campaña (número institucional, contacto y mensaje) y abrir el enlace `wa.me` | Administración o moderación | El botón aparece en la campaña activa y abre WhatsApp con el mensaje; al pausar desaparece | Comprensión de que la conversación y el pago ocurren fuera de Cuenta Clara |
| 3 | Registrar una donación de dinero y una donación en especie | Editor/a | Quedan pendientes, con autoría y evidencia; los totales públicos aún no cambian | Claridad de «pendiente», del anonimato y de los campos |
| 4 | Generar y descargar el acta PDF de un registro | Editor/a | El PDF se descarga, tiene folio y la leyenda de que no es comprobante tributario | Si se entiende que no sustituye factura/recibo ni sirve como deducción tributaria |
| 5 | Sin conexión: registrar una donación, ver la cola pendiente y reconectar | Editor/a | El registro queda en cola, la interfaz lo indica y se sincroniza una sola vez al volver la red | Comprensión del estado offline, del error y de la ausencia de pérdida; no debe parecer «ya publicado» |
| 6 | Revisar el registro de otra persona: verificar uno y devolver otro con observaciones | Moderación | El verificado aparece en el portal; el devuelto muestra el motivo; no se puede verificar el propio | Claridad del motivo, del estado y de la separación de funciones |
| 7 | Como donante, consultar la campaña, buscar un movimiento verificado y abrir su evidencia | Persona donante | Encuentra el registro y la evidencia; entiende el estado de un registro pendiente | Confianza, legibilidad, si percibe que faltan datos o hay exposición |
| 8 | Recuperar la contraseña | Cualquiera | Recibe el correo, cambia la contraseña y entra de nuevo | Claridad del correo, del enlace y de los mensajes de error |

Adapta el orden al rol de cada participante; no todas las personas hacen todas las tareas. Pide «piensa en voz alta» y evita explicar antes de tiempo: si necesita ayuda, anótalo como asistencia y no como éxito autónomo.

### 11.3 Métricas, hallazgos y criterios de salida

- **Métricas:** éxito por tarea (sin ayuda / con ayuda / no completada); tiempo por tarea; errores y confusiones; pregunta SEQ al final de cada tarea («¿Qué tan fácil fue?», 1–7); confianza percibida («¿Entiendes de dónde salió y a dónde llegó la ayuda?»); comprensión de que la plataforma no procesa pagos y de que el acta no es comprobante; accesibilidad (teclado, foco, lector de pantalla, contraste); incidencias técnicas.
- **Registro de hallazgos:** cada hallazgo con ID, tarea, descripción, evidencia (cita o captura redactada), severidad (bloqueante / mayor / menor), persona afectada, decisión y estado. Clasifica como bloqueante si impide completar una tarea crítica, expone datos o induce a creer que un pendiente está publicado. Comparte el informe con la organización; no incluyas datos personales innecesarios ni citas sin consentimiento.
- **Criterios de salida propuestos:** todas las tareas críticas (1, 3, 5, 6, 7) completadas sin ayuda por al menos dos tercios de quienes las intentaron; cero incidentes de privacidad o seguridad durante la prueba; 100 % de las personas entiende que Cuenta Clara no procesa pagos y que el acta no es comprobante tributario; ningún hallazgo bloqueante abierto; hallazgos mayores con plan y fecha; la organización piloto confirma que usaría el sistema en una campaña real y conoce su papel de responsable de los datos.

---

## 12. Fase 10: publicación, verificación y go/no-go

**Objetivo:** pasar de la demo a un backend real sin arrastrar datos, claves ni comportamientos de demostración, y publicar solo cuando las compuertas estén cerradas. El orden recomendado es: staging → pruebas → revisión de seguridad → aprobación legal → usabilidad → go/no-go → invitación cerrada → apertura gradual.

### 12.1 De `demoMode` al backend real: qué tocar

**No basta con cambiar `demoMode` a `false`.** En la v0.3 esa bandera activa el modo local (privado) o el libro legado de GitHub; el panel sigue esperando el almacenamiento local y el adaptador simulado. Para producción hay que construir la capa de backend. Lista de trabajo:

1. **Configuración por entorno:** sustituye la configuración manual por un build o rama de producción con `backend: 'supabase'` (nueva bandera), URL y clave publicable de Supabase, `siteUrl` de producción y `demoMode: false` solo si el modo legado ya no se usa. Nunca dejes la clave secreta en `config.js` ni en el repositorio.
2. **Identidad:** implementa `/acceso.html` contra Supabase Auth, `/auth-callback.html`, `/restablecer.html`, `/aceptar-invitacion.html` y la pantalla de invitación del panel; retira PBKDF2, sesión local, cuentas semilla y el botón de restablecer demo en el build de producción. `auth.js` puede conservar etiquetas y helpers, pero los roles se leen de `organization_members`/`platform_staff`, no de un objeto local editable.
3. **Datos:** sustituye `store.js` por consultas y RPC; adapta las vistas del panel y del portal; usa `campaign_totals`, `inventory` y las consultas públicas con columnas explícitas. Las vistas públicas no deben recibir borradores, pendientes ni columnas internas.
4. **Evidencias:** añade la UI de carga (redacción, confirmación, vista previa) y el visor con URLs firmadas; implementa `rpc_register_evidence` y la Edge Function de URLs públicas; activa el escaneo antes de marcar `limpio`; prueba que una URL pública de un pendiente falle.
5. **Outbox:** registra `setSyncAdapter()` en `offline.js`; genera UUID de mutación; mapea payloads (la cola ya sanea nombre y mensaje de donaciones anónimas; conserva esa garantía en el backend); implementa `rpc_edit_movement` o bloquea las ediciones offline con un mensaje claro; trata `duplicate` como éxito y los rechazos permanentes como elementos que requieren revisión. Las verificaciones, rechazos, evidencias y cambios de equipo se hacen en línea.
6. **Tiempo real:** integra el canal por organización, el refresco tras reconexión y el sondeo de respaldo. El portal público puede seguir con sondeo de 60 s en el piloto.
7. **Limpieza:** elimina del build de producción las rutas y textos de demo, los datos semilla, los enlaces a `github.io` y la lógica de issues; actualiza `docs/operacion.md`, `docs/arquitectura.md`, `docs/privacidad.md`, `docs/roadmap.md`, `README.md`, `SECURITY.md` y las plantillas de correo (enlaces relativos en esta guía: [roadmap](roadmap.md), [operación](operacion.md), [arquitectura](arquitectura.md), [privacidad](privacidad.md), [decisiones](decisiones.md), [modelo de datos](modelo-datos.md)).
8. **Versión:** sube la versión visible (por ejemplo, v0.4.0 o v1.0.0), el mensaje de «prototipo» del README y la insignia; no anuncies «producción» mientras la demo siga siendo la única fuente de verdad.

### 12.2 Service Worker, Workbox y caché de la PWA

La v0.3 ya trae un service worker propio: precachea el app shell y solo intercepta navegaciones de las páginas de la app y assets con extensión permitida del mismo origen; **no intercepta peticiones de otro origen** (fuentes, `wa.me`, Supabase), peticiones con `Authorization`, JSON ni rutas `/api/`, `/functions/`, `/auth/`, `/rest/`, `/storage/` o `/realtime/`. Al añadir páginas de la app, inclúyelas en `APP_PAGES`; al añadir assets, en `PRECACHE`. En producción mantén esa regla: nada de respuestas de Supabase, tokens, sesiones, evidencias, URLs firmadas ni datos del panel en la caché de la PWA. El service worker solo debe guardar HTML/CSS/JS/imágenes públicas de la aplicación. Si migras a Workbox (útil si introduces bundler y quieres precache con revisión y actualizaciones controladas), configura `NetworkOnly` para Supabase y no uses *background sync* para datos sensibles; la cola propia con idempotencia es más fácil de auditar. Sube `VERSION` (en `sw.js`) y `SW_CACHE_VERSION` (en `offline.js`) en cada despliegue, sirve `/sw.js` con `Cache-Control: no-cache` y prueba la actualización con un dispositivo que ya tenga la PWA instalada. Evita que el *skipWaiting* deje pestañas con código viejo: muestra un aviso de «nueva versión disponible» o fuerza recarga tras confirmar.

### 12.3 Lista go/no-go

Cada casilla debe tener evidencia enlazada (captura, salida de comando, prueba, informe) y una persona responsable. **Ninguna casilla de seguridad, privacidad o respaldo puede quedar abierta para el go-live con datos reales.**

- [ ] **Dominio y TLS:** subdominio responde por HTTPS, certificado válido, HTTP redirige, HSTS/CSP/resto de cabeceras verificadas; demo separada de producción; canónicas y `siteUrl` actualizadas.
- [ ] **Auth:** registro público desactivado; invitación, recuperación, MFA/AAL2 y cierre de sesión probados; redirect URLs exactas; Turnstile activo; límites de correo y de Auth revisados; Turnstile/Resend con cuentas institucionales.
- [ ] **Datos:** migraciones versionadas aplicadas; RLS y RPC probadas con dos organizaciones; auto-verificación y edición de verificados bloqueadas; stock/saldo concurrentes; estados de campaña; pruebas negativas documentadas.
- [ ] **Evidencias:** bucket privado; carga, MIME/tamaño, SHA-256, redacción y escaneo; URLs firmadas caducan; ningún pendiente o borrador accesible públicamente; política de retención aplicada.
- [ ] **Auditoría y respaldo:** append-only probado; backup diario activo; export a R2 y prueba de restauración realizada con tiempo registrado; alertas de fallo configuradas.
- [ ] **Tiempo real y offline:** reconexión, sondeo de respaldo, idempotencia y conflictos probados en dos dispositivos; no se pierden datos; la cola no guarda archivos sensibles.
- [ ] **Seguridad:** revisión externa cerrada con cero críticos/altos abiertos y retest; secretos fuera del frontend; plan de incidentes y contactos; MFA de administradores; rotación inicial de claves.
- [ ] **Privacidad y legal:** política de privacidad aprobada y publicada; consentimiento y anonimato implementados; DPAs y transferencias revisadas; retención y canal ARCO operativos; acuerdo con la organización piloto firmado; criterio de abogacía por escrito.
- [ ] **Usabilidad:** prueba realizada con organización y donantes; bloqueantes cerrados; guion y hallazgos archivados; la organización piloto conoce sus obligaciones.
- [ ] **Operación:** responsables de guardia, canal de soporte, plantilla de comunicación, plan de rollback y criterios de pausa definidos; `docs/operacion.md` actualizado.

### 12.4 Lanzamiento gradual y rollback

1. Publica primero el frontend de producción en Cloudflare Pages y verifica el dominio con una campaña de prueba sin datos personales.
2. Invita a la organización piloto: una persona administradora, una editora y una moderadora distintas. Verifica que ninguna pueda auto-verificar y que la moderadora pueda rechazar y retirar.
3. Crea la primera campaña real, con el canal de WhatsApp institucional y la política de privacidad enlazada; registra y verifica los primeros movimientos con evidencia redactada; compara los totales con la contabilidad de la organización.
4. Abre el enlace público a donantes solo cuando la organización lo apruebe. Mantén el registro por invitación; no abras registro público ni otras organizaciones hasta completar dos o tres semanas de hipercuidado.
5. **Rollback:** si hay un incidente crítico, pausa las campañas, desactiva invitaciones, revoca sesiones/claves afectadas, retira enlaces y, si es necesario, vuelve al despliegue anterior de Pages o sirve una página de mantenimiento. No borres datos ni auditoría como primera medida: preserva evidencia y comunica con abogacía. Un rollback de frontend no revierte datos ya escritos; coordina ambos.

---

## 13. Cronograma y responsabilidades

El cronograma es orientativo y supone dedicación parcial de un equipo pequeño. La base (decisiones, DNS, Auth, esquema y pruebas) cabe en **1–2 semanas**; la producción con revisión externa y remediaciones, en **4–8 semanas** adicionales. La revisión de seguridad suele ser el cuello de botella: contráctala al inicio de la semana 3, no al final.

| Semana | Foco | Entregables | Responsable principal |
| --- | --- | --- | --- |
| 1 | Fases 0 y 1 | Decisiones, cuentas, MFA, subdominio/HTTPS, proyecto Supabase y Auth base | Dueño del proyecto + desarrollo |
| 2 | Fase 2 y arranque de Fase 3 | Resend/SMTP, plantillas, invitaciones, recuperación, MFA; migraciones en staging | Desarrollo backend + dueño |
| 3 | Fase 3 | RLS, RPC, pruebas de autorización y concurrencia; adaptador de datos y pantallas de Auth | Desarrollo backend/frontend |
| 4 | Fases 4 y 5 | Evidencias con URLs firmadas, outbox real, Realtime y respaldo de respaldo | Desarrollo + operación |
| 5 | Fases 6, 7 y 8 | Backups y simulacro; hardening/CSP; política de privacidad, DPAs y revisión legal | Operación + abogacía + desarrollo |
| 5–6 | Fase 9 | Prueba de usabilidad con organización y donantes (datos de prueba); correcciones | Producto/diseño + organización piloto |
| 6–8 | Fase 10 | Revisión externa, remediación, retest, aprobación legal, go/no-go y lanzamiento cerrado | Dueño + equipo + revisor externo |
| +2 semanas | Hipercuidado | Soporte diario, revisión de auditoría, backups, ajustes; luego apertura gradual | Operación + organización piloto |

| Rol | Responsabilidades |
| --- | --- |
| Dueño del proyecto (titular de `trazagrowth.com`) | Presupuesto, cuentas y dominios, aprobación de política y de go/no-go, relación con la organización piloto |
| Líder técnico / desarrollo frontend | Adaptador Supabase, Auth, outbox, Realtime, PWA, cabeceras, pruebas de interfaz |
| Desarrollo backend / Supabase | Migraciones, RLS, RPC, Storage, Edge Functions, respaldos técnicos |
| Operación / soporte | Invitaciones, altas y bajas, monitoreo, alertas, incidentes, revisión de auditoría |
| Abogacía / privacidad (externo o interno) | Política de privacidad, bases legales, DPAs, transferencias, retención, ARCO; aprobación escrita |
| Revisor de seguridad externo | Pruebas independientes, informe, retest y carta de cierre |
| Organización piloto | Consentimiento de participantes, uso real controlado, validación de actas y contabilidad, retroalimentación |
| Personas donantes | Probar la experiencia con datos de prueba; usar alias; no compartir datos sensibles |

---

## 14. Riesgos y recomendaciones

| Riesgo | Impacto | Mitigación recomendada |
| --- | --- | --- |
| Publicar datos reales antes de la revisión de seguridad | Fuga, daño a donantes, sanción | Compuerta dura: staging con datos ficticios; revisión externa cerrada y aprobación legal antes de invitar donantes reales |
| Confundir demo y producción | Datos reales en un entorno público o demo en el dominio real | Ramas/builds separados, configuración explícita, revisión de `demoMode`/backend, dominio demo distinto, pruebas de humo tras cada despliegue |
| Auto-verificación o colusión | Registros falsos publicados como verificados | Bloqueo en RPC para creador y último editor, MFA de moderación, auditoría, revisión por muestreo y separación de roles real |
| Dos verificaciones simultáneas | Sobregiro de saldo o stock | Bloqueo de campaña, comprobación en la RPC y pruebas de concurrencia; alertas de saldo/stock negativos |
| Fuga entre organizaciones | Exposición de borradores, donantes o evidencias | RLS en todas las tablas, RPC sin confianza en el cliente, pruebas negativas con dos organizaciones y pentest |
| Evidencias con datos sensibles | Exposición de cédulas, cuentas, rostros o menores | Redacción en origen, doble revisión, bucket privado, URLs firmadas cortas, escaneo, retención y minimización |
| Pérdida de datos o de acceso | Pérdida de trazabilidad y de la cuenta | Supabase Pro, backups diarios, export a R2, simulacro de restauración, dos administradores con MFA y códigos de recuperación |
| Costos crecientes o pausa del nivel gratuito | Servicio caído o factura inesperada | Pro para producción; alertas de presupuesto; revisión mensual de consumo; R2 para archivo; no guardar vídeos ni duplicados |
| Dependencia de una persona o proveedor | El proyecto se detiene | Documentar accesos y runbook, dos personas formadas, Postgres estándar y exportes; revisar precios y condiciones cada trimestre |
| WhatsApp o el acta malinterpretados | Personas creen que pagan en la plataforma o que el acta es comprobante tributario | Textos claros en cada pantalla y correo, leyenda en el PDF, canal institucional, capacitación a la organización |
| Cola offline con datos personales | Exposición en un dispositivo compartido | Minimizar el payload, no encolar evidencias, borrar al sincronizar, caducar fallidos, cerrar sesión con conciencia de pendientes |
| Service worker con caché obsoleta o indebida | Versión vieja o datos privados cacheados | Solo app shell, nunca Supabase; subir versión en cada despliegue; no-cache para `sw.js`; pruebas de actualización |
| Alcance que crece (pagos, certificados, listas de damnificados) | Riesgo legal y de seguridad | Mantener fuera de alcance hasta cumplir requisitos (PCI-DSS, tributarios, protección de datos); decir «no» por escrito |

**Recomendaciones finales.** Empieza con **una sola organización piloto** y un equipo pequeño; escribe un acuerdo breve que fije roles, datos, responsabilidades y canal de soporte. No hagas donaciones por la plataforma: WhatsApp solo coordina y las actas no son deducibles ni comprobantes tributarios. Almacena el mínimo de comprobantes y redáctalos; si una evidencia no aporta a la rendición de cuentas, no la subas. Presupuesta la revisión legal y de seguridad como parte del proyecto, no como un extra. Y mantén siempre una salida: los datos deben poder exportarse y el esquema debe poder migrarse a otro PostgreSQL.

---

## 15. Enlaces oficiales y notas de precios

**Fecha de consulta de precios:** 28 de diciembre de 2026 (hora de Ecuador). Son precios de lista públicos, no cotizaciones; pueden cambiar y no incluyen impuestos. Los límites y condiciones se verificaron en las páginas oficiales enlazadas. La página de R2 estaba actualizada al 15 de diciembre de 2026 y anuncia el cambio de tarifa descrito en la sección 1.5.

### 15.1 Precios y límites

- Supabase: [precios](https://supabase.com/pricing), [costo de un proyecto solo de base de datos](https://supabase.com/kb/faqs/platform/database-only-cost), [uso y precio de PITR](https://supabase.com/docs/guides/platform/manage-your-usage/point-in-time-recovery), [backups](https://supabase.com/docs/guides/platform/backups).
- Cloudflare: [precios de la plataforma de desarrolladores](https://www.cloudflare.com/plans/developer-platform-pricing/), [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [R2](https://developers.cloudflare.com/r2/pricing/), [límites de Pages](https://developers.cloudflare.com/pages/platform/limits/), [rutas de Pages Functions (solicitudes estáticas ilimitadas)](https://developers.cloudflare.com/pages/functions/routing/), [página de producto de Pages](https://www.cloudflare.com/developer-platform/products/pages/), [Turnstile](https://developers.cloudflare.com/turnstile/plans/), [Email Routing](https://developers.cloudflare.com/email-routing/).
- Correo: [Resend · precios](https://resend.com/pricing), [cuotas y límites de cuenta](https://resend.com/docs/knowledge-base/account-quotas-and-limits), [SMTP de Resend](https://resend.com/docs/send-with-smtp), [Resend con Supabase Auth](https://resend.com/docs/send-with-supabase-smtp).
- GitHub: [límites de uso de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

### 15.2 Documentación técnica

- Supabase: [regiones](https://supabase.com/docs/guides/platform/regions), [SMTP propio](https://supabase.com/docs/guides/auth/auth-smtp), [límites de tasa de Auth](https://supabase.com/docs/guides/auth/rate-limits), [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [flujo PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [contraseñas y recuperación](https://supabase.com/docs/guides/auth/passwords), [MFA](https://supabase.com/docs/guides/auth/auth-mfa), [CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha), [claves de API](https://supabase.com/docs/guides/api/api-keys), [invitar usuarios (admin)](https://supabase.com/docs/reference/javascript/auth-admin-inviteuserbyemail), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Realtime con cambios de Postgres](https://supabase.com/docs/guides/realtime/postgres-changes), [control de acceso a Storage](https://supabase.com/docs/guides/storage/security/access-control), [secretos de Edge Functions](https://supabase.com/docs/guides/functions/secrets).
- Cloudflare: [modos SSL/TLS y Full (strict)](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/), [limitaciones de Universal SSL](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/limitations/).
- GitHub Pages: [gestionar un dominio personalizado](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site), [verificar el dominio](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages), [HTTPS en GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https).
- Documentación del repositorio: [hoja de ruta](roadmap.md), [operación](operacion.md), [arquitectura](arquitectura.md), [modelo de datos](modelo-datos.md), [privacidad](privacidad.md), [decisiones](decisiones.md), [seguridad](../SECURITY.md), [README](../README.md).

### 15.3 Marco legal ecuatoriano

- [Ley Orgánica de Protección de Datos Personales (LOPDP), R.O. Suplemento 459, 26 de mayo de 2021](https://www.gob.ec/regulaciones/ley-organica-proteccion-datos-personales-0).
- [Reglamento General de la LOPDP (Decreto Ejecutivo 904, 13 de noviembre de 2023)](https://www.gob.ec/regulaciones/reglamento-ley-organica-proteccion-datos-personales).
- [SPDP · normativa](https://www.spdp.gob.ec/docs/proteccion-de-datos-personales/general/normativa/) y [regularización de transferencias internacionales](https://www.spdp.gob.ec/regularizacion-de-transferencias-internacionales/).

### 15.4 Qué está verificado y qué es estimación

- **Verificado en fuentes oficiales:** precios y límites de Supabase, Cloudflare, R2, Workers, Resend, Turnstile, Email Routing y GitHub Pages; incluidos los cambios de tarifa de R2 y el aviso de depreciación de claves `anon`/`service_role` de Supabase; que los backups de base no incluyen Storage; que Universal SSL no cubre subdominios de segundo nivel; y el proceso de dominio personalizado de GitHub Pages (el redireccionamiento de `github.io` al dominio propio es el comportamiento reportado por la comunidad; compruébalo con `curl -I` en tu caso).
- **Estimaciones y propuestas:** el total de ~$30–35/mes, el gasto de R2 de $0–2/mes, los objetivos de RPO/RTO, la retención, los umbrales de usabilidad y las reglas más estrictas de auto-verificación. Están marcadas como recomendaciones y deben validarse con el uso real y con abogacía.
- **Rangos únicos de referencia, no cotizados:** revisión legal/LOPDP (~$500–$1.500) y revisión de seguridad externa (~$1.500–$5.000 según alcance). No provienen de una página oficial de precios; pide cotizaciones con alcance escrito.
- **Correcciones respecto de una lectura rápida de las tarifas:** en Supabase Pro, el egreso adicional es $0,09/GB y el *cached egress* adicional es $0,03/GB; no son el mismo concepto. El almacenamiento de R2 sube a $0,0185/GB-mes para nuevas suscripciones desde el 1 de enero de 2027. PITR no está incluido en el plan Pro ni en el límite de gasto.

### 15.5 Próximo paso

Si solo puedes hacer una cosa hoy, haz la Fase 0: deja por escrito las decisiones, crea las cuentas institucionales con MFA y no publiques datos reales. Después crea el proyecto Supabase en `sa-east-1`, configura Auth y empieza por la Fase 3 en staging. El dominio y la revisión de seguridad llegan cuando el backend esté listo; hacerlo al revés es la forma más común de terminar con una demo bonita y ningún sistema en producción.
