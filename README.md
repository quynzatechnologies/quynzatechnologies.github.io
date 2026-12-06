# Integración de sesiones y cierre del frontend: INT-03.6A

El cliente apunta a https://api.quynza.co/api, pendiente de configuración. El registro es público y no crea sesión. El servicio QuynzaSession ofrece login(role, credentials), getSession(role), logout(role) e identity(role); admite student y admin. No se guardan contraseñas ni tokens. La sesión student se comparte entre cursos y sus derechos se verifican por curso.

El login solo se confirma después de consultar la sesión y comparar la identidad. Logout distingue revocación confirmada, ausencia de sesión utilizable y revocación no confirmada. Un timeout o error de red no confirma que el navegador haya recibido la eliminación de la cookie. La interfaz impide redirecciones automáticas que reabran una sesión cuyo logout no se pudo confirmar.

La integración administrativa y académica está completada en el frontend: las páginas usan sesiones verificadas y guard, y los cursos comparten logout académico. El progreso local se separa por identificador de estudiante y curso y se reconcilia con el servidor según la política de INT-04. La configuración y validación productiva de dominio, CORS, cookies y migraciones siguen pendientes. Este resultado no implica que la plataforma esté lista para producción.

Las expectativas de INT-02.1 se adaptaron a la nueva URL, al login seguido de consulta y a la ausencia de flags persistentes; se conservan las pruebas de errores, registro, concurrencia y timeouts. El interceptor opcional de INT-02.2 ahora reconoce la nueva URL.
# INT-03.5A: integración administrativa

El guard visual `QuynzaAuthGuard` ofrece `ready()`, `check()`, `request(path, options)`,
`block()`, `identity()` e `isAuthorized()`. Las páginas administrativas empiezan con
`#all` oculto y muestran un estado externo de comprobación. La verificación fallida
por indisponibilidad ofrece un reintento; un 401 bloquea y redirige al login y un
403 muestra acceso denegado. Un 503 o error de red no se considera expiración.
Las solicitudes administrativas usan el cliente común con credenciales; las
solicitudes públicas conservan su configuración anterior.

El logout establece una señal negativa por rol antes de solicitar la revocación.
La señal solo se retira tras un login explícito confirmado; se emplean almacenamiento
local y una marca en la ventana, sin credenciales ni identidad. Ante un fallo de
almacenamiento se aplica un comportamiento conservador. El aviso de logout incierto
no afirma que se haya revocado la sesión ni eliminado la cookie. El almacenamiento
compartido ayuda a bloquear otras pestañas, pero si está inaccesible no garantiza
comunicación entre ellas. Los contadores de versión de JavaScript no controlan el
orden en que el navegador recibe cabeceras `Set-Cookie`.

Las tablas estadísticas construyen las celdas mediante `textContent`. La protección
visual no protege criptográficamente los archivos estáticos: la autorización efectiva
corresponde al backend. Los loaders y el logout académicos se integraron en INT-03.5B.
El límite de respuesta de 2 MiB requiere validación posterior con datos reales. La
suite INT-03.5A cubre los 48 casos y un caso adicional de respuesta inesperada.

\n
## INT-03.5A-R1.1: coordinación del servicio de sesiones

`QuynzaSession` usa Web Locks por rol: login y logout solicitan un bloqueo
exclusivo; las consultas de sesión usan bloqueos compartidos. Si existe una
operación incompatible, la nueva devuelve `busy` sin iniciar su solicitud. Sin
Web Locks, devuelve `locks-unavailable` sin iniciar la operación remota. Un logout
rechazado mantiene la restricción local y no confirma la revocación; la señal
compartida de `logout()` se establece dentro del bloqueo exclusivo. La función
`block()` existente también puede establecerla de inmediato.

La coordinación es cooperativa entre contextos del mismo origen y no demuestra
por sí sola el orden efectivo de las cookies en un navegador real.

## INT-03.5A-R1.2: coordinación del guard

`QuynzaSession.withSharedSession(role, operation)` utiliza el bloqueo compartido
del mismo rol. `generation(role)` devuelve una señal de invalidación por rol;
la consulta de sesión la comprueba dentro del bloqueo y la incorpora al resultado
frontend. Login y logout actualizan esa señal en localStorage antes de su solicitud.
No contiene credenciales ni identifica o autoriza usuarios.

El guard coordina las solicitudes administrativas con el mismo bloqueo y verifica
el contexto antes y después de cada respuesta. Los cambios de generación o señal
negativa invalidan la página, incluso si el evento storage llega tarde. Una página
invalidada debe volver a entrar mediante una carga completa. En pagehide se oculta
y al volver desde bfcache se recarga para verificar la sesión de nuevo. Si falla el
almacenamiento, se impiden los cambios remotos de identidad y se bloquea el acceso.

