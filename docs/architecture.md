# Arquitectura del frontend

Sitio estático corporativo y plataforma educativa publicados mediante GitHub Pages. El código de `js/` comparte servicios de API, sesión y guard; las páginas académicas y administrativas consumen el backend. Los recursos estáticos son públicos y la autorización efectiva pertenece al servidor. El cliente apunta a `https://api.quynza.co/api`, cuya configuración y validación reales deben confirmarse.

Consultar [sesiones](authentication.md), [plataforma académica](academic-platform.md), [administración](administration.md) y [contacto](contact.md).

## Presentaci?n inicial y componentes compartidos

Los 33 documentos completos que usan `/js/load_html_created.js` declaran en su propio `head` UTF-8, viewport, fuentes, CSS, iconos y metadatos compartidos. Las hojas comunes siguen a los estilos internos existentes y conservan su orden anterior. La repetici?n expl?cita permite a GitHub Pages servir cada documento sin compilaci?n ni una solicitud previa para descubrir CSS; al cambiar la configuraci?n com?n deben actualizarse todos esos documentos.

`html/head_config.html` se retir? tras trasladar sus declaraciones. El cargador ya no modifica el `head`; mantiene en `window.onload` la inserci?n de navegaci?n, cabecera de comunicaci?n y dos pies mediante sus fragmentos, as? como el comportamiento existente de registro. Los fragmentos curriculares no reciben un `head` propio.
