# Pruebas y validaciones

## GEN-04.D.R2: editor curricular

Se preparó `tests/gen-04d-r2-curriculum-editor.cjs` con interacciones simuladas del controlador para navegación, búsqueda, selección, edición, incorporación y orden entre hermanos, disponibilidad heredada, propiedades adicionales, JSON, guardado con versión, descarte, conflicto y diálogos. No se ejecutaron suites ni navegador; solo se realizaron comprobaciones sintácticas y `git diff --check`. El doble de DOM no acredita presentación, accesibilidad integrada ni comportamiento del servicio real. Las incompatibilidades históricas registradas en este documento, incluidas las expectativas de DOM, diálogos y editor anteriores, permanecen pendientes de revisión y homologación en GEN-04.J; no se han eliminado ni adaptado indiscriminadamente.

Cuando se autorice, ejecutar la prueba focalizada y las regresiones de GEN-04.C/D, Mensajes y administración, y revisar en `admin-local` tanto escritorio como móvil: buscar y expandir, navegar con teclado, editar y aplicar, deshabilitar y rehabilitar padres e hijos, reordenar y eliminar, importar JSON válido e inválido, descartar, guardar, provocar conflicto y revisar la versión consultada. Verificar cancelación, Escape, foco, Tab, pulsaciones repetidas, sesión y salida con cambios pendientes. El simulador no sustituye la comprobación integrada con backend aislado.

## GEN-04.G.R1: estudiantes y diálogos del simulador

Se prepararon pruebas de interacción del controlador con DOM simulado y fixtures: cancelación, confirmación de ambos cambios, envíos duplicados, recarga autoritativa, conflicto, error, respuesta incierta, sesión retirada y conservación del avance y los derechos. No se ejecutaron suites ni navegador; quedan pendientes su ejecución y la revisión manual en admin-local, incluidos Escape, Tab, foco, pérdida de sesión, filtros, nombres, estados, indicadores y presentación móvil. Las regresiones históricas siguen aplazadas hasta el próximo punto de control.

El lanzador Playwright no instala manejador de diálogos nativos y las confirmaciones se descartan. Fuera de estudiantes quedan pendientes los usos de confirm en `src/frontend/admin/js/messages_admin.js` (eliminar mensaje) y `src/frontend/admin/js/courses_admin.js` (descarte y reemplazo de borrador, cambios de curso, transiciones y guardado). Deben revisarse en una intervención posterior; no se ha configurado aceptación automática. El simulador no valida las transacciones ni los permisos del backend real.

# Pruebas y validaciones

GEN-04.G prepara `tests/gen-04g-students.cjs` para el contrato de presentación, respuestas tardías, filtros y simulación de revocación y conservación. No se ejecutó la suite. Las pruebas históricas que esperan Estudiantes como sección futura y las que fijan el conjunto o agregados antiguos de `admin-local` requieren revisión en el siguiente punto de control; no se han adaptado aquí. Las pruebas SQL y de seguridad del backend son independientes y tampoco se ejecutaron.

Las secciones de etapas anteriores conservan su contexto histórico. Desde GEN-03.I.4.R2 los formularios individuales están retirados definitivamente; para las comprobaciones operativas actuales véase la sección GEN-03.I.4.R2 al final y la guía del simulador.

## GEN-03.D.R1: recursos del editor en la previsualización

La inspección estática identifica el bloqueo de las solicitudes CDN como causa probable del fallback de Ace; Skulpt y su biblioteca estándar también quedaban bloqueados. El CSS nuevo no oculta explícitamente `.editor-python` ni fija su altura a cero; Ace configura un mínimo de dos líneas. La presentación y las medidas reales requieren revisión en navegador.

Desde la raíz, preparar explícitamente la caché y luego iniciar el simulador, una vez instalados Node, Playwright y Chromium según [devtools/README.md](../devtools/README.md):

```bash
npm --prefix devtools/preview run prepare-resources
bash scripts/run_local.sh --scenario micropython-iot
```

La preparación requiere HTTPS y verifica la integridad; el arranque no descarga nada. `node devtools/preview/check-resources.cjs` prepara comprobaciones focalizadas sin navegador ni red para la lista, SRI principales, algoritmos SHA admitidos, respuesta de metadatos filtrada, claves de archivo exactas, diagnósticos de metadatos e integridad, respuesta local, URL y métodos desconocidos, recurso ausente y protecciones estructurales. No comprueba la intercepción real ni sustituye una revisión integrada. La inspección manual de la respuesta oficial y el procedimiento para fijar los SRI adicionales se describen en [devtools/README.md](../devtools/README.md).

Quedan pendientes ejecutar esas comprobaciones y, con datos ficticios en el simulador, abrir una lección con varios bloques, editar, ejecutar Python y copiar; revisar salida, errores, dimensiones en móvil y escritorio, carga de modo y tema, consola y panel de red. Confirmar que una URL CDN no enumerada y el backend no simulado siguen bloqueados, que el indicador permanece visible y que un recurso ausente o alterado impide el arranque con instrucciones claras. No se ejecutaron suites, navegador, descargas ni acceso al backend real en esta intervención.

## GEN-03.C: cabecera y navegación académica

`tests/gen-03c-academic-navigation.cjs` prepara comprobaciones de la estructura de los tres cursos, destinos, controles, scripts y contratos de seguridad frente a `e7b478e`, además de transiciones del portal con sesión simulada, expiración, cambio de pestaña, pérdida de derechos y cierre confirmado o incierto. GEN-03.A amplía su DOM simulado. FE-ROB-01.A conserva las comparaciones históricas de los cursos usando `e7b478e` y comprueba la ausencia actual de los cuatro contenedores comerciales; FE-ROB-05.C conserva su comparación histórica completa y compara los scripts actuales con la versión histórica más la etiqueta de progreso de GEN-03.F. Estas referencias requieren los commits correspondientes.

No se ejecutaron suites ni navegadores en GEN-03.C. Quedan pendientes `node tests/gen-03c-academic-navigation.cjs`, GEN-03.A/B, FE-ROB-01.A/B, FE-ROB-02, FE-ROB-04.C, FE-ROB-05.C, INT-03.4, INT-03.5B.1/B.2, INT-06C, INT-08C.2 e INT-09, además de las regresiones de progreso y currículo aplicables. Con `scripts/run_local.sh` y datos simulados, verificar los tres cursos y el portal, retorno sin nuevo login, derechos, progreso, anterior/siguiente, expiración, revalidación y ambos resultados del cierre; comprobar que el indicador simulado continúa visible.

Revisar en navegadores reales a 320, 390, 768, 1024, 1366 y 1920 px y anchos intermedios: altura, franjas, contraste, desbordamientos, foco, teclado, lector de pantalla y tacto, también con zoom y durante las transiciones de sesión. Las comprobaciones estáticas no acreditan presentación ni interacción reales.

## GEN-03.B.R3: refinamiento del dashboard

Se revisaron la sintaxis de JavaScript, Bash y los archivos JSON, y el diff sin ejecutar suites. El lanzador del escenario simulado inició, pero su ventana no estuvo disponible en el inventario y el host de acceso al navegador no respondió; queda pendiente comprobar que el indicador permanezca visible al navegar. También están pendientes la revisión visual de la alineación, estados incompletos, botones, accesibilidad y diseño adaptable, y las regresiones indicadas para GEN-03.B y GEN-03.A.

## GEN-03.B.R2: arranque local unificado

Instalar una sola vez Node.js 20 o posterior y, desde Bash (Git Bash en Windows) en la raíz del repositorio, las dependencias aisladas (Playwright 1.65.2) y Chromium:

```bash
cd devtools/preview
npm install
npx playwright install chromium
cd ../..
```

Desde la raíz, iniciar el escenario deseado (el primero también es el predeterminado):

```bash
bash scripts/run_local.sh
bash scripts/run_local.sh --scenario logica
bash scripts/run_local.sh --scenario tres-cursos
bash scripts/run_local.sh --scenario progreso-parcial
bash scripts/run_local.sh --scenario sin-cursos
bash scripts/run_local.sh --scenario sin-sesion
bash scripts/run_local.sh --scenario backend-indisponible
bash scripts/run_local.sh --scenario sesion-expirada
```

Corresponden, respectivamente, a MicroPython e IoT, Lógica Digital, los tres cursos, progreso parcial, ningún curso, fallo de red del backend y sesión inicialmente expirada. Se abre un Chromium visible y aislado; cerrarlo o pulsar Ctrl+C termina la previsualización. El puerto predeterminado es 5500; `--port 5501` o el argumento numérico `5501` seleccionan otro. `--help` muestra las opciones. Para volver a ingresar tras cerrar sesión o en el escenario expirado, usar exclusivamente `estudiante-demo` / `demo-local`. Los datos y el progreso son ficticios y temporales. Los demás recursos externos están bloqueados y algunas fuentes o funciones pueden no cargar. Las respuestas cubiertas, el aislamiento, las limitaciones y la arquitectura extensible se detallan en [devtools/README.md](../devtools/README.md).

Para revisar páginas públicas sin simulación ni aislamiento de red, usar explícitamente `bash scripts/run_local.sh --static` (requiere Python 3) y abrir la URL indicada. Si el puerto está ocupado, elegir otro con `--port`.

Esta intervención no ejecutó suites ni abrió navegadores. La validación funcional, visual, de accesibilidad y los escenarios interactivos quedan pendientes; la revisión estática y sintáctica no los acreditan.

## GEN-03.B: dashboard académico

`tests/gen-03b-academic-dashboard.cjs` prepara escenarios simulados de derechos, cuenta vacía, cálculo de indicadores, filas duplicadas e históricas, respuestas incompatibles, identidad incorrecta, errores parciales, denegación, expiración y solicitudes obsoletas. También comprueba el carácter de solo lectura y las rutas existentes. GEN-03.A adapta su DOM simulado y conserva las garantías del ciclo de sesión.

