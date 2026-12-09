# Administración

## GEN-04.G: estudiantes

La confirmación integrada identifica la cuenta y explica las consecuencias. Tras cada intento se vuelve a consultar el perfil; al regresar al listado se consultan de nuevo los indicadores y resultados. Los nombres proceden del catálogo administrativo y, si este no está disponible o no contiene un título, se muestra el identificador interno.

Estudiantes permite buscar por usuario, filtrar por curso asociado y estado, navegar páginas y actualizar manualmente. Los indicadores superiores son globales, mientras que el número de resultados corresponde a los filtros. El perfil distingue los derechos de la disponibilidad curricular y muestra progreso y estado de matrícula calculados por el motor académico; un valor no evaluable no se convierte en cero. La última visita registrada no constituye un historial completo.

Deshabilitar y rehabilitar requiere confirmación y utiliza la versión del perfil para detectar cambios concurrentes. Deshabilitar revoca sesiones y conserva derechos, códigos y progreso; rehabilitar exige un nuevo inicio de sesión. Si no se confirma la escritura se vuelve a consultar el perfil y no se reintenta automáticamente. Las lecturas pueden mezclar cambios concurrentes. El contrato y la migración requieren revisión y validación en un laboratorio aislado antes de su aplicación; no se han ejecutado pruebas ni SQL en esta intervención.

## Interfaz administrativa GEN-04.A

El ingreso y las páginas administrativas utilizan una identidad visual común. `admin/js/admin_shell.js` construye la cabecera y la navegación una sola vez; las páginas indican la sección activa mediante `data-section`. Estudiantes tiene una ruta propia y Códigos sigue como funcionalidad próxima. El resumen enlaza a Cursos, Mensajes y Analítica y deja espacio para indicadores futuros sin solicitar estadísticas nuevas.

La estructura protegida permanece dentro de `#all`, oculta hasta que `QuynzaAuthGuard` confirme la sesión administrativa con el servidor. La identidad mostrada procede de esa sesión y se asigna como texto. El ingreso, cierre, coordinación y expiración siguen utilizando `QuynzaSession`, el cliente API y los controladores existentes. Los formularios, tablas, gráficos y editor de las secciones conservan sus operaciones anteriores.

La revisión visual, con teclado y en pantallas pequeñas queda pendiente. La previsualización aislada y sus credenciales ficticias se describen en [devtools](../devtools/README.md); no verifica el backend ni las credenciales reales.

