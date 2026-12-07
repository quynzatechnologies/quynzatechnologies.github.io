# Dependencias externas

El comportamiento descrito corresponde al código versionado; no acredita publicación ni validación contra servicios reales. El [backend](https://github.com/quynza-sys/backend_quynza_pages/blob/develop/README.md) es la autoridad de contratos HTTP, autenticación del servidor y persistencia.

## Versiones y actualización

Se conservan jQuery 3.7.1, Bootstrap 3.4.1 (CSS y JavaScript), Font Awesome 5.11.2, Chart.js 4.5.1 con chartjs-chart-matrix 3.0.7, Skulpt 1.2.0 (núcleo y biblioteca estándar) y Ace 1.23.4. Matrix 1.2.0 declara compatibilidad con Chart.js 3; la versión 3.0.7 admite Chart.js 4. Se retiraron jquery-cookie, waypoints, Counter-Up, jquery-parallax y crypto-js, además del kit adicional de Font Awesome y la API de mapas sin clave; se conserva el mapa embebido.

Para actualizar una dependencia, verificar compatibilidad y URL exacta en la documentación del proveedor, descargar el archivo de esa URL y calcular SHA-384 sobre sus bytes (por ejemplo, `openssl dgst -sha384 -binary archivo | openssl base64 -A`); actualizar versión e `integrity`, conservar `crossorigin="anonymous"` y comprobar carga y funciones en navegador. `node tests/int-09-dependencies.cjs` verifica referencias estáticas, no verifica los bytes remotos ni sustituye la prueba en navegador.

Bootstrap 3 ya no recibe soporte y puede conservar vulnerabilidades sin corregir. SRI no cubre los módulos que Ace carga dinámicamente ni las fuentes descargadas por CSS; Google Fonts sirve recursos dinámicos y no tiene SRI fijado aquí. Los recursos externos siguen dependiendo de sus proveedores.

## Recursos de presentaci?n inicial

Los documentos completos que usan el cargador compartido declaran directamente Roboto y Montserrat, Font Awesome 5.11.2, Bootstrap CSS 3.4.1 y las tres hojas locales, en ese orden. Se conservan las URL y los atributos SRI y `crossorigin` existentes; Roboto conserva su URL relativa al protocolo. Los iconos y metadatos previamente suministrados por `head_config.html` tambi?n est?n en cada documento. Entre ellos permanecen referencias hist?ricas a `localhost:1313`; su correcci?n queda fuera de esta intervenci?n.

El cargador compartido conserva jQuery para la animación del registro; Bootstrap 3 y jQuery mantienen su orden existente y los menús usan los eventos delegados de Bootstrap. No se cambiaron atributos ni orden de scripts: estudiar una reorganización más amplia y la carga diferida de bibliotecas pesadas queda pendiente de validación independiente.
