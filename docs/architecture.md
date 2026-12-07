# Arquitectura del frontend

## Navegación de cursos

Cada loader conserva la construcción de su jerarquía y genera botones y listas asociadas. `sidebar_nav.js` gestiona por delegación el estado de expansión, la selección y el colapso del panel, sin solicitar datos ni escribir progreso. Al ocultar una región que contiene el foco lo devuelve a su control. La interacción de teclado es nativa; no hay atajos globales. Los identificadores de listas usan el curso y el orden de construcción.

Sitio estático corporativo y plataforma educativa publicados mediante GitHub Pages. El código de `js/` comparte servicios de API, sesión y guard; las páginas académicas y administrativas consumen el backend. Los recursos estáticos son públicos y la autorización efectiva pertenece al servidor. El cliente apunta a `https://api.quynza.co/api`, cuya configuración y validación reales deben confirmarse.

Consultar [sesiones](authentication.md), [plataforma académica](academic-platform.md), [administración](administration.md) y [contacto](contact.md).

## Presentaci?n inicial y componentes compartidos

Los 33 documentos completos que usan `/js/load_html_created.js` declaran en su propio `head` UTF-8, viewport, fuentes, CSS, iconos y metadatos compartidos. Las hojas comunes siguen a los estilos internos existentes y conservan su orden anterior. La repetici?n expl?cita permite a GitHub Pages servir cada documento sin compilaci?n ni una solicitud previa para descubrir CSS; al cambiar la configuraci?n com?n deben actualizarse todos esos documentos.

`html/head_config.html` se retiró tras trasladar sus declaraciones. El cargador no modifica el `head`: inicia una sola vez cuando el DOM está disponible, mediante `DOMContentLoaded` o inmediatamente si ya ocurrió. Solo solicita los fragmentos cuyos contenedores existen y los carga de forma independiente. Verifica el estado HTTP antes de insertar el contenido; los fallos de red, lectura o inserción se registran sin datos de la respuesta. Si falla la navegación, muestra enlaces locales básicos; los demás fallos no bloquean la página. No hay reintentos automáticos. El control estático de registro conserva `slideToggle` de jQuery y su inicialización es independiente de las solicitudes. Los fragmentos curriculares no reciben un `head` propio.