El [backend](https://github.com/quynza-sys/backend_quynza_pages/blob/develop/README.md) es la autoridad de contratos HTTP, autenticación del servidor y persistencia.

## Consistencia administrativa

Los filtros de mensajes interpretan las fechas en la zona local del navegador, desde la medianoche inicial inclusiva hasta la medianoche del dia posterior exclusiva; las fechas de mensajes invalidas no coinciden cuando hay filtros temporales. La analítica académica valida los tipos del contrato consolidado; los identificadores se conservan como texto.

La zona usada depende de la configuracion del navegador y los cambios de zona horaria o reglas historicas del sistema pueden alterar la presentacion. Las pruebas son simuladas, sin servicios ni navegador real; no verifican los datos reales del backend, la disponibilidad de Chart.js ni el comportamiento visual.

## Administración de estructuras académicas

El panel permite consultar y registrar explícitamente el JSON de un curso, validar su estructura y comprobar sus archivos HTML. Registrar una estructura no publica sus recursos ni habilita el curso; abrirlo requiere una sesión de estudiante con el derecho correspondiente. Una escritura sin confirmación exige volver a consultar el curso antes de intentarla de nuevo. La lectura académica consulta primero el servicio y usa caché o JSON estático solo ante fallos temporales compatibles y con autorización vigente.

## Adaptación responsive administrativa (FE-ROB-04.D)

El panel conserva las páginas y controles existentes. La cabecera permite que el título y el cierre de sesión se ajusten; el campo de registro, el editor JSON y sus acciones respetan el ancho disponible. La lista de cursos y las tablas estadísticas tienen desplazamiento horizontal local; el contenedor de mensajes desplaza su tabla generada dinámicamente y permite partir textos largos. Las rejillas de indicadores pueden contraerse y las tablas desplazan su contenido localmente. Los breakpoints específicos utilizados son 991 y 767 px, además de la rejilla Bootstrap existente. No se cambiaron las operaciones ni los scripts administrativos.

El responsable comprobó satisfactoriamente el panel y las estadísticas y reportó validación visual y responsive satisfactoria. Véanse los límites de evidencia en [pruebas](testing.md).
# FE-ROB-06: formularios y foco

El ingreso administrativo y los filtros de mensajes cuentan con etiquetas asociadas. El mensaje de ingreso se expone como alerta. Cuando se reconstruye la tabla de mensajes con foco dentro de ella, este vuelve al botón de actualización; no se mueve el foco de otros controles. Los estados existentes de mensajes y cursos se conservan.

Queda pendiente comprobar con teclado y lector de pantalla las operaciones, sus errores, filtros y editor JSON, incluyendo actualizaciones asíncronas y foco.

## GEN-04.B: gestión de mensajes

La consulta protegida `/admin/messages/list` devuelve un arreglo que la interfaz usa para el listado, el detalle y los indicadores de disponibles, sin leer y leídos. Los indicadores se refieren exclusivamente a esa respuesta, que podría ser parcial; no se supone un total global. En caso de error se retiran los datos y los indicadores quedan sin valor. No se añadió paginación remota ni se afirma que el arreglo sea una colección completa.

El listado ordena primero las fechas válidas más recientes; las fechas ausentes o inválidas quedan al final. Permite buscar por nombre, correo, motivo y contenido, filtrar por motivo, lectura y fechas locales, y seleccionar un mensaje para ver sus campos y contenido completo. El detalle conserva saltos de línea y muestra el contenido como texto. Seleccionar no cambia la lectura: marcar como leído sigue siendo una acción explícita. La eliminación requiere confirmación. Una escritura incierta bloquea nuevas operaciones sobre ese mensaje hasta actualizar la consulta; se evitan solicitudes simultáneas y se descartan respuestas de una sesión o contexto anterior.

Se conservan `QuynzaSession`, `QuynzaAuthGuard` y el cliente API centralizado. La revisión visual, de teclado y lector de pantalla en escritorio y móvil sigue pendiente; el simulador usa únicamente datos ficticios en memoria y no valida el servicio real.
# GEN-04.C

Véanse las reglas del borrador, conflictos y disponibilidad en [GEN-04.C](gen-04c-availability.md).

Para la gestión de cursos, el ciclo de vida, los derechos y la integración académica, véase [GEN-04.D](gen-04d-course-management.md).

## GEN-04.F: analítica académica

La página consulta exclusivamente `GET /api/admin/stats?view=academic-v1`, con `period=7|30|90` y `course` opcional. El periodo inicial es de 30 días y solo modifica estudiantes únicos con actividad reciente; el avance es acumulado. Los cursos se obtienen de la respuesta consolidada; el filtro del servidor admite IoT, Lógica y MicroPython, mientras que los demás cursos devueltos se muestran en el resumen general y el detalle curricular. La fecha de referencia se muestra en la zona de Bogotá. Actualizar o cambiar filtros descarta las respuestas anteriores; una respuesta inválida, un error de red o `503 ACADEMIC_ANALYTICS_UNAVAILABLE` se presenta sin inventar cifras. La guarda, identidad y coordinación de sesión existentes protegen la consulta y el contenido.

Las cuentas registradas son globales; estudiantes con derechos y actividad reciente son personas únicas en la selección. Una matrícula representa un derecho vigente a un curso, incluidos cursos inactivos; las matrículas activas corresponden a cursos activos. La distribución suma matrículas sin iniciar, en progreso, completadas y no evaluables. El avance promedio y la tasa de finalización usan solo matrículas evaluables. Una matrícula no es evaluable si el curso no está activo o integrado, o no tiene lecciones habilitadas. Los indicadores nulos se muestran como no disponibles, no como cero. Las barras se acompañan de sus cantidades y las comparaciones y el currículo tienen tablas accesibles.

En lecciones, alcance es visitantes con última visita registrada entre matriculados y finalización entre visitantes es la proporción de visitantes que completaron. Una finalización puede existir sin visita. En módulos se cuentan pares matrícula-lección y los módulos anidados se solapan. Las lecciones deshabilitadas o bajo ancestros deshabilitados no participan en el avance vigente, aunque sus visitas históricas pueden contribuir a actividad reciente. La actividad reciente usa la última visita registrada, incluidas lecciones históricas y cursos inactivos integrados con derecho vigente; no es un historial de eventos. No se deducen sesiones, tiempo acumulado, retención, abandono ni dificultad. La última actividad por curso corresponde a lecciones habilitadas y puede estar ausente.

Las lecturas paginadas de GEN-04.E son operaciones separadas y **no constituyen una instantánea transaccional única**; cambios concurrentes pueden mezclar versiones. Los relojes de cliente de las visitas pueden ser incorrectos. El contrato y sus límites operativos completos se describen en `backend_quynza_pages/docs/gen-04e-academic-analytics.md`. El navegador no almacena persistentemente los agregados.
# GEN-04.F.R1: cursos y analítica

El catálogo muestra estados y filtros; «Administrar» abre una vista independiente del currículo. En el explorador se busca y selecciona un nodo, se expanden sus ramas y se editan sus propiedades en el panel contextual. «Aplicar al borrador» valida los campos; después se requiere guardar explícitamente. Los cambios sin aplicar y el borrador pendiente se protegen al salir. Los controles indican disponibilidad propia y efectiva: deshabilitar un padre conserva los valores individuales de sus descendientes. Reordenar se limita a hermanos; eliminar exige confirmación y advierte de sus efectos sobre el historial, mientras deshabilitar conserva la estructura. Los identificadores existentes son de solo lectura visual. JSON avanzado e importación comparten el borrador y advierten de cambios de identificadores o reemplazo de propiedades. Ante conflicto se consulta la versión remota conservando el borrador y se confirma cualquier nuevo intento. Las transiciones de ciclo de vida siguen requiriendo confirmación y versión consultada.

La analítica incorpora distribución por estado, comparaciones de cursos y barras de alcance y finalización por contenido. La tabla sigue disponible y los indicadores no evaluables no se representan como cero. El CSV se genera localmente a partir de los agregados y filtros visibles, protege frente a fórmulas y no incluye datos personales. Los nombres proceden del catálogo administrativo cuando está disponible; de lo contrario se muestra el identificador. Las comparaciones son exploratorias y no atribuyen abandono ni dificultad.

La comparación curricular y su tabla comparten páginas de 10 resultados por defecto, con opciones de 20 y 50. La búsqueda y el orden se aplican antes de paginar; el CSV conserva todos los resultados filtrados, incluso los de otras páginas.

## GEN-04.H — Códigos

La sección permite filtrar y paginar códigos enmascarados, consultar totales globales y registrar códigos previamente asignados o generados. El formulario presenta las asociaciones académicas verificadas por el backend; no modifica los cursos ni incorpora QET-010. Un código generado solo se muestra en la confirmación y puede copiarse. La fecha de venta es opcional e informativa. “Disponible” identifica el estado no utilizado y no garantiza que el canje sea posible. Un resultado incierto requiere buscar el equipo antes de repetir.

### GEN-04.H.R1 — edición administrativa de fechas

Cada código permite editar o retirar la fecha informativa de venta. En códigos utilizados se puede registrar o retirar una fecha de utilización corregida, indicando el motivo; el listado muestra la fecha efectiva y conserva visible la fecha original cuando hay corrección. Las fechas no condicionan el canje ni cambian derechos o progreso. Una fecha no puede ser futura, la venta no puede ser posterior al uso efectivo y la corrección no puede ser anterior a la creación. El servidor evalúa el día actual y las fechas de creación y uso en Colombia; la venta se conserva como día civil UTC por compatibilidad con GEN-04.H. Si el registro cambió, se recarga el listado; ante resultado incierto, debe consultarse antes de reintentar.

El listado acepta también timestamps JSON de PostgreSQL con desplazamiento horario abreviado como `+00`, normalizándolo antes de validar y mostrar la fecha. Respuestas incompatibles siguen produciendo un error; queda pendiente confirmar el formato observado y el flujo integrado en un entorno autorizado.

GEN-04.I será la siguiente intervención: transformar Resumen en un dashboard general de estudiantes, cursos, códigos, mensajes y actividad académica, reutilizando contratos existentes cuando corresponda. GEN-04.D.R2 continúa pendiente como mejora visual del editor curricular.

## GEN-04.I · Resumen operativo

El resumen administrativo consulta `overview-v1` bajo la sesión administrativa. Presenta estudiantes, cursos, códigos y mensajes, indicadores académicos GEN-04.E y utilización por producto. Las cifras son globales; cero es distinto de un dato no disponible y los porcentajes sin denominador se muestran como no evaluables. Las consultas separadas no forman una instantánea. Un bloque puede fallar sin ocultar los demás. El botón Actualizar vuelve a consultar y muestra la hora de generación en Bogotá. La utilización de códigos no representa ventas ni estudiantes únicos. El acceso «Registrar un código» abre el formulario existente.

En `admin-local` los indicadores se obtienen de los mismos registros en memoria usados por las pantallas; las mutaciones se reflejan al actualizar. Los datos son ficticios y la sesión del simulador permanece aislada.
