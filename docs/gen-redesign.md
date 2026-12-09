# Fundamentos del rediseño Quynza

## Estado vigente: retirada definitiva GEN-03.I.4.R2

El único punto de entrada académico para ingreso, registro y activación adicional es `/portal-academico/`. Los formularios individuales y sus controladores fueron retirados definitivamente. Las tres rutas históricas `/products/curso_{logica,micropython,iot}/login.html` solo redirigen al portal mediante HTML estático, sin parámetros ni scripts, y ofrecen un enlace de respaldo. Las fichas y guardas enlazan directamente al portal. El registro unificado conserva el endpoint existente y la activación adicional se realiza desde el dashboard.

El cargador compartido ya no contiene el control de registro anterior. Se conservan jQuery, Bootstrap y la caché del simulador: siguen existiendo consumidores en aulas y administración. Las cuentas y códigos ficticios, escenarios, derechos y aislamiento siguen disponibles. No se cambian backend, datos de usuarios, administración ni funciones de las aulas.

Las secciones posteriores narran etapas históricas y describen el estado de cada etapa en su momento; cualquier referencia a accesos anteriores como disponibles quedó sustituida por esta retirada.

## Navegación académica GEN-03.C

El portal verificado y las tres páginas protegidas comparten la identidad y los estilos de `components/academic-header.css`: una cabecera compacta con enlaces directos a Mis cursos y al sitio público. En los cursos está dentro de `#all` y conserva el botón `cerrar-sesion` conectado a `cerrarSesion()`; el pie comercial se retira, pero permanecen los controles de lecciones. El cargador compartido y los scripts de currículo, progreso y protección siguen presentes.

En el portal, `portal.js` muestra la cabecera académica solo después de verificar la sesión y restaura la cabecera y el pie públicos al limpiar la vista, también durante la revalidación y el cierre. `portal-logout` mantiene su controlador y distingue el cierre confirmado del incierto. Los enlaces a Mis cursos no ejecutan cierre de sesión; el portal vuelve a comprobar la sesión existente. Las rutas anteriores, el entorno local simulado y su indicador permanecen sin cambios.

## Dashboard académico GEN-03.B

El portal presenta las tarjetas de Lógica Digital, MicroPython e IoT autorizadas por `courseIds`, con nombres e imágenes del catálogo, indicadores y progreso individual. Los identificadores sin ficha conocida se indican como no disponibles; no se inventan rutas. Las acciones mantienen las rutas de contenido, cuyos loaders recuperan la última lección. La composición de ingreso, los accesos anteriores y los fragmentos públicos se conservan.

`portal.js` controla el ciclo de sesión y `js/academico/dashboard.js` realiza consultas GET de currículo y progreso bajo bloqueos compartidos separados, con credenciales y comprobaciones de identidad, generación, vigencia y derechos. Se reutiliza la validación curricular de `QuynzaCourseData`; las filas de progreso siguen el contrato de `ProgresoAPI`. Solo se cuentan registros completados pertenecientes al currículo actual, una fila por identificador según el criterio de `ProgresoState`. Las consultas fallidas se presentan como no disponibles; ≥ indica que faltan datos para completar el indicador. La denegación o imposibilidad explícita de comprobar derechos retira el contenido y ofrece revalidar la sesión.

Las tarjetas alinean los indicadores de progreso y sus acciones, reutilizan los botones existentes y muestran iconos decorativos en el resumen. La explicación del símbolo ≥ aparece solo mientras faltan datos de algún curso.

El dashboard representa exclusivamente el progreso registrado en el servidor y puede omitir cambios pendientes de sincronización en los cursos. No consulta ni modifica pendientes locales, no inicializa `ProgresoState` ni añade persistencia. La sesión y los derechos verificados en memoria no garantizan revocación instantánea cuando no hay comunicación con el servidor.
## Ingreso académico unificado GEN-03.A

