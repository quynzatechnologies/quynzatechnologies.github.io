# Plataforma académica

GEN-04.G prepara la administración del estado de las cuentas sin alterar derechos ni progreso. Una cuenta deshabilitada requiere revocación de sesiones y comprobaciones en backend; al rehabilitarla se debe iniciar sesión de nuevo. La última visita no representa un historial completo. Véase [administración](administration.md); la migración y sus verificaciones están pendientes.

## Puesta en servicio — 7 de diciembre de 2026

Se verificaron registro y consumo de códigos: QMT-020 habilita IoT y MicroPython y QLT-010 habilita Lógica. Se rechazó el acceso a cursos no autorizados. Se comprobó persistencia real en los tres cursos y aislamiento por estudiante; consultas antes y después demostraron que una visita posterior conserva la fecha de finalización. INT-11 incorporó los textos de ayuda del registro a los tres cursos y se publicó en `main`.

## FE-ROB-04.C: presentación responsive

Los tres cursos conservan sus documentos, fragmentos, loaders y navegación accesible. El menú lateral utiliza 320 px en la distribución de columnas y se apila hasta 992 px; sus títulos largos pueden ocupar varias líneas. El área de lectura limita imágenes, videos de IoT de 560 × 315, código y MathML; en móvil las tablas tienen desplazamiento horizontal propio. Los controles de progreso, anterior/siguiente y los botones y salida del mini IDE de MicroPython se adaptan al espacio disponible. No se modificaron lecciones, progresos ni autorización.

La inspección inicial fue estática. El responsable reportó posteriormente una validación visual y responsive satisfactoria; no se dispone de evidencia de cada escenario individual de teclado, MathML, editor o multimedia.

## Navegación académica

Los títulos siguen siendo enlaces de lección y las flechas son botones nativos independientes. Cada botón identifica su lista y comunica si está expandida; las listas cerradas quedan ocultas. La lección seleccionada lleva `aria-current="page"`. El botón del menú completo comunica su estado y el panel contraído queda fuera de la interacción. Expandir o contraer no registra visitas ni cambia el progreso. La selección de una lección conserva el flujo de autorización, carga y progreso existente.

