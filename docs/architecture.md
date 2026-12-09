# Arquitectura del frontend

## FE-ROB-04.C: componentes académicos

Las reglas se restringen a los contenedores académicos existentes en `style.navbar.css` y `style.sections.css`. El menú pasa de 580 a 320 px en columnas, con títulos y botones en Grid; hasta 992 px conserva el apilamiento y el control de colapso previo. Hasta 767 px las tablas del contenido se desplazan localmente y se reduce el padding de lectura. Los `pre` y MathML limitan su propio desbordamiento, las imágenes conservan proporción y los iframes curriculares 560 × 315 usan relación 16:9. El mini IDE y los controles de curso permiten ajuste. No se cambia la construcción del DOM, el estado del menú ni el código de Ace, Skulpt o progreso. La compatibilidad de MathML, tablas y editor con cada navegador debe verificarse visualmente.

## FE-ROB-04.B: componentes públicos

Los ajustes se limitan a selectores de los componentes existentes: el hero recupera espacio en pantallas pequeñas y elimina el padding inline de escritorio de sus columnas hasta 991 px; en móvil se permite crecer al contenido y se limita el tamaño del fondo. El mapa de contacto puede contraerse por debajo de su mínimo inline; los videos de las secciones públicas conservan altura automática. Los enlaces largos de contacto y pie pueden partirse y los botones del hero y pie ajustan su texto. El menú conserva Bootstrap y Yamm: muestra el logotipo en móvil, ajusta el contenido de los desplegables, recupera un foco visible y reduce el padding de enlaces entre 768 y 991 px. Las declaraciones `!important` necesarias prevalecen únicamente sobre estilos inline o la utilidad `hidden-xs`. Las reglas no alteran el área académica ni administrativa, salvo que estas consumen los mismos fragmentos de navegación y pie, cuyo aspecto requiere comprobación visual.

## Fundamentos responsive

Bootstrap 3.4.1 precede a las hojas propias en los documentos completos compartidos y aporta su modelo de caja `border-box` y su rejilla. `style.default.clean.css` reúne estilos generales, contenedores y elementos académicos; `style.sections.css`, secciones públicas y contenido de curso; `style.navbar.css`, navegación pública y académica. También existen estilos internos específicos, anteriores a estas hojas. Los fragmentos curriculares se insertan en el documento de curso y no son documentos completos equivalentes.

El hijo `.main` de Grid y `#content-curso`, hijo de Flex, permiten contraerse con `min-width: 0`; esto no adapta por sí solo tablas, código o multimedia internos. Las imágenes de `.image-container` conservan su límite del 50 % y altura automática. No se impone ocultación horizontal global ni una regla universal para multimedia; las dimensiones especializadas y los desplazamientos locales requieren revisión en sus componentes.

Bootstrap 3 utiliza 768, 992 y 1200 px para su rejilla. Las hojas propias incluyen 480 px en orientación horizontal, 767/768 px para navegación y utilidades, 991 px para copyright, 768 px inclusive para hero y algunos controles de navegación, y 992 px inclusive para apilar el área académica; esta última vuelve a columnas a partir de 993 px. Las diferencias en 768 y 992 px son específicas de componentes y no se han unificado sin validación visual. Hay además media queries vacías históricas. El hero, el menú académico, las tablas, la multimedia curricular y el panel administrativo fueron asignados a FE-ROB-04.B, C y D según corresponda.

## Navegación de cursos

Cada loader conserva la construcción de su jerarquía y genera botones y listas asociadas. `sidebar_nav.js` gestiona por delegación el estado de expansión, la selección y el colapso del panel, sin solicitar datos ni escribir progreso. Al ocultar una región que contiene el foco lo devuelve a su control. La interacción de teclado es nativa; no hay atajos globales. Los identificadores de listas usan el curso y el orden de construcción.

Sitio estático corporativo y plataforma educativa publicados mediante GitHub Pages. El código de `js/` comparte servicios de API, sesión y guard; las páginas académicas y administrativas consumen el backend. Los recursos estáticos son públicos y la autorización efectiva pertenece al servidor. El cliente apunta a `https://api.quynza.co/api`, configurado y validado en la puesta en servicio del 7 de diciembre de 2026.

Consultar [sesiones](authentication.md), [plataforma académica](academic-platform.md), [administración](administration.md) y [contacto](contact.md).

## Presentaci?n inicial y componentes compartidos