`/portal-academico/` ofrece ingreso con cuentas existentes y una vista provisional de los cursos incluidos en `courseIds`: Lógica Digital, MicroPython e IoT. La consulta de sesión determina la vista, incluso si la cuenta no tiene cursos conocidos habilitados. El contenido sigue protegido por sus guardas y el backend; el portal no sustituye sus verificaciones. Los tres accesos anteriores y el catálogo siguen enlazados. El refinamiento del dashboard corresponde a GEN-03.B.

El controlador `js/academico/portal.js` usa `QuynzaSession` con el rol `student`, vuelve a consultar después del login, comprueba bloqueo, generación y expiración, y oculta los cursos al cambiar la sesión o al salir. El cierre distingue la revocación confirmada de la incierta. La coordinación, los bloqueos y las credenciales siguen a cargo de los mecanismos existentes; la sesión administrativa permanece separada. No se incorporan registro ni nuevos campos personales. El portal conserva los fragmentos públicos y utiliza los fundamentos, componentes y hoja propia de GEN-02. Las secciones siguientes describen el estado de sus etapas históricas.

## Revisión transversal GEN-02.J2

Se revisaron estáticamente las 20 rutas del sitemap y los cuatro fragmentos compartidos. El portal académico carecía de descripción, URL canónica y metadatos sociales básicos: ahora los incluye, sin cambiar sus tres accesos. Inicio y los tres catálogos usan tarjetas sociales `summary` sin imagen explícita; los otros metadatos y recursos locales examinados no mostraron destinos inexistentes. Las hojas compartidas aparecen en el orden documentado y las páginas del sitemap no cargan Bootstrap, jQuery ni las bases heredadas. Esas dependencias y `style.navbar.css` se conservan para sus consumidores.

En el cargador, Escape ya no cierra el menú general al estar en escritorio, donde su control está oculto; sigue cerrando cada grupo y devolviendo el foco a su control, y mantiene el cierre del menú móvil. El código de los componentes compartidos usa dimensiones y puntos de corte en píxeles, evitando que su tamaño dependa directamente de un `rem` heredado. La navegación alternativa sigue ofreciendo destinos públicos, y la página 404 conserva enlaces directos a inicio y contacto aun sin fragmentos.

La inspección del código no demuestra la presentación ni la interacción real. Sigue pendiente revisar en navegador el posible desbordamiento de los desplegables cercanos al borde derecho, el paso del puntero al desplegable, el foco, el cambio de tamaño y los consumidores heredados; también contacto, 404, contraste, movimiento reducido y anchos de 320 a 1920 px. No se ha rediseñado ninguna página ni se han cambiado los contratos de contacto o los flujos académicos.

## Identidad

La paleta corporativa usa verde `#BFD730`, cian `#5DC8DA` y rojo `#EF3F45`; se complementa con blanco `#FFFFFF`, gris claro `#F4F7F8`, grafito `#30343B` y petróleo oscuro `#142F36`. Alternar superficies blancas, neutras, corporativas y oscuras para crear ritmo sin saturar. El verde y el cian pueden ocupar secciones o bloques representativos; sus variantes suaves sirven como fondos secundarios. Reservar el rojo para franjas y detalles gráficos. Usar texto oscuro sobre fondos claros o corporativos y texto claro sobre fondos oscuros; verificar el contraste de textos, controles y estados de foco en cada combinación. Montserrat define títulos y Lato el texto general. Las fuentes se solicitan a Google Fonts desde `tokens.css`, con alternativas sans-serif si no están disponibles. Los logotipos existentes se usan sin recolorear ni alterar su proporción.

## Arquitectura CSS

En `src/frontend/css/`, cargar en este orden: `core/tokens.css` (variables y fuentes), `core/base.css` (base, tipografía, contenedor y foco), `components/buttons.css`, `components/cards.css` y, cuando corresponda, una hoja de `pages/`. Los componentes no dependen de Bootstrap ni de JavaScript. Los CSS heredados siguen disponibles para las páginas actuales.

## Organización objetivo y migración