No se ejecutaron suites ni se consultó el backend durante esta intervención. Quedan pendientes GEN-03.B, GEN-03.A y las regresiones pertinentes de sesión, guard, derechos, currículo y progreso. Revisar con respuestas simuladas en navegador los estados de carga y error, revalidación, cierre y cambio de pestaña; comprobar teclado, lector de pantalla, contraste y diseño adaptable. Estas verificaciones no quedan acreditadas por la revisión estática.
## GEN-03.A: ingreso académico unificado

`tests/gen-03a-academic-login.cjs` prepara controles de estructura, recursos y destinos, y escenarios simulados de sesión ausente, derechos múltiples o vacíos, identificadores desconocidos, bloqueo, errores, confirmación, concurrencia, cierre incierto, cambio entre pestañas y expiración. No usa el backend. Los controles de navegación anteriores conservan los tres enlaces a los accesos originales y no precisan cambios. No se ejecutó ninguna suite durante esta intervención; los escenarios simulados tampoco demuestran la integración real ni la accesibilidad visual.

Queda pendiente ejecutar manualmente `node tests/gen-03a-academic-login.cjs` y las regresiones de navegación y sesión pertinentes, incluidas `gen-02b-r3b-navigation`, `gen-02d-catalogs`, `int-03.4-auth-session`, `int-03.5a-r1.1-session-locks`, `int-03.5a-r1.2-guard-context` e `int-06c-course-access`. En un entorno de pruebas autorizado y aislado, con servicios simulados y sin cuentas reales, verificar el ingreso, los tres destinos y sus guardas, derechos vacíos, expiración, indisponibilidad, reintento, pestañas, bfcache y cierre incierto. Revisar también teclado, foco, lector de pantalla, contraste y diseño adaptable en varios anchos y navegadores; estas comprobaciones requieren interacción real y no quedan acreditadas por revisión estática.

## GEN-02.J2: revisión transversal

El 7 de diciembre de 2026 se inspeccionaron estáticamente las 20 rutas del sitemap, 404 y los cuatro fragmentos: existencia de páginas, referencias locales y anclas HTML encontradas, orden de las siete hojas comunes, URL canónica y `og:url`, imágenes sociales locales declaradas y ausencia de las dependencias heredadas buscadas. No se detectaron rutas ni anclas inexistentes en esa comprobación. El portal académico no tenía URL canónica ni metadatos sociales básicos; se añadieron y se comprobó de nuevo la coincidencia de URL en las 20 rutas. Inicio y los tres catálogos no declaran imágenes sociales, lo que no invalida sus tarjetas `summary`. La búsqueda es estática y no valida recursos generados dinámicamente ni destinos externos.

Se revisó por lectura el contrato de contacto: controles y etiquetas, botón inicialmente deshabilitado, estado alternativo, validación y solicitud mediante el cliente existente. No se enviaron formularios, no se realizaron comprobaciones funcionales ni conexiones al backend; las respuestas simuladas quedan pendientes. 404 contiene acciones directas a inicio y contacto independientes de los fragmentos. El cargador conserva una navegación alternativa ante fallo de su solicitud.

`tests/gen-02j2-navigation.cjs` prepara una simulación focalizada de Escape para grupos y menú general en móvil y escritorio, con recuperación de foco; no se ejecutó. Se comprobaron sintácticamente con `node --check` el cargador y la prueba. No se ejecutó ninguna suite. Se revisó el diff con `git diff --check`, incluyendo por separado el archivo nuevo.

El host de acceso al navegador no estaba disponible. Quedan pendientes las validaciones reales de presentación de contacto y 404 y la revisión representativa a 320, 390, 768, 1024, 1199, 1200, 1366 y 1920 px: desbordamiento de desplegables, hover, Escape y foco, cambio de tamaño, fallback, proporciones, contraste, movimiento reducido y consumidores heredados. También quedan pendientes tacto, lector de pantalla y regresiones autorizadas. La inspección estática y la prueba simulada no acreditan estos comportamientos ni conformidad integral de accesibilidad.

La raíz HTTP actual es `src/frontend/`. Desde la raíz del repositorio, usar `bash scripts/run_local.sh` para la previsualización simulada, o `bash scripts/run_local.sh --static --port 8000` para páginas públicas sin aislamiento; ejecutar las suites `node tests/...` desde la raíz del repositorio. Los commits históricos anteriores al traslado se sirven desde su propia raíz.

## GEN-02.J1: recursos auxiliares

`tests/gen-02j1-auxiliary.cjs` prepara comprobaciones estáticas de 404, rutas absolutas, RSS, retirada de la previsualización y sitemap. FE-ROB-01.A conserva sus comparaciones históricas y utiliza `ab85c70` exclusivamente para 404; requiere ese commit disponible. No se ejecutaron suites durante esta intervención. Quedan pendientes las regresiones pertinentes y la revisión en navegador de 404 a distintos tamaños, con teclado y con JavaScript o fragmentos deshabilitados. Los controles estáticos no acreditan el diseño ni la accesibilidad reales.

## GEN-02.0.A-R1: prueba histórica de formularios

T12 de FE-ROB-01.A comprueba las dos ayudas de registro y sus asociaciones `aria-describedby` en IoT, Lógica y MicroPython, y normaliza exclusivamente los fragmentos introducidos por INT-11 (`8c8413d`) antes de conservar la comparación histórica completa. El 7 de diciembre de 2026, `node tests/fe-rob-01a-initial-render.cjs` aprobó T01–T13.

## Cierre de puesta en servicio — 7 de diciembre de 2026

FE-ROB completó 13 de 13 intervenciones; en la regresión acumulada se ejecutaron y aprobaron 25 de 28 suites frontend. El responsable reportó satisfactoria la validación visual y responsive. Las comprobaciones productivas académicas, administrativas y de contacto figuran en sus documentos temáticos. No se afirma ejecución de cada escenario individual ni conformidad integral de accesibilidad. Los procedimientos siguientes y sus resultados describen su contexto original.

## FE-ROB-04.C: responsive académico

`node tests/fe-rob-04c-academic-responsive.cjs` contiene comprobaciones estáticas de los selectores, estructuras representativas y controles existentes. Su comparación de `2ee78bd` a `1562d84` de los cursos y `js/` es un control histórico del alcance de esta intervención y requiere ambos commits; las comprobaciones de estructura actuales tienen otro propósito. FE-ROB-01.A T11/T12 e INT-09 conservan sus referencias históricas con las adaptaciones posteriores documentadas; FE-ROB-04.A conserva el breakpoint de 992 px y los mínimos existentes. Ejecutar además las regresiones acumuladas de navegación, autenticación y progreso. No se ejecutaron pruebas ni navegador en esta intervención; los controles estáticos no demuestran diseño, accesibilidad o ejecución reales.

Para una revisión aislada futura se puede adaptar la fixture sintética de FE-ROB-02 en un directorio temporal externo a la raíz publicable, con referencias locales absolutas a los estilos y al componente de navegación reales y ejemplos sintéticos de tablas, MathML, imágenes, iframe sin fuente externa, `pre`, controles y mini IDE. Usar una política que impida conexiones, sin credenciales ni backend, sin alterar guards; eliminar la fixture al terminar. La fixture no prueba la integración real ni Ace/Skulpt si no están disponibles localmente. Observar 320, 390, 768, 992, 993, 1024, 1366 y 1920 px, los anchos intermedios y orientación horizontal: revisar espacio de lectura, colapso, scroll localizado, proporciones, botones, foco y navegación con teclado y tacto. Esta propuesta no acredita cada escenario individual del editor.

## FE-ROB-04.A: fundamentos responsive

`node tests/fe-rob-04a-responsive-foundations.cjs` comprueba los mínimos de los hijos de Grid y Flex intervenidos, la regla de imágenes compartidas, la ausencia de ocultación horizontal en reglas simples globales, recursos y viewport representativos, y el punto de corte académico conservado. Es un control estático focalizado, no un analizador completo de CSS ni evidencia de ausencia de overflow, fidelidad visual o compatibilidad entre navegadores. Complementar con FE-ROB-01.A, FE-ROB-02 y las regresiones funcionales existentes; sus referencias históricas conservan su alcance. No se ejecutaron pruebas en esta intervención.

Para la revisión manual, desde la raíz ejecutar `python -m http.server 8000` y abrir `http://localhost:8000/`, `/quehacemos/`, `/servicios/sistemas_embebidos/` y `/contact/`. En DevTools probar 320, 390, 768, 992, 993, 1024, 1366 y 1920 px, también valores intermedios y orientación horizontal. Comparar con el estado anterior servido por separado si está disponible; observar distribución de escritorio, adaptación, superposiciones, desbordamiento horizontal, imágenes, fuentes y navegación, especialmente en los cambios de breakpoint. Revisar en Chromium, Firefox y Safari disponibles. Bloquear solicitudes externas en DevTools para no depender de DNS ni servicios productivos: las dependencias y fuentes CDN pueden no cargar y deben tratarse como limitación de la comparación; no enviar formularios ni usar credenciales reales. La revisión académica y administrativa protegida requiere un entorno local seguro con respuestas simuladas y queda pendiente si no está disponible.

## INT-09: alcance histórico y regresión actual

T10 de `tests/int-09-dependencies.cjs` comprueba que INT-09 no cambió los archivos protegidos entre los commits `5f8c73823ad1cee614711f15107a613508f8ecac` y `714262e370ddba4335d3858ba73132e41bda6415`. Requiere Git y ambos commits disponibles; no examina cambios posteriores ni el árbol de trabajo. La antigua variable `INT09_BASELINE`, usada solo por T10 para comparar el árbol actual con un directorio, ya no selecciona la referencia. T01–T09 y T11–T13 mantienen sus comprobaciones del frontend actual; T13 conserva su referencia histórica. Las suites funcionales de autenticación, progreso y navegación complementan estos controles, sin garantizar cada propiedad de todos los fragmentos y archivos JSON ni sustituir la validación en navegador.

## FE-ROB-02: navegación académica

`node tests/fe-rob-02-academic-navigation.cjs` comprueba con un DOM simulado la generación de controles, asociaciones, estados, eventos, foco, selección y aislamiento frente a solicitudes y escrituras; también verifica referencias a los contratos existentes. Ejecutar además las suites de integración académica, consistencia de progreso y regresiones anteriores. Estas pruebas no se ejecutaron en esta intervención y una simulación no acredita el teclado, el tacto, el diseño ni los lectores de pantalla reales.