Los 33 documentos completos que usan `/js/load_html_created.js` declaran en su propio `head` UTF-8, viewport, fuentes, CSS, iconos y metadatos compartidos. Las hojas comunes siguen a los estilos internos existentes y conservan su orden anterior. La repetici?n expl?cita permite a GitHub Pages servir cada documento sin compilaci?n ni una solicitud previa para descubrir CSS; al cambiar la configuraci?n com?n deben actualizarse todos esos documentos.

`html/head_config.html` se retiró tras trasladar sus declaraciones. El cargador no modifica el `head`: inicia una sola vez cuando el DOM está disponible, mediante `DOMContentLoaded` o inmediatamente si ya ocurrió. Solo solicita los fragmentos cuyos contenedores existen y los carga de forma independiente. Verifica el estado HTTP antes de insertar el contenido; los fallos de red, lectura o inserción se registran sin datos de la respuesta. Si falla la navegación, muestra enlaces locales básicos; los demás fallos no bloquean la página. No hay reintentos automáticos. El control estático de registro conserva `slideToggle` de jQuery y su inicialización es independiente de las solicitudes. Los fragmentos curriculares no reciben un `head` propio.

## Panel administrativo responsive

FE-ROB-04.D añade reglas acotadas a los identificadores y clases administrativos en `css/style.sections.css`: cabecera flexible, controles limitados al ancho disponible, desplazamiento local de tablas y rejillas de estadísticas que pueden contraerse. El `textarea` JSON, la generación segura de mensajes y los canvas con Chart.js y Matrix mantienen sus implementaciones y contratos. No se cambian los componentes compartidos ni la lógica de datos.

FE-ROB-05.C difiere las tres bibliotecas externas de MicroPython; el guard y los servicios académicos conservan su carga y sus contratos. La inicialización del loader espera `DOMContentLoaded` y el guard, mientras que los componentes compartidos mantienen su inicialización única e independiente. La secuencia y las limitaciones de carga están en [dependencias](dependencies.md).
# Concurrencia de lecciones

Los tres loaders mantienen una generación local por selección válida. Comprueban generación e identidad después de la lectura asíncrona del cuerpo y al tratar errores. La continuación visual de progreso comprueba la identidad de la instancia presentada, la sesión, el acceso y el contexto de progreso; para reemplazar el botón comprueba también su identidad. Una nueva solicitud no invalida la instancia visible, pero sí su reemplazo por contenido o por un error. La inserción, navegación e inicialización de Ace ocurren sin espera intermedia. Esta protección no cancela solicitudes ni interfiere con la serialización y reconciliación de progreso. Las generaciones y bloqueo del guard siguen aislando la sesión; no se modifica su contrato.

## Resiliencia del editor de MicroPython

La transformación de cada bloque conserva sus nodos originales hasta configurar Ace y sus controles; ante una excepción restaura el contenido y destruye la instancia parcial cuando Ace la expone. El código se entrega a Ace como texto, sin interpolarlo en HTML. El runner comprueba las capacidades de Skulpt y distingue su inicialización fallida de los errores del programa. No se modifican la generación de solicitudes ni la identidad presentada de FE-ROB-05.A. Skulpt conserva estado global y no ofrece aquí aislamiento o cancelación entre ejecuciones.
# Accesibilidad residual FE-ROB-06

Los ingresos y filtros intervenidos tienen etiquetas HTML asociadas; el buscador compartido también identifica su botón. El foco de los campos del ingreso tiene contorno, y los cambios de lección y de tabla administrativa recuperan el foco únicamente si se elimina el elemento enfocado. La comprobación de vigencia de lección precede al cambio de foco y al error anunciado. Los errores de ingreso administrativo y de carga de lección disponen de alerta; contacto y estados administrativos ya tenían regiones de estado.

La preferencia de movimiento reducido se consulta en cada desplazamiento académico y en el desplegado del registro. Se eliminan transiciones propias de desplazamiento visual en selectores concretos; no se desactivan globalmente transiciones de Bootstrap. Sin dicha preferencia se mantienen los efectos anteriores. Estas garantías son de inspección del código y requieren confirmación en navegador y tecnologías de asistencia.

GEN-04.I añade `overview-v1` a la función protegida de estadísticas existente, sin crear funciones desplegables. Los conteos y la agregación se ejecutan en backend; el modo resumido del motor GEN-04.E comparte sus definiciones y límites. Cada bloque puede estar indisponible y las lecturas separadas no son una instantánea. El cliente valida el contrato, descarta resultados retirados y limpia los datos al perder la sesión.