Mantener recursos compartidos en `css/core/` y `css/components/`, estilos particulares en `css/pages/`, imágenes en `img/` y documentos por ruta en el frontend existente. Migrar una página o sección a la vez, validar diseño adaptable, contraste y teclado, y comprobar sus flujos antes de retirar sus dependencias heredadas. Evitar cargar simultáneamente bases incompatibles sin revisar la cascada. No retirar hojas anteriores hasta que sus consumidores se hayan migrado.

Reutilizar los servicios funcionales existentes de `js/`, incluidos cliente API, sesión, guardas, contacto y progreso, y los scripts de cursos y administración cuando corresponda; preservar sus contratos, orden de carga y selectores necesarios. La presentación nueva no cambia autenticación, API ni comportamiento del servidor. Véase [arquitectura](architecture.md) y la documentación de cada flujo antes de migrarlo.

## Recursos auxiliares GEN-02.J1

La página 404 utiliza los fundamentos y fragmentos compartidos, con acciones directas al inicio y contacto disponibles sin JavaScript. El RSS conserva las entradas de Quynza con destinos públicos existentes y omite fechas desconocidas. Se retiraron la previsualización temporal y su hoja exclusiva; los tokens y componentes compartidos permanecen. El sitemap conserva sus 20 rutas públicas.

## Componentes compartidos GEN-02.B

Los fragmentos `header_comm`, `nav_header_main`, `footer_main` y `footer_copyright` usan clases `q-comm`, `q-nav`, `q-footer` y `q-copyright`, con sus hojas en `css/components/`. El cargador conserva sus solicitudes independientes y la navegación alternativa ante errores. La búsqueda oculta se retiró tras comprobar que no tenía controlador, destino ni consumidores.

## Navegación y catálogos GEN-02.B-R3.B

El orden público es Inicio, Productos, Servicios, Cursos, Nosotros, Contacto y Portal académico. Productos agrupa los tres productos físicos, Servicios los cinco servicios existentes y Cursos las cuatro presentaciones públicas. Nosotros reúne ¿Qué hacemos? y ¿Quiénes somos? Cada grupo tiene un enlace principal y un control `summary` independiente; los `details` parten abiertos para mantener los enlaces accesibles si falla la mejora posterior a la inserción del fragmento. La mejora cierra los grupos iniciales, sincroniza `aria-expanded`, gestiona un grupo abierto, permite Escape y añade apertura por puntero fino compatible con hover. Los controles nativos permiten el uso táctil y por teclado. Desde 1200 px se presenta la distribución horizontal, con ancho máximo de 1152 px.

Los índices `/products/` y `/servicios/` enlazan sus páginas existentes. El nuevo `/cursos/` es el catálogo público y enlaza las cuatro presentaciones que permanecen en `/products/curso_*/`. El nuevo `/portal-academico/` es un directorio provisional de los accesos existentes de Lógica Digital, MicroPython e IoT; Inteligencia Artificial solo tiene presentación pública. No centraliza el ingreso ni modifica sesiones, inscripciones, guardas o progreso. El sitemap recoge rutas públicas, sin incluir los accesos individuales ni contenido protegido.

Los cuatro índices usan `core/` y los componentes compartidos, sin cargar Bootstrap, jQuery ni las bases heredadas. Los tres catálogos y el portal académico cargan hojas propias. La interacción de la navegación continúa en `js/load_html_created.js`; los destinos académicos conservan sus propios flujos.

Temporalmente, `style.navbar.css` importa `core/tokens.css` y las tres hojas de componentes; todos los documentos que cargan estos fragmentos incluyen esa hoja. No se importa `core/base.css` en páginas heredadas. Para una página nueva, cargar tokens y las hojas de componentes explícitamente, sin duplicar la integración temporal. Mantener las hojas heredadas hasta migrar sus consumidores.

La identidad tecnológica puede expresarse mediante retículas o pistas discretas que no compitan con el contenido. Mantener contraste suficiente sobre petróleo oscuro, priorizar fotografía real y usar microinteracciones breves y funcionales que respeten `prefers-reduced-motion`; evitar movimiento continuo.