Se requieren Web Locks, localStorage accesible y crypto.randomUUID en un contexto
seguro compatible. La coordinación es cooperativa entre páginas del mismo origen:
no garantiza el comportamiento de clientes externos, solicitudes remotas inciertas
ni cambios de cookies fuera de ella, ni deshace operaciones ya enviadas. Siguen
pendiente la validación productiva en navegadores reales. El tratamiento del progreso
histórico y su reconciliación se describe en INT-04.

## INT-03.5A-R1.3B: cierre de pruebas administrativas

`node tests/int-03.5a-admin-auth.cjs` ejecuta P01–P48 y LOGIN_UNEXPECTED_200;
comprueba identificadores omitidos o duplicados y conserva los límites de tiempo.
Las pruebas usan DOM, red y coordinación simulados; no sustituyen la auditoría
final ni la validación en navegador real.

La cobertura existente de concurrencia se corresponde con estas propiedades:

- R01–R02: exclusión de login/login y login/logout del mismo rol; R03: independencia entre roles.
- R04, R06 y R08: exclusión entre cambios de identidad y consultas de sesión; R05: consultas compartidas simultáneas.
- R07: liberación tras errores; R09 y G09: bloqueo conservador sin Web Locks o almacenamiento.
- R10: invalidación de login anterior cuando se establece el bloqueo negativo.
- G01–G03: solicitudes administrativas compartidas, simultáneas y excluidas por cambios de identidad.
- G04–G07: generación por rol, invalidación, eventos de almacenamiento y descarte de respuestas tardías.
- G08: ocultación y recarga al regresar de bfcache; G10: semántica 401, 403 y 503.

Los enunciados originales C01–C12 no están en el repositorio, por lo que no es
posible asignarles números sin su texto. R01–R10 y G01–G10 prueban las propiedades
anteriores con simuladores cooperativos; no verifican el orden real de Set-Cookie,
el comportamiento entre navegadores o clientes externos, ni la entrega efectiva
de eventos y bloqueos entre pestañas reales. Las operaciones ya enviadas tampoco
se deshacen. Esas validaciones permanecen pendientes en navegador real.

### INT-03.5B.1 — servicios académicos compartidos

Los servicios requieren `QuynzaAuthGuard` autorizado con rol `student` antes de cargar datos o iniciar progreso. INT-03.5B.2 incorporó la sesión y el guard a las páginas académicas y hace que sus loaders esperen una sesión válida y detengan la inicialización si deja de estar vigente. INT-03.6A adapta también la página de ejercicios de MicroPython al guard y al logout compartido.

La estructura se solicita con `academic-get`; el progreso usa `/progreso?action=obtener` y `guardar` con el identificador textual de la identidad verificada. El almacenamiento local usa `progreso_local_v2:<id codificado>:<curso codificado>`. Las claves históricas sin propietario permanecen intactas.

## Derechos académicos INT-06C

El registro envía código, usuario, contraseña y curso de origen; el backend determina el producto y sus derechos. QMT-020 activa IoT y MicroPython, y QLT-010 activa Lógica. Una respuesta incierta puede corresponder a una cuenta creada: se recomienda intentar iniciar sesión antes de repetir el registro.

La consulta de sesión académica devuelve `courseIds`, una lista obligatoria de identificadores sin duplicados. Una lista vacía representa una sesión válida sin cursos; el formulario permite cambiar de cuenta. Los derechos se conservan solo en memoria. El guard exige el curso declarado y una sesión vigente antes de iniciar contenido o progreso. El backend vuelve a comprobar los derechos en los endpoints protegidos; una denegación o una imposibilidad explícita de comprobación bloquea la página.

La estructura remota tiene prioridad. Con un derecho confirmado y vigente se puede recuperar la caché o el JSON estático ante fallos temporales compatibles, nunca para sustituir una denegación. El progreso local y remoto requiere el mismo derecho; al perderlo se conservan los datos y pendientes sin utilizarlos hasta verificar nuevamente el acceso. Se mantiene la reconciliación de INT-04.

Los HTML estáticos publicados en GitHub Pages son públicos. Los derechos en memoria pueden desactualizarse temporalmente si se pierde la comunicación y no existe revocación instantánea del contenido ya cargado. La expiración se comprueba al evaluar el contexto, sin temporizador permanente. No se garantiza consistencia distribuida del progreso. Siguen pendientes las verificaciones productivas de dominio, CORS, cookies, migraciones y acceso real con PostgreSQL; las pruebas simuladas de navegador no las acreditan.