Para una inspección aislada sin DNS ni credenciales, crear temporalmente `tests/nav-manual-local.html` con el contenido siguiente, abrirlo localmente y eliminarlo al terminar. La política de contenido impide conexiones de red; se usan únicamente el CSS y el componente real locales. La estructura es sintética y no modifica ni desactiva el guard. La selección de ejemplo solo actualiza el menú. Esta fixture manual no verifica la construcción de los tres loaders ni la carga real de lecciones; no acredita cada escenario visual individual de los cursos. No publicar ni versionar el archivo temporal.

```html
<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' file:; style-src 'unsafe-inline' file:; connect-src 'none'">
<link rel="stylesheet" href="../src/frontend/css/style.navbar.css">
<script src="../src/frontend/js/sidebar_nav.js"></script></head><body>
<button type="button" id="toggle-sidebar-iot" aria-controls="aside-nav-curso-iot-container" aria-expanded="true">Menú académico</button>
<div id="aside-nav-curso-iot-container"><aside class="sidebar"><ul>
<li class="has-submenu"><a href="#" data-lesson="modulo">Módulo</a>
<button type="button" class="submenu-toggle" aria-label="Expandir o contraer Módulo" aria-expanded="false" aria-controls="manual-modulo">▸</button>
<ul id="manual-modulo" hidden><li class="has-submenu"><a href="#" data-lesson="seccion">Sección</a>
<button type="button" class="submenu-toggle" aria-label="Expandir o contraer Sección" aria-expanded="false" aria-controls="manual-seccion">▸</button>
<ul id="manual-seccion" hidden><li><a href="#" data-lesson="leccion">Lección</a></li></ul></li></ul></li>
</ul></aside></div>
<script>document.querySelectorAll('[data-lesson]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); window.QuynzaSidebarNav.highlight('aside-nav-curso-iot-container', a.dataset.lesson); }));</script>
</body></html>
```

Con ratón y, en un dispositivo disponible, tacto, expandir y contraer ambos niveles y seleccionar la lección. Repetir con Tab y Shift+Tab, Enter y Espacio; observar foco visible, orden y estado, incluso al cerrar el panel. Comprobar que los enlaces ocultos no reciben foco. Repetir con viewport móvil y comparar visualmente con la presentación existente; el panel conserva su comportamiento responsive. Revisar consola y Network para confirmar que no hay conexiones. El resultado de esta fixture no demuestra compatibilidad con lectores de pantalla ni con los servicios académicos.

## FE-ROB-01.B: componentes compartidos

`node tests/fe-rob-01b-shared-components.cjs` cubre con DOM y respuestas simuladas el inicio temprano y único, solicitudes selectivas y paralelas, fallos HTTP, de red, lectura e inserción, navegación alternativa y control de registro. T16 verifica condiciones básicas de FE-ROB-01.A e INT-09; las suites `fe-rob-01a-initial-render.cjs` e `int-09-dependencies.cjs` siguen siendo necesarias para sus garantías completas. Estas pruebas no se ejecutaron durante la intervención y no sustituyen un navegador real.

Para la validación manual, servir la raíz con un servidor HTTP ya instalado, sin abrir los documentos como archivos. En DevTools, desactivar caché y revisar Network y consola. Comprobar navegación, cabecera y pies, desplegables y registro en páginas públicas y en los tres accesos académicos; no enviar formularios ni usar credenciales reales. Repetir en viewport móvil, con red lenta e imágenes o vídeos pendientes, verificando que los componentes se solicitan antes del evento `load`. Bloquear `/html/nav_header_main.html` desde DevTools y recargar: verificar los enlaces alternativos y que los otros componentes carguen; bloquear también un fragmento secundario por separado. Recargar sin bloqueo y verificar que no haya duplicados, errores inesperados ni solicitudes de fragmentos sin contenedor. Para páginas protegidas, usar exclusivamente backend simulado y datos sintéticos.