## Inicio GEN-02.C

La portada usa los fundamentos y componentes aprobados y `css/pages/home.css` para sus estilos propios, con un ancho máximo de 1152 px. Presenta las tres líneas de negocio, los tres productos, los cinco servicios, las cuatro presentaciones de cursos, metodología, públicos y contacto. El catálogo educativo y el portal de estudiantes tienen enlaces diferenciados; el inicio no incorpora autenticación. La composición reutiliza las imágenes existentes de los entrenadores y la Tractomula, sin alterar los fragmentos compartidos ni el cargador. Bootstrap, jQuery, Font Awesome y las hojas heredadas dejan de cargarse únicamente en esta página y permanecen disponibles para las demás.

## Catálogos públicos GEN-02.D

Productos presenta los tres dispositivos con las fotografías usadas en el inicio, encajadas sin deformación en áreas de tamaño controlado, y contacto comercial. Servicios agrupa las dos consultorías y los tres servicios de desarrollo y fabricación con una retícula técnica discreta. Cursos utiliza recursos gráficos existentes y tarjetas educativas que enlazan las cuatro presentaciones públicas; el acceso al portal es una acción independiente para estudiantes que ya cuentan con acceso. La presentación de IA no implica acceso académico.

Cada catálogo carga respectivamente `css/pages/products.css`, `services.css` o `courses.css`, además de tokens, base y componentes compartidos. No se carga `home.css`. El portal académico usa `css/pages/academic-portal.css`, sin modificar sus accesos ni funcionamiento. Las páginas individuales, el cargador y los fragmentos compartidos conservan sus contratos.

## Refinamiento GEN-02.D.R1 y arquitectura académica objetivo

Productos conserva las fotografías proporcionadas y añade retículas y acciones más claras; Servicios usa iconografía técnica local para sus cinco servicios, pues las imágenes existentes son portadas con texto integrado. Cursos conserva sus tarjetas y distingue el acceso para estudiantes de las presentaciones públicas. El portal conserva los tres accesos existentes y el enlace al catálogo.

La arquitectura académica objetivo contempla un único inicio de sesión y un panel de aprendizaje desde el que cada estudiante accederá a sus cursos habilitados. Esta etapa no implementa esa arquitectura ni modifica autenticación, registro, sesiones, backend o flujos de acceso existentes.

## Fichas de productos GEN-02.E

Las fichas públicas de ESP32, Lógica Digital y Tractomula usan `components/product-detail.css` y las hojas particulares `pages/product-esp32.css`, `product-logica.css` y `product-tractomula.css`, además de la base y los componentes compartidos. Conservan el cargador, las anclas de contenido, los destinos relacionados y contacto. ESP32 destaca sus dos cursos gratuitos; Lógica conserva su manual y curso; Tractomula presenta las tres imágenes de la galería y el video local con controles nativos, sin reproducción automática y con precarga de metadatos. Estas páginas ya no cargan Bootstrap, jQuery, Font Awesome ni CSS heredado; las demás páginas conservan sus propias dependencias.

## Fichas de servicios GEN-02.F

Las cinco fichas de servicios utilizan `components/service-detail.css`, tokens y componentes compartidos. Sus símbolos SVG retoman la iconografía del catálogo y son ilustraciones conceptuales, no imágenes de instalaciones o equipos. La composición combina superficies claras, acentos corporativos y contraste petróleo, con variaciones por servicio. Conservan capacidades, beneficios, anclas, enlaces relacionados, contacto y cargador de fragmentos con navegación alternativa. Estas fichas no cargan Bootstrap, jQuery, Font Awesome ni las hojas heredadas; el cargador solo necesita jQuery para el control de registro, ausente en ellas. Las fuentes siguen el mecanismo compartido de `tokens.css` y tienen alternativas locales.

## Fichas de cursos GEN-02.G