## INT-04: reconciliación del progreso

Los registros por lección son la fuente de los indicadores de completado. Tras una lectura remota satisfactoria prevalece el estado del servidor salvo que exista una modificación explícita local pendiente. El objeto `pendientes` en la misma clave local conserva por lección el valor booleano solicitado, tanto para marcar como para desmarcar; una visita no crea ese pendiente. Se conservan los registros remotos históricos aunque ya no estén en el curso, y solo se puede visitar o modificar una lección de la estructura actual. Si los datos locales son incompatibles no se sobrescribe silenciosamente la clave y se muestra el aviso de almacenamiento.

Durante una indisponibilidad se puede seguir estudiando y las modificaciones quedan en el navegador, siempre que su almacenamiento funcione. El aviso permite sincronizar: primero se verifica la sesión y se vuelve a leer el servidor; si ya refleja el valor pendiente se retira la marca sin volver a escribir, y en caso contrario se intenta guardar. Un fallo conserva el pendiente y el aviso. Las visitas sin lectura remota no envían un estado de completado supuesto. La última lección se elige entre fechas de visita válidas de registros conocidos, limitada a la estructura actual; sin fechas se usa una referencia disponible válida.

Entre dispositivos, una modificación explícita pendiente de este navegador prevalece sobre la lectura del servidor y puede sobrescribir un cambio simultáneo de otro dispositivo. No se garantiza consistencia distribuida ni se resuelven conflictos avanzados. Las claves `progreso_local_iot`, `progreso_local_logica` y `progreso_local_micropython` quedan intactas y no se asignan a ningún estudiante. No se modifican datos históricos del servidor.

La medición del tiempo de lectura y el rediseño de estadísticas administrativas son mejoras opcionales posteriores.

## INT-08C.2: visitas y estado de finalización

Las visitas envían `modo: "visita"` sin `completado`. Marcar, desmarcar y recuperar pendientes envían `modo: "estado"` con un booleano. El servidor devuelve la fila autoritativa, incluida `fecha_completado`, que puede ser histórica y nula. El navegador la reconcilia con el registro y los indicadores locales, conservando la visita local más reciente. Una respuesta tardía no modifica la última lección ni desplaza una modificación explícita posterior; las escrituras se serializan por lección. Tras una lectura fallida se suspenden escrituras hasta sincronizar mediante una nueva lectura. No hay reintentos automáticos.

La serialización es local: cambios explícitos simultáneos entre dispositivos pueden sobrescribirse según el orden de llegada al servidor, sin resolución distribuida de conflictos. Una respuesta incierta no confirma la operación. Los registros de lecciones históricas y las claves locales existentes se conservan.

**Activación obligatoriamente coordinada:** primero aplicar y validar la migración atómica, luego activar y validar el backend compatible, y solo después publicar este frontend. No publicar el frontend nuevo contra el backend anterior: este puede ignorar `modo` e interpretar la ausencia de `completado` como `false`, borrando una finalización. No existe negociación de versiones ni fallback para esa transición.

## INT-03.6A: validación local y límites

Las regresiones automatizadas INT-03.5B.2, INT-03.5B.1, INT-03.5A, INT-03.5A-R1.2, INT-03.5A-R1.1, INT-03.4 e INT-02.3 pasaron; INT-02.3 incluye INT-02.1 e INT-02.2. La validación posterior en el commit `87198c0` aprobó en Edge IoT, Lógica y MicroPython con backend simulado.

Los fragmentos curriculares conservan comprobaciones históricas de `logueado-*`: los loaders las insertan mediante `innerHTML`, donde esos scripts no se ejecutan, pero pueden ejecutarse al abrir los archivos directamente. Los flags históricos no autorizan las páginas integradas; se conservan pruebas negativas. Los archivos estáticos no quedan protegidos de acceso directo por el guard visual.

Durante la activación controlada quedan por comprobar las cookies reales de `api.quynza.co`, CORS productivo, la revocación efectiva en Supabase, la coordinación real de `Set-Cookie` entre pestañas y la disponibilidad de las librerías CDN. Una prueba local de Edge con backend simulado no demuestra estas propiedades.


### Administración de estructuras académicas

El panel permite consultar y registrar explícitamente el JSON de un curso, validar su estructura y comprobar sus archivos HTML. Registrar una estructura no publica sus recursos ni habilita el curso; abrirlo requiere una sesión de estudiante con el derecho correspondiente. Una escritura sin confirmación exige volver a consultar el curso antes de intentarla de nuevo. La lectura académica consulta primero el servicio y usa caché o JSON estático solo ante fallos temporales compatibles y con autorización vigente.

