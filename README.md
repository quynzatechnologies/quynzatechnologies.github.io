# Integración de sesiones: INT-03.4

El cliente apunta a https://api.quynza.co/api, pendiente de configuración. El registro sigue siendo público y no crea sesión. El servicio QuynzaSession ofrece login(role, credentials), getSession(role), logout(role) e identity(role); admite student y admin. La identidad en memoria es informativa: la autorización requiere una consulta reciente al backend. No se guardan contraseñas ni tokens. La sesión student es compartida por los tres cursos, sin derechos por producto.

El login solo se confirma después de consultar la sesión y comparar la identidad. Logout distingue revocación confirmada, ausencia de sesión utilizable y revocación no confirmada. Un timeout o error de red no confirma que el navegador haya recibido la eliminación de la cookie. En INT-03.5 la interfaz debe impedir redirecciones automáticas que reabran una sesión cuyo logout no se pudo confirmar.

Este estado no es desplegable. INT-03.5 debe integrar guards, botones de logout, loaders, administración y acceso protegido con cookies. Los guards y el progreso todavía dependen de localStorage, de modo que la navegación completa posterior al login no está integrada. INT-04 debe separar y migrar de forma segura el progreso local por estudiante antes de activar la plataforma. La configuración de dominio, CORS, cookies y migraciones sigue pendiente; no se han verificado cookies en un navegador real.

Las expectativas de INT-02.1 se adaptaron a la nueva URL, al login seguido de consulta y a la ausencia de flags persistentes; se conservan las pruebas de errores, registro, concurrencia y timeouts. El interceptor opcional de INT-02.2 ahora reconoce la nueva URL.