Las cuatro presentaciones públicas usan `components/course-detail.css`, tokens y componentes compartidos. El hero petróleo combina las imágenes existentes del catálogo con acentos verdes y cian; el resto alterna superficies claras, tarjetas de contenidos, beneficios, recursos relacionados y contacto. Se conservan las cinco anclas, las descripciones, relaciones y accesos individuales de estudiantes de Lógica Digital, MicroPython e IoT. IA conserva contacto y no presenta acceso académico. La imagen del entrenador de Lógica enlaza ahora a su ficha correspondiente y también sustituye el banner de IoT utilizado anteriormente.

Estas cuatro presentaciones dejan de cargar Bootstrap, jQuery, Font Awesome y CSS heredado. La ficha pública de MicroPython tampoco carga `sidebar_nav.js`: sus controles y contenedores académicos no están presentes en esa página; el archivo y sus consumidores permanecen intactos. Los componentes compartidos y su cargador conservan sus contratos. Los metadatos sociales apuntan a imágenes locales específicas mediante URLs absolutas de `quynza.co`. No se modifica autenticación, inscripción ni contenido académico.

## Páginas institucionales GEN-02.H

¿Qué hacemos? presenta las seis especialidades, una secuencia conectada de cinco etapas y los tres diferenciadores, con enlaces a servicios y formación relacionados. ¿Quiénes somos? desarrolla la identidad de la empresa, sus valores y las características del equipo en una composición narrativa. Ambas conservan el contenido y las anclas originales, el contacto y los cuatro fragmentos compartidos con su cargador. La secuencia se dispone horizontalmente en escritorio y verticalmente en pantallas pequeñas.

Las hojas propias son `css/pages/what-we-do.css` y `css/pages/about.css`, junto con los fundamentos y componentes compartidos. Estas páginas dejan de cargar Bootstrap, jQuery, Font Awesome y las hojas heredadas; esos recursos permanecen para sus demás consumidores. Sus metadatos sociales utilizan el logotipo corporativo local `img/logo-hor.png` con URL absoluta de `quynza.co`.

## Contacto GEN-02.I

La página de contacto utiliza `css/pages/contact.css` con los fundamentos y fragmentos compartidos. Una cabecera clara precede al bloque de datos en petróleo y al formulario blanco, en dos columnas que pasan a una en pantallas pequeñas. La ubicación conserva el mapa original y las redes mantienen sus destinos. Los estados de respuesta generados por el cliente tienen estilos locales y conservan sus mensajes; el botón conserva su deshabilitación inicial. La página deja de cargar dependencias y hojas heredadas, sin modificar el cliente de contacto, la API ni el contrato del formulario.

## Aulas académicas GEN-03.D/E

Los tres cursos conservan la cabecera académica y usan el ámbito `academic-learning`. Comparten `components/academic-header.css`, `academic-sidebar.css`, `academic-lesson.css` y `academic-classroom.css`: este último distribuye el menú de 288 px y la lección flexible, pasa a una columna hasta 992 px y recupera el ancho al colapsar mediante `:has()`. Esta última funcionalidad requiere un navegador compatible con ese selector y debe verificarse en la matriz de navegadores de destino. `academic-editor.css` se carga solo en MicroPython, que conserva su mini IDE. IoT y Lógica mantienen su indicador de usuario en el encabezado de la lección.

Se mantienen Bootstrap y las hojas `style.default.clean.css`, `style.sections.css` y `style.navbar.css`: los fragmentos existentes usan, entre otros, tablas `table-objetive-module`, contenedores de imágenes, estilos inline y utilidades; además, siguen teniendo consumidores ajenos al aula. Las nuevas reglas limitadas al ámbito académico prevalecen cuando es necesario, sin modificar esas hojas globales ni depender de un tamaño raíz de Bootstrap. También se conservan los CDN y fuentes existentes.