El [backend](https://github.com/quynza-sys/backend_quynza_pages/blob/develop/README.md) es la autoridad de contratos HTTP, autenticación del servidor y persistencia. Los resultados que siguen son históricos, con mocks y navegador simulado cuando se indica; no son validaciones de esta reorganización.

## INT-03.5A-R1.3B: cierre de pruebas administrativas

`node tests/int-03.5a-admin-auth.cjs` ejecuta P01–P48 y LOGIN_UNEXPECTED_200;
comprueba identificadores omitidos o duplicados y conserva los límites de tiempo.
Las pruebas usan DOM, red y coordinación simulados; no sustituyen la auditoría
final ni la validación en navegador real.

La cobertura existente de concurrencia se corresponde con estas propiedades:

- R01–R02: exclusión de login/login y login/logout del mismo rol; R03: independencia entre roles.
- R04, R06 y R08: exclusión entre cambios de identidad y consultas de sesión; R05: consultas compartidas simultáneas.
- R07: liberación tras errores; R09 y G09: bloqueo conservador sin Web Locks o almacenamiento.
- R10: invalidación de login anterior cuando se establece el bloqueo negativo.
- G01–G03: solicitudes administrativas compartidas, simultáneas y excluidas por cambios de identidad.
- G04–G07: generación por rol, invalidación, eventos de almacenamiento y descarte de respuestas tardías.
- G08: ocultación y recarga al regresar de bfcache; G10: semántica 401, 403 y 503.

Los enunciados originales C01–C12 no están en el repositorio, por lo que no es
posible asignarles números sin su texto. R01–R10 y G01–G10 prueban las propiedades
anteriores con simuladores cooperativos; no verifican el orden real de Set-Cookie,
el comportamiento entre navegadores o clientes externos, ni la entrega efectiva
de eventos y bloqueos entre pestañas reales. Las operaciones ya enviadas tampoco
se deshacen. Esas validaciones permanecen pendientes en navegador real.

## INT-03.6A: validación local y límites

Las regresiones automatizadas INT-03.5B.2, INT-03.5B.1, INT-03.5A, INT-03.5A-R1.2, INT-03.5A-R1.1, INT-03.4 e INT-02.3 pasaron; INT-02.3 incluye INT-02.1 e INT-02.2. La validación posterior en el commit `87198c0` aprobó en Edge IoT, Lógica y MicroPython con backend simulado.

Los fragmentos curriculares conservan comprobaciones históricas de `logueado-*`: los loaders las insertan mediante `innerHTML`, donde esos scripts no se ejecutan, pero pueden ejecutarse al abrir los archivos directamente. Los flags históricos no autorizan las páginas integradas; se conservan pruebas negativas. Los archivos estáticos no quedan protegidos de acceso directo por el guard visual.

Durante la activación controlada quedan por comprobar las cookies reales de `api.quynza.co`, CORS productivo, la revocación efectiva en Supabase, la coordinación real de `Set-Cookie` entre pestañas y la disponibilidad de las librerías CDN. Una prueba local de Edge con backend simulado no demuestra estas propiedades.

## FE-ROB-01.A: carga visual inicial

`node tests/fe-rob-01a-initial-render.cjs` compara el inventario y los documentos con el commit inicial `b9662dbcb6ea9d9f38d41080de4d581e0d23c23d`; requiere Git y acceso a ese commit. Comprueba recursos, cascada, scripts, componentes, contenido y fragmentos, adem?s de las garant?as est?ticas de INT-09. Ejecutar tambi?n `node tests/int-09-dependencies.cjs`. Estas comprobaciones no prueban el renderizado ni los bytes remotos. No se ejecutaron durante esta intervenci?n.

Para validaci?n manual, servir el sitio desde la ra?z mediante un servidor HTTP local y comparar con el commit inicial servido por separado. En DevTools, desactivar cach?, simular red lenta y recargar: observar primera presentaci?n y orden de solicitudes de fuentes y CSS, comprobar estilos, tipograf?as, navegaci?n y componentes compartidos, y revisar consola y errores SRI. Repetir en escritorio y viewport m?vil. Usar p?ginas p?blicas o un backend simulado; no usar credenciales reales ni efectuar escrituras al backend productivo.

## FE-ROB-04.B: responsive público

La suite focalizada `node tests/fe-rob-04b-public-responsive.cjs` revisa selectores de las correcciones y garantías estáticas representativas. Debe acompañarse de las suites acumuladas, incluidas FE-ROB-01.A, INT-09 y FE-ROB-04.A; no reemplaza sus controles de recursos, SRI, codificación y contenido. No se modificaron las comprobaciones históricas T11/T12 de FE-ROB-01.A ni T13 de INT-09, pues no se cambió HTML. Esta suite no verifica el renderizado ni el funcionamiento en un navegador y no se ejecutó durante la intervención.

Para comparar, servir por HTTP la raíz actual y una copia de trabajo independiente del commit `4834852`, en puertos locales distintos, con un servidor ya instalado (por ejemplo `py -m http.server 8000` desde la raíz). No usar `file://`. Antes de cargar cualquier página, bloquear en DevTools todas las solicitudes a `https://api.quynza.co/*` y cualquier otro origen de backend configurado; mantener el bloqueo durante la revisión, sin credenciales reales ni envío de formularios. Se pueden permitir los CDN visuales existentes; desactivar caché y recargar o usar un perfil/origen local nuevo. La disponibilidad del mapa externo puede comprobarse por separado sin enviar datos al backend.

Comparar inicio, qué hacemos, quiénes somos, índices y detalles de productos y servicios, tractomula, presentaciones y accesos de cursos, contacto y 404. Revisar navegación, cabecera y ambos pies en páginas representativas, también en un documento académico y uno administrativo sin iniciar sesión ni conectarse a servicios. Inspeccionar 320, 390, 768, 992, 993, 1024, 1366 y 1920 px, además de anchos intermedios y orientación horizontal. Revisar escritorio, columnas, scroll horizontal, texto, superposiciones, proporción de imágenes y video, menú y desplegables con ratón, teclado y tacto, foco, formularios y mapa. Repetir en Chromium, Firefox y Safari cuando estén disponibles. Registrar diferencias y fallos observados: la inspección estática no confirma los resultados visuales ni la compatibilidad entre motores.

## FE-ROB-04.D: responsive administrativo

`node tests/fe-rob-04d-admin-responsive.cjs` comprueba estáticamente las reglas locales, identificadores, controles, dependencias y guardas representativas. Su comparación de `admin/` y `js/` entre `1562d84` y `af079d0` es un control histórico de alcance de esta intervención y requiere ambos commits. Las demás comprobaciones representan garantías actuales y no sustituyen las suites INT-02.3, INT-03.5A, INT-05B, INT-08B, INT-09, FE-ROB-01.A y FE-ROB-04.A/B/C. No se ejecutaron pruebas automatizadas ni navegador en esta intervención.

Para una revisión adicional en un entorno autorizado y seguro, revisar login, navegación, dashboard, cursos, editor JSON, mensajes y estadísticas en 320, 390, 768, 992, 1024, 1366 y 1920 px, anchos intermedios y orientación horizontal. Comprobar con teclado, ratón y tacto el cierre de sesión, filtros, acciones, confirmaciones, estados de carga/error/sin datos, legibilidad de textos largos, scroll de cada tabla y editor, gráficas y cambios de tamaño; comparar la distribución de escritorio y registrar navegador y observaciones. Mantener los controles de autorización y evitar credenciales reales y servicios productivos. Las comprobaciones estáticas por sí solas no acreditan validación visual.
# FE-ROB-05.A: concurrencia de lecciones

`node tests/fe-rob-05a-lesson-concurrency.cjs` prepara escenarios locales con promesas controladas para los tres loaders: orden de respuestas, lectura tardía, errores, tres selecciones, repetición, navegación, visitas, contexto de identidad y componentes. Las comprobaciones de accesibilidad y de contratos de progreso son representativas y se complementan con INT-03.5B1/B2, INT-04, INT-06C, INT-08C.2, FE-ROB-02 y FE-ROB-04.C; no sustituyen esas suites. La inicialización de Ace solo aplica a MicroPython. Los simuladores no comprueban navegador real, red, lectores de pantalla ni persistencia real.

T11b comprueba que el progreso reconciliado de A actualiza el menú y su botón mientras B espera y después falla. Los escenarios R2 cubren también el éxito de B, la confirmación después de un error o de recargar A, cambios de contexto, sustitución del botón y acciones explícitas de finalización. Las pruebas de R2 no se ejecutaron durante la intervención.

Los controles históricos de FE-ROB-04.C y D comparan respectivamente `2ee78bd..1562d84` y `1562d84..af079d0`, incluidos los mismos ámbitos protegidos, y requieren esos commits. No examinan cambios posteriores del árbol de trabajo. Las pruebas de esta intervención no se ejecutaron; la revisión integrada de cursos sigue aplazada por DNS. La recuperación de Ace y Skulpt y la carga de bibliotecas quedan para FE-ROB-05.B y C.

## FE-ROB-05.B: resiliencia del editor

`node tests/fe-rob-05b-editor-resilience.cjs` prepara fixtures deterministas que cargan el loader y el runner reales: funcionamiento normal, código y caracteres especiales, Ace ausente o parcialmente inicializado, aislamiento, Skulpt ausente o incompleto, fallo de configuración, error Python, navegación, progreso y respuesta obsoleta. Debe complementarse con FE-ROB-05.A, INT-03.5B.2, INT-08C.2, FE-ROB-02 y FE-ROB-04.C. Las fixtures históricas revisadas no requieren cambios. Estas pruebas no se ejecutaron durante la intervención y no acreditan el comportamiento de las bibliotecas reales ni del navegador.

Para ampliar la cobertura, realizar una comprobación integrada en un entorno autorizado: abrir lecciones con varios bloques, editar, ejecutar y copiar; comprobar salida y errores Python, fallos de Ace y de Skulpt, navegación anterior/siguiente, selección y progreso, incluida una ejecución pendiente durante un cambio de lección. Revisar también consola, presentación y recursos CDN. No consta evidencia individual para todos estos escenarios.

## FE-ROB-05.C: carga de recursos

`node tests/fe-rob-05c-resource-loading.cjs` compara el contenedor de `416f5f76f2e6adf4c7ec82fb1ea400d52d737bb7` contra `799491d588d0e6b0280a2b3cffa3daf24d556773`, permitiendo exclusivamente los tres atributos `defer`. Compara los scripts actuales con los de `416f5f76` y la única etiqueta de progreso incorporada en GEN-03.F; también comprueba orden, ausencia de `async`, inicialización y conservación de servicios. Requiere ambos commits. T10 de FE-ROB-01.A compara el orden y atributos entre `b9662dbcb6ea9d9f38d41080de4d581e0d23c23d` y `3bc46d4d54954e9eb42d300f545c6036dcb13dc3`; T12 sigue comparando el documento actual y normaliza únicamente esos tres atributos. Ejecutar también FE-ROB-01.A/B, FE-ROB-05.A/B, INT-09 y las suites de sesión e integración académica. No se ejecutaron pruebas ni validaciones de navegador durante FE-ROB-05.C.

Cuando se resuelva DNS, comprobar en un entorno autorizado las bibliotecas reales, seguridad, sesión, lecciones y recuperación ante fallos, y medir la carga integrada con herramientas de navegador en condiciones registradas y comparables. No hay mediciones de FCP, LCP, CLS, TBT ni tiempos atribuibles a este cambio.
# FE-ROB-06: comprobaciones preparadas

`tests/fe-rob-06-accessibility-motion.cjs` contiene comprobaciones estáticas de etiquetas, foco y estilos, y fixtures deterministas para el registro, la selección de desplazamiento y el reemplazo de la tabla. Las simulaciones no representan renderizado, teclado real ni tecnologías de asistencia. Las comparaciones estrictamente históricas de FE-ROB-05.C e INT-09 se fijan a sus respectivos commits inicial y final; las demás comprobaciones de comportamiento actual permanecen.

Para ampliar la cobertura, verificar manualmente con teclado, pantalla táctil y lector de pantalla etiquetas, nombres, foco, errores, navegación pública y académica, formularios, operaciones administrativas y editor. Repetir con movimiento normal y reducido y comprobar el funcionamiento de Bootstrap y jQuery. No se afirma conformidad integral WCAG.

FE-ROB-01.A T11 comprueba el alcance histórico entre `b9662dbcb6ea9d9f38d41080de4d581e0d23c23d` y `3bc46d4d54954e9eb42d300f545c6036dcb13dc3` y compara también el árbol actual. T11/T12 verifican y normalizan solo las etiquetas, asociaciones, identificadores y atributos concretos de accesibilidad de FE-ROB-06 antes de comparar estrictamente el resto con `b9662d`; T12 mantiene las excepciones de FE-ROB-02 y FE-ROB-05.C. Estas comprobaciones requieren los commits históricos y no sustituyen la validación funcional o en navegador.

### GEN-02.B — componentes compartidos

`fe-rob-01a-initial-render.cjs` conserva la referencia histórica y limita la excepción actual a los cuatro fragmentos rediseñados; la referencia previa es `aab0890`. `fe-rob-01b-shared-components.cjs` adapta el contenedor simulado a la inicialización progresiva sin retirar las comprobaciones del cargador. `fe-rob-04b-public-responsive.cjs` comprueba controles nativos, destinos, foco, responsive y estados de la nueva navegación en lugar de atributos Bootstrap. Estas comprobaciones estáticas no sustituyen una revisión en navegador con teclado y lector de pantalla.

### GEN-02.B-R3.B — navegación y catálogos

`tests/gen-02b-r3b-navigation.cjs` prepara comprobaciones focalizadas del orden, los controles y destinos de cada grupo, los cuatro índices, los tres accesos académicos y el sitemap público. FE-ROB-01.A mantiene las comparaciones históricas y limita la adaptación del documento actual a los dos índices reemplazados; FE-ROB-01.B, FE-ROB-04.B y FE-ROB-06 actualizan los controles y destinos afectados. No se ejecutaron suites durante esta intervención. Pendiente validar en navegador hover, teclado, Escape, lector de pantalla, pantallas táctiles, cambios de tamaño y fallo de mejora o de carga del fragmento.

### GEN-02.C — página de inicio

`tests/gen-02c-home.cjs` prepara controles estáticos de dependencias, componentes, estructura, metadatos, rutas, imágenes y carga diferida. FE-ROB-01.A T04–T06 y T12 conservan sus comparaciones originales del inicio mediante la versión anterior en `0531971:src/frontend/index.html`; sus controles de inventario, charset, viewport y contenedores siguen examinando el inicio actual. FE-ROB-04.B conserva sus referencias históricas de recursos del inicio en ese mismo commit. Las demás páginas mantienen sus comprobaciones anteriores y T13 de INT-09 ya compara los commits históricos propios de INT-09. Estas referencias requieren los commits disponibles en Git.

No se ejecutaron suites para GEN-02.C. Queda pendiente servir el frontend y comprobar en navegadores reales escritorio y móvil, anchos intermedios, proporciones y carga de imágenes, fragmentos y enlaces, foco y navegación por teclado, lector de pantalla, contraste y movimiento reducido. Las comprobaciones estáticas no demuestran el aspecto ni el comportamiento interactivo.

### GEN-02.D — catálogos públicos

`tests/gen-02d-catalogs.cjs` prepara comprobaciones estáticas focalizadas de rutas, recursos locales, jerarquía, componentes, agrupaciones de servicios, presentaciones de cursos, separación del portal y carga de estilos. GEN-02.B-R3.B conserva sus comprobaciones de navegación y destinos; solo cambia la hoja esperada por cada índice. FE-ROB-01.A mantiene las comparaciones históricas y las excepciones existentes de los índices reconstruidos.

No se ejecutó ninguna suite durante GEN-02.D. Queda pendiente ejecutar las regresiones pertinentes y revisar los tres catálogos por HTTP en navegadores reales, desde 320 hasta 1920 px y anchos intermedios: proporciones y carga de imágenes, desbordamientos, contraste, foco, teclado, lector de pantalla, tacto, navegación alternativa ante fallo del fragmento y enlaces. Estas comprobaciones estáticas no demuestran presentación ni comportamiento real.

### GEN-02.D.R1 — refinamiento visual

Los controles existentes esperan ahora la hoja específica `academic-portal.css` para el portal. No se ejecutaron suites. Queda pendiente revisar también el portal y los tres catálogos en navegadores reales, incluidos tamaños intermedios, imágenes, desbordamientos, contraste, foco, teclado y lector de pantalla, además de ejecutar las regresiones pertinentes cuando se autoricen.

## GEN-02.E: fichas individuales de productos

`node tests/gen-02e-product-details.cjs` comprueba estáticamente rutas, recursos, anclas, contenido, componentes, metadatos, cargador, hojas CSS, ausencia de dependencias heredadas, dimensiones de imágenes y video. FE-ROB-01.A T04–T06 y T12 conservan sus comparaciones históricas de las tres fichas mediante `7f114a04bbdbcdb1648c1991457eb63993f58c18:src/frontend/products/`; la referencia de inicio permanece en `0531971` y las demás páginas mantienen sus comparaciones previas. Inventario, UTF-8, viewport y componentes compartidos siguen verificando los archivos actuales. Estas referencias requieren los commits disponibles en Git. FE-ROB-04.B conserva su comprobación del video y sus referencias originales, e INT-09 T10 compara commits históricos, no el árbol actual. No se ejecutaron suites durante GEN-02.E.R1.

Pendiente: ejecutar las suites modificadas y las regresiones pertinentes; servir `src/frontend` y revisar las tres rutas en navegador a 320, 390, 768, 992, 1024, 1366 y 1920 px, incluyendo anchos intermedios. Comprobar proporciones, desbordamientos, foco, teclado, navegación alternativa con el fragmento de navegación bloqueado y controles del video. Las comprobaciones estáticas no acreditan el diseño ni la interacción real.

## GEN-02.F: fichas individuales de servicios

`tests/gen-02f-service-details.cjs` prepara controles de rutas, capacidades, beneficios, anclas, componentes, metadatos, símbolos del catálogo, recursos locales y estilos adaptables. FE-ROB-01.A conserva sus aserciones históricas y usa para las cinco fichas la versión previa `8777bfac492f8a69371292c459dd96cac149cdaf`; las referencias de inicio y productos permanecen intactas y los controles actuales de inventario, UTF-8, viewport y componentes continúan vigentes. La comparación histórica requiere los commits disponibles en Git.

No se ejecutaron suites durante GEN-02.F. Quedan pendientes las suites modificadas y regresiones pertinentes, y una revisión por HTTP en navegadores reales de las cinco rutas entre 320 y 1920 px y anchos intermedios: desbordamientos, símbolos, contraste, foco, teclado, lector de pantalla, táctil, enlaces y navegación alternativa al fallar el fragmento. Las comprobaciones estáticas no acreditan presentación ni interacción real.

### GEN-02.F-R1 — metadatos sociales

Las cinco fichas usan imágenes locales específicas en `og:image` y `twitter:image`, con URLs absolutas. La comprobación GEN-02.F verifica ambas referencias y la existencia de cada archivo. No se ejecutaron suites durante esta corrección.

## GEN-02.G: fichas públicas de cursos

`tests/gen-02g-course-details.cjs` prepara controles estáticos de rutas, anclas, textos originales, beneficios, relacionados, accesos existentes, ausencia de acceso de IA, metadatos, dimensiones de imágenes, semántica, recursos y dependencias. Compara los contenidos con `dc19855` y requiere ese commit disponible. FE-ROB-01.A T04–T06 y T12 usan `dc19855` exclusivamente para las cuatro presentaciones reconstruidas; conservan las demás referencias y aserciones, mientras inventario, UTF-8, viewport y componentes compartidos siguen verificando los documentos actuales. Se revisaron también FE-ROB-01.B, FE-ROB-04.B, INT-09 y las pruebas de navegación y catálogos: sus comprobaciones y referencias no requieren cambios.

No se ejecutaron suites durante GEN-02.G. Quedan pendientes GEN-02.G, FE-ROB-01.A y las regresiones pertinentes, además de revisar las cuatro rutas servidas por HTTP en navegadores reales desde 320 hasta 1920 px y anchos intermedios: desbordamientos, proporciones, contraste, foco, teclado, lector de pantalla, tacto, enlaces, accesos y navegación alternativa al fallar el fragmento. Los controles estáticos no acreditan presentación, accesibilidad ni interacción reales.

## GEN-02.H: páginas institucionales

`tests/gen-02h-institutional.cjs` prepara controles de contenido y anclas frente a `73a3f7c`, destinos, recursos, metadatos, estructura, componentes, hojas y dependencias. FE-ROB-01.A T04–T06 y T12 utilizan `73a3f7c` exclusivamente para las dos páginas institucionales reconstruidas; sus demás referencias y aserciones se conservan, y los controles de inventario, charset, viewport y componentes siguen examinando las páginas actuales. Ambas comparaciones requieren el commit disponible. Se inspeccionaron FE-ROB-04.B, INT-09 y las pruebas de navegación: sus referencias y comprobaciones no requieren adaptación.

No se ejecutaron suites en esta intervención. Quedan pendientes GEN-02.H, FE-ROB-01.A y las regresiones pertinentes, además de revisar ambas rutas por HTTP entre 320 y 1920 px y anchos intermedios: secuencia conectada, desbordamientos, contraste, foco, teclado, lector de pantalla, tacto, enlaces y navegación alternativa ante fallos del fragmento. Los controles estáticos no acreditan presentación, accesibilidad ni interacción reales.

## GEN-02.I: contacto

`tests/gen-02i-contact.cjs` prepara comprobaciones del contrato HTML, estados CSS, scripts, recursos, datos, mapa, redes y metadatos. FE-ROB-01.A conserva sus comparaciones y usa `dbe3473` exclusivamente para la comparación histórica de contacto; sus comprobaciones actuales de inventario, charset, viewport y componentes siguen vigentes. FE-ROB-04.A conserva la comprobación actual de viewport y verifica los recursos heredados de contacto e inicio en sus respectivas versiones previas (`dbe3473` y `0531971`). Las referencias históricas requieren esos commits disponibles. Se inspeccionaron INT-07.B, su prueba de navegador, FE-ROB-04.B e INT-09 sin modificar sus aserciones.

No se ejecutaron suites ni se enviaron mensajes en esta intervención. Quedan pendientes GEN-02.I, INT-07.B y las regresiones pertinentes, además de revisar por HTTP en navegadores reales entre 320 y 1920 px y anchos intermedios: desbordamientos, mapa, foco, contraste, teclado, lector de pantalla, tacto, navegación alternativa y estados del formulario con respuestas simuladas. Las comprobaciones estáticas no acreditan presentación ni interacción reales.
## GEN-03.D: interfaz de aprendizaje

`tests/gen-03d-learning-interface.cjs` prepara controles estáticos del aula, aislamiento y carga CSS, menú, controles, editor, sesión y seguridad. Compara scripts y archivos funcionales con `41e1c00` y preserva la comprobación histórica del alcance de los cursos entre `41e1c00` y `d3f697c`; requiere Git y ambos commits. `tests/gen-03c-academic-navigation.cjs` normaliza exclusivamente las clases y hojas nuevas al conservar su comparación histórica con `e7b478e`. No se ejecutaron suites durante esta intervención; quedan pendientes estas pruebas y las regresiones relevantes de navegación, sesión, progreso, concurrencia y resiliencia del editor (FE-ROB-02, FE-ROB-04.C, FE-ROB-05.A/B/C e INT-03.5B/INT-06C/INT-08C.2). La inspección estática no demuestra presentación, accesibilidad ni funcionamiento real.

En un entorno autorizado con backend simulado y sin credenciales reales, revisar por HTTP a 320, 390, 768, 992, 993, 1024, 1366 y 1920 px y anchos intermedios: menú abierto y colapsado, espacio recuperado, títulos largos, niveles abiertos, selección y completadas; foco, teclado, lector de pantalla y tacto; tablas, MathML, imágenes, videos, enlaces y desbordamientos locales. Comprobar `:has()` en navegadores de destino. Verificar navegación anterior/siguiente, ausencia de botones aplicables, marcar y desmarcar y recuperación del progreso. Probar Ace y Skulpt disponibles y fallidos, varios editores, copia, salida y errores, cambios rápidos de lección, historial, acceso denegado y expiración o revocación de sesión. Registrar resultados y ejecutar las regresiones pendientes cuando se autorice.

## GEN-03.E: homologación de aulas

`tests/gen-03e-course-homologation.cjs` prepara controles estáticos de la estructura y hojas comunes, extracción de distribución, editor exclusivo, contratos HTML y scripts, controladores, seguridad e integridad de currículos y fragmentos frente a `fdb26cc`. Requiere Git y ese commit. GEN-03.D utiliza ahora `academic-classroom.css` y GEN-03.C normaliza las clases de presentación de las tres aulas sin retirar sus demás aserciones. No se ejecutaron suites durante GEN-03.E.

Queda pendiente ejecutar GEN-03.C/D/E y las regresiones de sesión, derechos, progreso, navegación, concurrencia y editor indicadas arriba. Repetir la revisión visual e integrada descrita para los tres cursos; incluir el indicador de usuario de IoT y Lógica, diagramas, tablas de verdad, MathML, código, multimedia, mensajes de error y enlaces `data-lesson`. La inspección estática de una muestra no acredita el aspecto ni la interacción real de todas las lecciones.

## GEN-03.F: seguimiento del progreso

`tests/gen-03f-academic-progress.cjs` prepara escenarios con DOM, almacenamiento y API simulados: currículo vacío, parcial y completo, duplicados, registros históricos, módulos, cambios y reconciliación, fallos, observadores, identidad, respuestas antiguas, foco y contratos. GEN-03.D compara sus archivos funcionales históricos entre `41e1c00` y `d3f697c`, y sigue comprobando los servicios actuales que no cambian; GEN-03.E verifica sus controladores históricos entre `fdb26cc` y `7762fd6` y conserva controles actuales. GEN-03.C normaliza únicamente las dos nuevas referencias de presentación. Estas comparaciones requieren los commits históricos disponibles en Git.

No se ejecutaron suites ni se abrió un navegador durante GEN-03.F. En una ejecución manual posterior, usar `node --test tests/gen-03f-academic-progress.cjs tests/gen-03c-academic-navigation.cjs tests/gen-03d-learning-interface.cjs tests/gen-03e-course-homologation.cjs` y `node tests/int-08c2-progress-consistency.cjs`; ejecutar también las regresiones de navegación, sesión, derechos y concurrencia pertinentes. Con `scripts/run_local.sh`, backend simulado y sin credenciales reales, revisar en los tres cursos el resumen y los módulos, el menú expandido y contraído, marcar y desmarcar con teclado, foco, lector de pantalla, respuestas tardías, fallo de lectura, almacenamiento no disponible, sincronización y pérdida de sesión o derechos. Comprobar distintos tamaños de pantalla y contrastes. Las comprobaciones estáticas no acreditan el aspecto ni el funcionamiento integrado.

### GEN-03.F.R1: compatibilidad de fixtures de concurrencia

Los tres loaders asignan `dataset.lesson` al crear el botón de finalización. La fixture de FE-ROB-05.A no proporcionaba `dataset` en los elementos creados, por lo que los escenarios que usan el botón real alcanzaban una excepción durante la carga. Se añadió un objeto `dataset` a esos elementos y a la clase de elementos simulados de FE-ROB-05.B; esta última sustituye la inserción del botón en sus escenarios. Se conservaron las aserciones y los controladores reales ya utilizados. En la revisión estática, FE-ROB-02, INT-03.5B.2, INT-05B, INT-08C.2 y GEN-03.F ya proporcionan `dataset` en las rutas relacionadas; FE-ROB-05.C solo realiza comprobaciones estáticas.

En GEN-03.F.R1 no se ejecutaron suites ni se abrió un navegador. Queda pendiente ejecutar FE-ROB-05.A/B y las regresiones pertinentes cuando se autorice; la inspección estática no confirma por sí sola que los escenarios pasen.

### GEN-03.F.R2: comparación histórica de recursos

FE-ROB-05.C conserva intacta la comparación completa entre `799491d5` y `416f5f76`. Para los scripts actuales añade a la lista histórica únicamente la etiqueta exacta de `/js/academico/progress-view.js`, una vez después de `progreso_state.js` y antes de `loader_micropython.js`; el resto de etiquetas y su orden siguen comparándose íntegramente. Se mantienen las comprobaciones existentes de recursos, guardas y carga.

La revisión estática focalizada de FE-ROB-06, INT-09, INT-08C.2 y GEN-03.C/D/E no identificó otra incompatibilidad histórica que requiera adaptación por GEN-03.F: INT-09 usa referencias históricas fijas y GEN-03.C/D/E ya contemplan los cambios de progreso. No se ejecutaron suites ni se abrió un navegador; quedan pendientes FE-ROB-05.C y las regresiones posteriores. La revisión por lectura no acredita que pasen.

# GEN-03.G: rutas académicas

`tests/gen-03g-academic-routes.cjs` prepara comprobaciones estáticas y escenarios con DOM y sesión simulados para accesos, registro individual, pérdida de sesión, cierre confirmado o incierto, cuenta sin derechos, destinos fijos y conservación de controladores, aulas, contenido y administración frente a `4443844`. Requiere Git y ese commit. GEN-02.G, GEN-03.C/D/E e INT-03.5B.2 adaptan únicamente las rutas y normalizaciones afectadas; conservan sus restantes comprobaciones. La revisión posterior de FE-ROB-01.A detectó una comparación adicional afectada, corregida en GEN-03.G.R1 como se indica abajo; en FE-ROB-05.C, INT-06C e INT-09 no se identificaron cambios necesarios por estas rutas.

No se ejecutaron suites ni se abrió navegador en esta intervención. Cuando se autorice, ejecutar `node --test tests/gen-03g-academic-routes.cjs tests/gen-03a-academic-login.cjs tests/gen-03b-academic-dashboard.cjs tests/gen-03c-academic-navigation.cjs tests/gen-03d-learning-interface.cjs tests/gen-03e-course-homologation.cjs tests/gen-03f-academic-progress.cjs` y, por separado, `node tests/gen-02g-course-details.cjs`, `node tests/int-03.5b2-academic-integration.cjs`, `node tests/int-06c-course-access.cjs`, `node tests/fe-rob-01a-initial-render.cjs`, `node tests/fe-rob-05c-resource-loading.cjs` y `node tests/int-09-dependencies.cjs`, además de las regresiones de sesión, progreso y navegación pertinentes.

Con `scripts/run_local.sh`, backend simulado y cuentas sin credenciales reales, comprobar las tres fichas, el acceso existente y los registros con código válido e inválido; probar cada aula con y sin derechos, cambio de cuenta desde Mis cursos, expiración y pérdida de sesión, cierre confirmado e incierto, avisos sin repetición y recarga con sesión activa o bloqueada. Verificar enlaces profundos, parámetros de lección, historial, anterior/siguiente, página de ejercicios y administración. Revisar teclado, foco y tamaños de pantalla. Las pruebas simuladas y la inspección estática no acreditan el funcionamiento integrado ni la presentación real.

# GEN-03.H.1: registro simulado aislado

`tests/gen-03h1-preview-register.cjs` prepara comprobaciones de los tres códigos, errores y consumo, login posterior, derechos, progreso por identidad, restablecimiento, escenarios anteriores, bloqueo de red y compatibilidad estática de los formularios. `devtools/preview/check-resources.cjs` conserva las comprobaciones de la caché verificada ampliada. Quedan pendientes, por instrucción, `node --test tests/gen-03h1-preview-register.cjs` y `node devtools/preview/check-resources.cjs`, además de las regresiones académicas y de sesión pertinentes; no se ejecutaron suites ni navegador. La inspección estática no acredita la integración visual o funcional.

Para la revisión manual, preparar la caché actualizada y seguir el procedimiento de [credenciales ficticias](../devtools/README.md#credenciales-y-códigos-de-activación-ficticios): iniciar `bash scripts/run_local.sh --scenario sin-sesion`, registrar cuentas distintas en el formulario unificado seleccionando cada curso, comprobar códigos incorrectos, incompatibles y usados, usuario duplicado, contraseña inválida, derechos por producto y progreso aislado, logout y reinicio. Con `backend-indisponible`, comprobar el fallo de red del registro. Verificar también que se bloquean las URL externas no enumeradas y que siguen funcionando los escenarios anteriores. No emplear el modo `--static` para estas pruebas.

# GEN-03.G.R1: alcance histórico de homologación

GEN-03.E conserva la comparación de alcance desde `fdb26cc`: entre esa referencia y `4443844` solo aparecen los tres índices de aula, y en el árbol actual se admite además `curso_micropython/contenido/ejercicios.html`. Ese archivo se compara completo con `4443844`, sustituyendo exactamente una vez el destino de autenticación y el enlace de cambio de cuenta autorizados; cualquier otra diferencia falla. Se mantiene la detección de archivos adicionales y no versionados en los directorios de contenido. Se requieren Git y ambas referencias.

La inspección focalizada también detectó que FE-ROB-01.A T12 compara el documento completo de ejercicios con su referencia histórica. Normaliza ahora exclusivamente esos dos cambios, con una aparición obligatoria de cada uno, y conserva la comparación completa. La revisión por lectura de GEN-02.B-R3.B, GEN-02.G, GEN-03.A/B/C/D/F/G, INT-03.5B.2, INT-06C, FE-ROB-05.C e INT-09 no identificó otra incompatibilidad por el destino o el archivo de ejercicios. El usuario informó que GEN-03.G aprobó seis pruebas y GEN-03.F nueve antes de esta intervención; esas ejecuciones no verifican los cambios de GEN-03.G.R1.

En GEN-03.G.R1 solo se realizaron inspección estática, comprobaciones sintácticas y `git diff --check`; no se ejecutaron suites ni se abrió un navegador. Quedan pendientes GEN-03.E y FE-ROB-01.A, junto con las regresiones indicadas arriba. La revisión estática no acredita que pasen.

# GEN-03.H.2: registro académico unificado

`tests/gen-03h2-academic-registration.cjs` prepara escenarios con el controlador real, DOM simulado, mensajes seguros y el simulador H.1: alternancia y foco, los tres cursos, contrato y validación UTF-8, errores y confirmación incierta, concurrencia y respuestas obsoletas, limpieza, sesión y dashboard. GEN-03.A, GEN-03.C y GEN-03.G adaptan sus fixtures al nuevo formulario; GEN-03.A sustituye únicamente la prohibición histórica de registro por una comprobación de su estado inicial. Las rutas y controladores anteriores conservan sus verificaciones.

GEN-03.H.2.R1 amplía la cobertura de los límites inclusivos en bytes, caracteres multibyte y todos los controles prohibidos para código, usuario y contraseña, además de comprobar el envío sin transformar. La prueba H.1 cubre las restricciones equivalentes del simulador y que los fallos no consumen el código ficticio. Son casos preparados; no se ejecutaron durante esta intervención.

Por instrucción no se ejecutaron suites ni navegador. Cuando se autorice, ejecutar `node --test tests/gen-03h2-academic-registration.cjs tests/gen-03h1-preview-register.cjs tests/gen-03a-academic-login.cjs tests/gen-03b-academic-dashboard.cjs tests/gen-03g-academic-routes.cjs` y las regresiones académicas, de sesión y navegación pertinentes. Revisar manualmente con `bash scripts/run_local.sh --scenario sin-sesion` y las cuentas ficticias de `devtools/README.md`: registro para cada curso, errores y código usado, ingreso posterior, derechos, progreso y cierre. Revisar también fallo de red, cambios de sesión entre pestañas, teclado, lector de pantalla, foco y desbordamiento en distintos tamaños. El simulador y el análisis estático no acreditan el comportamiento del backend productivo, la integración real ni la presentación visual.

## GEN-03.H.2.R2: homologación de derechos

Las pruebas H.1 y H.2 preparan los cuatro casos de los dos códigos QMT-020 con MicroPython o IoT como selección inicial y comprueban ambos derechos tras ingresar. También cubren QLT-010 con solo Lógica Digital, selecciones incompatibles que no consumen el código y la independencia de los dos códigos QMT. Se conservan los casos de unicidad, consumo, validación UTF-8, aislamiento de identidad y progreso y restablecimiento. Cuando se autorice, ejecutar `node --test tests/gen-03h1-preview-register.cjs tests/gen-03h2-academic-registration.cjs` y las regresiones indicadas arriba. En una revisión manual posterior con el simulador, repetir ambas selecciones QMT para ambos códigos, comprobar los dos cursos habilitados y los rechazos sin consumo, además de los derechos exclusivos de QLT. Cada código se restablece al reiniciar el simulador.

En esta intervención solo se realizan comprobaciones sintácticas y revisión estática; no se ejecutan suites ni se abre navegador. GEN-03.I queda pendiente para activar nuevos productos y derechos desde una cuenta académica existente.

## GEN-03.I.3: activación adicional simulada

`tests/gen-03i3-preview-activation.cjs` prepara casos para activación en ambos sentidos, cuenta sin cursos, derechos parciales o existentes, códigos inválidos y consumo compartido con registro, sesiones inválidas, validación UTF-8, identidad y progreso aislados, sesión actualizada, 429 con espera, resultados inciertos y reinicio. También comprueba escenarios previos y elementos del aislamiento. GEN-03.H.1 conserva sus comprobaciones y adapta la expectativa de acción inválida al nuevo contrato HTTP.

Por instrucción no se ejecutaron suites ni se abrió un navegador. Cuando se autorice, ejecutar:

```bash
node --test tests/gen-03i3-preview-activation.cjs tests/gen-03h1-preview-register.cjs tests/gen-03h2-academic-registration.cjs
node devtools/preview/check-resources.cjs
```

Para revisión visual posterior, iniciar `bash scripts/run_local.sh --scenario logica`, `--scenario micropython-iot`, `--scenario tres-cursos`, `--scenario sin-cursos` y `--scenario sin-sesion`. Repetir con `--scenario activacion-limite`, `--scenario activacion-incierta-con-derechos` y `--scenario activacion-incierta-sin-cambios`: comprobar 429 y `Retry-After`, ambos 503 y la sesión posterior. [La guía del simulador](../devtools/README.md#activación-adicional-simulada) incluye el procedimiento manual y los resultados esperados. La revisión simulada no acredita la API desplegada ni la migración productiva.

## GEN-03.I.4: activación desde el dashboard

`tests/gen-03i4-dashboard-activation.cjs` prepara comprobaciones del formulario, contratos y validación, activación con las fixtures existentes, derechos verificados, identidad y progreso, errores conocidos, límites, resultados inciertos, comprobación de sesión, concurrencia y respuestas obsoletas. También verifica que la consulta de sesión no anide el bloqueo de la operación. No se modificaron fixtures del simulador.

Por instrucción no se ejecutaron suites ni navegador. Cuando se autorice, ejecutar:

```bash
node --test tests/gen-03i4-dashboard-activation.cjs tests/gen-03i3-preview-activation.cjs tests/gen-03h2-academic-registration.cjs tests/gen-03a-academic-login.cjs tests/gen-03b-academic-dashboard.cjs tests/gen-03c-academic-navigation.cjs tests/gen-03g-academic-routes.cjs tests/int-03.5a-r1.1-session-locks.cjs tests/int-07b-contact.cjs
```

Realizar después la revisión manual descrita en [el simulador](../devtools/README.md#activación-adicional-simulada), incluyendo los ocho escenarios solicitados, teclado, foco, móvil, movimiento reducido, cierre y cambios entre pestañas durante una operación. Comprobar también la recuperación tras un fallo de sesión posterior y las respuestas 429 con y sin cabecera visible. El backend actual establece `Retry-After` sin exponerlo explícitamente por CORS. La simulación no acredita la correcta aplicación de la migración ni el funcionamiento del backend productivo; la migración aún no está aplicada en Supabase productivo.

## GEN-03.I.4.R1: compatibilidad histórica

GEN-03.G comparaba íntegramente `auth_session.js` y `api_client.js` con `4443844`, por lo que rechazaba el bloqueo exclusivo y el tratamiento de `Retry-After` para activaciones autorizados en GEN-03.I.4. La comparación sigue siendo completa: construye cada expectativa desde la referencia histórica mediante sustituciones literales cuyos bloques deben aparecer exactamente una vez. GEN-03.C, GEN-03.D y GEN-03.E tenían la misma incompatibilidad y conservan sus propias referencias y comprobaciones mediante la misma adaptación. Se restauró el BOM UTF-8 original de `auth_session.js`.

Una espera cuya fecha final supera el límite de enteros seguros queda bloqueada de forma conservadora, en vez de recortarse y desbloquearse antes de tiempo. Los temporizadores siguen divididos en intervalos como máximo de 2147483647 ms y no envían solicitudes automáticamente. Se preparó una prueba focalizada para esperas largas y extremas; no se ejecutó ninguna suite. Quedan pendientes las suites anteriores, incluidas GEN-03.D y GEN-03.E, y la revisión manual indicadas arriba cuando se autoricen.

## GEN-03.I.4.R2: retirada definitiva de accesos individuales

Las secciones anteriores describen las condiciones de sus respectivas etapas. Los formularios individuales están retirados definitivamente; las instrucciones operativas vigentes están aquí y en la guía del simulador.

`tests/gen-03i4-r2-remove-legacy-auth.cjs` prepara comprobaciones de los documentos de compatibilidad, enlaces activos, eliminación de controladores, formulario unificado, sesión autoritativa, bloqueos, derechos, progreso, administración, dependencias y simulador. Compara el código conservado con `9795d83` y exige sustituciones exactas para los bloques retirados. Las pruebas históricas afectadas conservan sus escenarios anteriores mediante esa referencia explícita; se requieren Git y los commits históricos indicados por cada suite. Los escenarios históricos sobre controladores eliminados no comprueban el frontend actual, cubierto por GEN-03.A/H.2/I.4 y R2.

Por instrucción no se ejecutaron suites ni navegador. Cuando se autorice, ejecutar R2 y las regresiones GEN-02.B-R3.B, GEN-02.G, GEN-03.A/B/C/G/H.1/H.2/I.3/I.4, FE-ROB-01.A/01.B/04.B/06 e INT-02.1/03.4/03.5A/03.5B.2/06C/09, además de las pruebas de sesión, bloqueos y progreso. Revisar manualmente con el simulador aislado las tres rutas históricas con parámetros, su enlace sin JavaScript, registro y login con las cuentas y códigos ficticios, sesión existente, activación, derechos, progreso, cierre, errores y administración. La inspección estática no acredita el comportamiento integrado ni visual.

### GEN-03.I.4.R2.1: inventario de archivos protegidos

El inventario de R2 usa Git para incluir archivos registrados y nuevos no ignorados, sin contar dependencias ni cachés ignoradas. Los archivos históricos siguen comparándose íntegramente con `9795d83`: su ausencia o modificación falla, incluso si un patrón de exclusión los afecta, y el inventario detecta archivos adicionales no ignorados. La revisión de la suite no identificó otro inventario comparable. En R2.1 solo se realizaron comprobaciones estáticas y sintácticas y `git diff --check`; no se ejecutaron suites ni navegador.
# GEN-04.A: interfaz administrativa

`node tests/gen-04a-admin-interface.cjs` comprueba estructura y rutas, controles, contratos de sesión, accesibilidad básica, reglas responsive y aislamiento de las fixtures administrativas. Es una prueba automatizada local, no acredita el aspecto, el teclado, el lector de pantalla ni el backend real. En esta intervención no se ejecutaron suites por restricción de ejecución; las comprobaciones realizadas se limitan a sintaxis, inspección estática y `git diff --check`.

Para la revisión manual posterior, usar el escenario `admin-local` descrito en [devtools](../devtools/README.md). Comprobar ingreso erróneo y correcto, navegación y sección activa, cierre e ingreso posterior, cursos y mensajes ficticios, estados de estadísticas, foco con teclado y anchos de escritorio y móvil. Los recursos CDN bloqueados pueden limitar la presentación y los gráficos.

## GEN-04.B: mensajes administrativos

Se preparó `node tests/gen-04b-admin-messages.cjs` para comprobar estructura, indicadores, orden, búsqueda, filtros, detalle como texto, lectura, eliminación, confirmación, consulta vacía, errores, respuestas inesperadas, operaciones inciertas, concurrencia, cambios de contexto y fixtures. Se adaptaron pruebas históricas que dependían de la tabla o de una única fixture. Estas pruebas son simuladas y no acreditan el comportamiento del servicio real.

Por restricción de esta intervención no se ejecutaron suites ni se abrió un navegador. Quedan pendientes GEN-04.B y las regresiones GEN-04.A, FE-ROB-04.D/06 e INT-02.3/03.5A/08B. En `admin-local`, revisar además filtros y fechas, estados vacío y de error, selección sin marcar como leído, lectura y eliminación, HTML aparente, textos largos, foco y navegación con teclado y lector de pantalla, móvil, movimiento reducido y cambios de sesión entre pestañas. La inspección estática y la sintaxis no sustituyen esa validación.
# GEN-04.C

Se preparó `tests/gen-04c-curriculum-editor.cjs` para validación del atributo, herencia, rehabilitación, cálculo, fuentes y controles. No se ejecutaron suites ni navegador. La revisión visual, accesible, de concurrencia, errores y flujos integrados del editor y simulador sigue pendiente.

## GEN-04.C.R2: homologación de pruebas históricas

INT-02.2, INT-03.5.B1, INT-05.B e INT-06.C esperan disponibilidad desconocida cuando falla la consulta autorizada del currículo: no se acepta la caché ni el archivo estático y se conservan los datos existentes. El escenario opcional de Edge de INT-02.2 comprueba el aviso y que no se soliciten lecciones ni progreso. INT-03.5.B2 simula `available`, verifica el filtrado y el bloqueo de inicialización y visitas ante indisponibilidad. GEN-03.F conserva el historial de una lección deshabilitada, comprueba que no pueda escribirse y que vuelva a estar disponible al rehabilitarla.

INT-02.3, INT-03.5.A e INT-05.B usan filas con `updated_at`, importación al borrador y guardado explícito con `expected_updated_at`. GEN-04.C amplía el DOM simulado para comprobar JSON y editor visual, descarte, importación sin escritura, bloqueo durante la escritura, rechazo, conflicto, fallo incierto y revisión de la versión recuperada. INT-08.B se revisó: sus escenarios son de mensajes y estadísticas y no instancian el editor de cursos. FE-ROB-02 conserva y comprueba la navegación especial de recopilación y glosario; también se mantiene la cobertura focalizada de disponibilidad efectiva y navegación de R1.

GEN-03.D/E/G e I.4.R2 mantienen las referencias originales y la comparación íntegra de los archivos protegidos. `tests/helpers/gen-04c-authorized.json` registra exclusivamente los cambios locales autorizados de GEN-04.C respecto a `86d66f4f6b4d97a28a2f8773190f04e5f7bfa162`; el helper exige que cada bloque y su contexto coincidan una sola vez antes de comparar el archivo completo. GEN-03.G conserva el control administrativo histórico hasta `4fa789b342c2b50597c171c3bbaebb817c6654d1` y compara el inventario y contenido actuales con la referencia fija posterior a GEN-04.A/B más esos bloques. Se requieren Git, estas referencias y las indicadas por cada suite. Los controles entre commits históricos siguen acreditando su etapa, no la ejecución actual.

En GEN-04.C.R2 no se ejecutaron suites ni se abrió navegador, por instrucción. Se revisaron las suites de `tests/`, la sintaxis y `git diff --check`; estas comprobaciones no demuestran que los escenarios preparados pasen. Cuando se autorice, ejecutar las suites afectadas y las regresiones de sesión, derechos, progreso y navegación; ejecutar INT-02.2 con `--edge` solo cuando también se autorice abrir el navegador. La validación integrada y visual del editor y el simulador permanece pendiente.

## GEN-04.D: incompatibilidades históricas pendientes

Las pruebas anteriores que esperan que `create` conserve exactamente el JSON enviado deben actualizarse para el metadato de borrador. Las pruebas de `save` y `courses_upload` que simulan una actualización sin lectura previa ni filtro por versión necesitan modelar la consulta y la comparación de `updated_at`. Los escenarios académicos que suponen que todo derecho implica una respuesta curricular disponible deben distinguir `COURSE_UNAVAILABLE` de pérdida de derechos. Las pruebas que comparan literalmente la lista administrativa pueden requerir los nuevos estados ficticios. Estas incompatibilidades se revisarán en el punto de control posterior a GEN-04.F; no se han ejecutado ni adaptado suites históricas aquí. Se preparó `tests/gen-04d-course-management.cjs` y no se ejecutó.

## GEN-04.F: analítica académica y control pendiente

Se preparó `tests/gen-04f-admin-analytics.cjs` para el contrato consolidado, filtros, actualización, valores nulos y cero, unidades, estados, lecciones, errores, respuestas obsoletas, sesión y simulador. La interfaz utiliza barras HTML y tablas, sin instancias de Chart.js que destruir. Por instrucción, no se ejecutaron suites ni se abrió navegador; quedan pendientes las pruebas automatizadas y la revisión integrada, visual, responsive, de teclado, accesibilidad, sesión y concurrencia en el control consolidado GEN-04.D/E/F.

La suite histórica `int-08b-admin-consistency.cjs` (B08–B12) espera funciones globales antiguas, nueve solicitudes y gráficos y tablas retirados; requiere homologación para el contrato académico. `fe-rob-04d-admin-responsive.cjs` contiene expectativas de las rejillas anteriores. Otras pruebas que comparen literalmente el HTML, selectores o implementación histórica de estadísticas también pueden requerir revisión. Se conservan sin modificar ni ejecutar; las incompatibilidades GEN-04.D ya documentadas siguen pendientes.

La revisión debe verificar valores nulos, cursos no evaluables, filtros rápidos, pérdida de sesión, errores 503 y ausencia de datos. Las lecturas paginadas del motor son separadas y no forman una instantánea transaccional única; el simulador no valida el backend real.
# GEN-04.F.R1: revisión de compatibilidad

Las fixtures históricas de backend requerían títulos para creación, versiones existentes y respuestas diferenciadas para lectura y escritura; la importación comparte ahora el contrato de guardado. La comparación de `100/6` usa tolerancia absoluta de `1e-10` para absorber redondeo de coma flotante sin cambiar el valor esperado. Las verificaciones de frontend actualizadas identifican la nueva interfaz en vez de exigir gráficos retirados; se mantienen comprobaciones de guardas, rutas y dependencias. La regla global de cuadrícula aplicada a `main` era una regresión visual productiva.

Los cambios de concurrencia curricular siguen limitados al control de versión implementado, sin garantizar una transacción entre lecturas y escritura fuera de ese alcance. La analítica usa lecturas separadas y no constituye una instantánea transaccional. Las pruebas automatizadas y la revisión visual quedan a cargo del responsable, conforme a las restricciones de esta intervención.

La consolidación de las suites históricas no está completa: aún deben revisarse `gen-03g-academic-routes`, `gen-03i4-r2-remove-legacy-auth`, `int-02.3-resiliencia` e `int-08b-admin-consistency`, incluidas sus comparaciones integrales y funciones estadísticas retiradas. Las demás adaptaciones preparadas tampoco han sido ejecutadas; sus resultados siguen sin verificarse.

## GEN-04.F.R1.1: adaptación de regresiones históricas de frontend

Se prepararon las cinco correcciones solicitadas. FE-ROB-04.D reconoce la regla agrupada de la cabecera y sigue comprobando su ajuste responsive. GEN-04.A comprueba que cada página protegida carga `admin.css`, que esta hoja oculta `[hidden]` y que la guarda usa el rol administrativo por defecto y controla la visibilidad. GEN-03.G incorpora únicamente `analytics.css` y `courses.css` al inventario: `tests/helpers/gen-04-admin-authorized.json` fija íntegramente ambas hojas y los bloques administrativos autorizados respecto a `86d66f4f6b4d97a28a2f8773190f04e5f7bfa162`; el helper exige coincidencia única y compara todos los archivos completos. Las referencias históricas y los controles de rutas y aulas se conservan.

GEN-03.I.4.R2 mantiene las comparaciones completas y admite mediante sustituciones únicas la ocultación inicial de los enlaces y la comprobación autoritativa de disponibilidad, incluido `409 COURSE_UNAVAILABLE` y el mensaje que conserva el derecho académico. Las comprobaciones de sesión, bloqueos, activación, progreso y retirada legacy permanecen. INT-08.B conserva B01–B07 y adapta B08–B12 a una fixture VM con `window`, la guarda y el contrato `academic-v1`: consistencia, cero y nulo, error de red y 503, datos vacíos, incompletos o incompatibles, respuestas obsoletas, pérdida de sesión y texto seguro sin resultados inventados.

Esta intervención no modifica código productivo ni backend y no identificó una nueva regresión productiva durante la inspección. Por instrucción solo se verifican sintaxis y `git diff --check`; no se ejecutan suites ni navegador. Por tanto, la preparación de las cinco adaptaciones no acredita que las pruebas o la integración aprueben; quedan pendientes de ejecución autorizada. Esta sección actualiza el estado de las cinco incompatibilidades descritas en las secciones anteriores, sin atribuir resultados nuevos a otras suites.

GEN-04.H prepara `tests/gen-04h-codes.cjs` para protección, filtros, duplicados, generación, integración académica, y confirmación del controlador. No se ejecutaron suites en esta intervención. Revisar en el próximo punto de control las suites históricas que esperan Códigos deshabilitado o fixtures independientes; no se adaptaron de forma indiscriminada.

### GEN-04.H.R1 — edición de fechas

Se ampliaron las pruebas focalizadas de códigos para formato, campos prohibidos, identidad, conflictos, resultados inciertos, corrección y restauración de la fecha original, y simulación. No se ejecutaron suites, SQL ni navegador. Quedan pendientes la ejecución de las pruebas focalizadas, revisión de teclado y móvil, y en PostgreSQL aislado: permisos efectivos, auditoría y rollback, carrera con registro/activación, zona horaria, migración y compatibilidad PostgREST. Revisar además conservación de derechos y progreso y resultados inciertos tras fallos de red.

## GEN-04.I · Pruebas preparadas

`tests/gen-04i-admin-overview.cjs` cubre presentación de cero, no evaluable y error parcial, deduplicación, pérdida de sesión, validación del contrato y mutaciones en `admin-local`. La suite de backend `tests/gen-04i-admin-overview.test.js` cubre agregados, guardas, productos dinámicos, consistencia con GEN-04.E, vacíos y fallos parciales. No se ejecutaron durante esta intervención. En el cierre integrado ejecutar las pruebas focalizadas y revisar posibles expectativas históricas de la pantalla previa.

Compatibilidad histórica pendiente: `tests/int-03.5a-admin-auth.cjs`, caso P23, construye un DOM mínimo para el antiguo saludo del dashboard y no incluye los controles ni el contenedor requeridos por el nuevo controlador. Deberá actualizarse su doble durante estabilización. La aserción GEN-04.A que prohibía indicadores en el HTML describe la etapa anterior y debe revisarse cuando se consoliden las expectativas; no se ejecutaron estas pruebas para confirmar otros efectos.


## GEN-04.J.1

La revisión de estabilización y sus verificaciones pendientes se recogen en [el informe consolidado](gen-04j1-estabilizacion.md). La solución preparada no ha sido validada mediante SQL ni pruebas; las notas anteriores describen el estado previo.

### GEN-04.K.R1 — identificador cero en códigos

Se prepararon casos para listar y editar fechas del código con ID `"0"`, conservando los identificadores decimales canónicos como texto. No se ejecutaron suites, SQL ni navegador; la migración del backend debe aplicarse y validarse por separado.