## INT-07B: formulario de contacto

El formulario envía `POST /contact` mediante `QuynzaAPI` a la URL centralizada, con JSON, `credentials: omit` y el plazo compartido de 12 segundos. Envía `name` (3–80), `email` ASCII convencional (máximo 254, parte local de hasta 64 y dominio de al menos dos etiquetas), `phone` opcional (7–20 caracteres y al menos siete dígitos), `company` opcional (máximo 80), `subject` (`soporte`, `cotizacion`, `capacitacion`, `cursos` u `otro`), `message` (10–2000), `privacyAccepted: true`, `source_page` interna de hasta 256 caracteres y `hp` vacío. Se comprueban controles, recorte y saltos de línea conforme al backend, y el JSON serializado en UTF-8 no debe superar 16 KiB. El backend sigue siendo la autoridad; las validaciones del navegador, el honeypot y los plazos locales no son defensas suficientes.

Solo `ok: true`, estado 200 y objeto con `success: true` confirman la recepción; esto no confirma entrega de correos. Se conservan los datos si no se confirma y se advierte del posible resultado incierto sin reintentos automáticos. Tras confirmar se espera localmente 30 segundos. En 429 se usa `Retry-After` entero entre 1 y 900 segundos, si está disponible; de otro modo se espera localmente 60 segundos. El limitador del backend es autoritativo. `localStorage` solo guarda la hora de recepción y es opcional. La opción `includeRetryAfter: true` agrega `retryAfter` al resultado de 429 únicamente si la cabecera es válida; los demás consumidores conservan el contrato anterior.

Pruebas focalizadas aisladas: `node --test tests/int-07b-contact.cjs` y `node --check` para los dos scripts y la prueba. Los mocks no hacen conexiones externas. Antes del cierre técnico de INT-07 siguen pendientes la revisión y activación coordinada del backend, migración y concurrencia en PostgreSQL aislado, configuración segura y despliegue autorizado, además de validar en un entorno apropiado el dominio, CORS y exposición de `Retry-After`, navegador y accesibilidad, persistencia y notificaciones; la aceptación del proveedor no demuestra entrega de correo.

## INT-08B: consistencia administrativa

Los filtros de mensajes interpretan las fechas en la zona local del navegador, desde la medianoche inicial inclusiva hasta la medianoche del dia posterior exclusiva; las fechas de mensajes invalidas no coinciden cuando hay filtros temporales. Las estadisticas convierten los valores numericos validos antes de calcular y rechazan indices temporales incompatibles. Los identificadores se conservan sin conversion.

La zona usada depende de la configuracion del navegador y los cambios de zona horaria o reglas historicas del sistema pueden alterar la presentacion. Las pruebas son simuladas, sin servicios ni navegador real; no verifican los datos reales del backend, la disponibilidad de Chart.js ni el comportamiento visual.
# Dependencias externas del frontend

Se conservan jQuery 3.7.1, Bootstrap 3.4.1 (CSS y JavaScript), Font Awesome 5.11.2, Chart.js 4.5.1 con chartjs-chart-matrix 3.0.7, Skulpt 1.2.0 (núcleo y biblioteca estándar) y Ace 1.23.4. Matrix 1.2.0 declara compatibilidad con Chart.js 3; la versión 3.0.7 admite Chart.js 4. Se retiraron jquery-cookie, waypoints, Counter-Up, jquery-parallax y crypto-js, además del kit adicional de Font Awesome y la API de mapas sin clave; se conserva el mapa embebido.

Para actualizar una dependencia, verificar compatibilidad y URL exacta en la documentación del proveedor, descargar el archivo de esa URL y calcular SHA-384 sobre sus bytes (por ejemplo, `openssl dgst -sha384 -binary archivo | openssl base64 -A`); actualizar versión e `integrity`, conservar `crossorigin="anonymous"` y comprobar carga y funciones en navegador. `node tests/int-09-dependencies.cjs` verifica referencias estáticas, no verifica los bytes remotos ni sustituye la prueba en navegador.

Bootstrap 3 ya no recibe soporte y puede conservar vulnerabilidades sin corregir. SRI no cubre los módulos que Ace carga dinámicamente ni las fuentes descargadas por CSS; Google Fonts sirve recursos dinámicos y no tiene SRI fijado aquí. Los recursos externos siguen dependiendo de sus proveedores.