Los árboles, identificadores, estados y accesibilidad continúan generándose con los controladores existentes. Los loaders conservan navegación, enlaces internos, historial, concurrencia, visitas, última lección y progreso, incluido marcar o desmarcar; el editor mantiene Ace, Skulpt, copia, ejecución y recuperación. No se modifican currículos, fragmentos, guardas, autorización ni sesión. En GEN-03.D/E el estado del botón procedía de estilos inline del loader; GEN-03.F los sustituye por clases compartidas. Se inspeccionó una muestra de tablas de verdad, MathML, circuitos, imágenes, código y videos; la verificación visual e integrada queda pendiente según `docs/testing.md`.

## Progreso académico GEN-03.F

Las aulas comparten `js/academico/progress-view.js` y `css/components/academic-progress.css`. El resumen se monta dentro del menú reconstruido por cada loader y se oculta al contraerlo. Cuenta identificadores únicos con archivo del currículo vigente, incluidos los excluidos del orden de navegación, e ignora registros históricos y encabezados sin archivo. Cada módulo superior muestra un contador de su propio subárbol, incluida su lección si tiene archivo; los identificadores duplicados se cuentan una vez dentro de cada conjunto. Un currículo sin lecciones no muestra porcentaje ni barra.

La vista obtiene los datos únicamente mediante `ProgresoState.getState()` y se liga al estado de la sesión que la creó. Una suscripción aislada avisa de cambios y reconciliaciones sin modificar la persistencia; los errores de observadores no interrumpen las escrituras. Si falla la lectura remota se ocultan los totales, pues no se conoce el progreso completo; los estados pendientes y el fallo de almacenamiento se indican sin prometer persistencia. El aviso existente mantiene los controles de recuperación. El botón de lección utiliza clases compartidas y texto e iconos distintos para marcar y desmarcar; se conserva el foco y la comprobación de respuestas obsoletas.

# GEN-03.H.1: simulación aislada del registro

El entorno de `devtools/preview/` incorpora `sin-sesion`, registro ficticio con códigos de un solo uso, cuentas y derechos por identidad, y progreso aislado en memoria. Registrar una cuenta no abre una sesión. Desde GEN-03.H.2.R2 los códigos se asocian a productos y habilitan todos sus cursos, como se describe más abajo. El escenario indisponible devuelve un fallo de red simulado y el resto conserva los derechos iniciales del estudiante de demostración.

Los tres formularios actuales mantienen sus controladores y usan jQuery desde una URL exacta añadida a la caché local, con el SRI ya declarado en sus páginas. El bloqueo de red por defecto permanece; no se modifican el frontend productivo ni el backend. La interfaz unificada y los requisitos legales quedan para etapas posteriores. Las pruebas automatizadas y la revisión integrada en navegador quedan pendientes, según `docs/testing.md`.

# GEN-03.H.2: registro académico unificado

El panel existente alterna ingreso y creación de cuenta, con selección explícita de Lógica Digital, MicroPython o IoT y una explicación del código de activación. El registro envía el código, usuario, contraseña y curso sin transformarlos mediante `QuynzaAPI.request`; la confirmación de contraseña se verifica solo en el cliente. Según el contrato de `api/register.js` de `develop` en `backend_quynza_pages`, el código admite hasta 256 bytes UTF-8, el usuario hasta 128 y la contraseña entre 8 y 72. Los tres deben contener texto tras `trim()` y no incluir caracteres de control U+0000–U+001F ni U+007F; `trim()` se usa solo para comprobar, sin modificar el envío. El simulador H.1 aplica las mismas restricciones, además de exigir un código ficticio válido para el curso.

Solo la respuesta HTTP 200 con el mensaje esperado confirma la creación: se limpia el código y las contraseñas, se ofrece el usuario en el formulario de ingreso y no se inicia sesión. Los errores usan los mensajes seguros del cliente API; una respuesta incierta recomienda intentar ingresar antes de repetir el registro. El controlador comparte el bloqueo de operaciones y las revisiones de sesión existentes, sin crear derechos ni sesiones. Los enlaces anteriores permanecen como alternativa secundaria y se ocultan durante una sesión válida.

