# Integración de sesiones: INT-03.4

El cliente apunta a https://api.quynza.co/api, pendiente de configuración. El registro sigue siendo público y no crea sesión. El servicio QuynzaSession ofrece login(role, credentials), getSession(role), logout(role) e identity(role); admite student y admin. La identidad en memoria es informativa: la autorización requiere una consulta reciente al backend. No se guardan contraseñas ni tokens. La sesión student es compartida por los tres cursos, sin derechos por producto.

El login solo se confirma después de consultar la sesión y comparar la identidad. Logout distingue revocación confirmada, ausencia de sesión utilizable y revocación no confirmada. Un timeout o error de red no confirma que el navegador haya recibido la eliminación de la cookie. En INT-03.5 la interfaz debe impedir redirecciones automáticas que reabran una sesión cuyo logout no se pudo confirmar.

Este estado no es desplegable. INT-03.5 debe integrar guards, botones de logout, loaders, administración y acceso protegido con cookies. Los guards y el progreso todavía dependen de localStorage, de modo que la navegación completa posterior al login no está integrada. INT-04 debe separar y migrar de forma segura el progreso local por estudiante antes de activar la plataforma. La configuración de dominio, CORS, cookies y migraciones sigue pendiente; no se han verificado cookies en un navegador real.

Las expectativas de INT-02.1 se adaptaron a la nueva URL, al login seguido de consulta y a la ausencia de flags persistentes; se conservan las pruebas de errores, registro, concurrencia y timeouts. El interceptor opcional de INT-02.2 ahora reconoce la nueva URL.
# INT-03.5A: trabajo en curso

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
corresponde al backend. INT-03.5B sigue pendiente para los loaders y logout académicos.
El límite de respuesta de 2 MiB requiere validación posterior con datos reales. La
suite INT-03.5A todavía no cubre todos los casos y la intervención no está terminada.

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
pendientes la validación en navegadores reales, los loaders y el logout académicos,
la migración del progreso y los casos restantes de la suite administrativa.

## INT-03.5A-R1.3A: validación parcial administrativa

Se cubren 28 de los 48 casos administrativos y una prueba adicional del login
con respuesta inesperada HTTP 200, que conserva un bloqueo negativo hasta un
nuevo login confirmado. Ejecutar `node tests/int-03.5a-admin-auth.cjs --r1.3a`
para validar este alcance parcial. La ejecución sin argumentos sigue indicando
que la suite está incompleta; quedan P23–P33, P36 y P41–P48 para R1.3B.
