# Administración

## Interfaz administrativa GEN-04.A

El ingreso y las cuatro páginas existentes utilizan una identidad visual administrativa común. `admin/js/admin_shell.js` construye la cabecera y la navegación una sola vez; las páginas indican la sección activa mediante `data-section`. Estudiantes y Códigos son rótulos de funcionalidades próximas, sin acciones ni rutas. El resumen enlaza a Cursos, Mensajes y Analítica y deja espacio para indicadores futuros sin solicitar estadísticas nuevas.

La estructura protegida permanece dentro de `#all`, oculta hasta que `QuynzaAuthGuard` confirme la sesión administrativa con el servidor. La identidad mostrada procede de esa sesión y se asigna como texto. El ingreso, cierre, coordinación y expiración siguen utilizando `QuynzaSession`, el cliente API y los controladores existentes. Los formularios, tablas, gráficos y editor de las secciones conservan sus operaciones anteriores.

La revisión visual, con teclado y en pantallas pequeñas queda pendiente. La previsualización aislada y sus credenciales ficticias se describen en [devtools](../devtools/README.md); no verifica el backend ni las credenciales reales.

El [backend](https://github.com/quynza-sys/backend_quynza_pages/blob/develop/README.md) es la autoridad de contratos HTTP, autenticación del servidor y persistencia.

## Consistencia administrativa

Los filtros de mensajes interpretan las fechas en la zona local del navegador, desde la medianoche inicial inclusiva hasta la medianoche del dia posterior exclusiva; las fechas de mensajes invalidas no coinciden cuando hay filtros temporales. Las estadisticas convierten los valores numericos validos antes de calcular y rechazan indices temporales incompatibles. Los identificadores se conservan sin conversion.

La zona usada depende de la configuracion del navegador y los cambios de zona horaria o reglas historicas del sistema pueden alterar la presentacion. Las pruebas son simuladas, sin servicios ni navegador real; no verifican los datos reales del backend, la disponibilidad de Chart.js ni el comportamiento visual.

## Administración de estructuras académicas

El panel permite consultar y registrar explícitamente el JSON de un curso, validar su estructura y comprobar sus archivos HTML. Registrar una estructura no publica sus recursos ni habilita el curso; abrirlo requiere una sesión de estudiante con el derecho correspondiente. Una escritura sin confirmación exige volver a consultar el curso antes de intentarla de nuevo. La lectura académica consulta primero el servicio y usa caché o JSON estático solo ante fallos temporales compatibles y con autorización vigente.

## Adaptación responsive administrativa (FE-ROB-04.D)

El panel conserva las páginas y controles existentes. La cabecera permite que el título y el cierre de sesión se ajusten; el campo de registro, el editor JSON y sus acciones respetan el ancho disponible. La lista de cursos y las tablas estadísticas tienen desplazamiento horizontal local; el contenedor de mensajes desplaza su tabla generada dinámicamente y permite partir textos largos. Las rejillas de indicadores y gráficas pueden contraerse sin cambiar la configuración ni los datos de Chart.js. Los breakpoints específicos utilizados son 991 y 767 px, además de la rejilla Bootstrap existente. No se cambiaron las operaciones ni los scripts administrativos.

El responsable comprobó satisfactoriamente el panel y las estadísticas y reportó validación visual y responsive satisfactoria. Véanse los límites de evidencia en [pruebas](testing.md).
# FE-ROB-06: formularios y foco

El ingreso administrativo y los filtros de mensajes cuentan con etiquetas asociadas. El mensaje de ingreso se expone como alerta. Cuando se reconstruye la tabla de mensajes con foco dentro de ella, este vuelve al botón de actualización; no se mueve el foco de otros controles. Los estados existentes de mensajes y cursos se conservan.

Queda pendiente comprobar con teclado y lector de pantalla las operaciones, sus errores, filtros y editor JSON, incluyendo actualizaciones asíncronas y foco.