La estructura del formulario permite añadir después información y controles del proyecto LEG sin anticipar textos, autorizaciones ni datos adicionales. Los cambios legales y de backend quedan fuera de esta etapa. La verificación visual, accesible e integrada y las suites siguen pendientes; véase `docs/testing.md`.

## GEN-03.H.2.R2: derechos por producto

El simulador asocia `QZDEMA2345` a QLT-010, que habilita Lógica Digital, y los códigos independientes `QZDEMB2345` y `QZDEMC2345` a QMT-020, que habilita MicroPython e IoT. Cualquiera de los dos cursos QMT sirve como selección inicial para cualquiera de esos códigos; una selección incompatible se rechaza sin consumirlo. Esta relación reproduce la asignación de derechos por producto documentada para `register_student`. El selector continúa porque el contrato productivo requiere `course_id`, y el formulario explica que se habilitan todos los cursos incluidos en el producto.

GEN-03.I.3 añadió la activación simulada descrita a continuación; GEN-03.I.4 incorpora después el formulario del dashboard.

## GEN-03.I.3: activación adicional en el simulador

La operación local `POST /api/register?action=activate` usa la identidad académica activa, concede únicamente los cursos faltantes y comparte con el registro la reserva de códigos ficticios. Devuelve `NO_NEW_ACCESS` sin consumo cuando no añade derechos. La sesión, la contraseña y el progreso se conservan; las consultas posteriores reflejan los derechos realmente concedidos. Se mantienen los códigos QLT-010 `QZDEMA2345` y QMT-020 `QZDEMB2345` y `QZDEMC2345` y los escenarios anteriores.

