# Administración

El comportamiento descrito corresponde al código versionado; no acredita publicación ni validación contra servicios reales. El [backend](https://github.com/quynza-sys/backend_quynza_pages/blob/develop/README.md) es la autoridad de contratos HTTP, autenticación del servidor y persistencia.

## Consistencia administrativa

Los filtros de mensajes interpretan las fechas en la zona local del navegador, desde la medianoche inicial inclusiva hasta la medianoche del dia posterior exclusiva; las fechas de mensajes invalidas no coinciden cuando hay filtros temporales. Las estadisticas convierten los valores numericos validos antes de calcular y rechazan indices temporales incompatibles. Los identificadores se conservan sin conversion.

La zona usada depende de la configuracion del navegador y los cambios de zona horaria o reglas historicas del sistema pueden alterar la presentacion. Las pruebas son simuladas, sin servicios ni navegador real; no verifican los datos reales del backend, la disponibilidad de Chart.js ni el comportamiento visual.

## Administración de estructuras académicas

El panel permite consultar y registrar explícitamente el JSON de un curso, validar su estructura y comprobar sus archivos HTML. Registrar una estructura no publica sus recursos ni habilita el curso; abrirlo requiere una sesión de estudiante con el derecho correspondiente. Una escritura sin confirmación exige volver a consultar el curso antes de intentarla de nuevo. La lectura académica consulta primero el servicio y usa caché o JSON estático solo ante fallos temporales compatibles y con autorización vigente.
