# Dependencias externas

El [backend](https://github.com/quynza-sys/backend_quynza_pages/blob/develop/README.md) es la autoridad de contratos HTTP, autenticación del servidor y persistencia.

El entorno simulado de `devtools/preview/` usa Playwright 1.65.2 y requiere Node.js 20 o posterior; sus dependencias son independientes del frontend publicado.

## Versiones y actualización

Se conservan jQuery 3.7.1, Bootstrap 3.4.1 (CSS y JavaScript), Font Awesome 5.11.2, Chart.js 4.5.1 con chartjs-chart-matrix 3.0.7, Skulpt 1.2.0 (núcleo y biblioteca estándar) y Ace 1.23.4. Matrix 1.2.0 declara compatibilidad con Chart.js 3; la versión 3.0.7 admite Chart.js 4. Se retiraron jquery-cookie, waypoints, Counter-Up, jquery-parallax y crypto-js, además del kit adicional de Font Awesome y la API de mapas sin clave; se conserva el mapa embebido.

Para actualizar una dependencia, verificar compatibilidad y URL exacta en la documentación del proveedor, descargar el archivo de esa URL y calcular SHA-384 sobre sus bytes (por ejemplo, `openssl dgst -sha384 -binary archivo | openssl base64 -A`); actualizar versión e `integrity`, conservar `crossorigin="anonymous"` y comprobar carga y funciones en navegador. `node tests/int-09-dependencies.cjs` verifica referencias estáticas, no verifica los bytes remotos ni sustituye la prueba en navegador.

Bootstrap 3 ya no recibe soporte y puede conservar vulnerabilidades sin corregir. SRI no cubre los módulos que Ace carga dinámicamente ni las fuentes descargadas por CSS; Google Fonts sirve recursos dinámicos y no tiene SRI fijado aquí. Los recursos externos siguen dependiendo de sus proveedores.

## Recursos de presentaci?n inicial

Los documentos completos que usan el cargador compartido declaran directamente Roboto y Montserrat, Font Awesome 5.11.2, Bootstrap CSS 3.4.1 y las tres hojas locales, en ese orden. Se conservan las URL y los atributos SRI y `crossorigin` existentes; Roboto conserva su URL relativa al protocolo. Los iconos y metadatos previamente suministrados por `head_config.html` tambi?n est?n en cada documento. Entre ellos permanecen referencias hist?ricas a `localhost:1313`; su correcci?n queda fuera de esta intervenci?n.

El cargador compartido conserva jQuery para la animación del registro; Bootstrap 3 y jQuery mantienen su orden existente y los menús usan los eventos delegados de Bootstrap.

## FE-ROB-05.C: carga de scripts

En el contenedor de MicroPython, Skulpt 1.2.0, su biblioteca estándar y Ace 1.23.4 estaban en el `head` como scripts clásicos bloqueantes. Ahora usan `defer`, con las mismas URL, versiones, SRI y `crossorigin`; el navegador puede procesar el HTML durante su descarga y ejecuta los scripts diferidos en el orden declarado antes de `DOMContentLoaded`. Skulpt precede a su biblioteca estándar; Ace y el runner quedan disponibles antes de que el loader inicie la carga de lecciones en ese evento. El loader se evalúa antes de estas bibliotecas, pero solo las utiliza posteriormente. No se añade `async` ni carga bajo demanda; esta última exigiría coordinar solicitudes, errores y autoridad de la lección sin un beneficio aquí demostrado.

Siguen siendo bloqueantes jQuery y Bootstrap en los documentos que los declaran de forma convencional (en inicio están al final del cuerpo), Chart.js y Matrix en estadísticas, y los servicios y la navegación convencionales de los contenedores académicos. Se conserva su orden y su momento de ejecución; diferirlos requeriría revisar sus consumidores y el efecto sobre inicialización y seguridad en cada página. Los scripts diferidos también pueden retrasar `DOMContentLoaded`; esta modificación no demuestra una reducción de tiempos. Las mediciones reales de carga no están acreditadas; la validación visual general posterior fue reportada satisfactoria.