Los escenarios independientes `activacion-limite`, `activacion-incierta-con-derechos` y `activacion-incierta-sin-cambios` simulan respectivamente 429 con `Retry-After: 60` y 503 con `ACTIVATION_UNCONFIRMED` con o sin cambios efectivos. El detalle, los comandos y la revisión manual figuran en [herramientas de desarrollo](../devtools/README.md#activación-adicional-simulada). La API y migración reales siguen pendientes de despliegue y aplicación; la simulación no acredita su funcionamiento desplegado. En aquella intervención no se modificó el frontend productivo.

# GEN-03.G: rutas académicas y compatibilidad

Las fichas de MicroPython, IoT y Lógica Digital dirigen el acceso de estudiantes a `/portal-academico/`. El catálogo y las fichas mantienen sus rutas; Inteligencia Artificial continúa como presentación pública. El portal conserva enlaces a los formularios anteriores como alternativa temporal para registro y activación con código. No se ha creado registro unificado ni se han modificado los formularios, controladores o contratos existentes.

Las tres aulas y la página protegida de ejercicios de MicroPython usan el portal como destino de sesión perdida o cierre. Cuando la cuenta no tiene derechos, el aula permanece bloqueada y ofrece ir a Mis cursos, desde donde se puede cerrar sesión para ingresar con otra cuenta. Cada aula conserva su autorización independiente, rutas y navegación.

El portal consume una vez `logout=confirmed` o `logout=uncertain` como resultado informado y elimina ese parámetro de la entrada actual del historial cuando el navegador lo permite. La sesión y los bloqueos se siguen verificando por los mecanismos existentes; el aviso nunca prueba revocación ni altera el estado de autenticación. Si la sesión sigue activa, prevalece la verificación de sesión. El cierre del portal sigue usando su mecanismo anterior.

## GEN-03.I.4: activación desde el dashboard

La acción secundaria «Activar cursos» está disponible para cualquier sesión académica verificada. El formulario envía únicamente el código original mediante el cliente centralizado y la cookie de sesión. No registra ni persiste el código. Valida texto no vacío, 256 bytes UTF-8 como máximo y ausencia de controles.

La operación usa el bloqueo exclusivo de sesión existente para impedir activaciones simultáneas entre pestañas; la posterior consulta autoritativa adquiere su propio bloqueo tras liberar el anterior. Una confirmación válida exige HTTP 200, estado `activated` y un contador entero seguro positivo, pero los cursos visibles proceden solo de la sesión revalidada. Ante respuestas inciertas se consulta la sesión sin repetir la activación; si aparecen derechos se muestran sin afirmar consumo. Si falla esa comprobación, se retira el contenido protegido y se ofrece comprobar la sesión antes de otra activación. La identidad, generación, vencimiento y contexto se verifican para descartar respuestas obsoletas.

El backend actual establece `Retry-After`, pero no lo expone explícitamente mediante CORS; el cliente respeta el intervalo que puede leer y validar, ya sea en segundos o como fecha HTTP, y no inventa uno ausente. El modo de lectura para activación no altera la política utilizada por los demás formularios. La migración aún no está aplicada en Supabase productivo. La validación simulada no acredita la aplicación de la migración ni el funcionamiento del backend productivo. Las pruebas y revisión manual pendientes se detallan en [pruebas](testing.md#gen-03i4-activación-desde-el-dashboard).
# GEN-04.A: estructura administrativa

El ingreso administrativo, el resumen y las páginas existentes de cursos, mensajes y estadísticas comparten la nueva presentación administrativa. La navegación se genera desde un componente común y señala Estudiantes y Códigos como próximos, sin rutas ni acciones. El resumen no incorpora consultas ni indicadores nuevos. Se mantienen las guardas y los controladores existentes. El escenario local `admin-local` permite revisar el flujo con datos ficticios en memoria; sus límites y comandos figuran en [devtools](../devtools/README.md). La validación visual y funcional manual queda pendiente.

# GEN-04.B: mensajes de contacto

La gestión de mensajes conserva la estructura administrativa compartida y presenta indicadores limitados a la respuesta recibida, filtros, listado y detalle adaptable. Leer el detalle no modifica el estado; marcar como leído y eliminar usan los contratos existentes. El texto se muestra sin interpretar HTML y las respuestas obsoletas se descartan. No se introdujeron funciones de correo ni cambios de backend. Los límites de consulta y sesión se describen en [administración](administration.md#gen-04b-gestión-de-mensajes).

## GEN-04.F: analítica académica

La vista consume el contrato consolidado `academic-v1`, con curso y periodo de 7, 30 o 90 días. Las cuentas registradas son globales; derechos, matrículas y actividad corresponden a la selección. El periodo afecta solo a la actividad reciente, no al avance acumulado. Se muestran estados de matrícula, comparación de cursos y detalle de lecciones y módulos con búsqueda y ordenación. Los valores nulos y cursos no evaluables se distinguen de cero; las barras HTML tienen cantidades y las secciones detalladas disponen de tablas. No se infieren sesiones, tiempo de estudio, abandono ni dificultad a partir de la última visita. La metodología y las definiciones completas de la interfaz figuran en [administración](administration.md).

Las consultas paginadas del motor son lecturas separadas y **no constituyen una instantánea transaccional única**. La validación integrada y visual queda pendiente; el escenario local es exclusivamente ficticio.
# GEN-04.F.R1

La administración de cursos separa listado y editor, con estados, búsqueda, navegación y acciones explícitas. Se mantiene el JSON avanzado y la protección de versiones. El resumen administrativo evita el estiramiento vertical provocado por la regla global de `main` como cuadrícula. La analítica usa HTML accesible sin dependencias gráficas adicionales y conserva `academic-v1`.

### Siguiente intervención: GEN-04.I

Esta sección describe la planificación previa a GEN-04.I. El resumen y GEN-04.D.R2 ya están implementados; la validación integrada queda para GEN-04.J.

## GEN-04.D.R2: refinamiento curricular

El catálogo y el editor individual conservan su separación. El editor reúne explorador jerárquico, búsqueda, selección, edición contextual, disponibilidad, JSON avanzado y guardado explícito; en móvil los paneles se apilan. Los diálogos integrados también sustituyen la confirmación de eliminación de Mensajes. El modelo, las API y el cálculo de progreso no cambian. La revisión visual, de teclado y las regresiones integradas permanecen pendientes de GEN-04.J.