El [backend](https://github.com/quynza-sys/backend_quynza_pages/blob/develop/README.md) es la autoridad de contratos HTTP, autenticación del servidor y persistencia.

## Servicios académicos compartidos

Los servicios requieren `QuynzaAuthGuard` autorizado con rol `student` antes de cargar datos o iniciar progreso. INT-03.5B.2 incorporó la sesión y el guard a las páginas académicas y hace que sus loaders esperen una sesión válida y detengan la inicialización si deja de estar vigente. INT-03.6A adapta también la página de ejercicios de MicroPython al guard y al logout compartido.

La estructura se solicita con `academic-get`; el progreso usa `/progreso?action=obtener` y `guardar` con el identificador textual de la identidad verificada. El almacenamiento local usa `progreso_local_v2:<id codificado>:<curso codificado>`. Las claves históricas sin propietario permanecen intactas.

## Derechos académicos

El registro envía código, usuario, contraseña y curso de origen; el backend determina el producto y sus derechos. QMT-020 activa IoT y MicroPython, y QLT-010 activa Lógica. Una respuesta incierta puede corresponder a una cuenta creada: se recomienda intentar iniciar sesión antes de repetir el registro.

La consulta de sesión académica devuelve `courseIds`, una lista obligatoria de identificadores sin duplicados. Una lista vacía representa una sesión válida sin cursos; el formulario permite cambiar de cuenta. Los derechos se conservan solo en memoria. El guard exige el curso declarado y una sesión vigente antes de iniciar contenido o progreso. El backend vuelve a comprobar los derechos en los endpoints protegidos; una denegación o una imposibilidad explícita de comprobación bloquea la página.

La estructura remota tiene prioridad. Con un derecho confirmado y vigente se puede recuperar la caché o el JSON estático ante fallos temporales compatibles, nunca para sustituir una denegación. El progreso local y remoto requiere el mismo derecho; al perderlo se conservan los datos y pendientes sin utilizarlos hasta verificar nuevamente el acceso. Se mantiene la reconciliación de INT-04.

Los HTML estáticos publicados en GitHub Pages son públicos. Los derechos en memoria pueden desactualizarse temporalmente si se pierde la comunicación y no existe revocación instantánea del contenido ya cargado. La expiración se comprueba al evaluar el contexto, sin temporizador permanente. No se garantiza consistencia distribuida del progreso. Las verificaciones productivas posteriores se resumen arriba y en [pruebas](testing.md).

## Reconciliación del progreso

Los registros por lección son la fuente de los indicadores de completado. Tras una lectura remota satisfactoria prevalece el estado del servidor salvo que exista una modificación explícita local pendiente. El objeto `pendientes` en la misma clave local conserva por lección el valor booleano solicitado, tanto para marcar como para desmarcar; una visita no crea ese pendiente. Se conservan los registros remotos históricos aunque ya no estén en el curso, y solo se puede visitar o modificar una lección de la estructura actual. Si los datos locales son incompatibles no se sobrescribe silenciosamente la clave y se muestra el aviso de almacenamiento.

Durante una indisponibilidad se puede seguir estudiando y las modificaciones quedan en el navegador, siempre que su almacenamiento funcione. El aviso permite sincronizar: primero se verifica la sesión y se vuelve a leer el servidor; si ya refleja el valor pendiente se retira la marca sin volver a escribir, y en caso contrario se intenta guardar. Un fallo conserva el pendiente y el aviso. Las visitas sin lectura remota no envían un estado de completado supuesto. La última lección se elige entre fechas de visita válidas de registros conocidos, limitada a la estructura actual; sin fechas se usa una referencia disponible válida.

Entre dispositivos, una modificación explícita pendiente de este navegador prevalece sobre la lectura del servidor y puede sobrescribir un cambio simultáneo de otro dispositivo. No se garantiza consistencia distribuida ni se resuelven conflictos avanzados. Las claves `progreso_local_iot`, `progreso_local_logica` y `progreso_local_micropython` quedan intactas y no se asignan a ningún estudiante. No se modifican datos históricos del servidor.

La medición del tiempo de lectura y el rediseño de estadísticas administrativas son mejoras opcionales posteriores.

## Visitas y estado de finalización

Las visitas envían `modo: "visita"` sin `completado`. Marcar, desmarcar y recuperar pendientes envían `modo: "estado"` con un booleano. El servidor devuelve la fila autoritativa, incluida `fecha_completado`, que puede ser histórica y nula. El navegador la reconcilia con el registro y los indicadores locales, conservando la visita local más reciente. Una respuesta tardía no modifica la última lección ni desplaza una modificación explícita posterior; las escrituras se serializan por lección. Tras una lectura fallida se suspenden escrituras hasta sincronizar mediante una nueva lectura. No hay reintentos automáticos.

La serialización es local: cambios explícitos simultáneos entre dispositivos pueden sobrescribirse según el orden de llegada al servidor, sin resolución distribuida de conflictos. Una respuesta incierta no confirma la operación. Los registros de lecciones históricas y las claves locales existentes se conservan.

**Compatibilidad para cambios futuros:** primero aplicar y validar la migración atómica, luego activar y validar el backend compatible, y solo después publicar este frontend. No publicar el frontend nuevo contra el backend anterior: este puede ignorar `modo` e interpretar la ausencia de `completado` como `false`, borrando una finalización. No existe negociación de versiones ni fallback para esa transición.
# FE-ROB-05.A: selección y carga de lecciones

Cada loader identifica con una generación la última selección válida. Tras recibir y leer el HTML solo esa operación, con la misma identidad autorizada, puede insertar contenido, actualizar navegación e inicializar componentes; los fallos obsoletos también se descartan. Mientras una solicitud está pendiente permanecen el contenido y la navegación previamente presentados. Si falla la vigente se conserva el mensaje de error existente y no se recuperan respuestas anteriores.

Una visita se inicia cuando la lección se presenta, nunca para una carga descartada. Las escrituras iniciadas y las acciones explícitas de finalización siguen bajo `ProgresoState`; cambiar de lección no las cancela. La actualización visual posterior a la visita exige la misma instancia presentada y el mismo contexto autorizado de identidad, acceso y progreso, aunque haya comenzado otra carga. El menú usa el estado reconciliado; el botón solo se actualiza si sigue siendo el mismo. Una presentación nueva, incluso de la misma lección, o un mensaje de error invalida la continuación anterior. El guard conserva su autoridad sobre sesión y acceso; la generación de carga no es un mecanismo de seguridad. La validación visual posterior fue reportada satisfactoria por el responsable.

## FE-ROB-05.B: editores de MicroPython

Los bloques interactivos se convierten en editores Ace y ejecutan Python mediante Skulpt; copiar utiliza el portapapeles del navegador. El texto curricular original, incluidos sus espacios, se conserva hasta completar la inicialización de cada editor. Si Ace falta o falla, el bloque original permanece visible como texto y los demás bloques pueden inicializarse; no hay edición ni ejecución alternativa para ese bloque. Si Skulpt o su inicialización no están disponibles, el editor y la copia siguen disponibles y la salida muestra un aviso. Los errores del programa se muestran como errores de ejecución. La visita y la navegación conservan sus mecanismos existentes.

Skulpt mantiene configuración global, por lo que ejecuciones simultáneas pueden interferir entre sí; no se garantiza cancelación ni aislamiento del intérprete. Una ejecución iniciada antes de cambiar de lección solo conserva su referencia al elemento de salida anterior. No consta evidencia individual para cada escenario de CDN, copia, varios editores y navegación.
# FE-ROB-06: foco y movimiento

Al sustituir una lección vigente, si el foco estaba dentro del contenido reemplazado se traslada al encabezado; una respuesta obsoleta no lo hace. Los errores de carga se exponen como alertas sin anunciar toda la lección. La navegación lateral conserva sus controles nativos, estados y recuperación de foco existentes. Con movimiento reducido, los desplazamientos son instantáneos y las transiciones propias de la navegación lateral se reducen; el registro se abre y cierra sin duración de animación.

Pendiente comprobar con teclado, navegador y lector de pantalla el foco, los anuncios, las rutas anterior/siguiente, los módulos y el editor MicroPython, tanto con movimiento habitual como reducido.
# GEN-04.C

Las reglas de disponibilidad, progreso y la política sin conexión se describen en [GEN-04.C](gen-04c-availability.md).

GEN-04.H registra códigos comerciales en la tabla existente; el registro académico y la activación adicional siguen consumiendo los códigos y asignando derechos mediante sus operaciones atómicas. La fecha de venta es opcional y no condiciona el canje. GEN-04.G y GEN-04.H están pendientes de aplicación y validación productiva; GEN-03.I.1 ya fue aplicada y sus permisos efectivos verificados durante el cierre de GEN-03.
